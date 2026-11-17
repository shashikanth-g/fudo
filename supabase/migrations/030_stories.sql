-- ==============================================================================
-- Migration: 030_stories.sql
-- Description: Stories (ephemeral 24h photo & video updates):
--              1. Storage bucket 'story-media' (25 MB limit, jpeg/png/webp/mp4/quicktime)
--                 with authenticated user-folder insert & delete storage policies
--              2. Tables: public.stories and public.story_views with strict RLS isolation
--                 (no direct client policies, access exclusively via SECURITY DEFINER)
--              3. Helper function: can_view_stories_of (follower + unblocked check)
--              4. RPCs: create_story, get_story_feed, get_user_stories,
--                 mark_story_viewed, get_story_viewers, delete_my_story.
-- Order of execution: 30 of 30
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Storage Bucket: 'story-media' & Storage Policies
-- Public bucket for user-uploaded story media (photos and videos, 25 MB limit).
-- Allowed MIME types: image/jpeg, image/png, image/webp, video/mp4, video/quicktime.
-- ------------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'story-media',
  'story-media',
  true,
  26214400,
  array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Storage Policy: story_media_insert_own
-- Authenticated users can insert media into their own folder (<auth.uid()>/filename).
drop policy if exists "story_media_insert_own" on storage.objects;
create policy "story_media_insert_own"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'story-media'
  and (storage.foldername(name))[1] = auth.uid()::text
);

-- Storage Policy: story_media_delete_own
-- Authenticated users can delete media in their own folder (<auth.uid()>/filename).
drop policy if exists "story_media_delete_own" on storage.objects;
create policy "story_media_delete_own"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'story-media'
  and (storage.foldername(name))[1] = auth.uid()::text
);

-- ------------------------------------------------------------------------------
-- 2. Stories Schema: stories & story_views
-- ------------------------------------------------------------------------------

create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  media_type text not null check (media_type in ('photo', 'video')),
  media_url text not null,
  thumbnail_url text,
  caption text check (caption is null or char_length(caption) <= 150),
  place_id uuid references public.places(id) on delete set null,
  status text not null default 'active' check (status in ('active', 'removed')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours')
);

-- Idempotent check constraint for media_type and thumbnail_url relationship
alter table public.stories drop constraint if exists stories_media_thumbnail_check;
alter table public.stories add constraint stories_media_thumbnail_check check (
  (media_type = 'video' and thumbnail_url is not null)
  or (media_type = 'photo' and thumbnail_url is null)
);

create index if not exists idx_stories_user_created
  on public.stories (user_id, created_at desc);

create index if not exists idx_stories_active_expires
  on public.stories (expires_at)
  where status = 'active';

create table if not exists public.story_views (
  story_id uuid not null references public.stories(id) on delete cascade,
  viewer_id uuid not null references public.profiles(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (story_id, viewer_id)
);

create index if not exists idx_story_views_viewer_id
  on public.story_views (viewer_id);

-- Enable Row Level Security & strict isolation (no direct client policies)
alter table public.stories enable row level security;
alter table public.story_views enable row level security;

revoke all on table public.stories from anon, authenticated, public;
revoke all on table public.story_views from anon, authenticated, public;

-- ------------------------------------------------------------------------------
-- 3. HELPER FUNCTION: can_view_stories_of
-- Determines if the current user can view stories posted by p_author_id.
-- Accessible only by SECURITY DEFINER functions (revoked from public, anon, authenticated).
-- ------------------------------------------------------------------------------

drop function if exists public.can_view_stories_of(uuid);

create or replace function public.can_view_stories_of(
  p_author_id uuid
)
returns boolean
language plpgsql
security definer
stable
set search_path = ''
as $$
declare
  v_my_id uuid;
begin
  v_my_id := auth.uid();
  if v_my_id is null or p_author_id is null then
    return false;
  end if;

  if v_my_id = p_author_id then
    return true;
  end if;

  -- Block check: if blocked in either direction, cannot view stories
  if public.is_blocked_between(v_my_id, p_author_id) then
    return false;
  end if;

  -- Must follow the author
  return exists (
    select 1
      from public.follows f
     where f.follower_id = v_my_id
       and f.following_id = p_author_id
  );
end;
$$;

revoke execute on function public.can_view_stories_of(uuid) from public, anon, authenticated;

-- ------------------------------------------------------------------------------
-- 4. RPC: create_story
-- Creates a new story for the signed-in user.
-- ------------------------------------------------------------------------------

drop function if exists public.create_story(text, text, text, text, uuid);

create or replace function public.create_story(
  p_media_type text,
  p_media_url text,
  p_thumbnail_url text default null,
  p_caption text default null,
  p_place_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid;
  v_expected_path text;
  v_caption text;
  v_daily_count int;
  v_story_id uuid;
begin
  v_my_id := auth.uid();
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  -- Media type validation
  if p_media_type is null or p_media_type not in ('photo', 'video') then
    raise exception 'Invalid story type';
  end if;

  -- Media & thumbnail requirement
  if (p_media_type = 'video' and p_thumbnail_url is null)
     or (p_media_type = 'photo' and p_thumbnail_url is not null) then
    raise exception 'Invalid story media';
  end if;

  -- Storage URL validation (must be uploaded through Fudo under user's folder)
  v_expected_path := '/storage/v1/object/public/story-media/' || v_my_id::text || '/';

  if p_media_url is null
     or not (p_media_url like 'https://%')
     or position(v_expected_path in p_media_url) = 0 then
    raise exception 'Story media must be uploaded through Fudo';
  end if;

  if p_thumbnail_url is not null then
    if not (p_thumbnail_url like 'https://%')
       or position(v_expected_path in p_thumbnail_url) = 0 then
      raise exception 'Story media must be uploaded through Fudo';
    end if;
  end if;

  -- Caption normalization & length check
  v_caption := btrim(p_caption);
  if v_caption = '' then
    v_caption := null;
  end if;

  if v_caption is not null and char_length(v_caption) > 150 then
    raise exception 'Caption is too long';
  end if;

  -- Place validation (must exist with status = 'approved')
  if p_place_id is not null then
    if not exists (
      select 1
        from public.places p
       where p.id = p_place_id
         and p.status = 'approved'
    ) then
      raise exception 'That place is not available';
    end if;
  end if;

  -- Daily story rate limit: max 20 stories in the last 24 hours
  select count(*)::int
    into v_daily_count
    from public.stories s
   where s.user_id = v_my_id
     and s.created_at >= (now() - interval '24 hours');

  if v_daily_count >= 20 then
    raise exception 'Daily story limit reached';
  end if;

  -- Insert and return story ID
  insert into public.stories (
    user_id,
    media_type,
    media_url,
    thumbnail_url,
    caption,
    place_id,
    status
  ) values (
    v_my_id,
    p_media_type,
    p_media_url,
    p_thumbnail_url,
    v_caption,
    p_place_id,
    'active'
  )
  returning id into v_story_id;

  return v_story_id;
end;
$$;

revoke execute on function public.create_story(text, text, text, text, uuid) from public, anon;
grant execute on function public.create_story(text, text, text, text, uuid) to authenticated;

-- ------------------------------------------------------------------------------
-- 5. RPC: get_story_feed
-- Returns story feed items grouped by author for active, unexpired stories.
-- Ordering: me first (if active stories exist), then users with unseen stories,
-- then the rest, ordered by latest_story_at desc, then user_id asc.
-- ------------------------------------------------------------------------------

drop function if exists public.get_story_feed(int, int);

create or replace function public.get_story_feed(
  p_page_size int default 30,
  p_page_offset int default 0
)
returns table (
  user_id uuid,
  username text,
  display_name text,
  avatar_url text,
  is_verified boolean,
  is_me boolean,
  story_count int,
  unseen_count int,
  has_unseen boolean,
  latest_story_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid;
  v_limit int;
  v_offset int;
begin
  v_my_id := auth.uid();
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  v_limit := least(greatest(coalesce(p_page_size, 30), 1), 50);
  v_offset := greatest(coalesce(p_page_offset, 0), 0);

  return query
  with author_stories as (
    select
      s.user_id as author_id,
      count(*)::int as total_stories,
      count(case when s.user_id <> v_my_id and sv.viewer_id is null then 1 end)::int as unseen_stories,
      max(s.created_at) as max_story_at
    from public.stories s
    left join public.story_views sv
      on sv.story_id = s.id
     and sv.viewer_id = v_my_id
    where s.status = 'active'
      and s.expires_at > now()
      and public.can_view_stories_of(s.user_id)
    group by s.user_id
  )
  select
    pr.id as user_id,
    pr.username,
    pr.display_name,
    pr.avatar_url,
    pr.is_verified,
    (astu.author_id = v_my_id) as is_me,
    astu.total_stories as story_count,
    case
      when astu.author_id = v_my_id then 0
      else astu.unseen_stories
    end as unseen_count,
    case
      when astu.author_id = v_my_id then false
      else (astu.unseen_stories > 0)
    end as has_unseen,
    astu.max_story_at as latest_story_at
  from author_stories astu
  join public.profiles pr
    on pr.id = astu.author_id
  order by
    case
      when astu.author_id = v_my_id then 1
      when astu.unseen_stories > 0 then 2
      else 3
    end asc,
    astu.max_story_at desc,
    pr.id asc
  limit v_limit
  offset v_offset;
end;
$$;

revoke execute on function public.get_story_feed(int, int) from public, anon;
grant execute on function public.get_story_feed(int, int) to authenticated;

-- ------------------------------------------------------------------------------
-- 6. RPC: get_user_stories
-- Returns an author's active, unexpired stories ordered oldest first.
-- Accessible only if can_view_stories_of returns true (otherwise empty result).
-- ------------------------------------------------------------------------------

drop function if exists public.get_user_stories(uuid);

create or replace function public.get_user_stories(
  p_user_id uuid
)
returns table (
  story_id uuid,
  user_id uuid,
  media_type text,
  media_url text,
  thumbnail_url text,
  caption text,
  place_id uuid,
  place_name text,
  created_at timestamptz,
  expires_at timestamptz,
  seen boolean,
  view_count int
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid;
  v_is_me boolean;
begin
  v_my_id := auth.uid();
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  if p_user_id is null or not public.can_view_stories_of(p_user_id) then
    return;
  end if;

  v_is_me := (p_user_id = v_my_id);

  return query
  select
    s.id as story_id,
    s.user_id,
    s.media_type,
    s.media_url,
    s.thumbnail_url,
    s.caption,
    case
      when pl.id is not null then s.place_id
      else null
    end as place_id,
    pl.name as place_name,
    s.created_at,
    s.expires_at,
    case
      when v_is_me then true
      else (sv.viewer_id is not null)
    end as seen,
    case
      when v_is_me then (
        select count(*)::int
          from public.story_views v_views
         where v_views.story_id = s.id
      )
      else null::int
    end as view_count
  from public.stories s
  left join public.places pl
    on pl.id = s.place_id
   and pl.status = 'approved'
  left join public.story_views sv
    on sv.story_id = s.id
   and sv.viewer_id = v_my_id
  where s.user_id = p_user_id
    and s.status = 'active'
    and s.expires_at > now()
  order by s.created_at asc, s.id asc;
end;
$$;

revoke execute on function public.get_user_stories(uuid) from public, anon;
grant execute on function public.get_user_stories(uuid) to authenticated;

-- ------------------------------------------------------------------------------
-- 7. RPC: mark_story_viewed
-- Marks a story as viewed by the signed-in user.
-- No-op if story does not exist, is expired, is removed, belongs to me, or unviewable.
-- ------------------------------------------------------------------------------

drop function if exists public.mark_story_viewed(uuid);

create or replace function public.mark_story_viewed(
  p_story_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid;
  v_author_id uuid;
begin
  v_my_id := auth.uid();
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  if p_story_id is null then
    return;
  end if;

  -- Story must exist, be active, unexpired, and not created by the viewer
  select s.user_id
    into v_author_id
    from public.stories s
   where s.id = p_story_id
     and s.status = 'active'
     and s.expires_at > now()
     and s.user_id <> v_my_id;

  if v_author_id is null then
    return;
  end if;

  -- Viewer must be allowed to view the author's stories
  if not public.can_view_stories_of(v_author_id) then
    return;
  end if;

  -- Record view idempotently
  insert into public.story_views (
    story_id,
    viewer_id,
    viewed_at
  ) values (
    p_story_id,
    v_my_id,
    now()
  )
  on conflict (story_id, viewer_id) do nothing;
end;
$$;

revoke execute on function public.mark_story_viewed(uuid) from public, anon;
grant execute on function public.mark_story_viewed(uuid) to authenticated;

-- ------------------------------------------------------------------------------
-- 8. RPC: get_story_viewers
-- Returns viewers of a story owned by the signed-in user, newest view first.
-- ------------------------------------------------------------------------------

drop function if exists public.get_story_viewers(uuid, int, int);

create or replace function public.get_story_viewers(
  p_story_id uuid,
  p_page_size int default 30,
  p_page_offset int default 0
)
returns table (
  user_id uuid,
  username text,
  display_name text,
  avatar_url text,
  is_verified boolean,
  viewed_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid;
  v_limit int;
  v_offset int;
begin
  v_my_id := auth.uid();
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  -- Only the story author can see who viewed
  if p_story_id is null or not exists (
    select 1
      from public.stories s
     where s.id = p_story_id
       and s.user_id = v_my_id
  ) then
    raise exception 'Only the author can see who viewed';
  end if;

  v_limit := least(greatest(coalesce(p_page_size, 30), 1), 50);
  v_offset := greatest(coalesce(p_page_offset, 0), 0);

  return query
  select
    pr.id as user_id,
    pr.username,
    pr.display_name,
    pr.avatar_url,
    pr.is_verified,
    sv.viewed_at
  from public.story_views sv
  join public.profiles pr
    on pr.id = sv.viewer_id
  where sv.story_id = p_story_id
  order by sv.viewed_at desc, pr.id asc
  limit v_limit
  offset v_offset;
end;
$$;

revoke execute on function public.get_story_viewers(uuid, int, int) from public, anon;
grant execute on function public.get_story_viewers(uuid, int, int) to authenticated;

-- ------------------------------------------------------------------------------
-- 9. RPC: delete_my_story
-- Soft-deletes a story owned by the signed-in user (status = 'removed').
-- ------------------------------------------------------------------------------

drop function if exists public.delete_my_story(uuid);

create or replace function public.delete_my_story(
  p_story_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid;
begin
  v_my_id := auth.uid();
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  if p_story_id is null then
    raise exception 'Story not found';
  end if;

  update public.stories s
     set status = 'removed'
   where s.id = p_story_id
     and s.user_id = v_my_id
     and s.status = 'active';

  if not found then
    raise exception 'Story not found';
  end if;
end;
$$;

revoke execute on function public.delete_my_story(uuid) from public, anon;
grant execute on function public.delete_my_story(uuid) to authenticated;

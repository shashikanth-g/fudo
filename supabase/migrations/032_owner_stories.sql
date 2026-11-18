-- ==============================================================================
-- Migration: 032_owner_stories.sql
-- Description: Owner Stories (Public Place Stories):
--              1. Adds audience ('followers', 'public') and label ('special', 'fresh', 'offer', 'notice')
--                 to public.stories with check constraints and partial index.
--              2. Private helper: public.story_is_visible(p_author_id, p_audience)
--                 (decides visibility per story: author, unblocked, public, or followed).
--              3. Recreates get_user_stories and mark_story_viewed for per-story visibility
--                 and exposes audience and label in get_user_stories.
--              4. RPCs: create_owner_story (verified owners, own approved places, label required,
--                 max 10 public/day, max 20 total/day), get_nearby_owner_stories (spatial search
--                 with active public stories), get_places_story_status (batch place story status).
-- Order of execution: 32 of 32
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Schema Extensions: public.stories (Columns, Constraints, Index)
-- ------------------------------------------------------------------------------

-- Add audience and label columns
alter table public.stories
  add column if not exists audience text not null default 'followers';

alter table public.stories
  add column if not exists label text;

-- Add check constraint for audience ('followers' or 'public')
alter table public.stories drop constraint if exists stories_audience_check;
alter table public.stories add constraint stories_audience_check check (
  audience in ('followers', 'public')
);

-- Add check constraint for label (nullable, or one of the 4 allowed categories)
alter table public.stories drop constraint if exists stories_label_check;
alter table public.stories add constraint stories_label_check check (
  label is null or label in ('special', 'fresh', 'offer', 'notice')
);

-- Note: We intentionally do NOT add a check constraint requiring place_id or label
-- for public stories so that deleting a place can safely set place_id to null.
-- All place_id and label requirements are enforced within the functions.

-- Partial index for active public stories by place
create index if not exists idx_stories_public_place_created
  on public.stories (place_id, created_at desc)
  where audience = 'public' and status = 'active';

-- ------------------------------------------------------------------------------
-- 2. PRIVATE HELPER: story_is_visible(p_author_id, p_audience)
-- Determines if a specific story is visible to the signed-in caller.
-- Evaluates: author -> unblocked -> public -> followed author.
-- Accessible exclusively by SECURITY DEFINER functions (revoked from public, anon, authenticated).
-- ------------------------------------------------------------------------------

drop function if exists public.story_is_visible(uuid, text);

create or replace function public.story_is_visible(
  p_author_id uuid,
  p_audience text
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

  -- 1. My own stories are always visible to me
  if p_author_id = v_my_id then
    return true;
  end if;

  -- 2. Block check: bidirectional block hides all stories immediately
  if public.is_blocked_between(v_my_id, p_author_id) then
    return false;
  end if;

  -- 3. Public stories are visible to everyone who is not blocked
  if p_audience = 'public' then
    return true;
  end if;

  -- 4. Followers-only stories require following the author
  return exists (
    select 1
      from public.follows f
     where f.follower_id = v_my_id
       and f.following_id = p_author_id
  );
end;
$$;

revoke execute on function public.story_is_visible(uuid, text) from public, anon, authenticated;

-- ------------------------------------------------------------------------------
-- 3. RECREATE: get_user_stories(p_user_id)
-- Recreates get_user_stories with per-story visibility via public.story_is_visible,
-- returning existing columns plus audience text and label text as the last 2 columns.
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
  view_count int,
  audience text,
  label text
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

  if p_user_id is null then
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
    end as view_count,
    s.audience,
    s.label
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
    and public.story_is_visible(s.user_id, s.audience)
  order by s.created_at asc, s.id asc;
end;
$$;

revoke execute on function public.get_user_stories(uuid) from public, anon;
grant execute on function public.get_user_stories(uuid) to authenticated;

-- ------------------------------------------------------------------------------
-- 4. RECREATE: mark_story_viewed(p_story_id)
-- Recreates mark_story_viewed with per-story visibility check via public.story_is_visible.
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
  v_audience text;
begin
  v_my_id := auth.uid();
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  if p_story_id is null then
    return;
  end if;

  -- Story must exist, be active, unexpired, and not created by the viewer
  select s.user_id, s.audience
    into v_author_id, v_audience
    from public.stories s
   where s.id = p_story_id
     and s.status = 'active'
     and s.expires_at > now()
     and s.user_id <> v_my_id;

  if v_author_id is null then
    return;
  end if;

  -- Viewer must be allowed to view this specific story
  if not public.story_is_visible(v_author_id, v_audience) then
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
-- 5. RPC: create_owner_story
-- Creates a public owner story for an approved place owned by the caller.
-- ------------------------------------------------------------------------------

drop function if exists public.create_owner_story(text, text, text, text, uuid, text);

create or replace function public.create_owner_story(
  p_media_type text,
  p_media_url text,
  p_thumbnail_url text default null,
  p_caption text default null,
  p_place_id uuid default null,
  p_label text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid;
  v_place_owner_id uuid;
  v_place_status text;
  v_expected_path text;
  v_caption text;
  v_owner_daily_count int;
  v_total_daily_count int;
  v_story_id uuid;
begin
  v_my_id := auth.uid();
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  -- 1. Caller role validation (verified owner required)
  if not exists (
    select 1
      from public.profiles pr
     where pr.id = v_my_id
       and pr.account_type = 'owner'
       and pr.is_verified = true
  ) then
    raise exception 'Only verified owners can post public stories';
  end if;

  -- 2. Place validation
  if p_place_id is null then
    raise exception 'Choose one of your places';
  end if;

  select pl.owner_id, pl.status
    into v_place_owner_id, v_place_status
    from public.places pl
   where pl.id = p_place_id;

  if v_place_status is null or v_place_status <> 'approved' then
    raise exception 'That place is not available';
  end if;

  if v_place_owner_id is null or v_place_owner_id <> v_my_id then
    raise exception 'You can only post for your own places';
  end if;

  -- 3. Label validation ('special', 'fresh', 'offer', 'notice')
  if p_label is null or p_label not in ('special', 'fresh', 'offer', 'notice') then
    raise exception 'Choose a label';
  end if;

  -- 4. Media type validation
  if p_media_type is null or p_media_type not in ('photo', 'video') then
    raise exception 'Invalid story type';
  end if;

  -- 5. Media & thumbnail relationship validation
  if (p_media_type = 'video' and p_thumbnail_url is null)
     or (p_media_type = 'photo' and p_thumbnail_url is not null) then
    raise exception 'Invalid story media';
  end if;

  -- 6. Storage URL validation (must be uploaded under user's storage folder)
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

  -- 7. Caption normalization & length check
  v_caption := btrim(p_caption);
  if v_caption = '' then
    v_caption := null;
  end if;

  if v_caption is not null and char_length(v_caption) > 150 then
    raise exception 'Caption is too long';
  end if;

  -- 8. Owner public story daily rate limit: max 10 in the last 24 hours
  select count(*)::int
    into v_owner_daily_count
    from public.stories s
   where s.user_id = v_my_id
     and s.audience = 'public'
     and s.created_at >= (now() - interval '24 hours');

  if v_owner_daily_count >= 10 then
    raise exception 'Daily owner story limit reached';
  end if;

  -- 9. Total daily story rate limit: max 20 in the last 24 hours
  select count(*)::int
    into v_total_daily_count
    from public.stories s
   where s.user_id = v_my_id
     and s.created_at >= (now() - interval '24 hours');

  if v_total_daily_count >= 20 then
    raise exception 'Daily story limit reached';
  end if;

  -- 10. Insert and return story ID
  insert into public.stories (
    user_id,
    media_type,
    media_url,
    thumbnail_url,
    caption,
    place_id,
    audience,
    label,
    status
  ) values (
    v_my_id,
    p_media_type,
    p_media_url,
    p_thumbnail_url,
    v_caption,
    p_place_id,
    'public',
    p_label,
    'active'
  )
  returning id into v_story_id;

  return v_story_id;
end;
$$;

revoke execute on function public.create_owner_story(text, text, text, text, uuid, text) from public, anon;
grant execute on function public.create_owner_story(text, text, text, text, uuid, text) to authenticated;

-- ------------------------------------------------------------------------------
-- 6. RPC: get_nearby_owner_stories
-- Returns approved places within radius having at least one active, unexpired
-- public owner story whose author is not blocked with the caller.
-- ------------------------------------------------------------------------------

drop function if exists public.get_nearby_owner_stories(double precision, double precision, int, int);

create or replace function public.get_nearby_owner_stories(
  p_lat double precision,
  p_lng double precision,
  p_radius_m int default 10000,
  p_page_size int default 20
)
returns table (
  place_id uuid,
  place_name text,
  place_cover_url text,
  place_type text,
  owner_id uuid,
  owner_display_name text,
  story_count int,
  unseen_count int,
  has_unseen boolean,
  latest_story_at timestamptz,
  latest_label text,
  distance_m double precision
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid;
  v_point public.geography;
  v_radius int;
  v_limit int;
begin
  v_my_id := auth.uid();
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  if p_lat is null or p_lng is null then
    raise exception 'Location required';
  end if;

  v_point := public.ST_SetSRID(public.ST_MakePoint(p_lng, p_lat), 4326)::public.geography;
  v_radius := least(greatest(coalesce(p_radius_m, 10000), 1), 50000);
  v_limit := least(greatest(coalesce(p_page_size, 20), 1), 30);

  return query
  with visible_place_stories as (
    select
      s.id as story_id,
      s.place_id,
      s.user_id,
      s.label,
      s.created_at,
      row_number() over (partition by s.place_id order by s.created_at desc, s.id desc) as rn,
      case
        when s.user_id <> v_my_id and sv.viewer_id is null then 1
        else 0
      end as is_unseen
    from public.stories s
    join public.places pl
      on pl.id = s.place_id
     and pl.status = 'approved'
    left join public.story_views sv
      on sv.story_id = s.id
     and sv.viewer_id = v_my_id
    where s.audience = 'public'
      and s.status = 'active'
      and s.expires_at > now()
      and s.place_id is not null
      and public.ST_DWithin(pl.location, v_point, v_radius)
      and public.story_is_visible(s.user_id, 'public')
  ),
  aggregated_places as (
    select
      vps.place_id,
      count(*)::int as total_stories,
      sum(vps.is_unseen)::int as total_unseen,
      max(vps.created_at) as max_story_at,
      max(case when vps.rn = 1 then vps.label end) as top_label,
      max(case when vps.rn = 1 then vps.user_id end) as top_user_id
    from visible_place_stories vps
    group by vps.place_id
  )
  select
    pl.id as place_id,
    pl.name as place_name,
    pl.cover_url as place_cover_url,
    pl.place_type,
    coalesce(pl.owner_id, ag.top_user_id) as owner_id,
    pr.display_name as owner_display_name,
    ag.total_stories as story_count,
    ag.total_unseen as unseen_count,
    (ag.total_unseen > 0) as has_unseen,
    ag.max_story_at as latest_story_at,
    ag.top_label as latest_label,
    public.ST_Distance(pl.location, v_point)::double precision as distance_m
  from aggregated_places ag
  join public.places pl
    on pl.id = ag.place_id
   and pl.status = 'approved'
  left join public.profiles pr
    on pr.id = coalesce(pl.owner_id, ag.top_user_id)
  order by
    (ag.total_unseen > 0) desc,
    ag.max_story_at desc,
    pl.id asc
  limit v_limit;
end;
$$;

revoke execute on function public.get_nearby_owner_stories(double precision, double precision, int, int) from public, anon;
grant execute on function public.get_nearby_owner_stories(double precision, double precision, int, int) to authenticated;

-- ------------------------------------------------------------------------------
-- 7. RPC: get_places_story_status
-- Returns story indicator status for up to 50 places in batch.
-- ------------------------------------------------------------------------------

drop function if exists public.get_places_story_status(uuid[]);

create or replace function public.get_places_story_status(
  p_place_ids uuid[]
)
returns table (
  place_id uuid,
  owner_id uuid,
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
begin
  v_my_id := auth.uid();
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  if p_place_ids is null or coalesce(array_length(p_place_ids, 1), 0) = 0 then
    return;
  end if;

  return query
  with target_places as (
    select distinct elem.p_id
      from unnest(p_place_ids[1:50]) as elem(p_id)
     where elem.p_id is not null
  ),
  visible_place_stories as (
    select
      s.id as story_id,
      s.place_id,
      s.user_id,
      s.created_at,
      row_number() over (partition by s.place_id order by s.created_at desc, s.id desc) as rn,
      case
        when s.user_id <> v_my_id and sv.viewer_id is null then 1
        else 0
      end as is_unseen
    from public.stories s
    join target_places tp
      on tp.p_id = s.place_id
    join public.places pl
      on pl.id = s.place_id
     and pl.status = 'approved'
    left join public.story_views sv
      on sv.story_id = s.id
     and sv.viewer_id = v_my_id
    where s.audience = 'public'
      and s.status = 'active'
      and s.expires_at > now()
      and public.story_is_visible(s.user_id, 'public')
  ),
  aggregated_places as (
    select
      vps.place_id,
      count(*)::int as total_stories,
      sum(vps.is_unseen)::int as total_unseen,
      max(vps.created_at) as max_story_at,
      max(case when vps.rn = 1 then vps.user_id end) as top_user_id
    from visible_place_stories vps
    group by vps.place_id
  )
  select
    pl.id as place_id,
    coalesce(pl.owner_id, ag.top_user_id) as owner_id,
    ag.total_stories as story_count,
    ag.total_unseen as unseen_count,
    (ag.total_unseen > 0) as has_unseen,
    ag.max_story_at as latest_story_at
  from aggregated_places ag
  join public.places pl
    on pl.id = ag.place_id
   and pl.status = 'approved'
  order by
    (ag.total_unseen > 0) desc,
    ag.max_story_at desc,
    pl.id asc;
end;
$$;

revoke execute on function public.get_places_story_status(uuid[]) from public, anon;
grant execute on function public.get_places_story_status(uuid[]) to authenticated;

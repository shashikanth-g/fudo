-- ==============================================================================
-- Migration: 020_posts.sql
-- Description: Community posts (photos & videos) for food places:
--              1. Storage bucket 'post-media' (25 MB limit, jpeg/png/webp/mp4/quicktime)
--                 with authenticated user-folder insert and delete storage policies
--              2. Table public.posts (photos 1-5, videos 1 + thumbnail) with RLS enabled
--              3. Indexes on created_at (status=active), (place_id, created_at),
--                 (user_id, created_at), and trigram GIN on lower(dish_name)
--              4. RLS policies (select, insert, update, delete) and least-privilege grants
--              5. Validation, normalization and safety triggers (security invoker, search_path = ''):
--                 - normalize_post_trigger: trims caption & dish_name (stores null for empty)
--                 - protect_post_columns_trigger: restricts non-admin updates to caption & dish_name
--                 - check_post_place_trigger: place must exist and be 'approved'
--                 - limit_posts_per_day_trigger: max 10 posts per 24 hours per user
--                 - validate_post_media_trigger: Fudo storage URL validation, video thumbnail requirement
--                 - set_posts_updated_at: updates updated_at timestamp
-- Order of execution: 20
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Storage Bucket: 'post-media' & Storage Policies
-- Public bucket for user-uploaded post photos and videos (25 MB limit).
-- Allowed MIME types: image/jpeg, image/png, image/webp, video/mp4, video/quicktime.
-- ------------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'post-media',
  'post-media',
  true,
  26214400,
  array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Storage Policy: post_media_insert_own
-- Authenticated users can insert media into their own folder (<auth.uid()>/filename).
drop policy if exists "post_media_insert_own" on storage.objects;
create policy "post_media_insert_own"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'post-media'
  and (storage.foldername(name))[1] = auth.uid()::text
);

-- Storage Policy: post_media_delete_own
-- Authenticated users can delete media in their own folder (<auth.uid()>/filename).
drop policy if exists "post_media_delete_own" on storage.objects;
create policy "post_media_delete_own"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'post-media'
  and (storage.foldername(name))[1] = auth.uid()::text
);

-- ------------------------------------------------------------------------------
-- 2. Table: public.posts
-- ------------------------------------------------------------------------------
create table if not exists public.posts (
  id uuid default gen_random_uuid() primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  place_id uuid not null references public.places(id) on delete cascade,
  media_type text not null check (media_type in ('photo', 'video')),
  media_urls text[] not null,
  thumbnail_url text,
  caption text check (caption is null or char_length(caption) <= 300),
  dish_name text check (dish_name is null or char_length(dish_name) <= 60),
  like_count int not null default 0,
  comment_count int not null default 0,
  status text not null default 'active' check (status in ('active', 'hidden', 'removed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_post_media_counts check (
    (media_type = 'photo' and cardinality(media_urls) between 1 and 5)
    or (media_type = 'video' and cardinality(media_urls) = 1)
  )
);

-- Enable Row Level Security
alter table public.posts enable row level security;

-- Updated_at trigger
drop trigger if exists set_posts_updated_at on public.posts;
create trigger set_posts_updated_at
  before update on public.posts
  for each row execute function public.set_updated_at();

-- Indexes
create index if not exists idx_posts_active_created
  on public.posts (created_at desc)
  where status = 'active';

create index if not exists idx_posts_place_created
  on public.posts (place_id, created_at desc);

create index if not exists idx_posts_user_created
  on public.posts (user_id, created_at desc);

create index if not exists idx_posts_dish_name_trgm
  on public.posts using gin (lower(dish_name) gin_trgm_ops);

-- ------------------------------------------------------------------------------
-- 3. RLS Policies & Grants
-- ------------------------------------------------------------------------------
drop policy if exists "posts_select" on public.posts;
create policy "posts_select"
  on public.posts
  for select
  using (
    status = 'active'
    or user_id = auth.uid()
    or public.is_admin()
  );

drop policy if exists "posts_insert_own" on public.posts;
create policy "posts_insert_own"
  on public.posts
  for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and status = 'active'
  );

drop policy if exists "posts_update_own" on public.posts;
create policy "posts_update_own"
  on public.posts
  for update
  to authenticated
  using (
    user_id = auth.uid()
    or public.is_admin()
  )
  with check (
    user_id = auth.uid()
    or public.is_admin()
  );

drop policy if exists "posts_delete_own" on public.posts;
create policy "posts_delete_own"
  on public.posts
  for delete
  to authenticated
  using (
    user_id = auth.uid()
    or public.is_admin()
  );

-- Least-Privilege Grants
revoke all on table public.posts from anon, authenticated;
grant select on table public.posts to anon, authenticated;
grant insert, update, delete on table public.posts to authenticated;

-- ------------------------------------------------------------------------------
-- 4. Normalization Trigger: normalize_post()
-- Trims caption and dish_name, storing null for empty values.
-- ------------------------------------------------------------------------------
drop trigger if exists normalize_post_trigger on public.posts;
drop function if exists public.normalize_post();

create or replace function public.normalize_post()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  -- Bypass for SQL Editor, Dashboard operations, service_role, and admins
  if coalesce(auth.role(), '') in ('', 'service_role') or public.is_admin() then
    return new;
  end if;

  -- Skip nested triggers
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  if tg_op = 'INSERT' or new.caption is distinct from old.caption then
    new.caption := nullif(btrim(new.caption), '');
  end if;

  if tg_op = 'INSERT' or new.dish_name is distinct from old.dish_name then
    new.dish_name := nullif(btrim(new.dish_name), '');
  end if;

  if tg_op = 'INSERT' or new.thumbnail_url is distinct from old.thumbnail_url then
    new.thumbnail_url := nullif(btrim(new.thumbnail_url), '');
  end if;

  return new;
end;
$$;

create trigger normalize_post_trigger
  before insert or update on public.posts
  for each row
  execute function public.normalize_post();

-- ------------------------------------------------------------------------------
-- 5. Immutability Trigger: protect_post_columns()
-- Non-admins cannot change id, user_id, place_id, media_type, media_urls,
-- thumbnail_url, like_count, comment_count, status, or created_at.
-- Only caption and dish_name can be edited by the user.
-- ------------------------------------------------------------------------------
drop trigger if exists protect_post_columns_trigger on public.posts;
drop function if exists public.protect_post_columns();

create or replace function public.protect_post_columns()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  -- Bypass for SQL Editor, Dashboard operations, service_role, and admins
  if coalesce(auth.role(), '') in ('', 'service_role') or public.is_admin() then
    return new;
  end if;

  -- Skip nested triggers
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  if new.id is distinct from old.id
     or new.user_id is distinct from old.user_id
     or new.place_id is distinct from old.place_id
     or new.media_type is distinct from old.media_type
     or new.media_urls is distinct from old.media_urls
     or new.thumbnail_url is distinct from old.thumbnail_url
     or new.like_count is distinct from old.like_count
     or new.comment_count is distinct from old.comment_count
     or new.status is distinct from old.status
     or new.created_at is distinct from old.created_at then
    raise exception 'Post fields cannot be changed';
  end if;

  return new;
end;
$$;

create trigger protect_post_columns_trigger
  before update on public.posts
  for each row
  execute function public.protect_post_columns();

-- ------------------------------------------------------------------------------
-- 6. Place Validation Trigger: check_post_place()
-- Enforces that posts can only be created for approved places.
-- ------------------------------------------------------------------------------
drop trigger if exists check_post_place_trigger on public.posts;
drop function if exists public.check_post_place();

create or replace function public.check_post_place()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_place_status text;
begin
  -- Bypass for SQL Editor, Dashboard operations, service_role, and admins
  if coalesce(auth.role(), '') in ('', 'service_role') or public.is_admin() then
    return new;
  end if;

  -- Skip nested triggers
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  select status
  into v_place_status
  from public.places
  where id = new.place_id;

  if v_place_status is null or v_place_status <> 'approved' then
    raise exception 'You can only post about approved places';
  end if;

  return new;
end;
$$;

create trigger check_post_place_trigger
  before insert on public.posts
  for each row
  execute function public.check_post_place();

-- ------------------------------------------------------------------------------
-- 7. Rate Limit Trigger: limit_posts_per_day()
-- Prevents abuse by limiting each user to at most 10 posts per 24-hour window.
-- ------------------------------------------------------------------------------
drop trigger if exists limit_posts_per_day_trigger on public.posts;
drop function if exists public.limit_posts_per_day();

create or replace function public.limit_posts_per_day()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_count int;
begin
  -- Bypass for SQL Editor, Dashboard operations, service_role, and admins
  if coalesce(auth.role(), '') in ('', 'service_role') or public.is_admin() then
    return new;
  end if;

  -- Skip nested triggers
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  select count(*)
  into v_count
  from public.posts
  where user_id = new.user_id
    and created_at >= (now() - interval '24 hours');

  if v_count >= 10 then
    raise exception 'Daily post limit reached';
  end if;

  return new;
end;
$$;

create trigger limit_posts_per_day_trigger
  before insert on public.posts
  for each row
  execute function public.limit_posts_per_day();

-- ------------------------------------------------------------------------------
-- 8. Media Validation Trigger: validate_post_media()
-- Validates:
-- - Photo posts must have no thumbnail_url
-- - Video posts must have a thumbnail_url
-- - All media_urls and thumbnail_url must belong to the user's folder in 'post-media' bucket
-- ------------------------------------------------------------------------------
drop trigger if exists validate_post_media_trigger on public.posts;
drop function if exists public.validate_post_media();

create or replace function public.validate_post_media()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_url text;
  v_expected_path text;
begin
  -- Bypass for SQL Editor, Dashboard operations, service_role, and admins
  if coalesce(auth.role(), '') in ('', 'service_role') or public.is_admin() then
    return new;
  end if;

  -- Skip nested triggers
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  -- Only validate fields being set or changed
  if tg_op = 'INSERT'
     or new.media_type is distinct from old.media_type
     or new.media_urls is distinct from old.media_urls
     or new.thumbnail_url is distinct from old.thumbnail_url
     or new.user_id is distinct from old.user_id then

    if new.media_type = 'photo' and new.thumbnail_url is not null then
      raise exception 'Photo posts cannot have a thumbnail';
    end if;

    if new.media_type = 'video' and new.thumbnail_url is null then
      raise exception 'Video posts require a thumbnail';
    end if;

    v_expected_path := '/storage/v1/object/public/post-media/' || new.user_id::text || '/';

    if new.media_urls is null or cardinality(new.media_urls) = 0 then
      raise exception 'Post media must be uploaded through Fudo';
    end if;

    foreach v_url in array new.media_urls
    loop
      if v_url is null
         or not (v_url like 'https://%')
         or position(v_expected_path in v_url) = 0 then
        raise exception 'Post media must be uploaded through Fudo';
      end if;
    end loop;

    if new.thumbnail_url is not null then
      if not (new.thumbnail_url like 'https://%')
         or position(v_expected_path in new.thumbnail_url) = 0 then
        raise exception 'Post media must be uploaded through Fudo';
      end if;
    end if;
  end if;

  return new;
end;
$$;

create trigger validate_post_media_trigger
  before insert or update on public.posts
  for each row
  execute function public.validate_post_media();


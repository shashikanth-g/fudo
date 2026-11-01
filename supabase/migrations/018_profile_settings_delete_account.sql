-- ==============================================================================
-- Migration: 018_profile_settings_delete_account.sql
-- Description: Profile settings, avatar storage, text normalization & account deletion:
--              1. Storage bucket 'avatars' (public, 2 MB limit, jpeg/png/webp) + user folder policies
--              2. Avatar validation trigger on public.profiles (Fudo avatar storage URLs only)
--              3. Profile text normalization trigger on public.profiles (trims text, lowercase username, null empty bio)
--              4. Account deletion RPC delete_my_account() with cascading cleanups & audit logging
-- Order of execution: 18
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. AVATAR STORAGE: Bucket 'avatars' & Policies
-- ------------------------------------------------------------------------------

-- Insert or update the public 'avatars' bucket with 2 MB limit and allowed image MIME types
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Storage Policy: avatars_insert_own
-- Authenticated users can insert avatars into their own folder (<auth.uid()>/filename).
drop policy if exists "avatars_insert_own" on storage.objects;
create policy "avatars_insert_own"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
);

-- Storage Policy: avatars_delete_own
-- Authenticated users can delete avatar files in their own folder (<auth.uid()>/filename).
drop policy if exists "avatars_delete_own" on storage.objects;
create policy "avatars_delete_own"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
);

-- ------------------------------------------------------------------------------
-- 2. AVATAR VALIDATION: validate_profile_avatar()
-- Enforces that public.profiles.avatar_url is null or points to an authenticated
-- upload within the user's dedicated folder in the 'avatars' bucket.
-- ------------------------------------------------------------------------------
drop trigger if exists validate_profile_avatar_trigger on public.profiles;
drop function if exists public.validate_profile_avatar();

create or replace function public.validate_profile_avatar()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_expected_path text;
begin
  -- Bypass validation for direct SQL Editor, Dashboard operations, service_role, and admins
  if coalesce(auth.role(), '') in ('', 'service_role') or public.is_admin() then
    return new;
  end if;

  if new.avatar_url is not null then
    v_expected_path := '/storage/v1/object/public/avatars/' || auth.uid()::text || '/';
    if not (new.avatar_url like 'https://%') or position(v_expected_path in new.avatar_url) = 0 then
      raise exception 'Profile photos must be uploaded through Fudo';
    end if;
  end if;

  return new;
end;
$$;

create trigger validate_profile_avatar_trigger
  before insert or update on public.profiles
  for each row
  execute function public.validate_profile_avatar();

-- ------------------------------------------------------------------------------
-- 3. PROFILE TEXT NORMALIZATION: normalize_profile()
-- Normalizes text fields on public.profiles before insert or update:
-- - lowercases username
-- - trims display_name
-- - trims bio and converts empty string to null
-- ------------------------------------------------------------------------------
drop trigger if exists normalize_profile_trigger on public.profiles;
drop function if exists public.normalize_profile();

create or replace function public.normalize_profile()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.username is not null then
    new.username := lower(btrim(new.username));
  end if;

  if new.display_name is not null then
    new.display_name := btrim(new.display_name);
  end if;

  if new.bio is not null then
    new.bio := nullif(btrim(new.bio), '');
  end if;

  return new;
end;
$$;

create trigger normalize_profile_trigger
  before insert or update on public.profiles
  for each row
  execute function public.normalize_profile();

-- ------------------------------------------------------------------------------
-- 4. DELETE ACCOUNT: delete_my_account(p_confirm text)
--
-- FOREIGN KEY CASCADE & RETENTION BEHAVIOR (Analysis based on 001_tables.sql & 017):
-- When a user row is deleted from auth.users:
--
-- 1. public.profiles:
--    id references auth.users(id) ON DELETE CASCADE.
--    -> The profile record is immediately deleted by Postgres foreign key cascade.
--
-- 2. public.places (owner_id & created_by):
--    owner_id references public.profiles(id) ON DELETE SET NULL.
--    created_by references public.profiles(id) ON DELETE SET NULL.
--    -> The food places remain permanently in the directory to preserve
--       community-contributed knowledge, ratings, and location data.
--       The owner_id and created_by fields are set to NULL.
--
-- 3. public.reviews:
--    user_id references public.profiles(id) ON DELETE CASCADE.
--    -> All reviews written by the deleted user are deleted.
--       Trigger update_place_rating_trigger (AFTER DELETE ON reviews)
--       automatically runs and re-aggregates rating_avg and rating_count for affected places.
--
-- 4. public.review_replies:
--    review_id references public.reviews(id) ON DELETE CASCADE.
--    place_owner_id references public.profiles(id) ON DELETE CASCADE.
--    -> If the deleted user was a place owner, their replies are deleted.
--       If customer reviews are cascade-deleted, any replies to them also cascade-delete.
--
-- 5. public.favourites:
--    user_id references public.profiles(id) ON DELETE CASCADE.
--    -> All saved place bookmarks (want_to_visit, visited) are deleted.
--
-- 6. public.follows:
--    follower_id references public.profiles(id) ON DELETE CASCADE.
--    following_id references public.profiles(id) ON DELETE CASCADE.
--    -> All follow relationships (where the user is either the follower or followed) are deleted.
--
-- 7. public.place_claims:
--    user_id references public.profiles(id) ON DELETE CASCADE.
--    -> All ownership claim records submitted by the user are deleted.
--
-- 8. public.place_suggestions:
--    user_id references public.profiles(id) ON DELETE CASCADE (added in migration 017).
--    -> All place suggestion entries submitted by the user are deleted.
--
-- STORAGE NOTE:
-- User media files uploaded to Supabase Storage buckets ('avatars', 'review-media',
-- 'place-media') reside outside the relational tables and are NOT automatically
-- deleted by database foreign key cascades. These files remain as orphans in the user's
-- folder (<user_id>/*) and require an asynchronous background cleanup job or webhook.
-- ------------------------------------------------------------------------------
drop function if exists public.delete_my_account(text);

create or replace function public.delete_my_account(p_confirm text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
begin
  -- First statement: check authentication
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  -- Validate confirmation string
  if p_confirm is distinct from 'DELETE' then
    raise exception 'Type DELETE to confirm';
  end if;

  -- Prevent admin accounts from deletion via mobile app
  if public.is_admin() then
    raise exception 'Admin accounts cannot be deleted from the app';
  end if;

  -- Audit log in public.admin_actions without personal data (admin_id set to user id as column is not null)
  insert into public.admin_actions (
    admin_id,
    action,
    target_type,
    target_id,
    note
  ) values (
    v_uid,
    'account_deleted',
    'user',
    v_uid,
    null
  );

  -- Delete user from auth.users (triggers cascading deletion of profiles and dependent tables)
  delete from auth.users
  where id = v_uid;
end;
$$;

revoke execute on function public.delete_my_account(text) from public, anon;
grant execute on function public.delete_my_account(text) to authenticated;

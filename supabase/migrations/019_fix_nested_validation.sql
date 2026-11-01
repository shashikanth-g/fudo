-- ==============================================================================
-- Migration: 019_fix_nested_validation.sql
-- Description: Fixes nested trigger failures during cascades, rating recalculations,
--              and follow count updates:
--              1. validate_place_cover() - skip nested triggers & validate only if cover_url changed
--              2. validate_profile_avatar() - skip nested triggers & validate only if avatar_url changed
--              3. validate_place_timings() - skip nested triggers & validate only if timings changed
--              4. validate_place_edit() - skip nested triggers & validate only if name/desc/addr/type changed
--              5. Audited triggers: protect_account_type(), normalize_profile(),
--                 validate_review_media(), normalize_review(), prevent_review_key_changes(),
--                 require_owner_account(), limit_place_submissions()
-- Order of execution: 19
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. validate_place_cover() on public.places
-- Fixes account deletion cascading to reviews -> update_place_rating() -> places update,
-- and cascade on delete set null for places.owner_id / created_by.
-- ------------------------------------------------------------------------------
drop trigger if exists validate_place_cover_trigger on public.places;
drop function if exists public.validate_place_cover();

create or replace function public.validate_place_cover()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_expected_path text;
begin
  -- Skip check for SQL Editor, Dashboard operations, service_role, and admins
  if coalesce(auth.role(), '') in ('', 'service_role') or public.is_admin() then
    return new;
  end if;

  -- Skip nested triggers (system updates, cascades, counter updates)
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  -- Only validate cover_url when inserting or when cover_url changed
  if tg_op = 'INSERT' or new.cover_url is distinct from old.cover_url then
    new.cover_url := nullif(btrim(new.cover_url), '');

    if new.cover_url is not null then
      v_expected_path := '/storage/v1/object/public/place-media/' || (auth.uid())::text || '/';

      if auth.uid() is null
         or not (new.cover_url like 'https://%')
         or position(v_expected_path in new.cover_url) = 0 then
        raise exception 'Place photos must be uploaded through Fudo';
      end if;
    end if;
  end if;

  return new;
end;
$$;

create trigger validate_place_cover_trigger
  before insert or update on public.places
  for each row
  execute function public.validate_place_cover();

-- ------------------------------------------------------------------------------
-- 2. validate_profile_avatar() on public.profiles
-- Fixes update_follow_counts updating another user's profile where auth.uid()
-- is the follower, not the avatar photo owner.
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

  -- Skip nested triggers (system updates, cascades, counter updates)
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  -- Only validate avatar_url when inserting or when avatar_url changed
  if tg_op = 'INSERT' or new.avatar_url is distinct from old.avatar_url then
    if new.avatar_url is not null then
      v_expected_path := '/storage/v1/object/public/avatars/' || auth.uid()::text || '/';
      if not (new.avatar_url like 'https://%') or position(v_expected_path in new.avatar_url) = 0 then
        raise exception 'Profile photos must be uploaded through Fudo';
      end if;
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
-- 3. validate_place_timings() on public.places
-- Skips nested triggers and validates only when timings jsonb changes.
-- ------------------------------------------------------------------------------
drop trigger if exists validate_place_timings_trigger on public.places;
drop function if exists public.validate_place_timings();

create or replace function public.validate_place_timings()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  -- Skip check for SQL Editor, Dashboard operations, service_role, and admins
  if coalesce(auth.role(), '') in ('', 'service_role') or public.is_admin() then
    return new;
  end if;

  -- Skip nested triggers (system updates, cascades, counter updates)
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  -- Only validate timings when inserting or when timings changed
  if tg_op = 'INSERT' or new.timings is distinct from old.timings then
    if not public.is_valid_timings(new.timings) then
      raise exception 'Invalid opening hours';
    end if;
  end if;

  return new;
end;
$$;

create trigger validate_place_timings_trigger
  before insert or update on public.places
  for each row
  execute function public.validate_place_timings();

-- ------------------------------------------------------------------------------
-- 4. validate_place_edit() on public.places
-- Skips nested triggers and validates name, description, address, and place_type
-- only when inserting or when the respective column changed.
-- ------------------------------------------------------------------------------
drop trigger if exists validate_place_edit_trigger on public.places;
drop function if exists public.validate_place_edit();

create or replace function public.validate_place_edit()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  -- Skip check for SQL Editor, Dashboard operations, service_role, and admins
  if coalesce(auth.role(), '') in ('', 'service_role') or public.is_admin() then
    return new;
  end if;

  -- Skip nested triggers (system updates, cascades, counter updates)
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  -- Name validation (2 - 80 characters after trim)
  if tg_op = 'INSERT' or new.name is distinct from old.name then
    if new.name is not null then
      new.name := btrim(new.name);
    end if;

    if new.name is null or char_length(new.name) < 2 or char_length(new.name) > 80 then
      raise exception 'Place name must be between 2 and 80 characters';
    end if;
  end if;

  -- Description validation (at most 300 characters)
  if tg_op = 'INSERT' or new.description is distinct from old.description then
    if new.description is not null and char_length(new.description) > 300 then
      raise exception 'Description cannot exceed 300 characters';
    end if;
  end if;

  -- Address validation (at most 200 characters)
  if tg_op = 'INSERT' or new.address is distinct from old.address then
    if new.address is not null and char_length(new.address) > 200 then
      raise exception 'Address cannot exceed 200 characters';
    end if;
  end if;

  -- Place type validation (must match allowed values in public.places)
  if tg_op = 'INSERT' or new.place_type is distinct from old.place_type then
    if new.place_type is null or new.place_type not in (
      'street_food',
      'restaurant',
      'cafe',
      'resto_bar',
      'bakery_desserts',
      'beverages',
      'fast_food'
    ) then
      raise exception 'Invalid place type: %', new.place_type;
    end if;
  end if;

  return new;
end;
$$;

create trigger validate_place_edit_trigger
  before update on public.places
  for each row
  execute function public.validate_place_edit();

-- ------------------------------------------------------------------------------
-- 5. Audited Trigger: protect_account_type() on public.profiles
-- Skips nested triggers so system cascades / internal routines never get blocked.
-- ------------------------------------------------------------------------------
drop trigger if exists protect_account_type_trigger on public.profiles;
drop function if exists public.protect_account_type();

create or replace function public.protect_account_type()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  -- Skip check for SQL Editor, Dashboard operations, service_role, and admins
  if coalesce(auth.role(), '') in ('', 'service_role') or public.is_admin() then
    return new;
  end if;

  -- Skip nested triggers (system updates, cascades, counter updates)
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  if new.account_type is distinct from old.account_type then
    raise exception 'Account type cannot be changed';
  end if;

  return new;
end;
$$;

create trigger protect_account_type_trigger
  before update on public.profiles
  for each row
  execute function public.protect_account_type();

-- ------------------------------------------------------------------------------
-- 6. Audited Trigger: normalize_profile() on public.profiles
-- Skips nested triggers (e.g. during update_follow_counts) and only normalizes
-- columns that actually changed.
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
  -- Skip nested triggers (e.g. update_follow_counts)
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  if tg_op = 'INSERT' or new.username is distinct from old.username then
    if new.username is not null then
      new.username := lower(btrim(new.username));
    end if;
  end if;

  if tg_op = 'INSERT' or new.display_name is distinct from old.display_name then
    if new.display_name is not null then
      new.display_name := btrim(new.display_name);
    end if;
  end if;

  if tg_op = 'INSERT' or new.bio is distinct from old.bio then
    if new.bio is not null then
      new.bio := nullif(btrim(new.bio), '');
    end if;
  end if;

  return new;
end;
$$;

create trigger normalize_profile_trigger
  before insert or update on public.profiles
  for each row
  execute function public.normalize_profile();

-- ------------------------------------------------------------------------------
-- 7. Audited Trigger: validate_review_media() on public.reviews
-- Adds admin bypass, skips nested triggers, and only validates media_urls when
-- inserting or when media_urls is distinct from old.media_urls.
-- ------------------------------------------------------------------------------
drop trigger if exists validate_review_media_trigger on public.reviews;
drop function if exists public.validate_review_media();

create or replace function public.validate_review_media()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_url text;
  v_expected_path text;
begin
  -- Skip check for SQL Editor, Dashboard operations, service_role, and admins
  if coalesce(auth.role(), '') in ('', 'service_role') or public.is_admin() then
    return new;
  end if;

  -- Skip nested triggers (system updates, cascades)
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  -- Only validate media_urls when inserting or when media_urls changed
  if tg_op = 'INSERT' or new.media_urls is distinct from old.media_urls then
    if new.media_urls is not null and array_length(new.media_urls, 1) > 0 then
      v_expected_path := '/storage/v1/object/public/review-media/' || new.user_id::text || '/';

      foreach v_url in array new.media_urls
      loop
        if v_url is null
           or not (v_url like 'https://%')
           or position(v_expected_path in v_url) = 0 then
          raise exception 'Review photos must be uploaded through Fudo';
        end if;
      end loop;
    end if;
  end if;

  return new;
end;
$$;

create trigger validate_review_media_trigger
  before insert or update on public.reviews
  for each row
  execute function public.validate_review_media();

-- ------------------------------------------------------------------------------
-- 8. Audited Trigger: normalize_review() on public.reviews
-- Skips nested triggers and only normalizes body when inserting or when changed.
-- ------------------------------------------------------------------------------
drop trigger if exists normalize_review_trigger on public.reviews;
drop function if exists public.normalize_review();

create or replace function public.normalize_review()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  -- Skip nested triggers
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  if tg_op = 'INSERT' or new.body is distinct from old.body then
    new.body := nullif(btrim(new.body), '');
  end if;

  return new;
end;
$$;

create trigger normalize_review_trigger
  before insert or update on public.reviews
  for each row
  execute function public.normalize_review();

-- ------------------------------------------------------------------------------
-- 9. Audited Trigger: prevent_review_key_changes() on public.reviews
-- Skips nested triggers and enforces key immutability.
-- ------------------------------------------------------------------------------
drop trigger if exists prevent_review_key_changes_trigger on public.reviews;
drop function if exists public.prevent_review_key_changes();

create or replace function public.prevent_review_key_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Skip nested triggers
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  if new.place_id is distinct from old.place_id or new.user_id is distinct from old.user_id then
    raise exception 'Cannot change place_id or user_id on an existing review';
  end if;

  return new;
end;
$$;

create trigger prevent_review_key_changes_trigger
  before update on public.reviews
  for each row
  execute function public.prevent_review_key_changes();

-- ------------------------------------------------------------------------------
-- 10. Audited Trigger: require_owner_account() on public.places and public.place_claims
-- Skips nested triggers if place or claim inserts are performed internally.
-- ------------------------------------------------------------------------------
drop trigger if exists require_owner_account_places_trigger on public.places;
drop trigger if exists require_owner_account_claims_trigger on public.place_claims;
drop function if exists public.require_owner_account();

create or replace function public.require_owner_account()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  -- Skip check for SQL Editor, Dashboard operations, service_role, and admins
  if coalesce(auth.role(), '') in ('', 'service_role') or public.is_admin() then
    return new;
  end if;

  -- Skip nested triggers
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  if not public.is_owner_account() then
    raise exception 'Only food owner accounts can add or claim places' using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger require_owner_account_places_trigger
  before insert on public.places
  for each row
  execute function public.require_owner_account();

create trigger require_owner_account_claims_trigger
  before insert on public.place_claims
  for each row
  execute function public.require_owner_account();

-- ------------------------------------------------------------------------------
-- 11. Audited Trigger: limit_place_submissions() on public.places
-- Skips nested triggers.
-- ------------------------------------------------------------------------------
drop trigger if exists limit_place_submissions_trigger on public.places;
drop function if exists public.limit_place_submissions();

create or replace function public.limit_place_submissions()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_count int;
begin
  -- Skip check for SQL Editor, Dashboard operations, service_role, and admins
  if coalesce(auth.role(), '') in ('', 'service_role') or public.is_admin() then
    return new;
  end if;

  -- Skip nested triggers
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  if auth.uid() is null then
    raise exception 'Authentication required to submit a place';
  end if;

  select count(*)
  into v_count
  from public.places
  where created_by = auth.uid()
    and created_at >= (now() - interval '24 hours');

  if v_count >= 5 then
    raise exception 'Daily place submission limit reached';
  end if;

  return new;
end;
$$;

create trigger limit_place_submissions_trigger
  before insert on public.places
  for each row
  execute function public.limit_place_submissions();

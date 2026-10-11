-- ==============================================================================
-- Migration: 006_security_fixes.sql
-- Description: Nested-trigger bypass, review key lock, claims hardening, username privacy, and least-privilege refresh
-- Order of execution: 6 of 6
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Nested-Trigger Bypass & Profile Column Protection
-- Allows nested triggers (e.g. update_follow_counts) and dashboard/service_role/admin through
-- ------------------------------------------------------------------------------
create or replace function public.protect_profile_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Bypass check for direct SQL Editor, Dashboard operations, and service_role, or admins
  if coalesce(auth.role(), '') in ('', 'service_role') or public.is_admin() then
    return new;
  end if;

  -- Nested-trigger bypass: allow internal security definer triggers (e.g. update_follow_counts)
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  if not public.is_admin() then
    if new.id <> old.id then
      raise exception 'Cannot modify profile id';
    end if;
    if new.is_verified is distinct from old.is_verified then
      raise exception 'Only administrators can modify verification status';
    end if;
    if new.followers_count is distinct from old.followers_count or new.following_count is distinct from old.following_count then
      raise exception 'Follower counts cannot be modified manually';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_columns_trigger on public.profiles;
create trigger protect_profile_columns_trigger
  before update on public.profiles
  for each row execute function public.protect_profile_columns();

-- ------------------------------------------------------------------------------
-- 2. Nested-Trigger Bypass & Place Column Protection (forcing source := 'user' on insert)
-- Allows nested triggers (e.g. update_place_rating) and dashboard/service_role/admin through
-- ------------------------------------------------------------------------------
create or replace function public.protect_place_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Bypass check for direct SQL Editor, Dashboard operations, and service_role, or admins
  if coalesce(auth.role(), '') in ('', 'service_role') or public.is_admin() then
    return new;
  end if;

  -- Nested-trigger bypass: allow internal security definer triggers (e.g. update_place_rating)
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if not public.is_admin() then
      new.owner_id := null;
      new.rating_avg := 0.00;
      new.rating_count := 0;
      new.status := 'pending';
      new.created_by := auth.uid();
      new.source := 'user';
    end if;
  elsif tg_op = 'UPDATE' then
    if not public.is_admin() then
      if new.status is distinct from old.status then
        raise exception 'Only administrators can update place status';
      end if;
      if new.owner_id is distinct from old.owner_id then
        raise exception 'Only administrators can assign place ownership';
      end if;
      if new.rating_avg is distinct from old.rating_avg or new.rating_count is distinct from old.rating_count then
        raise exception 'Place ratings cannot be directly modified';
      end if;
      if new.created_by is distinct from old.created_by then
        raise exception 'Place created_by cannot be altered';
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_place_columns_trigger on public.places;
create trigger protect_place_columns_trigger
  before insert or update on public.places
  for each row execute function public.protect_place_columns();

-- ------------------------------------------------------------------------------
-- 3. Lock place_id and user_id on Reviews
-- Prevents moving or re-attributing an existing review to another place or user
-- ------------------------------------------------------------------------------
create or replace function public.prevent_review_key_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.place_id <> old.place_id or new.user_id <> old.user_id then
    raise exception 'Cannot change place_id or user_id on an existing review';
  end if;
  return new;
end;
$$;

drop trigger if exists prevent_review_key_changes_trigger on public.reviews;
create trigger prevent_review_key_changes_trigger
  before update on public.reviews
  for each row execute function public.prevent_review_key_changes();

-- ------------------------------------------------------------------------------
-- 4. Recreate place_claims_insert_self Policy
-- Enforces status = 'pending' on insert in addition to auth.uid() = user_id
-- ------------------------------------------------------------------------------
drop policy if exists "place_claims_insert_self" on public.place_claims;
create policy "place_claims_insert_self"
  on public.place_claims
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and status = 'pending'
  );

-- ------------------------------------------------------------------------------
-- 5. Privacy: Redefine handle_new_user() without Email/Phone in Username
-- Generates unique 'fudo_' + 8 lowercase hex characters
-- ------------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_username text;
  v_account_type text;
  v_display_name text;
  v_avatar_url text;
  v_rand text;
begin
  -- Validate account_type from user metadata (self-chosen, default: 'user')
  v_account_type := new.raw_user_meta_data->>'account_type';
  if v_account_type not in ('user', 'owner') or v_account_type is null then
    v_account_type := 'user';
  end if;

  -- Generate unique anonymous username: 'fudo_' + 8 lowercase hex characters
  loop
    v_rand := lower(substring(md5(random()::text || clock_timestamp()::text) from 1 for 8));
    v_username := 'fudo_' || v_rand;

    exit when not exists (
      select 1 from public.profiles where lower(username) = lower(v_username)
    );
  end loop;

  v_display_name := coalesce(
    new.raw_user_meta_data->>'display_name',
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'name',
    v_username
  );

  v_avatar_url := new.raw_user_meta_data->>'avatar_url';

  insert into public.profiles (
    id,
    username,
    display_name,
    avatar_url,
    account_type,
    is_verified,
    followers_count,
    following_count
  ) values (
    new.id,
    v_username,
    v_display_name,
    v_avatar_url,
    v_account_type,
    false,
    0,
    0
  );

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------------------------------
-- 6. Least-Privilege Grants and Revocations
-- Revokes all permissions on the 10 core tables only, then reapplies Section 12 grants
-- Does NOT modify PostGIS or other system tables/views
-- ------------------------------------------------------------------------------
revoke all on table
  public.profiles,
  public.admins,
  public.places,
  public.place_claims,
  public.dishes,
  public.place_dishes,
  public.reviews,
  public.review_replies,
  public.favourites,
  public.follows
from anon, authenticated;

grant usage on schema public to anon, authenticated;

-- Revoke everything on admins table
revoke all on public.admins from anon, authenticated;

-- Public read permissions
grant select on public.profiles to anon, authenticated;
grant select on public.places to anon, authenticated;
grant select on public.dishes to anon, authenticated;
grant select on public.place_dishes to anon, authenticated;
grant select on public.reviews to anon, authenticated;
grant select on public.review_replies to anon, authenticated;
grant select on public.follows to anon, authenticated;

-- Authenticated-only read permissions
grant select on public.place_claims to authenticated;
grant select on public.favourites to authenticated;

-- Authenticated write permissions
grant update on public.profiles to authenticated;
grant insert, update, delete on public.places to authenticated;
grant insert, update on public.place_claims to authenticated;
grant insert on public.dishes to authenticated;
grant insert, update, delete on public.place_dishes to authenticated;
grant insert, update, delete on public.reviews to authenticated;
grant insert, update, delete on public.review_replies to authenticated;
grant insert, update, delete on public.favourites to authenticated;
grant insert, delete on public.follows to authenticated;

-- Grant execution permissions for helper and search functions
grant execute on function public.is_admin to anon, authenticated;
grant execute on function public.place_quality_score to anon, authenticated;
grant execute on function public.search_places to anon, authenticated;

-- ------------------------------------------------------------------------------
-- 7. NOTE ON SEED CLEANUP & APPROVAL QUERIES
-- Any seed cleanup or batch approval query MUST include "and created_by is null"
-- to ensure places submitted by real users are never unintentionally modified or deleted:
--
-- Example Seed Cleanup Query:
--   delete from public.places where source = 'seed' and created_by is null;
--
-- Example Seed Approval Query:
--   update public.places set status = 'approved' where source = 'seed' and created_by is null;
-- ------------------------------------------------------------------------------

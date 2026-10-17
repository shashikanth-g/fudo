-- ==============================================================================
-- Migration: 016_fix_admin_coalesce.sql
-- Description: Fixes schema-qualified SQL syntax constructs (coalesce, nullif,
--              greatest, least) and standard built-in functions (btrim, char_length)
--              in trigger and admin functions. SQL syntax constructs are not
--              functions in pg_catalog and must NEVER be schema-qualified.
-- Order of execution: 16
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Edit Validation Trigger Function: public.validate_place_edit()
-- Triggered BEFORE UPDATE on public.places.
-- Removes any schema qualification from coalesce, btrim, and char_length.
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
  -- Always trim the name if provided
  if new.name is not null then
    new.name := btrim(new.name);
  end if;

  -- Skip check for SQL Editor, Dashboard operations, service_role, and admins
  if coalesce(auth.role(), '') in ('', 'service_role') or public.is_admin() then
    return new;
  end if;

  -- Name validation (2 - 80 characters after trim)
  if new.name is null or char_length(new.name) < 2 or char_length(new.name) > 80 then
    raise exception 'Place name must be between 2 and 80 characters';
  end if;

  -- Description validation (at most 300 characters)
  if new.description is not null and char_length(new.description) > 300 then
    raise exception 'Description cannot exceed 300 characters';
  end if;

  -- Address validation (at most 200 characters)
  if new.address is not null and char_length(new.address) > 200 then
    raise exception 'Address cannot exceed 200 characters';
  end if;

  -- Place type validation (must match allowed values in public.places)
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

  return new;
end;
$$;

create trigger validate_place_edit_trigger
  before update on public.places
  for each row
  execute function public.validate_place_edit();

-- ------------------------------------------------------------------------------
-- 2. Dish Limit Trigger Function: public.limit_place_dishes()
-- Triggered BEFORE INSERT on public.place_dishes.
-- Removes any schema qualification from coalesce and count.
-- ------------------------------------------------------------------------------
drop trigger if exists limit_place_dishes_trigger on public.place_dishes;
drop function if exists public.limit_place_dishes();

create or replace function public.limit_place_dishes()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_dish_count int;
begin
  -- Skip check for SQL Editor, Dashboard operations, service_role, and admins
  if coalesce(auth.role(), '') in ('', 'service_role') or public.is_admin() then
    return new;
  end if;

  select count(*)
  into v_dish_count
  from public.place_dishes
  where place_id = new.place_id;

  if v_dish_count >= 50 then
    raise exception 'Dish limit reached (50)';
  end if;

  return new;
end;
$$;

create trigger limit_place_dishes_trigger
  before insert on public.place_dishes
  for each row
  execute function public.limit_place_dishes();

-- ------------------------------------------------------------------------------
-- 3. Function: public.admin_review_place(p_place_id, p_decision, p_reason)
-- Approves, rejects, or reopens a place submission and records an audit log entry.
-- ------------------------------------------------------------------------------
drop function if exists public.admin_review_place(uuid, text, text);

create or replace function public.admin_review_place(
  p_place_id uuid,
  p_decision text,
  p_reason text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_decision text;
  v_reason text;
  v_new_status text;
begin
  if not public.is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  if p_place_id is null then
    raise exception 'Place ID is required';
  end if;

  v_decision := lower(trim(coalesce(p_decision, '')));
  if v_decision not in ('approve', 'reject', 'reopen') then
    raise exception 'Invalid decision: %. Allowed: approve, reject, reopen', p_decision;
  end if;

  v_reason := nullif(trim(p_reason), '');
  if v_decision = 'reject' and (v_reason is null or char_length(v_reason) < 3) then
    raise exception 'A reason of at least 3 characters is required for rejection';
  end if;

  if v_decision = 'approve' then
    v_new_status := 'approved';
  elsif v_decision = 'reject' then
    v_new_status := 'rejected';
  elsif v_decision = 'reopen' then
    v_new_status := 'pending';
  end if;

  update public.places
  set status = v_new_status,
      updated_at = now()
  where id = p_place_id;

  if not found then
    raise exception 'Place not found with id %', p_place_id;
  end if;

  insert into public.admin_actions (
    admin_id,
    action,
    target_type,
    target_id,
    note
  ) values (
    auth.uid(),
    'place_' || v_decision,
    'place',
    p_place_id,
    v_reason
  );

  return v_new_status;
end;
$$;

revoke execute on function public.admin_review_place(uuid, text, text) from public, anon;
grant execute on function public.admin_review_place(uuid, text, text) to authenticated;

-- ------------------------------------------------------------------------------
-- 4. Function: public.admin_review_claim(p_claim_id, p_decision, p_verify, p_reason)
-- Approves or rejects a place ownership claim, assigns ownership, and logs action.
-- ------------------------------------------------------------------------------
drop function if exists public.admin_review_claim(uuid, text, boolean, text);

create or replace function public.admin_review_claim(
  p_claim_id uuid,
  p_decision text,
  p_verify boolean default true,
  p_reason text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_decision text;
  v_reason text;
  v_place_id uuid;
  v_claimant_id uuid;
  v_claim_status text;
  v_place_owner_id uuid;
  v_new_status text;
begin
  if not public.is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  if p_claim_id is null then
    raise exception 'Claim ID is required';
  end if;

  v_decision := lower(trim(coalesce(p_decision, '')));
  if v_decision not in ('approve', 'reject') then
    raise exception 'Invalid decision: %. Allowed: approve, reject', p_decision;
  end if;

  v_reason := nullif(trim(p_reason), '');

  select
    c.place_id,
    c.user_id,
    c.status,
    p.owner_id
  into
    v_place_id,
    v_claimant_id,
    v_claim_status,
    v_place_owner_id
  from public.place_claims c
  join public.places p on p.id = c.place_id
  where c.id = p_claim_id;

  if not found then
    raise exception 'Place claim not found with id %', p_claim_id;
  end if;

  if v_decision = 'approve' then
    if v_claim_status <> 'pending' then
      raise exception 'Only pending claims can be approved (current status: %)', v_claim_status;
    end if;

    if v_place_owner_id is not null then
      raise exception 'This place already has a verified owner';
    end if;

    -- 1. Approve claim
    update public.place_claims
    set status = 'approved',
        updated_at = now()
    where id = p_claim_id;

    -- 2. Assign ownership & ensure place is approved
    update public.places
    set owner_id = v_claimant_id,
        status = 'approved',
        updated_at = now()
    where id = v_place_id;

    -- 3. Reject other pending claims for this place
    update public.place_claims
    set status = 'rejected',
        updated_at = now()
    where place_id = v_place_id
      and id <> p_claim_id
      and status = 'pending';

    -- 4. Optionally verify claimant
    if coalesce(p_verify, true) then
      update public.profiles
      set is_verified = true,
          updated_at = now()
      where id = v_claimant_id;
    end if;

    v_new_status := 'approved';
  elsif v_decision = 'reject' then
    if v_reason is null or char_length(v_reason) < 3 then
      raise exception 'A reason of at least 3 characters is required for rejection';
    end if;

    update public.place_claims
    set status = 'rejected',
        updated_at = now()
    where id = p_claim_id;

    v_new_status := 'rejected';
  end if;

  insert into public.admin_actions (
    admin_id,
    action,
    target_type,
    target_id,
    note
  ) values (
    auth.uid(),
    'claim_' || v_decision,
    'place_claim',
    p_claim_id,
    v_reason
  );

  return v_new_status;
end;
$$;

revoke execute on function public.admin_review_claim(uuid, text, boolean, text) from public, anon;
grant execute on function public.admin_review_claim(uuid, text, boolean, text) to authenticated;

-- ------------------------------------------------------------------------------
-- 5. Function: public.admin_set_verified(p_profile_id, p_verified, p_reason)
-- Sets a user profile's verification status and records an audit log entry.
-- ------------------------------------------------------------------------------
drop function if exists public.admin_set_verified(uuid, boolean, text);

create or replace function public.admin_set_verified(
  p_profile_id uuid,
  p_verified boolean,
  p_reason text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text;
begin
  if not public.is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  if p_profile_id is null then
    raise exception 'Profile ID is required';
  end if;

  if p_verified is null then
    raise exception 'Verification status is required';
  end if;

  v_reason := nullif(trim(p_reason), '');
  if not p_verified and (v_reason is null or char_length(v_reason) < 3) then
    raise exception 'A reason of at least 3 characters is required when removing verification';
  end if;

  update public.profiles
  set is_verified = p_verified,
      updated_at = now()
  where id = p_profile_id;

  if not found then
    raise exception 'Profile not found with id %', p_profile_id;
  end if;

  insert into public.admin_actions (
    admin_id,
    action,
    target_type,
    target_id,
    note
  ) values (
    auth.uid(),
    case when p_verified then 'profile_verify' else 'profile_unverify' end,
    'profile',
    p_profile_id,
    v_reason
  );

  return p_verified;
end;
$$;

revoke execute on function public.admin_set_verified(uuid, boolean, text) from public, anon;
grant execute on function public.admin_set_verified(uuid, boolean, text) to authenticated;

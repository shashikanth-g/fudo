-- ==============================================================================
-- Migration: 017_owner_places_suggestions_hours.sql
-- Description: 1. Owner-only adding and claiming (is_owner_account, require_owner_account triggers)
--              2. Lock account_type on profiles (protect_account_type trigger)
--              3. Auto-link owner on place approval in admin_review_place
--              4. One-time data fix for existing approved user places by owner accounts
--              5. Place suggestions for normal users (table, RLS, limit trigger, suggest_place, admin RPCs)
--              6. Opening hours validation and timings support in submit_place
-- Order of execution: 17
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. OWNER-ONLY ADDING AND CLAIMING
-- ------------------------------------------------------------------------------

-- Function: public.is_owner_account()
-- Returns true when authenticated caller has a profile with account_type = 'owner'.
drop function if exists public.is_owner_account();

create or replace function public.is_owner_account()
returns boolean
language plpgsql
security definer
stable
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return false;
  end if;

  return exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and account_type = 'owner'
  );
end;
$$;

revoke execute on function public.is_owner_account() from public, anon;
grant execute on function public.is_owner_account() to authenticated;

-- Function: public.require_owner_account()
-- Trigger function enforcing owner-only place submissions and claims.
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
-- 2. LOCK THE ACCOUNT TYPE
-- ------------------------------------------------------------------------------

-- Function: public.protect_account_type()
-- Prevents updating account_type once established on public.profiles.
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
-- 3. AUTO-LINK THE OWNER ON APPROVAL
-- Recreates public.admin_review_place with owner auto-linking logic.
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

  -- Update place status, timestamp, and auto-link owner on approval if created_by is an owner
  update public.places
  set status = v_new_status,
      owner_id = case
        when v_decision = 'approve' and owner_id is null and exists (
          select 1
          from public.profiles pr
          where pr.id = places.created_by
            and pr.account_type = 'owner'
        ) then created_by
        else owner_id
      end,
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
-- 4. ONE-TIME DATA FIX
-- Auto-links owner_id for previously approved places submitted by owner accounts.
-- ------------------------------------------------------------------------------
update public.places
set owner_id = created_by
where status = 'approved'
  and owner_id is null
  and source = 'user'
  and created_by in (
    select id
    from public.profiles
    where account_type = 'owner'
  );

-- ------------------------------------------------------------------------------
-- 5. PLACE SUGGESTIONS FOR NORMAL USERS
-- ------------------------------------------------------------------------------

-- Table: public.place_suggestions
create table if not exists public.place_suggestions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 80),
  area text check (area is null or char_length(area) <= 100),
  note text check (note is null or char_length(note) <= 300),
  status text not null default 'new' check (status in ('new', 'done', 'dismissed')),
  created_at timestamptz not null default now()
);

-- Enable Row Level Security
alter table public.place_suggestions enable row level security;

-- Index on (status, created_at)
create index if not exists idx_place_suggestions_status_created
  on public.place_suggestions (status, created_at);

-- Index on (user_id, created_at) for 24h rate limiting
create index if not exists idx_place_suggestions_user_created
  on public.place_suggestions (user_id, created_at desc);

-- RLS Policies
drop policy if exists place_suggestions_select_own on public.place_suggestions;
create policy place_suggestions_select_own on public.place_suggestions
  for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists place_suggestions_insert_own on public.place_suggestions;
create policy place_suggestions_insert_own on public.place_suggestions
  for insert
  to authenticated
  with check (user_id = auth.uid() and status = 'new');

-- Table permissions
revoke all on table public.place_suggestions from anon, authenticated;
grant select, insert on table public.place_suggestions to authenticated;

-- Trigger: limit_place_suggestions_trigger (max 5 suggestions per 24 hours)
drop trigger if exists limit_place_suggestions_trigger on public.place_suggestions;
drop function if exists public.limit_place_suggestions();

create or replace function public.limit_place_suggestions()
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

  if auth.uid() is null then
    raise exception 'Authentication required to suggest a place';
  end if;

  select count(*)
  into v_count
  from public.place_suggestions
  where user_id = auth.uid()
    and created_at >= (now() - interval '24 hours');

  if v_count >= 5 then
    raise exception 'Daily suggestion limit reached';
  end if;

  return new;
end;
$$;

create trigger limit_place_suggestions_trigger
  before insert on public.place_suggestions
  for each row
  execute function public.limit_place_suggestions();

-- Function: public.suggest_place(p_name, p_area, p_note)
drop function if exists public.suggest_place(text, text, text);

create or replace function public.suggest_place(
  p_name text,
  p_area text default null,
  p_note text default null
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_name text;
  v_area text;
  v_note text;
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required to suggest a place';
  end if;

  v_name := btrim(coalesce(p_name, ''));
  if char_length(v_name) < 2 or char_length(v_name) > 80 then
    raise exception 'Place name must be between 2 and 80 characters';
  end if;

  v_area := nullif(btrim(p_area), '');
  if v_area is not null and char_length(v_area) > 100 then
    raise exception 'Area must be at most 100 characters';
  end if;

  v_note := nullif(btrim(p_note), '');
  if v_note is not null and char_length(v_note) > 300 then
    raise exception 'Note must be at most 300 characters';
  end if;

  insert into public.place_suggestions (
    user_id,
    name,
    area,
    note,
    status
  ) values (
    auth.uid(),
    v_name,
    v_area,
    v_note,
    'new'
  )
  returning id into v_id;

  return v_id;
end;
$$;

revoke execute on function public.suggest_place(text, text, text) from public, anon;
grant execute on function public.suggest_place(text, text, text) to authenticated;

-- Function: public.admin_list_suggestions(p_status, p_page_size, p_page_offset)
drop function if exists public.admin_list_suggestions(text, int, int);

create or replace function public.admin_list_suggestions(
  p_status text default 'new',
  p_page_size int default 20,
  p_page_offset int default 0
)
returns table (
  id uuid,
  name text,
  area text,
  note text,
  status text,
  created_at timestamptz,
  user_id uuid,
  username text,
  display_name text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
  v_limit int;
  v_offset int;
begin
  if not public.is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  v_status := lower(trim(coalesce(p_status, 'new')));
  if v_status not in ('new', 'done', 'dismissed', 'all') then
    raise exception 'Invalid status: %. Allowed: new, done, dismissed, all', p_status;
  end if;

  v_limit := least(greatest(coalesce(p_page_size, 20), 1), 50);
  v_offset := greatest(coalesce(p_page_offset, 0), 0);

  if v_status = 'new' then
    return query
    select
      s.id,
      s.name,
      s.area,
      s.note,
      s.status,
      s.created_at,
      s.user_id,
      u.username,
      u.display_name
    from public.place_suggestions s
    join public.profiles u on u.id = s.user_id
    where s.status = 'new'
    order by s.created_at asc
    limit v_limit offset v_offset;
  else
    return query
    select
      s.id,
      s.name,
      s.area,
      s.note,
      s.status,
      s.created_at,
      s.user_id,
      u.username,
      u.display_name
    from public.place_suggestions s
    join public.profiles u on u.id = s.user_id
    where (v_status = 'all' or s.status = v_status)
    order by s.created_at desc
    limit v_limit offset v_offset;
  end if;
end;
$$;

revoke execute on function public.admin_list_suggestions(text, int, int) from public, anon;
grant execute on function public.admin_list_suggestions(text, int, int) to authenticated;

-- Function: public.admin_review_suggestion(p_id, p_status)
drop function if exists public.admin_review_suggestion(uuid, text);

create or replace function public.admin_review_suggestion(
  p_id uuid,
  p_status text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
begin
  if not public.is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  if p_id is null then
    raise exception 'Suggestion ID is required';
  end if;

  v_status := lower(trim(coalesce(p_status, '')));
  if v_status not in ('done', 'dismissed', 'new') then
    raise exception 'Invalid status: %. Allowed: done, dismissed, new', p_status;
  end if;

  update public.place_suggestions
  set status = v_status
  where id = p_id;

  if not found then
    raise exception 'Place suggestion not found with id %', p_id;
  end if;

  insert into public.admin_actions (
    admin_id,
    action,
    target_type,
    target_id,
    note
  ) values (
    auth.uid(),
    'suggestion_' || v_status,
    'suggestion',
    p_id,
    null
  );

  return v_status;
end;
$$;

revoke execute on function public.admin_review_suggestion(uuid, text) from public, anon;
grant execute on function public.admin_review_suggestion(uuid, text) to authenticated;

-- ------------------------------------------------------------------------------
-- 6. OPENING HOURS VALIDATION AND SUBMIT_PLACE
-- ------------------------------------------------------------------------------

-- Function: public.is_valid_timings(p_timings jsonb)
-- Validates opening hours JSON format: {"open": "HH:MM", "close": "HH:MM", "days": ["Mon", ...]}
drop function if exists public.is_valid_timings(jsonb);

create or replace function public.is_valid_timings(p_timings jsonb)
returns boolean
language plpgsql
immutable
security invoker
set search_path = ''
as $$
declare
  v_open text;
  v_close text;
  v_has_invalid_keys boolean;
  v_has_invalid_days boolean;
begin
  if p_timings is null then
    return true;
  end if;

  -- Total text length constraint (at most 2000 characters)
  if char_length(p_timings::text) > 2000 then
    return false;
  end if;

  -- Must be a JSON object
  if jsonb_typeof(p_timings) <> 'object' then
    return false;
  end if;

  -- Only allowed keys: open, close, days
  select exists (
    select 1
    from jsonb_object_keys(p_timings) as k
    where k not in ('open', 'close', 'days')
  ) into v_has_invalid_keys;

  if v_has_invalid_keys then
    return false;
  end if;

  -- Required keys check
  if not (p_timings ? 'open' and p_timings ? 'close' and p_timings ? 'days') then
    return false;
  end if;

  v_open := p_timings->>'open';
  v_close := p_timings->>'close';

  -- Validate time format (HH:MM from 00:00 to 23:59)
  if v_open is null or not (v_open ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$') then
    return false;
  end if;

  if v_close is null or not (v_close ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$') then
    return false;
  end if;

  -- Validate days array (must be an array of 1 to 7 items)
  if jsonb_typeof(p_timings->'days') <> 'array' then
    return false;
  end if;

  if jsonb_array_length(p_timings->'days') = 0 or jsonb_array_length(p_timings->'days') > 7 then
    return false;
  end if;

  -- Validate allowed day strings (case-insensitive)
  select exists (
    select 1
    from jsonb_array_elements_text(p_timings->'days') as elem
    where lower(elem) not in ('mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun', 'everyday')
  ) into v_has_invalid_days;

  if v_has_invalid_days then
    return false;
  end if;

  return true;
exception when others then
  return false;
end;
$$;

revoke execute on function public.is_valid_timings(jsonb) from public;
grant execute on function public.is_valid_timings(jsonb) to anon, authenticated;

-- Function: public.validate_place_timings()
-- Trigger function ensuring valid opening hours on public.places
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

  if not public.is_valid_timings(new.timings) then
    raise exception 'Invalid opening hours';
  end if;

  return new;
end;
$$;

create trigger validate_place_timings_trigger
  before insert or update on public.places
  for each row
  execute function public.validate_place_timings();

-- Function: public.submit_place(..., p_timings)
-- Recreates submit_place with p_timings jsonb support
drop function if exists public.submit_place(text, text, double precision, double precision, text, text, smallint, text, text, jsonb);
drop function if exists public.submit_place(text, text, double precision, double precision, text, text, smallint, text, text);

create or replace function public.submit_place(
  p_name text,
  p_place_type text,
  p_lat double precision,
  p_lng double precision,
  p_address text default null,
  p_description text default null,
  p_price_tier smallint default null,
  p_diet_type text default null,
  p_cover_url text default null,
  p_timings jsonb default null
)
returns uuid
language plpgsql
security invoker
set search_path = public, extensions
as $$
declare
  v_name text;
  v_address text;
  v_description text;
  v_cover_url text;
  v_new_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required to submit a place';
  end if;

  -- Name validation (2 - 80 characters after trim)
  v_name := trim(p_name);
  if length(v_name) < 2 or length(v_name) > 80 then
    raise exception 'Place name must be between 2 and 80 characters';
  end if;

  -- Place type validation
  if p_place_type not in (
    'street_food',
    'restaurant',
    'cafe',
    'resto_bar',
    'bakery_desserts',
    'beverages',
    'fast_food'
  ) then
    raise exception 'Invalid place type: %', p_place_type;
  end if;

  -- Coordinates validation
  if p_lat is null or p_lat < -90 or p_lat > 90 then
    raise exception 'Latitude must be between -90 and 90';
  end if;
  if p_lng is null or p_lng < -180 or p_lng > 180 then
    raise exception 'Longitude must be between -180 and 180';
  end if;

  -- Address validation (at most 200 characters)
  v_address := nullif(trim(p_address), '');
  if v_address is not null and length(v_address) > 200 then
    raise exception 'Address must be at most 200 characters';
  end if;

  -- Description validation (at most 300 characters)
  v_description := nullif(trim(p_description), '');
  if v_description is not null and length(v_description) > 300 then
    raise exception 'Description must be at most 300 characters';
  end if;

  -- Price tier validation (1 to 5)
  if p_price_tier is not null and (p_price_tier < 1 or p_price_tier > 5) then
    raise exception 'Price tier must be between 1 and 5';
  end if;

  -- Diet type validation
  if p_diet_type is not null and p_diet_type not in ('veg', 'non_veg', 'both') then
    raise exception 'Invalid diet type: %', p_diet_type;
  end if;

  v_cover_url := nullif(trim(p_cover_url), '');

  -- Insert place (triggers enforce owner account, opening hours, rate limits, status pending)
  insert into public.places (
    name,
    place_type,
    location,
    address,
    description,
    price_tier,
    diet_type,
    cover_url,
    timings,
    created_by
  )
  values (
    v_name,
    p_place_type,
    ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography,
    v_address,
    v_description,
    p_price_tier,
    p_diet_type,
    v_cover_url,
    p_timings,
    auth.uid()
  )
  returning id into v_new_id;

  return v_new_id;
end;
$$;

revoke execute on function public.submit_place(text, text, double precision, double precision, text, text, smallint, text, text, jsonb) from public, anon;
grant execute on function public.submit_place(text, text, double precision, double precision, text, text, smallint, text, text, jsonb) to authenticated;

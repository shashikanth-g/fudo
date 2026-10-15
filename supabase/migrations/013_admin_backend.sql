-- ==============================================================================
-- Migration: 013_admin_backend.sql
-- Description: Administration backend: audit logging, system overview metrics,
--              pending place reviews, place ownership claims review, place management,
--              owner account verification, and administrative action logs.
-- Order of execution: 13 of 13
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Table: public.admin_actions (Audit Log)
-- ------------------------------------------------------------------------------
create table if not exists public.admin_actions (
  id uuid default gen_random_uuid() primary key,
  admin_id uuid not null references auth.users(id) on delete cascade,
  action text not null,
  target_type text not null,
  target_id uuid,
  note text,
  created_at timestamptz not null default now()
);

-- Enable RLS with NO policies to prevent direct client access
alter table public.admin_actions enable row level security;
revoke all on table public.admin_actions from public, anon, authenticated;

create index if not exists admin_actions_created_at_idx
  on public.admin_actions (created_at desc);

create index if not exists admin_actions_target_idx
  on public.admin_actions (target_type, target_id);

-- ------------------------------------------------------------------------------
-- 2. Function: public.admin_overview()
-- Returns high-level operational counts across places, claims, users, and reviews
-- ------------------------------------------------------------------------------
drop function if exists public.admin_overview();

create or replace function public.admin_overview()
returns table (
  pending_places int,
  pending_claims int,
  approved_places int,
  total_users int,
  owner_accounts int,
  verified_owners int,
  total_reviews int,
  reviews_last_7_days int
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  return query
  select
    (select count(*)::int from public.places p where p.status = 'pending') as pending_places,
    (select count(*)::int from public.place_claims c where c.status = 'pending') as pending_claims,
    (select count(*)::int from public.places p where p.status = 'approved') as approved_places,
    (select count(*)::int from public.profiles u) as total_users,
    (select count(*)::int from public.profiles u where u.account_type = 'owner') as owner_accounts,
    (select count(*)::int from public.profiles u where u.account_type = 'owner' and u.is_verified = true) as verified_owners,
    (select count(*)::int from public.reviews r) as total_reviews,
    (select count(*)::int from public.reviews r where r.created_at >= (now() - interval '7 days')) as reviews_last_7_days;
end;
$$;

revoke execute on function public.admin_overview() from public, anon;
grant execute on function public.admin_overview() to authenticated;

-- ------------------------------------------------------------------------------
-- 3. Function: public.admin_list_pending_places(p_page_size, p_page_offset)
-- Lists pending submissions (oldest first) with submitter profile & duplicate count
-- ------------------------------------------------------------------------------
drop function if exists public.admin_list_pending_places(int, int);

create or replace function public.admin_list_pending_places(
  p_page_size int default 20,
  p_page_offset int default 0
)
returns table (
  id uuid,
  name text,
  place_type text,
  address text,
  description text,
  cover_url text,
  price_tier smallint,
  diet_type text,
  place_lat double precision,
  place_lng double precision,
  created_at timestamptz,
  submitter_id uuid,
  submitter_username text,
  submitter_display_name text,
  submitter_account_type text,
  possible_duplicates int
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit int;
  v_offset int;
begin
  if not public.is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  v_limit := least(greatest(coalesce(p_page_size, 20), 1), 50);
  v_offset := greatest(coalesce(p_page_offset, 0), 0);

  return query
  select
    p.id,
    p.name,
    p.place_type,
    p.address,
    p.description,
    p.cover_url,
    p.price_tier,
    p.diet_type,
    public.ST_Y(p.location::geometry) as place_lat,
    public.ST_X(p.location::geometry) as place_lng,
    p.created_at,
    sub.id as submitter_id,
    sub.username as submitter_username,
    sub.display_name as submitter_display_name,
    sub.account_type as submitter_account_type,
    (
      select count(*)::int
      from public.places d
      where d.status = 'approved'
        and d.id <> p.id
        and public.ST_DWithin(d.location, p.location, 150)
        and (
          d.name ilike ('%' || p.name || '%')
          or public.similarity(d.name, p.name) >= 0.35
        )
    ) as possible_duplicates
  from public.places p
  left join public.profiles sub on sub.id = p.created_by
  where p.status = 'pending'
  order by p.created_at asc
  limit v_limit offset v_offset;
end;
$$;

revoke execute on function public.admin_list_pending_places(int, int) from public, anon;
grant execute on function public.admin_list_pending_places(int, int) to authenticated;

-- ------------------------------------------------------------------------------
-- 4. Function: public.admin_list_claims(p_status, p_page_size, p_page_offset)
-- Lists place ownership claims filtered by status ('pending', 'approved', 'rejected')
-- ------------------------------------------------------------------------------
drop function if exists public.admin_list_claims(text, int, int);

create or replace function public.admin_list_claims(
  p_status text default 'pending',
  p_page_size int default 20,
  p_page_offset int default 0
)
returns table (
  id uuid,
  status text,
  note text,
  contact_phone text,
  created_at timestamptz,
  place_id uuid,
  place_name text,
  place_address text,
  claimant_id uuid,
  claimant_username text,
  claimant_display_name text,
  claimant_is_verified boolean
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

  v_status := lower(trim(coalesce(p_status, 'pending')));
  if v_status not in ('pending', 'approved', 'rejected') then
    raise exception 'Invalid claim status: %. Allowed: pending, approved, rejected', p_status;
  end if;

  v_limit := least(greatest(coalesce(p_page_size, 20), 1), 50);
  v_offset := greatest(coalesce(p_page_offset, 0), 0);

  return query
  select
    c.id,
    c.status,
    c.note,
    c.contact_phone,
    c.created_at,
    p.id as place_id,
    p.name as place_name,
    p.address as place_address,
    u.id as claimant_id,
    u.username as claimant_username,
    u.display_name as claimant_display_name,
    u.is_verified as claimant_is_verified
  from public.place_claims c
  join public.places p on p.id = c.place_id
  join public.profiles u on u.id = c.user_id
  where c.status = v_status
  order by c.created_at desc
  limit v_limit offset v_offset;
end;
$$;

revoke execute on function public.admin_list_claims(text, int, int) from public, anon;
grant execute on function public.admin_list_claims(text, int, int) to authenticated;

-- ------------------------------------------------------------------------------
-- 5. Function: public.admin_list_places(p_query, p_status, p_page_size, p_page_offset)
-- Search places by name and optional status filter ('pending', 'approved', 'rejected')
-- ------------------------------------------------------------------------------
drop function if exists public.admin_list_places(text, text, int, int);

create or replace function public.admin_list_places(
  p_query text default null,
  p_status text default null,
  p_page_size int default 20,
  p_page_offset int default 0
)
returns table (
  id uuid,
  name text,
  place_type text,
  status text,
  owner_id uuid,
  owner_username text,
  rating_avg numeric,
  rating_count int,
  created_at timestamptz,
  created_by uuid,
  source text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_q text;
  v_status text;
  v_limit int;
  v_offset int;
begin
  if not public.is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  v_q := nullif(trim(p_query), '');
  v_status := nullif(lower(trim(p_status)), '');
  if v_status is not null and v_status not in ('pending', 'approved', 'rejected') then
    raise exception 'Invalid place status: %. Allowed: pending, approved, rejected', p_status;
  end if;

  v_limit := least(greatest(coalesce(p_page_size, 20), 1), 50);
  v_offset := greatest(coalesce(p_page_offset, 0), 0);

  return query
  select
    p.id,
    p.name,
    p.place_type,
    p.status,
    p.owner_id,
    o.username as owner_username,
    p.rating_avg,
    p.rating_count,
    p.created_at,
    p.created_by,
    p.source
  from public.places p
  left join public.profiles o on o.id = p.owner_id
  where (v_status is null or p.status = v_status)
    and (v_q is null or p.name ilike ('%' || v_q || '%'))
  order by p.created_at desc
  limit v_limit offset v_offset;
end;
$$;

revoke execute on function public.admin_list_places(text, text, int, int) from public, anon;
grant execute on function public.admin_list_places(text, text, int, int) to authenticated;

-- ------------------------------------------------------------------------------
-- 6. Function: public.admin_list_owners(p_page_size, p_page_offset)
-- Lists place owner profiles and profiles who own at least one place
-- ------------------------------------------------------------------------------
drop function if exists public.admin_list_owners(int, int);

create or replace function public.admin_list_owners(
  p_page_size int default 20,
  p_page_offset int default 0
)
returns table (
  id uuid,
  username text,
  display_name text,
  is_verified boolean,
  owned_places_count int,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit int;
  v_offset int;
begin
  if not public.is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  v_limit := least(greatest(coalesce(p_page_size, 20), 1), 50);
  v_offset := greatest(coalesce(p_page_offset, 0), 0);

  return query
  select
    pr.id,
    pr.username,
    pr.display_name,
    pr.is_verified,
    (select count(*)::int from public.places pl where pl.owner_id = pr.id) as owned_places_count,
    pr.created_at
  from public.profiles pr
  where pr.account_type = 'owner'
     or exists (select 1 from public.places pl where pl.owner_id = pr.id)
  order by pr.created_at desc
  limit v_limit offset v_offset;
end;
$$;

revoke execute on function public.admin_list_owners(int, int) from public, anon;
grant execute on function public.admin_list_owners(int, int) to authenticated;

-- ------------------------------------------------------------------------------
-- 7. Function: public.admin_review_place(p_place_id, p_decision, p_reason)
-- Approves, rejects, or reopens a place submission and records an audit log entry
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
-- 8. Function: public.admin_review_claim(p_claim_id, p_decision, p_verify, p_reason)
-- Approves or rejects a place ownership claim, assigns ownership, and logs action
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
-- 9. Function: public.admin_set_verified(p_profile_id, p_verified, p_reason)
-- Sets a user profile's verification status and records an audit log entry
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

-- ------------------------------------------------------------------------------
-- 10. Function: public.admin_list_actions(p_page_size, p_page_offset)
-- Lists chronological administrative audit actions with admin username
-- ------------------------------------------------------------------------------
drop function if exists public.admin_list_actions(int, int);

create or replace function public.admin_list_actions(
  p_page_size int default 20,
  p_page_offset int default 0
)
returns table (
  id uuid,
  action text,
  target_type text,
  target_id uuid,
  note text,
  created_at timestamptz,
  admin_username text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit int;
  v_offset int;
begin
  if not public.is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  v_limit := least(greatest(coalesce(p_page_size, 20), 1), 50);
  v_offset := greatest(coalesce(p_page_offset, 0), 0);

  return query
  select
    a.id,
    a.action,
    a.target_type,
    a.target_id,
    a.note,
    a.created_at,
    coalesce(p.username, 'unknown') as admin_username
  from public.admin_actions a
  left join public.profiles p on p.id = a.admin_id
  order by a.created_at desc
  limit v_limit offset v_offset;
end;
$$;

revoke execute on function public.admin_list_actions(int, int) from public, anon;
grant execute on function public.admin_list_actions(int, int) to authenticated;

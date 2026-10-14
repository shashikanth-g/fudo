-- ==============================================================================
-- Migration: 012_add_and_claim_place.sql
-- Description: Place submission, duplicate detection, ownership claiming & admin helpers:
--              1. Storage bucket 'place-media' (public, 2 MB, jpeg/png/webp) + user-folder RLS
--              2. Cover validation trigger validate_place_cover() on public.places
--              3. Submission rate limit trigger limit_place_submissions() (5 places / 24 hours)
--              4. Geospatial duplicate detection RPC find_similar_places()
--              5. Place submission RPC submit_place()
--              6. Place claim RPC claim_place() + constraints on public.place_claims
--              7. Admin workflow helpers (approve_place, reject_place, approve_claim, reject_claim)
-- Order of execution: 12 of 12
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Storage: 'place-media' Bucket & Policies
-- ------------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'place-media',
  'place-media',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "place_media_insert_own" on storage.objects;
create policy "place_media_insert_own"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'place-media'
  and (storage.foldername(name))[1] = (auth.uid())::text
);

drop policy if exists "place_media_delete_own" on storage.objects;
create policy "place_media_delete_own"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'place-media'
  and (storage.foldername(name))[1] = (auth.uid())::text
);

-- ------------------------------------------------------------------------------
-- 2. Cover Validation Trigger on public.places
-- Ensures non-admin user-submitted cover images come exclusively from Fudo storage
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

  new.cover_url := nullif(btrim(new.cover_url), '');

  if new.cover_url is not null then
    v_expected_path := '/storage/v1/object/public/place-media/' || (auth.uid())::text || '/';

    if auth.uid() is null
       or not (new.cover_url like 'https://%')
       or position(v_expected_path in new.cover_url) = 0 then
      raise exception 'Place photos must be uploaded through Fudo';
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
-- 3. Submission Rate Limit Trigger on public.places
-- Limits authenticated users to at most 5 place submissions per rolling 24 hours
-- ------------------------------------------------------------------------------
create index if not exists places_created_by_created_at_idx
  on public.places (created_by, created_at desc);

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

-- ------------------------------------------------------------------------------
-- 4. Geospatial Duplicate Check: find_similar_places()
-- Returns approved places within radius (default 150m, max 500m) with matching name
-- ------------------------------------------------------------------------------
drop function if exists public.find_similar_places(text, double precision, double precision, int);

create or replace function public.find_similar_places(
  p_name text,
  p_lat double precision,
  p_lng double precision,
  p_radius_m int default 150
)
returns table (
  id uuid,
  name text,
  place_type text,
  address text,
  distance_m double precision,
  has_owner boolean
)
language plpgsql
stable
security invoker
set search_path = public, extensions
as $$
declare
  v_point geography;
  v_radius int;
  v_clean_name text;
begin
  if p_lat is null or p_lng is null or p_name is null or trim(p_name) = '' then
    return;
  end if;

  v_point := ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography;
  v_radius := least(greatest(coalesce(p_radius_m, 150), 1), 500);
  v_clean_name := trim(p_name);

  return query
  select
    p.id,
    p.name,
    p.place_type,
    p.address,
    round(ST_Distance(p.location, v_point)::numeric, 1)::double precision as distance_m,
    (p.owner_id is not null) as has_owner
  from public.places p
  where p.status = 'approved'
    and ST_DWithin(p.location, v_point, v_radius)
    and (
      p.name ilike ('%' || v_clean_name || '%')
      or similarity(p.name, v_clean_name) >= 0.35
    )
  order by ST_Distance(p.location, v_point) asc
  limit 5;
end;
$$;

revoke execute on function public.find_similar_places(text, double precision, double precision, int) from public;
grant execute on function public.find_similar_places(text, double precision, double precision, int) to anon, authenticated;

-- ------------------------------------------------------------------------------
-- 5. Place Submission RPC: submit_place()
-- Inserts a new place pending administrator review
-- ------------------------------------------------------------------------------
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
  p_cover_url text default null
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

  -- Insert place (triggers enforce status 'pending', source 'user', created_by auth.uid())
  insert into public.places (
    name,
    place_type,
    location,
    address,
    description,
    price_tier,
    diet_type,
    cover_url,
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
    auth.uid()
  )
  returning id into v_new_id;

  return v_new_id;
end;
$$;

revoke execute on function public.submit_place(text, text, double precision, double precision, text, text, smallint, text, text) from public, anon;
grant execute on function public.submit_place(text, text, double precision, double precision, text, text, smallint, text, text) to authenticated;

-- ------------------------------------------------------------------------------
-- 6. Place Claims: Constraints & claim_place() RPC
-- ------------------------------------------------------------------------------
alter table public.place_claims
  add column if not exists contact_phone text;

alter table public.place_claims
  drop constraint if exists place_claims_contact_phone_check;
alter table public.place_claims
  add constraint place_claims_contact_phone_check
  check (contact_phone is null or length(contact_phone) <= 20);

alter table public.place_claims
  drop constraint if exists place_claims_note_length_check;
alter table public.place_claims
  add constraint place_claims_note_length_check
  check (note is null or length(note) <= 500);

drop function if exists public.claim_place(uuid, text, text);

create or replace function public.claim_place(
  p_place_id uuid,
  p_note text,
  p_contact_phone text default null
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_note text;
  v_phone text;
  v_place_status text;
  v_place_owner_id uuid;
  v_pending_claims int;
  v_new_claim_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required to claim a place';
  end if;

  -- Note validation (at least 10, at most 500 characters)
  v_note := trim(p_note);
  if length(v_note) < 10 then
    raise exception 'Claim note must be at least 10 characters';
  end if;
  if length(v_note) > 500 then
    raise exception 'Claim note cannot exceed 500 characters';
  end if;

  -- Phone validation (optional, max 20 characters)
  v_phone := nullif(trim(p_contact_phone), '');
  if v_phone is not null and length(v_phone) > 20 then
    raise exception 'Contact phone cannot exceed 20 characters';
  end if;

  -- Check place existence and eligibility
  select p.status, p.owner_id
  into v_place_status, v_place_owner_id
  from public.places p
  where p.id = p_place_id;

  if not found then
    raise exception 'Place not found';
  end if;

  if v_place_status <> 'approved' then
    raise exception 'Only approved places can be claimed';
  end if;

  if v_place_owner_id is not null then
    raise exception 'This place already has a verified owner';
  end if;

  -- Maximum 5 pending claims per user
  select count(*)
  into v_pending_claims
  from public.place_claims
  where user_id = auth.uid()
    and status = 'pending';

  if v_pending_claims >= 5 then
    raise exception 'You have reached the maximum of 5 pending claims';
  end if;

  -- Check if user already submitted a claim for this place
  if exists (
    select 1
    from public.place_claims
    where place_id = p_place_id
      and user_id = auth.uid()
  ) then
    raise exception 'You have already submitted a claim for this place';
  end if;

  -- Insert claim
  insert into public.place_claims (
    place_id,
    user_id,
    status,
    note,
    contact_phone
  )
  values (
    p_place_id,
    auth.uid(),
    'pending',
    v_note,
    v_phone
  )
  returning id into v_new_claim_id;

  return v_new_claim_id;
end;
$$;

revoke execute on function public.claim_place(uuid, text, text) from public, anon;
grant execute on function public.claim_place(uuid, text, text) to authenticated;

-- ------------------------------------------------------------------------------
-- 7. Administrator Helpers (SQL Editor execution only)
-- ------------------------------------------------------------------------------

-- approve_place(p_place_id uuid)
drop function if exists public.approve_place(uuid);

create or replace function public.approve_place(p_place_id uuid)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  update public.places
  set status = 'approved',
      updated_at = now()
  where id = p_place_id;

  if not found then
    raise exception 'Place not found with id %', p_place_id;
  end if;
end;
$$;

revoke execute on function public.approve_place(uuid) from public, anon, authenticated;

-- reject_place(p_place_id uuid)
drop function if exists public.reject_place(uuid);

create or replace function public.reject_place(p_place_id uuid)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  update public.places
  set status = 'rejected',
      updated_at = now()
  where id = p_place_id;

  if not found then
    raise exception 'Place not found with id %', p_place_id;
  end if;
end;
$$;

revoke execute on function public.reject_place(uuid) from public, anon, authenticated;

-- approve_claim(p_claim_id uuid, p_verify boolean default true)
drop function if exists public.approve_claim(uuid, boolean);

create or replace function public.approve_claim(
  p_claim_id uuid,
  p_verify boolean default true
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_place_id uuid;
  v_claimant_id uuid;
begin
  select place_id, user_id
  into v_place_id, v_claimant_id
  from public.place_claims
  where id = p_claim_id;

  if not found then
    raise exception 'Place claim not found with id %', p_claim_id;
  end if;

  -- 1. Approve this claim
  update public.place_claims
  set status = 'approved',
      updated_at = now()
  where id = p_claim_id;

  -- 2. Assign ownership of the place
  update public.places
  set owner_id = v_claimant_id,
      updated_at = now()
  where id = v_place_id;

  -- 3. Reject other pending claims for this place
  update public.place_claims
  set status = 'rejected',
      updated_at = now()
  where place_id = v_place_id
    and id <> p_claim_id
    and status = 'pending';

  -- 4. Optionally mark claimant verified
  if coalesce(p_verify, true) then
    update public.profiles
    set is_verified = true,
        updated_at = now()
    where id = v_claimant_id;
  end if;
end;
$$;

revoke execute on function public.approve_claim(uuid, boolean) from public, anon, authenticated;

-- reject_claim(p_claim_id uuid)
drop function if exists public.reject_claim(uuid);

create or replace function public.reject_claim(p_claim_id uuid)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  update public.place_claims
  set status = 'rejected',
      updated_at = now()
  where id = p_claim_id;

  if not found then
    raise exception 'Place claim not found with id %', p_claim_id;
  end if;
end;
$$;

revoke execute on function public.reject_claim(uuid) from public, anon, authenticated;

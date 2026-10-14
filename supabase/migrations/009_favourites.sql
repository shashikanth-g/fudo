-- ==============================================================================
-- Migration: 009_favourites.sql
-- Description: Favourites management:
--              1. Ensure created_at on public.favourites
--              2. get_my_favourites(p_list_type, p_lat, p_lng, p_page_size, p_page_offset) RPC
--              3. Limit trigger: 500 favourites maximum per user
-- Order of execution: 9 of 9
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Ensure created_at on public.favourites
-- ------------------------------------------------------------------------------
alter table public.favourites add column if not exists created_at timestamptz not null default now();

create index if not exists favourites_user_id_created_at_idx
  on public.favourites (user_id, created_at desc);

create index if not exists favourites_user_list_type_idx
  on public.favourites (user_id, list_type, created_at desc);

-- ------------------------------------------------------------------------------
-- 2. get_my_favourites RPC
-- Returns the current authenticated user's saved places, joined with places
-- (only status = 'approved'), optionally filtered by list_type ('want_to_visit' or 'visited'),
-- newest saved first. Page size capped at 50.
-- Distance is computed when p_lat and p_lng are provided.
-- ------------------------------------------------------------------------------
drop function if exists public.get_my_favourites(text, double precision, double precision, int, int);

create or replace function public.get_my_favourites(
  p_list_type text default null,
  p_lat double precision default null,
  p_lng double precision default null,
  p_page_size int default 20,
  p_page_offset int default 0
)
returns table (
  id uuid,
  name text,
  place_type text,
  address text,
  cover_url text,
  price_tier smallint,
  diet_type text,
  rating_avg numeric,
  rating_count int,
  is_open boolean,
  is_owner_verified boolean,
  place_lat double precision,
  place_lng double precision,
  distance_m double precision,
  list_type text,
  saved_at timestamptz
)
language plpgsql
stable
security invoker
set search_path = public, extensions
as $$
declare
  v_limit int := least(greatest(coalesce(p_page_size, 20), 1), 50);
  v_offset int := greatest(coalesce(p_page_offset, 0), 0);
  v_user_point geography := null;
begin
  if p_lat is not null and p_lng is not null then
    v_user_point := ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography;
  end if;

  return query
  select
    p.id,
    p.name,
    p.place_type,
    p.address,
    p.cover_url,
    p.price_tier,
    p.diet_type,
    p.rating_avg,
    p.rating_count,
    public.is_open_now(p.timings) as is_open,
    coalesce(pr.is_verified, false) as is_owner_verified,
    ST_Y(p.location::geometry) as place_lat,
    ST_X(p.location::geometry) as place_lng,
    case
      when v_user_point is not null then ST_Distance(p.location, v_user_point)
      else null
    end as distance_m,
    f.list_type,
    f.created_at as saved_at
  from public.favourites f
  join public.places p on p.id = f.place_id
  left join public.profiles pr on pr.id = p.owner_id
  where f.user_id = auth.uid()
    and p.status = 'approved'
    and (p_list_type is null or f.list_type = p_list_type)
  order by f.created_at desc
  limit v_limit
  offset v_offset;
end;
$$;

revoke execute on function public.get_my_favourites(text, double precision, double precision, int, int) from public, anon;
grant execute on function public.get_my_favourites(text, double precision, double precision, int, int) to authenticated;

-- ------------------------------------------------------------------------------
-- 3. Favourites Per-User Limit Trigger (500 maximum)
-- Enforces a maximum cap of 500 favourites per user.
-- ------------------------------------------------------------------------------
drop trigger if exists limit_favourites_per_user_trigger on public.favourites;
drop function if exists public.limit_favourites_per_user();

create or replace function public.limit_favourites_per_user()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_count int;
begin
  select count(*)
  into v_count
  from public.favourites
  where user_id = NEW.user_id;

  if v_count >= 500 then
    raise exception 'Favourites limit reached (500)';
  end if;

  return NEW;
end;
$$;

create trigger limit_favourites_per_user_trigger
  before insert on public.favourites
  for each row
  execute function public.limit_favourites_per_user();

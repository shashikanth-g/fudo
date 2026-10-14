-- ==============================================================================
-- Migration: 010_reviews_hardening.sql
-- Description: Reviews hardening & Place profile update:
--              1. Recreate get_place_details(p_place_id) with is_mine output column
--              2. Rate limit: limit_reviews_per_day() (20 reviews per 24 hours)
--              3. Normalization: normalize_review() (trim whitespace, empty -> null)
--              4. Constraint: media_urls max 5 items check constraint
-- Order of execution: 10 of 10
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. get_place_details(p_place_id) Update
-- Adds is_mine boolean = (p.owner_id = auth.uid()) (false when owner_id is null or user is unauthenticated).
-- ------------------------------------------------------------------------------
drop function if exists public.get_place_details(uuid);

create or replace function public.get_place_details(p_place_id uuid)
returns table (
  id uuid,
  name text,
  place_type text,
  description text,
  address text,
  cover_url text,
  price_tier smallint,
  diet_type text,
  timings jsonb,
  status text,
  rating_avg numeric,
  rating_count int,
  avg_taste numeric,
  avg_value numeric,
  avg_hygiene numeric,
  is_open boolean,
  is_owner_verified boolean,
  has_owner boolean,
  place_lat double precision,
  place_lng double precision,
  is_mine boolean
)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  with rev_stats as (
    select
      r.place_id,
      round(avg(r.taste), 1) as avg_taste,
      round(avg(r.value), 1) as avg_value,
      round(avg(r.hygiene), 1) as avg_hygiene
    from public.reviews r
    where r.place_id = p_place_id
    group by r.place_id
  )
  select
    p.id,
    p.name,
    p.place_type,
    p.description,
    p.address,
    p.cover_url,
    p.price_tier,
    p.diet_type,
    p.timings,
    p.status,
    p.rating_avg,
    p.rating_count,
    rs.avg_taste,
    rs.avg_value,
    rs.avg_hygiene,
    public.is_open_now(p.timings) as is_open,
    coalesce(pr.is_verified, false) as is_owner_verified,
    (p.owner_id is not null) as has_owner,
    ST_Y(p.location::geometry) as place_lat,
    ST_X(p.location::geometry) as place_lng,
    coalesce(p.owner_id = auth.uid(), false) as is_mine
  from public.places p
  left join public.profiles pr on pr.id = p.owner_id
  left join rev_stats rs on rs.place_id = p.id
  where p.id = p_place_id;
$$;

revoke execute on function public.get_place_details(uuid) from public;
grant execute on function public.get_place_details(uuid) to anon, authenticated;

-- ------------------------------------------------------------------------------
-- 2. Rate Limit: limit_reviews_per_day()
-- Prevents abuse by limiting each user to at most 20 reviews in any rolling 24-hour window.
-- ------------------------------------------------------------------------------
create index if not exists reviews_user_id_created_at_idx
  on public.reviews (user_id, created_at desc);

drop trigger if exists limit_reviews_per_day_trigger on public.reviews;
drop function if exists public.limit_reviews_per_day();

create or replace function public.limit_reviews_per_day()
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
  from public.reviews
  where user_id = NEW.user_id
    and created_at >= (now() - interval '24 hours');

  if v_count >= 20 then
    raise exception 'Daily review limit reached';
  end if;

  return NEW;
end;
$$;

create trigger limit_reviews_per_day_trigger
  before insert on public.reviews
  for each row
  execute function public.limit_reviews_per_day();

-- ------------------------------------------------------------------------------
-- 3. Normalization: normalize_review()
-- Trims surrounding whitespace and converts empty string body to null.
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
  NEW.body := nullif(btrim(NEW.body), '');
  return NEW;
end;
$$;

create trigger normalize_review_trigger
  before insert or update on public.reviews
  for each row
  execute function public.normalize_review();

-- ------------------------------------------------------------------------------
-- 4. Constraint: media_urls limit (at most 5 items)
-- Added NOT VALID then validated to make it safe to execute on existing databases.
-- ------------------------------------------------------------------------------
alter table public.reviews
  drop constraint if exists reviews_media_urls_limit_check;

alter table public.reviews
  add constraint reviews_media_urls_limit_check
  check (cardinality(media_urls) <= 5)
  not valid;

alter table public.reviews
  validate constraint reviews_media_urls_limit_check;

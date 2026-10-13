-- ==============================================================================
-- Migration: 007_search_v2.sql
-- Description: Search v2 upgrade:
--              1. is_open_now(timings, at_time) helper supporting overnight shifts
--              2. search_places() v2 with diets & open_now filters and place_lat/place_lng/is_open outputs
--              3. search_suggestions() autocomplete RPC for dishes and places
--              4. profiles.display_name <= 50 check constraint
-- Order of execution: 7 of 7
--
-- TIMINGS JSONB FORMAT (public.places.timings):
-- Stored as a JSON object with:
--   - "open": string in 24h format "HH:MI" (e.g. "07:30", "16:00", "12:00")
--   - "close": string in 24h format "HH:MI" (e.g. "21:00", "22:30", "01:00", "00:00")
--   - "days": jsonb array of day strings (e.g. ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] or ["Everyday"])
-- Examples from 004_seed_sample_data.sql:
--   {"open": "16:00", "close": "22:30", "days": ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]}
--   {"open": "07:30", "close": "21:00", "days": ["Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]}
--   {"open": "08:00", "close": "23:00", "days": ["Everyday"]}
--   {"open": "12:00", "close": "01:00", "days": ["Everyday"]}  -- Overnight range passing midnight
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. is_open_now() Helper Function
-- Evaluates whether a place is currently open based on places.timings jsonb.
-- Supports overnight ranges passing midnight (close earlier than open).
-- Uses Asia/Kolkata timezone (comment: per-place timezones come later).
-- Returns NULL when timings is null or empty (meaning unknown).
-- ------------------------------------------------------------------------------
drop function if exists public.is_open_now(jsonb, timestamptz);

create or replace function public.is_open_now(
  timings jsonb,
  at_time timestamptz default now()
)
returns boolean
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_open_str text;
  v_close_str text;
  v_open_time time;
  v_close_time time;
  v_days jsonb;
  v_local_ts timestamp;
  v_curr_time time;
  v_curr_day text;
  v_prev_day text;
  v_curr_day_match boolean;
  v_prev_day_match boolean;
begin
  -- Return NULL when timings is null, empty object, or non-object (unknown)
  if timings is null or timings = '{}'::jsonb or jsonb_typeof(timings) <> 'object' then
    return null;
  end if;

  v_open_str := timings->>'open';
  v_close_str := timings->>'close';
  v_days := timings->'days';

  -- If required fields are missing or empty, status is unknown
  if v_open_str is null or v_close_str is null or v_days is null or
     jsonb_typeof(v_days) <> 'array' or jsonb_array_length(v_days) = 0 then
    return null;
  end if;

  -- Safely parse time values
  begin
    v_open_time := v_open_str::time;
    v_close_time := v_close_str::time;
  exception when others then
    return null;
  end;

  -- Asia/Kolkata timezone for day and time (comment: per-place timezones come later)
  v_local_ts := at_time at time zone 'Asia/Kolkata';
  v_curr_time := v_local_ts::time;
  v_curr_day := to_char(v_local_ts, 'Dy');
  v_prev_day := to_char(v_local_ts - interval '1 day', 'Dy');

  -- Check if current day or previous day matches the active days list
  select exists (
    select 1
    from jsonb_array_elements_text(v_days) elem
    where lower(elem) in ('everyday', lower(v_curr_day))
  ) into v_curr_day_match;

  select exists (
    select 1
    from jsonb_array_elements_text(v_days) elem
    where lower(elem) in ('everyday', lower(v_prev_day))
  ) into v_prev_day_match;

  -- Case A: Standard daytime range (e.g. 07:30 to 21:00)
  if v_open_time < v_close_time then
    return v_curr_day_match and (v_curr_time >= v_open_time and v_curr_time < v_close_time);

  -- Case B: Overnight range passing midnight (e.g. 18:00 to 02:00, or 12:00 to 00:00)
  elsif v_open_time > v_close_time then
    return (v_curr_day_match and v_curr_time >= v_open_time) or
           (v_prev_day_match and v_curr_time < v_close_time);

  -- Case C: 24-hour range (open == close, e.g. 00:00 to 00:00)
  else
    return v_curr_day_match;
  end if;
end;
$$;

revoke execute on function public.is_open_now(jsonb, timestamptz) from public;
grant execute on function public.is_open_now(jsonb, timestamptz) to anon, authenticated;

-- ------------------------------------------------------------------------------
-- 2. search_places() V2 Geospatial, Dietary & Open-Now Search Function
-- ------------------------------------------------------------------------------
-- Drop v1 signature before recreating with v2 arguments
drop function if exists public.search_places(
  text,
  double precision,
  double precision,
  integer,
  text[],
  smallint[],
  numeric,
  integer,
  integer
);

-- Drop v2 signature to allow changing return table column names cleanly
drop function if exists public.search_places(
  text,
  double precision,
  double precision,
  integer,
  text[],
  smallint[],
  numeric,
  integer,
  integer,
  text[],
  boolean
);

create or replace function public.search_places(
  q text default null,
  lat double precision default null,
  lng double precision default null,
  radius_m int default 5000,
  types text[] default null,
  tiers smallint[] default null,
  min_rating numeric default 0,
  page_size int default 20,
  page_offset int default 0,
  diets text[] default null,
  open_now boolean default false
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
  distance_m double precision,
  quality_score numeric,
  is_owner_verified boolean,
  is_open boolean,
  place_lat double precision,
  place_lng double precision
)
language plpgsql
stable
security invoker
set search_path = public, extensions
as $$
declare
  v_user_location geography;
  v_limit int;
  v_offset int;
  v_query text;
  v_radius_m int;
  v_types text[];
  v_tiers smallint[];
  v_diets text[];
  v_min_rating numeric;
  v_open_now boolean;
begin
  -- Validate and cap pagination parameters (maximum 50 items per page)
  v_limit := least(greatest(coalesce(search_places.page_size, 20), 1), 50);
  v_offset := greatest(coalesce(search_places.page_offset, 0), 0);
  v_query := trim(coalesce(search_places.q, ''));
  v_radius_m := search_places.radius_m;
  v_types := search_places.types;
  v_tiers := search_places.tiers;
  v_diets := search_places.diets;
  v_min_rating := search_places.min_rating;
  v_open_now := coalesce(search_places.open_now, false);

  if search_places.lat is not null and search_places.lng is not null then
    v_user_location := ST_SetSRID(ST_MakePoint(search_places.lng, search_places.lat), 4326)::geography;
  else
    v_user_location := null;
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
    case
      when v_user_location is not null then ST_Distance(p.location, v_user_location)
      else null
    end as distance_m,
    public.place_quality_score(p.rating_avg, p.rating_count) as quality_score,
    coalesce(pr.is_verified, false) as is_owner_verified,
    public.is_open_now(p.timings) as is_open,
    ST_Y(p.location::geometry) as place_lat,
    ST_X(p.location::geometry) as place_lng
  from public.places p
  left join public.profiles pr on pr.id = p.owner_id
  where p.status = 'approved'
    and (v_types is null or p.place_type = any(v_types))
    and (v_tiers is null or p.price_tier = any(v_tiers))
    and (v_diets is null or p.diet_type = any(v_diets))
    and (v_min_rating is null or p.rating_avg >= v_min_rating)
    and (coalesce(v_open_now, false) = false or public.is_open_now(p.timings) is true)
    and (
      v_user_location is null
      or v_radius_m is null
      or ST_DWithin(p.location, v_user_location, v_radius_m)
    )
    and (
      v_query = ''
      or p.name ilike ('%' || v_query || '%')
      or p.name % v_query
      or exists (
        select 1
        from public.place_dishes pd
        join public.dishes d on d.id = pd.dish_id
        where pd.place_id = p.id
          and (d.name ilike ('%' || v_query || '%') or d.name % v_query)
      )
    )
  order by
    quality_score desc,
    distance_m asc nulls last
  limit v_limit
  offset v_offset;
end;
$$;

revoke execute on function public.search_places(
  text,
  double precision,
  double precision,
  integer,
  text[],
  smallint[],
  numeric,
  integer,
  integer,
  text[],
  boolean
) from public;

grant execute on function public.search_places(
  text,
  double precision,
  double precision,
  integer,
  text[],
  smallint[],
  numeric,
  integer,
  integer,
  text[],
  boolean
) to anon, authenticated;

-- ------------------------------------------------------------------------------
-- 3. search_suggestions() Autocomplete RPC
-- Returns fast suggestions for dishes and approved places.
-- Dishes listed first, followed by places; ranked by prefix then similarity.
-- Returns nothing when trim(q) has fewer than 2 characters.
-- Max items capped between 1 and 15 (default 8).
-- ------------------------------------------------------------------------------
drop function if exists public.search_suggestions(text, integer);
create or replace function public.search_suggestions(
  q text,
  max_items int default 8
)
returns table (
  kind text,
  label text
)
language plpgsql
stable
security invoker
set search_path = public, extensions
as $$
declare
  v_q text;
  v_limit int;
begin
  v_q := trim(coalesce(search_suggestions.q, ''));
  if char_length(v_q) < 2 then
    return;
  end if;

  v_limit := least(greatest(coalesce(search_suggestions.max_items, 8), 1), 15);

  return query
  with candidates as (
    -- 1. Distinct dish names linked to at least one approved place
    select distinct
      'dish'::text as item_kind,
      d.name as item_label,
      case
        when lower(d.name) like lower(v_q) || '%' then 1
        when lower(d.name) like '%' || lower(v_q) || '%' then 2
        else 3
      end as match_tier,
      similarity(d.name, v_q) as sim
    from public.dishes d
    join public.place_dishes pd on pd.dish_id = d.id
    join public.places p on p.id = pd.place_id
    where p.status = 'approved'
      and (
        d.name ilike ('%' || v_q || '%')
        or d.name % v_q
      )

    union all

    -- 2. Approved place names
    select
      'place'::text as item_kind,
      p.name as item_label,
      case
        when lower(p.name) like lower(v_q) || '%' then 1
        when lower(p.name) like '%' || lower(v_q) || '%' then 2
        else 3
      end as match_tier,
      similarity(p.name, v_q) as sim
    from public.places p
    where p.status = 'approved'
      and (
        p.name ilike ('%' || v_q || '%')
        or p.name % v_q
      )
  )
  select
    c.item_kind as kind,
    c.item_label as label
  from candidates c
  order by
    case when c.item_kind = 'dish' then 1 else 2 end,
    c.match_tier asc,
    c.sim desc,
    char_length(c.item_label) asc,
    c.item_label asc
  limit v_limit;
end;
$$;

revoke execute on function public.search_suggestions(text, integer) from public;
grant execute on function public.search_suggestions(text, integer) to anon, authenticated;

-- ------------------------------------------------------------------------------
-- 4. Limits: profiles.display_name Character Length Check Constraint
-- Adds check constraint char_length(display_name) <= 50 (NOT VALID, then VALIDATE).
-- ------------------------------------------------------------------------------
alter table public.profiles
  drop constraint if exists profiles_display_name_length_check;

alter table public.profiles
  add constraint profiles_display_name_length_check
  check (char_length(display_name) <= 50)
  not valid;

alter table public.profiles
  validate constraint profiles_display_name_length_check;

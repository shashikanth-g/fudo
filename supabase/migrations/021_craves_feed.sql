-- ==============================================================================
-- Migration: 021_craves_feed.sql
-- Description: Craves food discovery feed RPC & supporting performance indexes:
--              1. Composite partial index on public.posts (place_id) where status = 'active'
--              2. GiST spatial index on public.places (location)
--              3. Security invoker RPC public.get_craves_feed() with scope ('nearby' / 'all'),
--                 distance calculation, 72-hour half-life engagement scoring, and stable ordering
-- Order of execution: 21
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Performance Indexes
-- ------------------------------------------------------------------------------

-- Ensure fast lookups for active posts by place
create index if not exists idx_posts_place_active
  on public.posts (place_id)
  where status = 'active';

-- Ensure spatial GiST index exists on places location
create index if not exists places_location_gist
  on public.places using gist (location);

-- ------------------------------------------------------------------------------
-- 2. Function: public.get_craves_feed
-- Returns ranked community posts for the Craves feed with author profile info,
-- place details, open status, distance, and 72-hour decay score.
-- ------------------------------------------------------------------------------
drop function if exists public.get_craves_feed(text, double precision, double precision, int, int, int);

create or replace function public.get_craves_feed(
  p_scope text,
  p_lat double precision default null,
  p_lng double precision default null,
  p_radius_m int default 25000,
  p_page_size int default 10,
  p_page_offset int default 0
)
returns table (
  post_id uuid,
  author_id uuid,
  author_username text,
  author_display_name text,
  author_avatar_url text,
  author_is_verified boolean,
  place_id uuid,
  place_name text,
  place_type text,
  place_price_tier smallint,
  place_diet_type text,
  place_rating_avg numeric,
  place_rating_count int,
  place_is_open boolean,
  place_lat double precision,
  place_lng double precision,
  distance_m double precision,
  media_type text,
  media_urls text[],
  thumbnail_url text,
  caption text,
  dish_name text,
  like_count int,
  comment_count int,
  created_at timestamptz,
  feed_score double precision
)
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_origin public.geography := null;
  v_effective_radius double precision;
  v_limit int;
  v_offset int;
begin
  -- 1. Validate feed scope
  if p_scope is null or p_scope not in ('nearby', 'all') then
    raise exception 'Invalid feed scope';
  end if;

  -- 2. Validate coordinates for nearby scope
  if p_scope = 'nearby' and (p_lat is null or p_lng is null) then
    raise exception 'Location required for nearby feed';
  end if;

  -- 3. Construct origin geography point if coordinates are provided
  if p_lat is not null and p_lng is not null then
    v_origin := public.ST_SetSRID(public.ST_MakePoint(p_lng, p_lat), 4326)::public.geography;
  end if;

  -- 4. Calculate effective radius (capped at 100 km, minimum 1 m)
  v_effective_radius := greatest(1.0, least(coalesce(p_radius_m, 25000)::double precision, 100000.0));

  -- 5. Calculate pagination bounds (default 10, capped at 20; offset at least 0)
  v_limit := greatest(1, least(coalesce(p_page_size, 10), 20));
  v_offset := greatest(0, coalesce(p_page_offset, 0));

  -- 6. Query scored posts
  return query
  with scored_posts as (
    select
      po.id as post_id,
      po.user_id as author_id,
      pr.username as author_username,
      pr.display_name as author_display_name,
      pr.avatar_url as author_avatar_url,
      pr.is_verified as author_is_verified,
      pl.id as place_id,
      pl.name as place_name,
      pl.place_type as place_type,
      pl.price_tier as place_price_tier,
      pl.diet_type as place_diet_type,
      pl.rating_avg as place_rating_avg,
      pl.rating_count as place_rating_count,
      public.is_open_now(pl.timings) as place_is_open,
      public.ST_Y(pl.location::public.geometry) as place_lat,
      public.ST_X(pl.location::public.geometry) as place_lng,
      case
        when v_origin is not null then public.ST_Distance(pl.location, v_origin)::double precision
        else null
      end as distance_m,
      po.media_type as media_type,
      po.media_urls as media_urls,
      po.thumbnail_url as thumbnail_url,
      po.caption as caption,
      po.dish_name as dish_name,
      po.like_count as like_count,
      po.comment_count as comment_count,
      po.created_at as created_at,
      ((1 + 3 * po.like_count + 5 * po.comment_count + 2 * ln(1 + coalesce(pr.followers_count, 0)))
        * power(0.5::double precision, extract(epoch from (now() - po.created_at)) / 3600.0 / 72.0))::double precision as feed_score
    from public.posts po
    join public.places pl on pl.id = po.place_id
    join public.profiles pr on pr.id = po.user_id
    where po.status = 'active'
      and pl.status = 'approved'
      and (
        p_scope = 'all'
        or (v_origin is not null and public.ST_DWithin(pl.location, v_origin, v_effective_radius))
      )
  )
  select
    sp.post_id,
    sp.author_id,
    sp.author_username,
    sp.author_display_name,
    sp.author_avatar_url,
    sp.author_is_verified,
    sp.place_id,
    sp.place_name,
    sp.place_type,
    sp.place_price_tier,
    sp.place_diet_type,
    sp.place_rating_avg,
    sp.place_rating_count,
    sp.place_is_open,
    sp.place_lat,
    sp.place_lng,
    sp.distance_m,
    sp.media_type,
    sp.media_urls,
    sp.thumbnail_url,
    sp.caption,
    sp.dish_name,
    sp.like_count,
    sp.comment_count,
    sp.created_at,
    sp.feed_score
  from scored_posts sp
  order by sp.feed_score desc, sp.created_at desc, sp.post_id
  limit v_limit
  offset v_offset;
end;
$$;

-- ------------------------------------------------------------------------------
-- 3. Grants & Permissions
-- ------------------------------------------------------------------------------
revoke execute on function public.get_craves_feed(text, double precision, double precision, int, int, int) from public;
grant execute on function public.get_craves_feed(text, double precision, double precision, int, int, int) to anon, authenticated;


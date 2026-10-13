-- ==============================================================================
-- Migration: 008_place_profile.sql
-- Description: Place profile and reviews RPC functions:
--              1. get_place_details(p_place_id) -> Detailed place metadata, ratings, open status, coordinates
--              2. get_place_reviews(p_place_id, p_page_size, p_page_offset) -> Paginated reviews with reviewer profile and owner reply
-- Order of execution: 8 of 8
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. get_place_details(p_place_id)
-- Returns comprehensive details for a single place by ID.
-- Follows RLS: unapproved places are visible only to their creator, owner, or an admin.
-- Calculates aggregated taste, value, and hygiene scores from existing reviews.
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
  place_lng double precision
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
    ST_X(p.location::geometry) as place_lng
  from public.places p
  left join public.profiles pr on pr.id = p.owner_id
  left join rev_stats rs on rs.place_id = p.id
  where p.id = p_place_id;
$$;

revoke execute on function public.get_place_details(uuid) from public;
grant execute on function public.get_place_details(uuid) to anon, authenticated;

-- ------------------------------------------------------------------------------
-- 2. get_place_reviews(p_place_id, p_page_size, p_page_offset)
-- Returns paginated reviews for a place, newest first.
-- Joined with reviewer profiles and left-joined with review replies from place owners.
-- Page size is capped at 30 items.
-- ------------------------------------------------------------------------------
drop function if exists public.get_place_reviews(uuid, int, int);

create or replace function public.get_place_reviews(
  p_place_id uuid,
  p_page_size int default 10,
  p_page_offset int default 0
)
returns table (
  id uuid,
  user_id uuid,
  username text,
  display_name text,
  avatar_url text,
  is_reviewer_verified boolean,
  rating smallint,
  taste smallint,
  value smallint,
  hygiene smallint,
  body text,
  media_urls text[],
  created_at timestamptz,
  reply_body text,
  reply_at timestamptz
)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  select
    r.id,
    r.user_id,
    pr.username,
    pr.display_name,
    pr.avatar_url,
    coalesce(pr.is_verified, false) as is_reviewer_verified,
    r.rating,
    r.taste,
    r.value,
    r.hygiene,
    r.body,
    r.media_urls,
    r.created_at,
    rr.body as reply_body,
    rr.created_at as reply_at
  from public.reviews r
  join public.profiles pr on pr.id = r.user_id
  left join public.review_replies rr on rr.review_id = r.id
  where r.place_id = p_place_id
  order by r.created_at desc
  limit least(greatest(coalesce(p_page_size, 10), 1), 30)
  offset greatest(coalesce(p_page_offset, 0), 0);
$$;

revoke execute on function public.get_place_reviews(uuid, int, int) from public;
grant execute on function public.get_place_reviews(uuid, int, int) to anon, authenticated;

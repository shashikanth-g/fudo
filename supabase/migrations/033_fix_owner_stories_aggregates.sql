-- ==============================================================================
-- Migration: 033_fix_owner_stories_aggregates.sql
-- Description: Fixes PostgreSQL ERROR 42883: function max(uuid) does not exist
--              in get_nearby_owner_stories and get_places_story_status by replacing
--              aggregate max() over UUID with deterministic array_agg(...) order.
-- Safe to rerun: Uses drop function if exists before create or replace.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. RPC: get_nearby_owner_stories
-- Returns approved places within radius having at least one active, unexpired
-- public owner story whose author is not blocked with the caller.
-- ------------------------------------------------------------------------------

drop function if exists public.get_nearby_owner_stories(double precision, double precision, int, int);

create or replace function public.get_nearby_owner_stories(
  p_lat double precision,
  p_lng double precision,
  p_radius_m int default 10000,
  p_page_size int default 20
)
returns table (
  place_id uuid,
  place_name text,
  place_cover_url text,
  place_type text,
  owner_id uuid,
  owner_display_name text,
  story_count int,
  unseen_count int,
  has_unseen boolean,
  latest_story_at timestamptz,
  latest_label text,
  distance_m double precision
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid;
  v_point public.geography;
  v_radius int;
  v_limit int;
begin
  v_my_id := auth.uid();
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  if p_lat is null or p_lng is null then
    raise exception 'Location required';
  end if;

  v_point := public.ST_SetSRID(public.ST_MakePoint(p_lng, p_lat), 4326)::public.geography;
  v_radius := least(greatest(coalesce(p_radius_m, 10000), 1), 50000);
  v_limit := least(greatest(coalesce(p_page_size, 20), 1), 30);

  return query
  with visible_place_stories as (
    select
      s.id as story_id,
      s.place_id,
      s.user_id,
      s.label,
      s.created_at,
      case
        when s.user_id <> v_my_id and sv.viewer_id is null then 1
        else 0
      end as is_unseen
    from public.stories s
    join public.places pl
      on pl.id = s.place_id
     and pl.status = 'approved'
    left join public.story_views sv
      on sv.story_id = s.id
     and sv.viewer_id = v_my_id
    where s.audience = 'public'
      and s.status = 'active'
      and s.expires_at > now()
      and s.place_id is not null
      and public.ST_DWithin(pl.location, v_point, v_radius)
      and public.story_is_visible(s.user_id, 'public')
  ),
  aggregated_places as (
    select
      vps.place_id,
      count(*)::int as total_stories,
      sum(vps.is_unseen)::int as total_unseen,
      max(vps.created_at) as max_story_at,
      (array_agg(vps.label order by vps.created_at desc, vps.story_id desc))[1] as top_label,
      (array_agg(vps.user_id order by vps.created_at desc, vps.story_id desc))[1] as top_user_id
    from visible_place_stories vps
    group by vps.place_id
  )
  select
    pl.id as place_id,
    pl.name as place_name,
    pl.cover_url as place_cover_url,
    pl.place_type,
    coalesce(pl.owner_id, ag.top_user_id) as owner_id,
    pr.display_name as owner_display_name,
    ag.total_stories as story_count,
    ag.total_unseen as unseen_count,
    (ag.total_unseen > 0) as has_unseen,
    ag.max_story_at as latest_story_at,
    ag.top_label as latest_label,
    public.ST_Distance(pl.location, v_point)::double precision as distance_m
  from aggregated_places ag
  join public.places pl
    on pl.id = ag.place_id
   and pl.status = 'approved'
  left join public.profiles pr
    on pr.id = coalesce(pl.owner_id, ag.top_user_id)
  order by
    (ag.total_unseen > 0) desc,
    ag.max_story_at desc,
    pl.id asc
  limit v_limit;
end;
$$;

revoke execute on function public.get_nearby_owner_stories(double precision, double precision, int, int) from public, anon;
grant execute on function public.get_nearby_owner_stories(double precision, double precision, int, int) to authenticated;

-- ------------------------------------------------------------------------------
-- 2. RPC: get_places_story_status
-- Returns story indicator status for up to 50 places in batch.
-- ------------------------------------------------------------------------------

drop function if exists public.get_places_story_status(uuid[]);

create or replace function public.get_places_story_status(
  p_place_ids uuid[]
)
returns table (
  place_id uuid,
  owner_id uuid,
  story_count int,
  unseen_count int,
  has_unseen boolean,
  latest_story_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid;
begin
  v_my_id := auth.uid();
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  if p_place_ids is null or coalesce(array_length(p_place_ids, 1), 0) = 0 then
    return;
  end if;

  return query
  with target_places as (
    select distinct elem.p_id
      from unnest(p_place_ids[1:50]) as elem(p_id)
     where elem.p_id is not null
  ),
  visible_place_stories as (
    select
      s.id as story_id,
      s.place_id,
      s.user_id,
      s.created_at,
      case
        when s.user_id <> v_my_id and sv.viewer_id is null then 1
        else 0
      end as is_unseen
    from public.stories s
    join target_places tp
      on tp.p_id = s.place_id
    join public.places pl
      on pl.id = s.place_id
     and pl.status = 'approved'
    left join public.story_views sv
      on sv.story_id = s.id
     and sv.viewer_id = v_my_id
    where s.audience = 'public'
      and s.status = 'active'
      and s.expires_at > now()
      and public.story_is_visible(s.user_id, 'public')
  ),
  aggregated_places as (
    select
      vps.place_id,
      count(*)::int as total_stories,
      sum(vps.is_unseen)::int as total_unseen,
      max(vps.created_at) as max_story_at,
      (array_agg(vps.user_id order by vps.created_at desc, vps.story_id desc))[1] as top_user_id
    from visible_place_stories vps
    group by vps.place_id
  )
  select
    pl.id as place_id,
    coalesce(pl.owner_id, ag.top_user_id) as owner_id,
    ag.total_stories as story_count,
    ag.total_unseen as unseen_count,
    (ag.total_unseen > 0) as has_unseen,
    ag.max_story_at as latest_story_at
  from aggregated_places ag
  join public.places pl
    on pl.id = ag.place_id
   and pl.status = 'approved'
  order by
    (ag.total_unseen > 0) desc,
    ag.max_story_at desc,
    pl.id asc;
end;
$$;

revoke execute on function public.get_places_story_status(uuid[]) from public, anon;
grant execute on function public.get_places_story_status(uuid[]) to authenticated;

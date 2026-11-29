-- ==============================================================================
-- Migration: 037_owner_insights.sql
-- Description: Place event tracking and owner insights (summary metrics,
--              daily trends, view hours, top posts, owner portfolio overview).
-- Adheres strictly to PROJECT_RULES.md:
--   - Safe to run twice (idempotent table, indexes, constraints, functions)
--   - No schema qualification for SQL constructs (coalesce, greatest, least)
--   - All tables qualified as public.<table_name> with table aliases
--   - All writes inside SECURITY DEFINER functions with search_path = ''
--   - RLS enabled with NO direct policies or client grants on public.place_events
--   - Client functions check auth.uid() != null and are granted only to authenticated
--   - Output columns never clash with parameter names (all parameters start with p_)
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Table: public.place_events
-- Stores high-volume telemetry events ('view', 'directions', 'share') for places.
-- Viewer IDs are stored purely for deduplication and rate limiting, never exposed.
-- ------------------------------------------------------------------------------
create table if not exists public.place_events (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references public.places(id) on delete cascade,
  viewer_id uuid references public.profiles(id) on delete set null,
  event text not null check (event in ('view', 'directions', 'share')),
  created_at timestamptz not null default now()
);

-- Indexes for efficient place aggregations and deduplication checks
create index if not exists idx_place_events_place_created
  on public.place_events (place_id, created_at desc);

create index if not exists idx_place_events_place_event_created
  on public.place_events (place_id, event, created_at desc);

create index if not exists idx_place_events_viewer_created
  on public.place_events (viewer_id, created_at desc);

-- RLS: strictly locked down, no client policies, revoke all direct access
alter table public.place_events enable row level security;
revoke all on table public.place_events from public, anon, authenticated;


-- ------------------------------------------------------------------------------
-- 2. RPC: public.track_place_event(p_place_id, p_event)
-- Telemetry event recorder with strict rate limiting and deduplication.
-- Returns silently (no insert) if:
--   - place does not exist or is not approved
--   - viewer is the place owner (owners do not inflate their own metrics)
--   - viewer is an admin (internal traffic ignored)
--   - deduplicated: same event for same place within 30 min (view) or 5 min (directions/share)
--   - rate limited: viewer has created >= 300 events in the last hour
-- ------------------------------------------------------------------------------
drop function if exists public.track_place_event(uuid, text);

create or replace function public.track_place_event(
  p_place_id uuid,
  p_event text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller_id uuid;
  v_place_owner_id uuid;
  v_place_status text;
  v_dedupe_interval interval;
  v_recent_event_count int;
begin
  -- Authenticated check
  v_caller_id := auth.uid();
  if v_caller_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  -- Validate allowed event types
  if p_event is null or p_event not in ('view', 'directions', 'share') then
    raise exception 'Invalid event';
  end if;

  -- 1. Check if place exists and is approved; get place owner_id
  select p.owner_id, p.status
  into v_place_owner_id, v_place_status
  from public.places p
  where p.id = p_place_id;

  if not found or v_place_status != 'approved' then
    return;
  end if;

  -- 2. Owner visit check: owners cannot inflate their own place metrics
  if v_place_owner_id = v_caller_id then
    return;
  end if;

  -- 3. Admin visit check: internal admin views are ignored
  if public.is_admin() then
    return;
  end if;

  -- 4. Deduplication: same event for same place within 30m (view) or 5m (directions/share)
  v_dedupe_interval := case when p_event = 'view' then interval '30 minutes' else interval '5 minutes' end;

  if exists (
    select 1
    from public.place_events pe
    where pe.viewer_id = v_caller_id
      and pe.place_id = p_place_id
      and pe.event = p_event
      and pe.created_at >= (now() - v_dedupe_interval)
  ) then
    return;
  end if;

  -- 5. Rate limit: max 300 events per caller in the last hour
  select count(*)::int
  into v_recent_event_count
  from public.place_events pe
  where pe.viewer_id = v_caller_id
    and pe.created_at >= (now() - interval '1 hour');

  if v_recent_event_count >= 300 then
    return;
  end if;

  -- Record telemetry event
  insert into public.place_events (
    place_id,
    viewer_id,
    event
  ) values (
    p_place_id,
    v_caller_id,
    p_event
  );
end;
$$;

revoke execute on function public.track_place_event(uuid, text) from public, anon;
grant execute on function public.track_place_event(uuid, text) to authenticated;


-- ------------------------------------------------------------------------------
-- 3. Private Helper: public.can_see_place_insights(p_place_id)
-- Checks whether auth.uid() owns the place or is an admin.
-- Revoked from public, anon, and authenticated (internal SECURITY DEFINER use only).
-- ------------------------------------------------------------------------------
drop function if exists public.can_see_place_insights(uuid);

create or replace function public.can_see_place_insights(
  p_place_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.places p
    where p.id = p_place_id
      and (p.owner_id = auth.uid() or public.is_admin())
  );
$$;

revoke execute on function public.can_see_place_insights(uuid) from public, anon, authenticated;


-- ------------------------------------------------------------------------------
-- 4. RPC: public.get_place_insights_summary(p_place_id, p_days)
-- Returns exactly ten metric rows comparing the current window [now() - p_days, now())
-- against the previous window [now() - 2*p_days, now() - p_days).
-- Order of metrics:
--   1. 'views'
--   2. 'unique_viewers'
--   3. 'directions'
--   4. 'shares'
--   5. 'saves'
--   6. 'yums'
--   7. 'comments'
--   8. 'reviews'
--   9. 'story_views'
--  10. 'posts'
-- ------------------------------------------------------------------------------
drop function if exists public.get_place_insights_summary(uuid, int);

create or replace function public.get_place_insights_summary(
  p_place_id uuid,
  p_days int default 7
)
returns table (
  metric text,
  current_value int,
  previous_value int
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cur_start timestamptz;
  v_cur_end timestamptz;
  v_prev_start timestamptz;
  v_prev_end timestamptz;

  v_views_cur int;
  v_views_prev int;
  v_uniq_cur int;
  v_uniq_prev int;
  v_dir_cur int;
  v_dir_prev int;
  v_share_cur int;
  v_share_prev int;

  v_saves_cur int;
  v_saves_prev int;

  v_yums_cur int;
  v_yums_prev int;

  v_comments_cur int;
  v_comments_prev int;

  v_reviews_cur int;
  v_reviews_prev int;

  v_story_views_cur int;
  v_story_views_prev int;

  v_posts_cur int;
  v_posts_prev int;
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  if p_days not in (7, 30) then
    raise exception 'Choose 7 or 30 days';
  end if;

  if not public.can_see_place_insights(p_place_id) then
    raise exception 'Only the place owner can see insights' using errcode = '42501';
  end if;

  v_cur_end := now();
  v_cur_start := v_cur_end - (p_days * interval '1 day');
  v_prev_end := v_cur_start;
  v_prev_start := v_cur_end - ((2 * p_days) * interval '1 day');

  -- 1. views, 2. unique_viewers, 3. directions, 4. shares
  select
    count(*) filter (where pe.event = 'view' and pe.created_at >= v_cur_start and pe.created_at < v_cur_end)::int,
    count(*) filter (where pe.event = 'view' and pe.created_at >= v_prev_start and pe.created_at < v_prev_end)::int,
    count(distinct pe.viewer_id) filter (where pe.event = 'view' and pe.viewer_id is not null and pe.created_at >= v_cur_start and pe.created_at < v_cur_end)::int,
    count(distinct pe.viewer_id) filter (where pe.event = 'view' and pe.viewer_id is not null and pe.created_at >= v_prev_start and pe.created_at < v_prev_end)::int,
    count(*) filter (where pe.event = 'directions' and pe.created_at >= v_cur_start and pe.created_at < v_cur_end)::int,
    count(*) filter (where pe.event = 'directions' and pe.created_at >= v_prev_start and pe.created_at < v_prev_end)::int,
    count(*) filter (where pe.event = 'share' and pe.created_at >= v_cur_start and pe.created_at < v_cur_end)::int,
    count(*) filter (where pe.event = 'share' and pe.created_at >= v_prev_start and pe.created_at < v_prev_end)::int
  into
    v_views_cur,
    v_views_prev,
    v_uniq_cur,
    v_uniq_prev,
    v_dir_cur,
    v_dir_prev,
    v_share_cur,
    v_share_prev
  from public.place_events pe
  where pe.place_id = p_place_id
    and pe.created_at >= v_prev_start
    and pe.created_at < v_cur_end;

  -- 5. saves (favourites)
  select
    count(*) filter (where f.created_at >= v_cur_start and f.created_at < v_cur_end)::int,
    count(*) filter (where f.created_at >= v_prev_start and f.created_at < v_prev_end)::int
  into
    v_saves_cur,
    v_saves_prev
  from public.favourites f
  where f.place_id = p_place_id
    and f.created_at >= v_prev_start
    and f.created_at < v_cur_end;

  -- 6. yums (post_likes on posts of this place)
  select
    count(*) filter (where pl.created_at >= v_cur_start and pl.created_at < v_cur_end)::int,
    count(*) filter (where pl.created_at >= v_prev_start and pl.created_at < v_prev_end)::int
  into
    v_yums_cur,
    v_yums_prev
  from public.post_likes pl
  join public.posts p on p.id = pl.post_id
  where p.place_id = p_place_id
    and pl.created_at >= v_prev_start
    and pl.created_at < v_cur_end;

  -- 7. comments (post_comments with status 'active' on posts of this place)
  select
    count(*) filter (where pc.created_at >= v_cur_start and pc.created_at < v_cur_end)::int,
    count(*) filter (where pc.created_at >= v_prev_start and pc.created_at < v_prev_end)::int
  into
    v_comments_cur,
    v_comments_prev
  from public.post_comments pc
  join public.posts p on p.id = pc.post_id
  where p.place_id = p_place_id
    and pc.status = 'active'
    and pc.created_at >= v_prev_start
    and pc.created_at < v_cur_end;

  -- 8. reviews
  select
    count(*) filter (where r.created_at >= v_cur_start and r.created_at < v_cur_end)::int,
    count(*) filter (where r.created_at >= v_prev_start and r.created_at < v_prev_end)::int
  into
    v_reviews_cur,
    v_reviews_prev
  from public.reviews r
  where r.place_id = p_place_id
    and r.created_at >= v_prev_start
    and r.created_at < v_cur_end;

  -- 9. story_views (story_views on stories of this place)
  select
    count(*) filter (where sv.viewed_at >= v_cur_start and sv.viewed_at < v_cur_end)::int,
    count(*) filter (where sv.viewed_at >= v_prev_start and sv.viewed_at < v_prev_end)::int
  into
    v_story_views_cur,
    v_story_views_prev
  from public.story_views sv
  join public.stories s on s.id = sv.story_id
  where s.place_id = p_place_id
    and sv.viewed_at >= v_prev_start
    and sv.viewed_at < v_cur_end;

  -- 10. posts (posts of this place with status 'active')
  select
    count(*) filter (where p.created_at >= v_cur_start and p.created_at < v_cur_end)::int,
    count(*) filter (where p.created_at >= v_prev_start and p.created_at < v_prev_end)::int
  into
    v_posts_cur,
    v_posts_prev
  from public.posts p
  where p.place_id = p_place_id
    and p.status = 'active'
    and p.created_at >= v_prev_start
    and p.created_at < v_cur_end;

  -- Return exactly 10 metric rows in strict order
  return query
  values
    ('views'::text, coalesce(v_views_cur, 0), coalesce(v_views_prev, 0)),
    ('unique_viewers'::text, coalesce(v_uniq_cur, 0), coalesce(v_uniq_prev, 0)),
    ('directions'::text, coalesce(v_dir_cur, 0), coalesce(v_dir_prev, 0)),
    ('shares'::text, coalesce(v_share_cur, 0), coalesce(v_share_prev, 0)),
    ('saves'::text, coalesce(v_saves_cur, 0), coalesce(v_saves_prev, 0)),
    ('yums'::text, coalesce(v_yums_cur, 0), coalesce(v_yums_prev, 0)),
    ('comments'::text, coalesce(v_comments_cur, 0), coalesce(v_comments_prev, 0)),
    ('reviews'::text, coalesce(v_reviews_cur, 0), coalesce(v_reviews_prev, 0)),
    ('story_views'::text, coalesce(v_story_views_cur, 0), coalesce(v_story_views_prev, 0)),
    ('posts'::text, coalesce(v_posts_cur, 0), coalesce(v_posts_prev, 0));
end;
$$;

revoke execute on function public.get_place_insights_summary(uuid, int) from public, anon;
grant execute on function public.get_place_insights_summary(uuid, int) to authenticated;


-- ------------------------------------------------------------------------------
-- 5. RPC: public.get_place_insights_daily(p_place_id, p_days)
-- Returns daily time-series metrics over the last p_days calendar days
-- in the Asia/Kolkata time zone, oldest first.
-- ------------------------------------------------------------------------------
drop function if exists public.get_place_insights_daily(uuid, int);

create or replace function public.get_place_insights_daily(
  p_place_id uuid,
  p_days int default 7
)
returns table (
  day date,
  views int,
  directions int,
  saves int,
  yums int
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date;
  v_start_date date;
  v_start_ts timestamptz;
  v_end_ts timestamptz;
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  if p_days not in (7, 30) then
    raise exception 'Choose 7 or 30 days';
  end if;

  if not public.can_see_place_insights(p_place_id) then
    raise exception 'Only the place owner can see insights' using errcode = '42501';
  end if;

  v_today := (now() at time zone 'Asia/Kolkata')::date;
  v_start_date := v_today - (p_days - 1);
  v_start_ts := (v_start_date::text || ' 00:00:00 Asia/Kolkata')::timestamptz;
  v_end_ts := ((v_today + 1)::text || ' 00:00:00 Asia/Kolkata')::timestamptz;

  return query
  with dates as (
    select gs::date as day
    from generate_series(v_start_date::timestamp, v_today::timestamp, interval '1 day') as gs
  ),
  daily_events as (
    select
      (pe.created_at at time zone 'Asia/Kolkata')::date as day,
      count(*) filter (where pe.event = 'view')::int as views,
      count(*) filter (where pe.event = 'directions')::int as directions
    from public.place_events pe
    where pe.place_id = p_place_id
      and pe.created_at >= v_start_ts
      and pe.created_at < v_end_ts
    group by (pe.created_at at time zone 'Asia/Kolkata')::date
  ),
  daily_saves as (
    select
      (f.created_at at time zone 'Asia/Kolkata')::date as day,
      count(*)::int as saves
    from public.favourites f
    where f.place_id = p_place_id
      and f.created_at >= v_start_ts
      and f.created_at < v_end_ts
    group by (f.created_at at time zone 'Asia/Kolkata')::date
  ),
  daily_yums as (
    select
      (pl.created_at at time zone 'Asia/Kolkata')::date as day,
      count(*)::int as yums
    from public.post_likes pl
    join public.posts p on p.id = pl.post_id
    where p.place_id = p_place_id
      and pl.created_at >= v_start_ts
      and pl.created_at < v_end_ts
    group by (pl.created_at at time zone 'Asia/Kolkata')::date
  )
  select
    d.day,
    coalesce(de.views, 0)::int as views,
    coalesce(de.directions, 0)::int as directions,
    coalesce(ds.saves, 0)::int as saves,
    coalesce(dy.yums, 0)::int as yums
  from dates d
  left join daily_events de on de.day = d.day
  left join daily_saves ds on ds.day = d.day
  left join daily_yums dy on dy.day = d.day
  order by d.day asc;
end;
$$;

revoke execute on function public.get_place_insights_daily(uuid, int) from public, anon;
grant execute on function public.get_place_insights_daily(uuid, int) to authenticated;


-- ------------------------------------------------------------------------------
-- 6. RPC: public.get_place_view_hours(p_place_id, p_days)
-- Returns exactly 24 rows (hours 0 to 23 in Asia/Kolkata time zone) counting
-- 'view' events within the current window [now() - p_days, now()).
-- ------------------------------------------------------------------------------
drop function if exists public.get_place_view_hours(uuid, int);

create or replace function public.get_place_view_hours(
  p_place_id uuid,
  p_days int default 7
)
returns table (
  hour int,
  views int
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cur_start timestamptz;
  v_cur_end timestamptz;
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  if p_days not in (7, 30) then
    raise exception 'Choose 7 or 30 days';
  end if;

  if not public.can_see_place_insights(p_place_id) then
    raise exception 'Only the place owner can see insights' using errcode = '42501';
  end if;

  v_cur_end := now();
  v_cur_start := v_cur_end - (p_days * interval '1 day');

  return query
  with hours as (
    select gs::int as hour
    from generate_series(0, 23) as gs
  ),
  hourly_views as (
    select
      extract(hour from pe.created_at at time zone 'Asia/Kolkata')::int as hour,
      count(*)::int as views
    from public.place_events pe
    where pe.place_id = p_place_id
      and pe.event = 'view'
      and pe.created_at >= v_cur_start
      and pe.created_at < v_cur_end
    group by extract(hour from pe.created_at at time zone 'Asia/Kolkata')::int
  )
  select
    h.hour,
    coalesce(hv.views, 0)::int as views
  from hours h
  left join hourly_views hv on hv.hour = h.hour
  order by h.hour asc;
end;
$$;

revoke execute on function public.get_place_view_hours(uuid, int) from public, anon;
grant execute on function public.get_place_view_hours(uuid, int) to authenticated;


-- ------------------------------------------------------------------------------
-- 7. RPC: public.get_place_top_posts(p_place_id, p_days, p_limit)
-- Returns active posts for this place that received at least one yum or comment
-- in the current window [now() - p_days, now()), ordered by engagement desc.
-- p_limit is capped between 1 and 10 (defaults to 5).
-- ------------------------------------------------------------------------------
drop function if exists public.get_place_top_posts(uuid, int, int);

create or replace function public.get_place_top_posts(
  p_place_id uuid,
  p_days int default 7,
  p_limit int default 5
)
returns table (
  post_id uuid,
  media_type text,
  thumbnail_url text,
  caption text,
  dish_name text,
  author_username text,
  yums_in_period int,
  comments_in_period int,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cur_start timestamptz;
  v_cur_end timestamptz;
  v_limit int;
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  if p_days not in (7, 30) then
    raise exception 'Choose 7 or 30 days';
  end if;

  if not public.can_see_place_insights(p_place_id) then
    raise exception 'Only the place owner can see insights' using errcode = '42501';
  end if;

  v_limit := greatest(1, least(coalesce(p_limit, 5), 10));
  v_cur_end := now();
  v_cur_start := v_cur_end - (p_days * interval '1 day');

  return query
  with post_yums as (
    select
      pl.post_id,
      count(*)::int as yums_count
    from public.post_likes pl
    join public.posts p on p.id = pl.post_id
    where p.place_id = p_place_id
      and p.status = 'active'
      and pl.created_at >= v_cur_start
      and pl.created_at < v_cur_end
    group by pl.post_id
  ),
  post_comments_agg as (
    select
      pc.post_id,
      count(*)::int as comments_count
    from public.post_comments pc
    join public.posts p on p.id = pc.post_id
    where p.place_id = p_place_id
      and p.status = 'active'
      and pc.status = 'active'
      and pc.created_at >= v_cur_start
      and pc.created_at < v_cur_end
    group by pc.post_id
  )
  select
    p.id as post_id,
    p.media_type,
    coalesce(p.thumbnail_url, p.media_urls[1]) as thumbnail_url,
    p.caption,
    p.dish_name,
    pr.username as author_username,
    coalesce(py.yums_count, 0)::int as yums_in_period,
    coalesce(pca.comments_count, 0)::int as comments_in_period,
    p.created_at
  from public.posts p
  left join public.profiles pr on pr.id = p.user_id
  left join post_yums py on py.post_id = p.id
  left join post_comments_agg pca on pca.post_id = p.id
  where p.place_id = p_place_id
    and p.status = 'active'
    and (coalesce(py.yums_count, 0) + coalesce(pca.comments_count, 0)) > 0
  order by (coalesce(py.yums_count, 0) + coalesce(pca.comments_count, 0)) desc, p.created_at desc
  limit v_limit;
end;
$$;

revoke execute on function public.get_place_top_posts(uuid, int, int) from public, anon;
grant execute on function public.get_place_top_posts(uuid, int, int) to authenticated;


-- ------------------------------------------------------------------------------
-- 8. RPC: public.get_owner_insights_overview(p_days)
-- Returns overview cards for all approved places owned by the caller (owner_id = me).
-- Ordered by views in the current window descending, then place name ascending.
-- No admin shortcut here.
-- ------------------------------------------------------------------------------
drop function if exists public.get_owner_insights_overview(int);

create or replace function public.get_owner_insights_overview(
  p_days int default 7
)
returns table (
  place_id uuid,
  place_name text,
  place_cover_url text,
  views int,
  directions int,
  saves int,
  yums int,
  views_previous int
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cur_start timestamptz;
  v_cur_end timestamptz;
  v_prev_start timestamptz;
  v_prev_end timestamptz;
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  if p_days not in (7, 30) then
    raise exception 'Choose 7 or 30 days';
  end if;

  v_cur_end := now();
  v_cur_start := v_cur_end - (p_days * interval '1 day');
  v_prev_end := v_cur_start;
  v_prev_start := v_cur_end - ((2 * p_days) * interval '1 day');

  return query
  with my_places as (
    select
      pl.id as place_id,
      pl.name as place_name,
      pl.cover_url as place_cover_url
    from public.places pl
    where pl.owner_id = auth.uid()
      and pl.status = 'approved'
  ),
  place_events_agg as (
    select
      pe.place_id,
      count(*) filter (where pe.event = 'view' and pe.created_at >= v_cur_start and pe.created_at < v_cur_end)::int as views,
      count(*) filter (where pe.event = 'directions' and pe.created_at >= v_cur_start and pe.created_at < v_cur_end)::int as directions,
      count(*) filter (where pe.event = 'view' and pe.created_at >= v_prev_start and pe.created_at < v_prev_end)::int as views_previous
    from public.place_events pe
    where pe.place_id in (select mp.place_id from my_places mp)
      and pe.created_at >= v_prev_start
      and pe.created_at < v_cur_end
    group by pe.place_id
  ),
  saves_agg as (
    select
      f.place_id,
      count(*)::int as saves
    from public.favourites f
    where f.place_id in (select mp.place_id from my_places mp)
      and f.created_at >= v_cur_start
      and f.created_at < v_cur_end
    group by f.place_id
  ),
  yums_agg as (
    select
      p.place_id,
      count(*)::int as yums
    from public.post_likes pl
    join public.posts p on p.id = pl.post_id
    where p.place_id in (select mp.place_id from my_places mp)
      and pl.created_at >= v_cur_start
      and pl.created_at < v_cur_end
    group by p.place_id
  )
  select
    mp.place_id,
    mp.place_name,
    mp.place_cover_url,
    coalesce(pea.views, 0)::int as views,
    coalesce(pea.directions, 0)::int as directions,
    coalesce(sa.saves, 0)::int as saves,
    coalesce(ya.yums, 0)::int as yums,
    coalesce(pea.views_previous, 0)::int as views_previous
  from my_places mp
  left join place_events_agg pea on pea.place_id = mp.place_id
  left join saves_agg sa on sa.place_id = mp.place_id
  left join yums_agg ya on ya.place_id = mp.place_id
  order by coalesce(pea.views, 0) desc, mp.place_name asc;
end;
$$;

revoke execute on function public.get_owner_insights_overview(int) from public, anon;
grant execute on function public.get_owner_insights_overview(int) to authenticated;

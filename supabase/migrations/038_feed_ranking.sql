-- ==============================================================================
-- Migration: 038_feed_ranking.sql
-- Description: Craves feed ranking v2 with post view/share telemetry,
--              engagement conversion, Bayesian place quality, distance decay,
--              freshness exploration, seen-post demotion, author/place diversity,
--              and stable pagination via p_as_of.
-- Adheres strictly to PROJECT_RULES.md:
--   - Safe to run twice (idempotent tables, indexes, functions)
--   - No schema qualification for SQL constructs (coalesce, greatest, least)
--   - All tables & extension objects qualified as public.<name> with table aliases
--   - All writes inside SECURITY DEFINER functions with search_path = ''
--   - RLS enabled with NO direct policies or client grants on new tables
--   - Counting functions check auth.uid() != null and grant only to authenticated
--   - Output columns never clash with parameter names (all parameters start with p_)
--   - Does NOT add columns to public.posts (allow-list triggers untouched)
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Tables: public.post_views, public.post_share_events, public.post_stats
-- Strictly locked down: RLS enabled, no policies, all direct access revoked.
-- Viewer IDs are stored solely for counting and seen-post demotion, never exposed.
-- ------------------------------------------------------------------------------

create table if not exists public.post_views (
  post_id uuid not null references public.posts(id) on delete cascade,
  viewer_id uuid not null references public.profiles(id) on delete cascade,
  view_count int not null default 1,
  max_watched_ms int not null default 0,
  first_viewed_at timestamptz not null default now(),
  last_viewed_at timestamptz not null default now(),
  primary key (post_id, viewer_id)
);

create index if not exists idx_post_views_viewer_last_viewed
  on public.post_views (viewer_id, last_viewed_at desc);

alter table public.post_views enable row level security;
revoke all on table public.post_views from public, anon, authenticated;


create table if not exists public.post_share_events (
  id uuid default gen_random_uuid() primary key,
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists idx_post_share_events_post_user_created
  on public.post_share_events (post_id, user_id, created_at desc);

create index if not exists idx_post_share_events_user_created
  on public.post_share_events (user_id, created_at desc);

alter table public.post_share_events enable row level security;
revoke all on table public.post_share_events from public, anon, authenticated;


create table if not exists public.post_stats (
  post_id uuid primary key references public.posts(id) on delete cascade,
  unique_viewers int not null default 0,
  views int not null default 0,
  shares int not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.post_stats enable row level security;
revoke all on table public.post_stats from public, anon, authenticated;


-- ------------------------------------------------------------------------------
-- 2. Counting Functions
-- ------------------------------------------------------------------------------

-- 2a. public.record_post_view(p_post_id, p_watched_ms)
-- Records a qualified post view (>= 2000ms watched, capped at 600000ms).
-- Raises only if not signed in; silently returns for all other guard conditions.
drop function if exists public.record_post_view(uuid, int);

create or replace function public.record_post_view(
  p_post_id uuid,
  p_watched_ms int
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller_id uuid;
  v_now timestamptz := now();
  v_watched_ms int;
  v_author_id uuid;
  v_recent_views int;
  v_last_viewed_at timestamptz;
begin
  v_caller_id := auth.uid();
  if v_caller_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  -- Require valid post_id and minimum 2000ms watch duration
  if p_post_id is null or p_watched_ms is null or p_watched_ms < 2000 then
    return;
  end if;

  v_watched_ms := least(p_watched_ms, 600000);

  -- Post must be active and its place must be approved
  select po.user_id
    into v_author_id
    from public.posts po
    join public.places pl on pl.id = po.place_id
   where po.id = p_post_id
     and po.status = 'active'
     and pl.status = 'approved';

  if not found then
    return;
  end if;

  -- Author's own views are not counted
  if v_author_id = v_caller_id then
    return;
  end if;

  -- Skip if there is a block between viewer and author
  if public.is_blocked_between(v_caller_id, v_author_id) then
    return;
  end if;

  -- Rate limit: at most 600 post_views rows with last_viewed_at in the last hour
  select count(*)::int
    into v_recent_views
    from public.post_views pv
   where pv.viewer_id = v_caller_id
     and pv.last_viewed_at >= (v_now - interval '1 hour');

  if v_recent_views >= 600 then
    return;
  end if;

  -- Ensure post_stats row exists
  insert into public.post_stats (post_id)
  values (p_post_id)
  on conflict (post_id) do nothing;

  -- Check for existing post_views row
  select pv.last_viewed_at
    into v_last_viewed_at
    from public.post_views pv
   where pv.post_id = p_post_id
     and pv.viewer_id = v_caller_id;

  if not found then
    insert into public.post_views (
      post_id,
      viewer_id,
      view_count,
      max_watched_ms,
      first_viewed_at,
      last_viewed_at
    ) values (
      p_post_id,
      v_caller_id,
      1,
      v_watched_ms,
      v_now,
      v_now
    );

    update public.post_stats ps
       set unique_viewers = ps.unique_viewers + 1,
           views = ps.views + 1,
           updated_at = v_now
     where ps.post_id = p_post_id;
  elsif v_last_viewed_at < (v_now - interval '30 minutes') then
    update public.post_views pv
       set view_count = pv.view_count + 1,
           last_viewed_at = v_now,
           max_watched_ms = greatest(pv.max_watched_ms, v_watched_ms)
     where pv.post_id = p_post_id
       and pv.viewer_id = v_caller_id;

    update public.post_stats ps
       set views = ps.views + 1,
           updated_at = v_now
     where ps.post_id = p_post_id;
  else
    -- Within 30 minutes: only raise max_watched_ms; leave last_viewed_at and post_stats untouched
    update public.post_views pv
       set max_watched_ms = greatest(pv.max_watched_ms, v_watched_ms)
     where pv.post_id = p_post_id
       and pv.viewer_id = v_caller_id;
  end if;
end;
$$;

revoke execute on function public.record_post_view(uuid, int) from public, anon;
grant execute on function public.record_post_view(uuid, int) to authenticated;


-- 2b. public.record_post_share(p_post_id)
-- Records a post share event with 5-minute per-post dedupe and 100/hour cap.
-- Raises only if not signed in; silently returns for all other guard conditions.
drop function if exists public.record_post_share(uuid);

create or replace function public.record_post_share(
  p_post_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller_id uuid;
  v_now timestamptz := now();
  v_author_id uuid;
  v_recent_shares int;
begin
  v_caller_id := auth.uid();
  if v_caller_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  if p_post_id is null then
    return;
  end if;

  -- Post must be active and its place must be approved
  select po.user_id
    into v_author_id
    from public.posts po
    join public.places pl on pl.id = po.place_id
   where po.id = p_post_id
     and po.status = 'active'
     and pl.status = 'approved';

  if not found then
    return;
  end if;

  -- Author's own shares are not counted
  if v_author_id = v_caller_id then
    return;
  end if;

  -- Dedupe: same user sharing same post within 5 minutes
  if exists (
    select 1
      from public.post_share_events pse
     where pse.post_id = p_post_id
       and pse.user_id = v_caller_id
       and pse.created_at >= (v_now - interval '5 minutes')
  ) then
    return;
  end if;

  -- Rate limit: 100 or more share events in the last hour
  select count(*)::int
    into v_recent_shares
    from public.post_share_events pse
   where pse.user_id = v_caller_id
     and pse.created_at >= (v_now - interval '1 hour');

  if v_recent_shares >= 100 then
    return;
  end if;

  insert into public.post_share_events (
    post_id,
    user_id,
    created_at
  ) values (
    p_post_id,
    v_caller_id,
    v_now
  );

  insert into public.post_stats (post_id)
  values (p_post_id)
  on conflict (post_id) do nothing;

  update public.post_stats ps
     set shares = ps.shares + 1,
         updated_at = v_now
   where ps.post_id = p_post_id;
end;
$$;

revoke execute on function public.record_post_share(uuid) from public, anon;
grant execute on function public.record_post_share(uuid) to authenticated;


-- ------------------------------------------------------------------------------
-- 3. Feed V2: public.get_craves_feed
-- Drops old 6-arg signature and creates 7-arg signature with p_as_of.
-- SECURITY DEFINER with search_path = '' so it can read post_stats & post_views.
-- Explicitly enforces visibility rules (active post, approved place, no blocks).
-- ------------------------------------------------------------------------------
drop function if exists public.get_craves_feed(text, double precision, double precision, int, int, int);
drop function if exists public.get_craves_feed(text, double precision, double precision, int, int, int, timestamptz);

create or replace function public.get_craves_feed(
  p_scope text,
  p_lat double precision default null,
  p_lng double precision default null,
  p_radius_m int default 25000,
  p_page_size int default 10,
  p_page_offset int default 0,
  p_as_of timestamptz default null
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
  feed_score double precision,
  liked_by_me boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  -- Ranking constants (easy to tune)
  c_like_weight double precision := 3.0;              -- Weight per yum/like in engagement
  c_comment_weight double precision := 5.0;           -- Weight per active comment in engagement
  c_share_weight double precision := 4.0;             -- Weight per share in engagement
  c_half_life_hours double precision := 48.0;         -- Time-decay half-life in hours
  c_conversion_weight double precision := 8.0;        -- Multiplier for engagement-per-view conversion
  c_conversion_prior double precision := 25.0;        -- Bayesian smoothing prior for views denominator
  c_author_weight double precision := 0.5;            -- Multiplier for log(1 + followers_count)
  c_quality_weight double precision := 0.8;           -- Multiplier for place quality score delta
  c_quality_baseline double precision := 3.5;         -- Neutral baseline rating for Bayesian quality
  c_verified_boost double precision := 0.3;           -- Bonus when the place's owner profile is verified
  c_explore_max_age_hours double precision := 24.0;   -- Max post age (hours) for exploration boost
  c_explore_max_views int := 20;                      -- Max unique viewers for exploration boost
  c_explore_boost double precision := 1.0;            -- Exploration bonus for fresh low-view posts
  c_min_raw_score double precision := 0.1;            -- Floor for raw score before multipliers
  c_nearby_distance_km double precision := 15.0;      -- Distance scale (km) for 'nearby' scope
  c_all_distance_floor double precision := 0.6;       -- Minimum distance factor for 'all' scope
  c_all_distance_weight double precision := 0.4;      -- Decaying distance portion for 'all' scope
  c_all_distance_km double precision := 200.0;        -- Distance scale (km) for 'all' scope
  c_own_post_factor double precision := 0.5;          -- Multiplier for caller's own posts
  c_seen_post_factor double precision := 0.15;        -- Multiplier for posts caller already viewed
  c_author_diversity_limit int := 2;                  -- Author posts before diversity penalty applies
  c_author_diversity_penalty double precision := 0.3; -- Multiplier after exceeding author limit
  c_place_diversity_limit int := 3;                   -- Place posts before diversity penalty applies
  c_place_diversity_penalty double precision := 0.5;  -- Multiplier after exceeding place limit

  v_origin public.geography := null;
  v_effective_radius double precision;
  v_limit int;
  v_offset int;
  v_viewer_id uuid;
  v_as_of timestamptz;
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

  -- 4. Effective radius, pagination bounds, viewer & stable as-of timestamp
  v_effective_radius := greatest(1.0, least(coalesce(p_radius_m, 25000)::double precision, 100000.0));
  v_limit := greatest(1, least(coalesce(p_page_size, 10), 20));
  v_offset := greatest(0, coalesce(p_page_offset, 0));
  v_viewer_id := auth.uid();
  v_as_of := coalesce(p_as_of, now());

  -- 5. Compute candidate scores, apply diversity penalties, sort & paginate
  return query
  with candidates as (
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
        else null::double precision
      end as distance_m,
      po.media_type as media_type,
      po.media_urls as media_urls,
      po.thumbnail_url as thumbnail_url,
      po.caption as caption,
      po.dish_name as dish_name,
      po.like_count as like_count,
      po.comment_count as comment_count,
      po.created_at as created_at,
      (
        v_viewer_id is not null
        and exists (
          select 1
            from public.post_likes plk
           where plk.user_id = v_viewer_id
             and plk.post_id = po.id
        )
      ) as liked_by_me,
      -- Engagement & view metrics
      (
        c_like_weight * po.like_count::double precision
        + c_comment_weight * po.comment_count::double precision
        + c_share_weight * coalesce(pst.shares, 0)::double precision
      ) as engagement,
      coalesce(pst.unique_viewers, 0) as unique_views,
      greatest(0.0, extract(epoch from (v_as_of - po.created_at)) / 3600.0)::double precision as age_h,
      coalesce(pr.followers_count, 0) as followers_count,
      public.place_quality_score(pl.rating_avg, pl.rating_count)::double precision as quality_score,
      coalesce(own_pr.is_verified, false) as is_place_owner_verified,
      case
        when v_viewer_id is not null and po.user_id = v_viewer_id then c_own_post_factor
        when v_viewer_id is not null and pv.post_id is not null then c_seen_post_factor
        else 1.0
      end as seen_factor
    from public.posts po
    join public.places pl on pl.id = po.place_id
    join public.profiles pr on pr.id = po.user_id
    left join public.profiles own_pr on own_pr.id = pl.owner_id
    left join public.post_stats pst on pst.post_id = po.id
    left join public.post_views pv on pv.post_id = po.id and pv.viewer_id = v_viewer_id
    where po.status = 'active'
      and pl.status = 'approved'
      and po.created_at > (v_as_of - interval '60 days')
      and (
        v_viewer_id is null
        or not public.is_blocked_between(v_viewer_id, po.user_id)
      )
      and (
        p_scope = 'all'
        or (v_origin is not null and public.ST_DWithin(pl.location, v_origin, v_effective_radius))
      )
  ),
  base_scored as (
    select
      c.*,
      (
        greatest(
          c_min_raw_score,
          1.0
          + ln(1.0 + c.engagement)
          + (c_conversion_weight * (c.engagement + 1.0) / (c.unique_views::double precision + c_conversion_prior))
          + (c_author_weight * ln(1.0 + c.followers_count::double precision))
          + (c_quality_weight * (c.quality_score - c_quality_baseline))
          + (case when c.is_place_owner_verified then c_verified_boost else 0.0 end)
          + (case when c.age_h < c_explore_max_age_hours and c.unique_views < c_explore_max_views then c_explore_boost else 0.0 end)
        )
        * power(0.5::double precision, c.age_h / c_half_life_hours)
        * (
          case
            when c.distance_m is null then 1.0
            when p_scope = 'nearby' then 1.0 / (1.0 + (c.distance_m / 1000.0) / c_nearby_distance_km)
            else c_all_distance_floor + c_all_distance_weight / (1.0 + (c.distance_m / 1000.0) / c_all_distance_km)
          end
        )
        * c.seen_factor
      )::double precision as base_score
    from candidates c
  ),
  diversified as (
    select
      b.*,
      row_number() over (partition by b.author_id order by b.base_score desc, b.created_at desc, b.post_id) as author_rank,
      row_number() over (partition by b.place_id order by b.base_score desc, b.created_at desc, b.post_id) as place_rank
    from base_scored b
  ),
  final_scored as (
    select
      d.*,
      (
        d.base_score
        * (case when d.author_rank > c_author_diversity_limit then c_author_diversity_penalty else 1.0 end)
        * (case when d.place_rank > c_place_diversity_limit then c_place_diversity_penalty else 1.0 end)
      )::double precision as feed_score
    from diversified d
  )
  select
    fs.post_id,
    fs.author_id,
    fs.author_username,
    fs.author_display_name,
    fs.author_avatar_url,
    fs.author_is_verified,
    fs.place_id,
    fs.place_name,
    fs.place_type,
    fs.place_price_tier,
    fs.place_diet_type,
    fs.place_rating_avg,
    fs.place_rating_count,
    fs.place_is_open,
    fs.place_lat,
    fs.place_lng,
    fs.distance_m,
    fs.media_type,
    fs.media_urls,
    fs.thumbnail_url,
    fs.caption,
    fs.dish_name,
    fs.like_count,
    fs.comment_count,
    fs.created_at,
    fs.feed_score,
    fs.liked_by_me
  from final_scored fs
  order by fs.feed_score desc, fs.created_at desc, fs.post_id
  limit v_limit
  offset v_offset;
end;
$$;

revoke execute on function public.get_craves_feed(text, double precision, double precision, int, int, int, timestamptz) from public;
grant execute on function public.get_craves_feed(text, double precision, double precision, int, int, int, timestamptz) to anon, authenticated;

-- ==============================================================================
-- Migration: 022_likes_comments.sql
-- Description: Post Likes, Comments, Engagement Counters & Feed Personalization:
--              1. Table public.post_likes with RLS, rate limiting, and cascade counters
--              2. Table public.post_comments with RLS, rate limiting, normalization,
--                 immutability, and cascade counters
--              3. Security definer counter functions & triggers for posts.like_count
--                 and posts.comment_count
--              4. Client RPC functions:
--                 - public.set_post_like(p_post_id, p_liked)
--                 - public.add_post_comment(p_post_id, p_body)
--                 - public.delete_post_comment(p_comment_id)
--                 - public.get_post_comments(p_post_id, p_page_size, p_page_offset)
--              5. Updated public.get_craves_feed() with liked_by_me boolean column
-- Order of execution: 22
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Table: public.post_likes
-- ------------------------------------------------------------------------------
create table if not exists public.post_likes (
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

-- Enable Row Level Security
alter table public.post_likes enable row level security;

-- Index on post_id for count and lookup performance
create index if not exists idx_post_likes_post_id
  on public.post_likes (post_id);

-- RLS Policies for post_likes
drop policy if exists "post_likes_select" on public.post_likes;
create policy "post_likes_select"
  on public.post_likes
  for select
  using (
    user_id = auth.uid()
    or public.is_admin()
  );

drop policy if exists "post_likes_insert" on public.post_likes;
create policy "post_likes_insert"
  on public.post_likes
  for insert
  to authenticated
  with check (
    user_id = auth.uid()
  );

drop policy if exists "post_likes_delete" on public.post_likes;
create policy "post_likes_delete"
  on public.post_likes
  for delete
  to authenticated
  using (
    user_id = auth.uid()
    or public.is_admin()
  );

-- Grants on post_likes
revoke all on table public.post_likes from anon, authenticated;
grant select, insert, delete on table public.post_likes to authenticated;

-- Validation Trigger: check_like_post()
-- Ensures users can only like posts that exist and have status = 'active'.
drop trigger if exists check_like_post_trigger on public.post_likes;
drop function if exists public.check_like_post();

create or replace function public.check_like_post()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_post_status text;
begin
  -- Bypass for SQL Editor, Dashboard operations, service_role, and admins
  if coalesce(auth.role(), '') in ('', 'service_role') or public.is_admin() then
    return new;
  end if;

  -- Skip nested triggers
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  select po.status
    into v_post_status
    from public.posts po
   where po.id = new.post_id;

  if v_post_status is null or v_post_status <> 'active' then
    raise exception 'You can only like active posts';
  end if;

  return new;
end;
$$;

create trigger check_like_post_trigger
  before insert on public.post_likes
  for each row
  execute function public.check_like_post();

-- Rate Limit Trigger: limit_likes()
-- Restricts each user to at most 200 likes per hour.
drop trigger if exists limit_likes_trigger on public.post_likes;
drop function if exists public.limit_likes();

create or replace function public.limit_likes()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_count int;
begin
  -- Bypass for SQL Editor, Dashboard operations, service_role, and admins
  if coalesce(auth.role(), '') in ('', 'service_role') or public.is_admin() then
    return new;
  end if;

  -- Skip nested triggers
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  select count(*)::int
    into v_count
    from public.post_likes pl
   where pl.user_id = new.user_id
     and pl.created_at >= (now() - interval '1 hour');

  if v_count >= 200 then
    raise exception 'Too many likes, slow down';
  end if;

  return new;
end;
$$;

create trigger limit_likes_trigger
  before insert on public.post_likes
  for each row
  execute function public.limit_likes();

-- ------------------------------------------------------------------------------
-- 2. Table: public.post_comments
-- ------------------------------------------------------------------------------
create table if not exists public.post_comments (
  id uuid default gen_random_uuid() primary key,
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  status text not null default 'active' check (status in ('active', 'hidden', 'removed')),
  created_at timestamptz not null default now()
);

-- Enable Row Level Security
alter table public.post_comments enable row level security;

-- Indexes on post_comments
create index if not exists idx_post_comments_post_active
  on public.post_comments (post_id, created_at desc)
  where status = 'active';

create index if not exists idx_post_comments_user_created
  on public.post_comments (user_id, created_at desc);

-- RLS Policies for post_comments
drop policy if exists "post_comments_select" on public.post_comments;
create policy "post_comments_select"
  on public.post_comments
  for select
  using (
    (
      status = 'active'
      or user_id = auth.uid()
      or public.is_admin()
    )
    and exists (
      select 1
      from public.posts po
      where po.id = post_comments.post_id
    )
  );

drop policy if exists "post_comments_insert" on public.post_comments;
create policy "post_comments_insert"
  on public.post_comments
  for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and status = 'active'
  );

drop policy if exists "post_comments_delete" on public.post_comments;
create policy "post_comments_delete"
  on public.post_comments
  for delete
  to authenticated
  using (
    user_id = auth.uid()
    or exists (
      select 1
      from public.posts po
      where po.id = post_comments.post_id
        and po.user_id = auth.uid()
    )
    or public.is_admin()
  );

-- Grants on post_comments (NO update grant for clients)
revoke all on table public.post_comments from anon, authenticated;
grant select on table public.post_comments to anon, authenticated;
grant insert, delete on table public.post_comments to authenticated;

-- Validation Trigger: check_comment_post()
-- Ensures comments are only posted on active posts.
drop trigger if exists check_comment_post_trigger on public.post_comments;
drop function if exists public.check_comment_post();

create or replace function public.check_comment_post()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_post_status text;
begin
  -- Bypass for SQL Editor, Dashboard operations, service_role, and admins
  if coalesce(auth.role(), '') in ('', 'service_role') or public.is_admin() then
    return new;
  end if;

  -- Skip nested triggers
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  select po.status
    into v_post_status
    from public.posts po
   where po.id = new.post_id;

  if v_post_status is null or v_post_status <> 'active' then
    raise exception 'You can only comment on active posts';
  end if;

  return new;
end;
$$;

create trigger check_comment_post_trigger
  before insert on public.post_comments
  for each row
  execute function public.check_comment_post();

-- Rate Limit Trigger: limit_comments()
-- Restricts each user to at most 30 comments per hour.
drop trigger if exists limit_comments_trigger on public.post_comments;
drop function if exists public.limit_comments();

create or replace function public.limit_comments()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_count int;
begin
  -- Bypass for SQL Editor, Dashboard operations, service_role, and admins
  if coalesce(auth.role(), '') in ('', 'service_role') or public.is_admin() then
    return new;
  end if;

  -- Skip nested triggers
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  select count(*)::int
    into v_count
    from public.post_comments pc
   where pc.user_id = new.user_id
     and pc.created_at >= (now() - interval '1 hour');

  if v_count >= 30 then
    raise exception 'Too many comments, slow down';
  end if;

  return new;
end;
$$;

create trigger limit_comments_trigger
  before insert on public.post_comments
  for each row
  execute function public.limit_comments();

-- Normalization Trigger: normalize_comment()
-- Trims leading and trailing whitespace on comment body and ensures non-empty.
drop trigger if exists normalize_comment_trigger on public.post_comments;
drop function if exists public.normalize_comment();

create or replace function public.normalize_comment()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  -- Bypass for SQL Editor, Dashboard operations, service_role, and admins
  if coalesce(auth.role(), '') in ('', 'service_role') or public.is_admin() then
    return new;
  end if;

  -- Skip nested triggers
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  new.body := btrim(new.body);

  if new.body is null or new.body = '' then
    raise exception 'Comment cannot be empty';
  end if;

  return new;
end;
$$;

create trigger normalize_comment_trigger
  before insert on public.post_comments
  for each row
  execute function public.normalize_comment();

-- Immutability Trigger: protect_comment_columns()
-- Comments cannot be edited once posted; non-admin updates are blocked.
drop trigger if exists protect_comment_columns_trigger on public.post_comments;
drop function if exists public.protect_comment_columns();

create or replace function public.protect_comment_columns()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  -- Bypass for SQL Editor, Dashboard operations, service_role, and admins
  if coalesce(auth.role(), '') in ('', 'service_role') or public.is_admin() then
    return new;
  end if;

  -- Skip nested triggers
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  raise exception 'Comments cannot be edited';
end;
$$;

create trigger protect_comment_columns_trigger
  before update on public.post_comments
  for each row
  execute function public.protect_comment_columns();

-- ------------------------------------------------------------------------------
-- 3. Counter Triggers: posts.like_count & posts.comment_count
-- Security definer triggers with search_path = '' that recompute post counters
-- on INSERT / DELETE / UPDATE OF status.
-- Safe during cascading deletes when the target post row no longer exists.
-- ------------------------------------------------------------------------------

-- Trigger function: update_post_like_count()
drop trigger if exists update_post_like_count_trigger on public.post_likes;
drop function if exists public.update_post_like_count();

create or replace function public.update_post_like_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_post_id uuid;
  v_count int;
begin
  if tg_op = 'DELETE' then
    v_post_id := old.post_id;
  else
    v_post_id := new.post_id;
  end if;

  select count(*)::int
    into v_count
    from public.post_likes pl
   where pl.post_id = v_post_id;

  update public.posts po
     set like_count = v_count
   where po.id = v_post_id;

  return null;
end;
$$;

create trigger update_post_like_count_trigger
  after insert or delete on public.post_likes
  for each row
  execute function public.update_post_like_count();

-- Trigger function: update_post_comment_count()
drop trigger if exists update_post_comment_count_trigger on public.post_comments;
drop function if exists public.update_post_comment_count();

create or replace function public.update_post_comment_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_post_id uuid;
  v_count int;
begin
  if tg_op = 'DELETE' then
    v_post_id := old.post_id;
  else
    v_post_id := new.post_id;
  end if;

  select count(*)::int
    into v_count
    from public.post_comments pc
   where pc.post_id = v_post_id
     and pc.status = 'active';

  update public.posts po
     set comment_count = v_count
   where po.id = v_post_id;

  -- If status updated on a comment and post_id differed (edge case), update old post_id too
  if tg_op = 'UPDATE' and old.post_id is distinct from new.post_id then
    select count(*)::int
      into v_count
      from public.post_comments pc
     where pc.post_id = old.post_id
       and pc.status = 'active';

    update public.posts po
       set comment_count = v_count
     where po.id = old.post_id;
  end if;

  return null;
end;
$$;

create trigger update_post_comment_count_trigger
  after insert or delete or update of status on public.post_comments
  for each row
  execute function public.update_post_comment_count();

-- ------------------------------------------------------------------------------
-- 4. RPC Functions: Likes & Comments
-- ------------------------------------------------------------------------------

-- RPC: public.set_post_like(p_post_id uuid, p_liked boolean)
-- Toggles like state and returns the current like_count for the post.
drop function if exists public.set_post_like(uuid, boolean);

create or replace function public.set_post_like(
  p_post_id uuid,
  p_liked boolean
)
returns int
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_count int;
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  if p_liked then
    insert into public.post_likes (user_id, post_id)
    values (auth.uid(), p_post_id)
    on conflict (user_id, post_id) do nothing;
  else
    delete from public.post_likes pl
     where pl.user_id = auth.uid()
       and pl.post_id = p_post_id;
  end if;

  select coalesce(po.like_count, 0)
    into v_count
    from public.posts po
   where po.id = p_post_id;

  return coalesce(v_count, 0);
end;
$$;

revoke execute on function public.set_post_like(uuid, boolean) from public, anon;
grant execute on function public.set_post_like(uuid, boolean) to authenticated;

-- RPC: public.add_post_comment(p_post_id uuid, p_body text)
-- Validates body (1-500 chars), inserts comment, and returns comment ID.
drop function if exists public.add_post_comment(uuid, text);

create or replace function public.add_post_comment(
  p_post_id uuid,
  p_body text
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_body text;
  v_comment_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  v_body := btrim(p_body);

  if v_body is null or char_length(v_body) = 0 then
    raise exception 'Comment cannot be empty';
  end if;

  if char_length(v_body) > 500 then
    raise exception 'Comment is too long';
  end if;

  insert into public.post_comments (post_id, user_id, body, status)
  values (p_post_id, auth.uid(), v_body, 'active')
  returning id into v_comment_id;

  return v_comment_id;
end;
$$;

revoke execute on function public.add_post_comment(uuid, text) from public, anon;
grant execute on function public.add_post_comment(uuid, text) to authenticated;

-- RPC: public.delete_post_comment(p_comment_id uuid)
-- Deletes a comment (RLS permits comment author, post owner, or admin).
drop function if exists public.delete_post_comment(uuid);

create or replace function public.delete_post_comment(
  p_comment_id uuid
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  delete from public.post_comments pc
   where pc.id = p_comment_id;
end;
$$;

revoke execute on function public.delete_post_comment(uuid) from public, anon;
grant execute on function public.delete_post_comment(uuid) to authenticated;

-- RPC: public.get_post_comments(p_post_id uuid, p_page_size int, p_page_offset int)
-- Fetches active comments for a post ordered newest first with author profile info.
-- Page size is capped at 30. can_delete is true if author, post owner, or admin.
drop function if exists public.get_post_comments(uuid, int, int);

create or replace function public.get_post_comments(
  p_post_id uuid,
  p_page_size int default 20,
  p_page_offset int default 0
)
returns table (
  comment_id uuid,
  author_id uuid,
  author_username text,
  author_display_name text,
  author_avatar_url text,
  author_is_verified boolean,
  body text,
  created_at timestamptz,
  is_mine boolean,
  can_delete boolean
)
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_limit int;
  v_offset int;
  v_viewer_id uuid;
  v_is_admin boolean;
begin
  v_viewer_id := auth.uid();
  v_is_admin := public.is_admin();

  v_limit := greatest(1, least(coalesce(p_page_size, 20), 30));
  v_offset := greatest(0, coalesce(p_page_offset, 0));

  return query
  select
    pc.id as comment_id,
    pc.user_id as author_id,
    pr.username as author_username,
    pr.display_name as author_display_name,
    pr.avatar_url as author_avatar_url,
    pr.is_verified as author_is_verified,
    pc.body as body,
    pc.created_at as created_at,
    (v_viewer_id is not null and pc.user_id = v_viewer_id) as is_mine,
    (
      v_viewer_id is not null
      and (
        pc.user_id = v_viewer_id
        or po.user_id = v_viewer_id
        or v_is_admin
      )
    ) as can_delete
  from public.post_comments pc
  join public.posts po on po.id = pc.post_id
  join public.profiles pr on pr.id = pc.user_id
  where pc.post_id = p_post_id
    and pc.status = 'active'
  order by pc.created_at desc, pc.id desc
  limit v_limit
  offset v_offset;
end;
$$;

revoke execute on function public.get_post_comments(uuid, int, int) from public;
grant execute on function public.get_post_comments(uuid, int, int) to anon, authenticated;

-- ------------------------------------------------------------------------------
-- 5. Updated RPC: public.get_craves_feed() with liked_by_me column
-- Recreates the feed function from 021 with the same arguments, logic, and decay scoring,
-- adding the liked_by_me boolean flag as the final output column.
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
  feed_score double precision,
  liked_by_me boolean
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
  v_viewer_id uuid;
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

  v_viewer_id := auth.uid();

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
        * power(0.5::double precision, extract(epoch from (now() - po.created_at)) / 3600.0 / 72.0))::double precision as feed_score,
      (
        v_viewer_id is not null
        and exists (
          select 1
          from public.post_likes plk
          where plk.user_id = v_viewer_id
            and plk.post_id = po.id
        )
      ) as liked_by_me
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
    sp.feed_score,
    sp.liked_by_me
  from scored_posts sp
  order by sp.feed_score desc, sp.created_at desc, sp.post_id
  limit v_limit
  offset v_offset;
end;
$$;

revoke execute on function public.get_craves_feed(text, double precision, double precision, int, int, int) from public;
grant execute on function public.get_craves_feed(text, double precision, double precision, int, int, int) to anon, authenticated;


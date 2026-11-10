-- ==============================================================================
-- Migration: 023_follows_profiles.sql
-- Description: Follows table hardening, rate-limiting & target validation triggers,
--              exact counter recomputation, public profiles, follow lists,
--              and user posts discovery RPCs.
-- Order of execution: 23 of 23
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Follows Table Schema Check & Indexes
-- ------------------------------------------------------------------------------
alter table public.follows
  add column if not exists created_at timestamptz not null default now();

create index if not exists follows_following_created_idx
  on public.follows (following_id, created_at desc);

create index if not exists follows_follower_created_idx
  on public.follows (follower_id, created_at desc);

-- Re-assert Row Level Security & strict access policies
alter table public.follows enable row level security;

drop policy if exists "follows_select_all" on public.follows;
create policy "follows_select_all"
  on public.follows
  for select
  using (true);

drop policy if exists "follows_insert_own" on public.follows;
create policy "follows_insert_own"
  on public.follows
  for insert
  to authenticated
  with check (auth.uid() = follower_id);

drop policy if exists "follows_delete_own" on public.follows;
create policy "follows_delete_own"
  on public.follows
  for delete
  to authenticated
  using (auth.uid() = follower_id);

grant select on public.follows to anon, authenticated;
grant insert, delete on public.follows to authenticated;

-- ------------------------------------------------------------------------------
-- 2. Trigger Function: update_follow_counts()
-- Automatically recalculates followers_count and following_count from public.follows
-- on insert and delete. Safe under cascade deletions (zero-row update is a no-op).
-- ------------------------------------------------------------------------------
drop trigger if exists update_follow_counts_trigger on public.follows;
drop function if exists public.update_follow_counts();

create or replace function public.update_follow_counts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_follower_id uuid;
  v_following_id uuid;
  v_following_count int;
  v_followers_count int;
begin
  if tg_op = 'DELETE' then
    v_follower_id := old.follower_id;
    v_following_id := old.following_id;
  else
    v_follower_id := new.follower_id;
    v_following_id := new.following_id;
  end if;

  -- Recompute following_count for the follower
  select count(*)::int
    into v_following_count
    from public.follows f
   where f.follower_id = v_follower_id;

  update public.profiles p
     set following_count = v_following_count,
         updated_at = now()
   where p.id = v_follower_id;

  -- Recompute followers_count for the user being followed
  select count(*)::int
    into v_followers_count
    from public.follows f
   where f.following_id = v_following_id;

  update public.profiles p
     set followers_count = v_followers_count,
         updated_at = now()
   where p.id = v_following_id;

  return null;
end;
$$;

create trigger update_follow_counts_trigger
  after insert or delete on public.follows
  for each row
  execute function public.update_follow_counts();

-- ------------------------------------------------------------------------------
-- 3. Validation Trigger: check_follow_target()
-- Ensures the target account exists prior to creating a follow relationship.
-- ------------------------------------------------------------------------------
drop trigger if exists check_follow_target_trigger on public.follows;
drop function if exists public.check_follow_target();

create or replace function public.check_follow_target()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_exists boolean;
begin
  -- Rule (a): Skip for service_role, dashboard/SQL Editor, or admins
  if coalesce(auth.role(), '') in ('', 'service_role') or public.is_admin() then
    return new;
  end if;

  -- Rule (b): Skip nested triggers
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  -- Rule (c): Validate target profile exists on insert
  select exists (
    select 1
      from public.profiles p
     where p.id = new.following_id
  ) into v_exists;

  if not v_exists then
    raise exception 'That account does not exist';
  end if;

  return new;
end;
$$;

create trigger check_follow_target_trigger
  before insert on public.follows
  for each row
  execute function public.check_follow_target();

-- ------------------------------------------------------------------------------
-- 4. Rate-Limiting Trigger: limit_follows()
-- Limits users to at most 60 new follows within any rolling 1-hour window.
-- ------------------------------------------------------------------------------
drop trigger if exists limit_follows_trigger on public.follows;
drop function if exists public.limit_follows();

create or replace function public.limit_follows()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_count int;
begin
  -- Rule (a): Skip for service_role, dashboard/SQL Editor, or admins
  if coalesce(auth.role(), '') in ('', 'service_role') or public.is_admin() then
    return new;
  end if;

  -- Rule (b): Skip nested triggers
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  select count(*)::int
    into v_count
    from public.follows f
   where f.follower_id = new.follower_id
     and f.created_at >= (now() - interval '1 hour');

  if v_count >= 60 then
    raise exception 'Too many follows, slow down';
  end if;

  return new;
end;
$$;

create trigger limit_follows_trigger
  before insert on public.follows
  for each row
  execute function public.limit_follows();

-- ------------------------------------------------------------------------------
-- 5. RPC Function: public.set_follow()
-- Toggles follow state for current authenticated user and returns updated followers count.
-- ------------------------------------------------------------------------------
drop function if exists public.set_follow(uuid, boolean);

create or replace function public.set_follow(
  p_user_id uuid,
  p_follow boolean
)
returns int
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_followers_count int;
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  if p_user_id = auth.uid() then
    raise exception 'You cannot follow yourself';
  end if;

  if p_follow then
    insert into public.follows (follower_id, following_id)
    values (auth.uid(), p_user_id)
    on conflict (follower_id, following_id) do nothing;
  else
    delete from public.follows f
     where f.follower_id = auth.uid()
       and f.following_id = p_user_id;
  end if;

  select coalesce(p.followers_count, 0)
    into v_followers_count
    from public.profiles p
   where p.id = p_user_id;

  return coalesce(v_followers_count, 0);
end;
$$;

revoke execute on function public.set_follow(uuid, boolean) from public, anon;
grant execute on function public.set_follow(uuid, boolean) to authenticated;

-- ------------------------------------------------------------------------------
-- 6. RPC Function: public.get_public_profile()
-- Returns profile details, post counts, total yums, and follow status.
-- Returns zero rows when profile does not exist.
-- Never exposes emails or sensitive columns.
-- ------------------------------------------------------------------------------
drop function if exists public.get_public_profile(uuid);

create or replace function public.get_public_profile(
  p_user_id uuid
)
returns table (
  id uuid,
  username text,
  display_name text,
  avatar_url text,
  bio text,
  account_type text,
  is_verified boolean,
  followers_count int,
  following_count int,
  posts_count int,
  total_yums int,
  is_following boolean,
  is_me boolean
)
language plpgsql
security invoker
set search_path = public
as $$
begin
  return query
  select
    p.id,
    p.username,
    p.display_name,
    p.avatar_url,
    p.bio,
    p.account_type,
    p.is_verified,
    p.followers_count,
    p.following_count,
    coalesce(ps.posts_count, 0)::int as posts_count,
    coalesce(ps.total_yums, 0)::int as total_yums,
    case
      when auth.uid() is null then false
      else exists (
        select 1
          from public.follows f
         where f.follower_id = auth.uid()
           and f.following_id = p.id
      )
    end as is_following,
    (auth.uid() is not null and p.id = auth.uid()) as is_me
  from public.profiles p
  left join lateral (
    select
      count(*)::int as posts_count,
      coalesce(sum(po.like_count), 0)::int as total_yums
    from public.posts po
    where po.user_id = p.id
      and po.status = 'active'
  ) ps on true
  where p.id = p_user_id;
end;
$$;

revoke execute on function public.get_public_profile(uuid) from public;
grant execute on function public.get_public_profile(uuid) to anon, authenticated;

-- ------------------------------------------------------------------------------
-- 7. RPC Function: public.get_follow_list()
-- Returns list of followers or following users, with pagination and relationship flags.
-- ------------------------------------------------------------------------------
drop function if exists public.get_follow_list(uuid, text, int, int);

create or replace function public.get_follow_list(
  p_user_id uuid,
  p_kind text,
  p_page_size int default 20,
  p_page_offset int default 0
)
returns table (
  user_id uuid,
  username text,
  display_name text,
  avatar_url text,
  account_type text,
  is_verified boolean,
  is_following boolean,
  is_me boolean,
  followed_at timestamptz
)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_limit int;
  v_offset int;
begin
  if p_kind not in ('followers', 'following') then
    raise exception 'Invalid list type';
  end if;

  v_limit := least(greatest(coalesce(p_page_size, 20), 1), 30);
  v_offset := greatest(coalesce(p_page_offset, 0), 0);

  if p_kind = 'followers' then
    return query
    select
      p.id as user_id,
      p.username,
      p.display_name,
      p.avatar_url,
      p.account_type,
      p.is_verified,
      case
        when auth.uid() is null then false
        else exists (
          select 1
            from public.follows cur_f
           where cur_f.follower_id = auth.uid()
             and cur_f.following_id = p.id
        )
      end as is_following,
      (auth.uid() is not null and p.id = auth.uid()) as is_me,
      f.created_at as followed_at
    from public.follows f
    join public.profiles p on p.id = f.follower_id
    where f.following_id = p_user_id
    order by f.created_at desc, p.id desc
    limit v_limit
    offset v_offset;
  else
    return query
    select
      p.id as user_id,
      p.username,
      p.display_name,
      p.avatar_url,
      p.account_type,
      p.is_verified,
      case
        when auth.uid() is null then false
        else exists (
          select 1
            from public.follows cur_f
           where cur_f.follower_id = auth.uid()
             and cur_f.following_id = p.id
        )
      end as is_following,
      (auth.uid() is not null and p.id = auth.uid()) as is_me,
      f.created_at as followed_at
    from public.follows f
    join public.profiles p on p.id = f.following_id
    where f.follower_id = p_user_id
    order by f.created_at desc, p.id desc
    limit v_limit
    offset v_offset;
  end if;
end;
$$;

revoke execute on function public.get_follow_list(uuid, text, int, int) from public;
grant execute on function public.get_follow_list(uuid, text, int, int) to anon, authenticated;

-- ------------------------------------------------------------------------------
-- 8. RPC Function: public.get_user_posts()
-- Returns active posts by a specific user for approved places, newest first.
-- Subject to Row Level Security.
-- ------------------------------------------------------------------------------
drop function if exists public.get_user_posts(uuid, int, int);

create or replace function public.get_user_posts(
  p_user_id uuid,
  p_page_size int default 18,
  p_page_offset int default 0
)
returns table (
  post_id uuid,
  media_type text,
  media_urls text[],
  thumbnail_url text,
  place_id uuid,
  place_name text,
  like_count int,
  comment_count int,
  created_at timestamptz
)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_limit int;
  v_offset int;
begin
  v_limit := least(greatest(coalesce(p_page_size, 18), 1), 30);
  v_offset := greatest(coalesce(p_page_offset, 0), 0);

  return query
  select
    po.id as post_id,
    po.media_type,
    po.media_urls,
    po.thumbnail_url,
    pl.id as place_id,
    pl.name as place_name,
    po.like_count,
    po.comment_count,
    po.created_at
  from public.posts po
  join public.places pl on pl.id = po.place_id
  where po.user_id = p_user_id
    and po.status = 'active'
    and pl.status = 'approved'
  order by po.created_at desc, po.id desc
  limit v_limit
  offset v_offset;
end;
$$;

revoke execute on function public.get_user_posts(uuid, int, int) from public;
grant execute on function public.get_user_posts(uuid, int, int) to anon, authenticated;


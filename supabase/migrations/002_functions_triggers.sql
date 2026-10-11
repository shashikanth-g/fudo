-- ==============================================================================
-- Migration: 002_functions_triggers.sql
-- Description: Business logic functions, triggers, and search RPC
-- Order of execution: 2 of 4
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Updated At Trigger Function
-- Automatically updates updated_at column on modified records
-- ------------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Attach updated_at triggers
drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists set_places_updated_at on public.places;
create trigger set_places_updated_at
  before update on public.places
  for each row execute function public.set_updated_at();

drop trigger if exists set_place_claims_updated_at on public.place_claims;
create trigger set_place_claims_updated_at
  before update on public.place_claims
  for each row execute function public.set_updated_at();

drop trigger if exists set_dishes_updated_at on public.dishes;
create trigger set_dishes_updated_at
  before update on public.dishes
  for each row execute function public.set_updated_at();

drop trigger if exists set_place_dishes_updated_at on public.place_dishes;
create trigger set_place_dishes_updated_at
  before update on public.place_dishes
  for each row execute function public.set_updated_at();

drop trigger if exists set_reviews_updated_at on public.reviews;
create trigger set_reviews_updated_at
  before update on public.reviews
  for each row execute function public.set_updated_at();

drop trigger if exists set_review_replies_updated_at on public.review_replies;
create trigger set_review_replies_updated_at
  before update on public.review_replies
  for each row execute function public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 2. is_admin() Function
-- Security definer helper checking if the current caller is in public.admins
-- ------------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admins
    where user_id = auth.uid()
  );
$$;

-- ------------------------------------------------------------------------------
-- 3. handle_new_user() Trigger Function
-- Automatically provisions public.profiles row when auth.users row is inserted
-- ------------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_base_username text;
  v_username text;
  v_account_type text;
  v_display_name text;
  v_avatar_url text;
  v_rand text;
  v_attempt int := 0;
begin
  -- Validate account_type from user metadata (self-chosen, default: 'user')
  v_account_type := new.raw_user_meta_data->>'account_type';
  if v_account_type not in ('user', 'owner') or v_account_type is null then
    v_account_type := 'user';
  end if;

  -- Create base username from email prefix, phone, or default
  v_base_username := lower(regexp_replace(
    coalesce(nullif(split_part(new.email, '@', 1), ''), nullif(new.phone, ''), 'user'),
    '[^a-zA-Z0-9_.]', '', 'g'
  ));

  if char_length(v_base_username) < 3 then
    v_base_username := 'fudo_user';
  end if;

  -- Limit prefix to leave room for underscore + 4 random characters (max 30 chars total)
  if char_length(v_base_username) > 25 then
    v_base_username := substring(v_base_username from 1 for 25);
  end if;

  -- Generate unique username
  loop
    v_attempt := v_attempt + 1;
    v_rand := substring(md5(random()::text || clock_timestamp()::text) from 1 for 4);
    v_username := v_base_username || '_' || v_rand;

    if char_length(v_username) > 30 then
      v_username := substring(v_username from 1 for 30);
    end if;

    exit when not exists (
      select 1 from public.profiles where lower(username) = lower(v_username)
    );

    if v_attempt > 10 then
      v_username := 'user_' || substring(md5(random()::text) from 1 for 8);
      exit;
    end if;
  end loop;

  v_display_name := coalesce(
    new.raw_user_meta_data->>'display_name',
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'name',
    v_username
  );

  v_avatar_url := new.raw_user_meta_data->>'avatar_url';

  insert into public.profiles (
    id,
    username,
    display_name,
    avatar_url,
    account_type,
    is_verified,
    followers_count,
    following_count
  ) values (
    new.id,
    v_username,
    v_display_name,
    v_avatar_url,
    v_account_type,
    false,
    0,
    0
  );

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------------------------------
-- 4. protect_profile_columns() Trigger Function
-- Prevents non-admins from modifying is_verified, follower counts, or id
-- ------------------------------------------------------------------------------
create or replace function public.protect_profile_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    if new.id <> old.id then
      raise exception 'Cannot modify profile id';
    end if;
    if new.is_verified is distinct from old.is_verified then
      raise exception 'Only administrators can modify verification status';
    end if;
    if new.followers_count is distinct from old.followers_count or new.following_count is distinct from old.following_count then
      raise exception 'Follower counts cannot be modified manually';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_columns_trigger on public.profiles;
create trigger protect_profile_columns_trigger
  before update on public.profiles
  for each row execute function public.protect_profile_columns();

-- ------------------------------------------------------------------------------
-- 5. protect_place_columns() Trigger Function
-- Enforces that non-admins cannot set owner_id, rating_avg, rating_count, or status.
-- Non-admin inserts are forced to status 'pending' with created_by = auth.uid().
-- ------------------------------------------------------------------------------
create or replace function public.protect_place_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if not public.is_admin() then
      new.owner_id := null;
      new.rating_avg := 0.00;
      new.rating_count := 0;
      new.status := 'pending';
      new.created_by := auth.uid();
    end if;
  elsif tg_op = 'UPDATE' then
    if not public.is_admin() then
      if new.status is distinct from old.status then
        raise exception 'Only administrators can update place status';
      end if;
      if new.owner_id is distinct from old.owner_id then
        raise exception 'Only administrators can assign place ownership';
      end if;
      if new.rating_avg is distinct from old.rating_avg or new.rating_count is distinct from old.rating_count then
        raise exception 'Place ratings cannot be directly modified';
      end if;
      if new.created_by is distinct from old.created_by then
        raise exception 'Place created_by cannot be altered';
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_place_columns_trigger on public.places;
create trigger protect_place_columns_trigger
  before insert or update on public.places
  for each row execute function public.protect_place_columns();

-- ------------------------------------------------------------------------------
-- 6. update_place_rating() Trigger Function
-- Recomputes rating_avg and rating_count on places after reviews change
-- ------------------------------------------------------------------------------
create or replace function public.update_place_rating()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_place_id uuid;
  v_avg numeric(3, 2);
  v_count int;
begin
  if tg_op = 'DELETE' then
    v_place_id := old.place_id;
  else
    v_place_id := new.place_id;
  end if;

  select coalesce(round(avg(rating)::numeric, 2), 0.00), count(*)::int
    into v_avg, v_count
    from public.reviews
   where place_id = v_place_id;

  update public.places
     set rating_avg = v_avg,
         rating_count = v_count,
         updated_at = now()
   where id = v_place_id;

  return null;
end;
$$;

drop trigger if exists update_place_rating_trigger on public.reviews;
create trigger update_place_rating_trigger
  after insert or update or delete on public.reviews
  for each row execute function public.update_place_rating();

-- ------------------------------------------------------------------------------
-- 7. block_self_review() Trigger Function
-- Rejects reviews if reviewer is the place owner
-- ------------------------------------------------------------------------------
create or replace function public.block_self_review()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid;
begin
  select owner_id into v_owner_id
    from public.places
   where id = new.place_id;

  if v_owner_id is not null and v_owner_id = new.user_id then
    raise exception 'Place owners cannot review their own place';
  end if;

  return new;
end;
$$;

drop trigger if exists block_self_review_trigger on public.reviews;
create trigger block_self_review_trigger
  before insert on public.reviews
  for each row execute function public.block_self_review();

-- ------------------------------------------------------------------------------
-- 8. update_follow_counts() Trigger Function
-- Automatically updates follower and following counts on follow/unfollow
-- ------------------------------------------------------------------------------
create or replace function public.update_follow_counts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.profiles
       set following_count = following_count + 1,
           updated_at = now()
     where id = new.follower_id;

    update public.profiles
       set followers_count = followers_count + 1,
           updated_at = now()
     where id = new.following_id;
  elsif tg_op = 'DELETE' then
    update public.profiles
       set following_count = greatest(0, following_count - 1),
           updated_at = now()
     where id = old.follower_id;

    update public.profiles
       set followers_count = greatest(0, followers_count - 1),
           updated_at = now()
     where id = old.following_id;
  end if;
  return null;
end;
$$;

drop trigger if exists update_follow_counts_trigger on public.follows;
create trigger update_follow_counts_trigger
  after insert or delete on public.follows
  for each row execute function public.update_follow_counts();

-- ------------------------------------------------------------------------------
-- 9. place_quality_score() Helper Function
-- Bayesian average: (5 * 3.5 + avg * count) / (5 + count)
-- ------------------------------------------------------------------------------
create or replace function public.place_quality_score(avg numeric, cnt int)
returns numeric
language sql
immutable
security definer
set search_path = ''
as $$
  select round(((5.0 * 3.5 + coalesce(avg, 0.0) * coalesce(cnt, 0)) / (5.0 + coalesce(cnt, 0)))::numeric, 4);
$$;

-- ------------------------------------------------------------------------------
-- 10. search_places() Geospatial & Full-Text Search Function
-- Searches approved places by distance, query (place/dish name), type, tier, rating
-- ------------------------------------------------------------------------------
create or replace function public.search_places(
  q text default null,
  lat double precision default null,
  lng double precision default null,
  radius_m int default 5000,
  types text[] default null,
  tiers smallint[] default null,
  min_rating numeric default 0,
  page_size int default 20,
  page_offset int default 0
)
returns table (
  id uuid,
  name text,
  place_type text,
  address text,
  cover_url text,
  price_tier smallint,
  rating_avg numeric,
  rating_count int,
  distance_m double precision,
  quality_score numeric,
  is_owner_verified boolean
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
begin
  -- Validate and cap pagination parameters (maximum 50 items per page)
  v_limit := least(greatest(coalesce(page_size, 20), 1), 50);
  v_offset := greatest(coalesce(page_offset, 0), 0);
  v_query := trim(coalesce(q, ''));

  if lat is not null and lng is not null then
    v_user_location := ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography;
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
    p.rating_avg,
    p.rating_count,
    case
      when v_user_location is not null then ST_Distance(p.location, v_user_location)
      else null
    end as distance_m,
    public.place_quality_score(p.rating_avg, p.rating_count) as quality_score,
    coalesce(pr.is_verified, false) as is_owner_verified
  from public.places p
  left join public.profiles pr on pr.id = p.owner_id
  where p.status = 'approved'
    and (types is null or p.place_type = any(types))
    and (tiers is null or p.price_tier = any(tiers))
    and (min_rating is null or p.rating_avg >= min_rating)
    and (
      v_user_location is null
      or radius_m is null
      or ST_DWithin(p.location, v_user_location, radius_m)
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

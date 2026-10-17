-- ==============================================================================
-- Migration: 014_owner_tools.sql
-- Description: Owner tools and place management:
--              1. Edit validation trigger validate_place_edit() on public.places
--              2. Dishes per place limit trigger limit_place_dishes() (max 50)
--              3. Dish management RPCs: owner_save_dish() and owner_remove_dish()
--              4. Review reply RPCs: owner_reply_to_review() and owner_delete_reply()
--              5. Owner dashboard RPC: get_my_owned_places()
-- Order of execution: 14
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Edit Validation Trigger: validate_place_edit() on public.places
-- Validates name, description, address, and place_type when places are updated.
-- Always normalizes name with btrim(new.name).
-- ------------------------------------------------------------------------------
drop trigger if exists validate_place_edit_trigger on public.places;
drop function if exists public.validate_place_edit();

create or replace function public.validate_place_edit()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  -- Always trim the name if provided
  if new.name is not null then
    new.name := btrim(new.name);
  end if;

  -- Skip check for SQL Editor, Dashboard operations, service_role, and admins
  if coalesce(auth.role(), '') in ('', 'service_role') or public.is_admin() then
    return new;
  end if;

  -- Name validation (2 - 80 characters after trim)
  if new.name is null or char_length(new.name) < 2 or char_length(new.name) > 80 then
    raise exception 'Place name must be between 2 and 80 characters';
  end if;

  -- Description validation (at most 300 characters)
  if new.description is not null and char_length(new.description) > 300 then
    raise exception 'Description cannot exceed 300 characters';
  end if;

  -- Address validation (at most 200 characters)
  if new.address is not null and char_length(new.address) > 200 then
    raise exception 'Address cannot exceed 200 characters';
  end if;

  -- Place type validation (must match allowed values in public.places)
  if new.place_type is null or new.place_type not in (
    'street_food',
    'restaurant',
    'cafe',
    'resto_bar',
    'bakery_desserts',
    'beverages',
    'fast_food'
  ) then
    raise exception 'Invalid place type: %', new.place_type;
  end if;

  return new;
end;
$$;

create trigger validate_place_edit_trigger
  before update on public.places
  for each row
  execute function public.validate_place_edit();

-- ------------------------------------------------------------------------------
-- 2. Dishes Per Place Limit Trigger: limit_place_dishes() on public.place_dishes
-- Restricts each food place to at most 50 dishes.
-- ------------------------------------------------------------------------------
drop trigger if exists limit_place_dishes_trigger on public.place_dishes;
drop function if exists public.limit_place_dishes();

create or replace function public.limit_place_dishes()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_dish_count int;
begin
  -- Skip check for SQL Editor, Dashboard operations, service_role, and admins
  if coalesce(auth.role(), '') in ('', 'service_role') or public.is_admin() then
    return new;
  end if;

  select count(*)
  into v_dish_count
  from public.place_dishes
  where place_id = new.place_id;

  if v_dish_count >= 50 then
    raise exception 'Dish limit reached (50)';
  end if;

  return new;
end;
$$;

create trigger limit_place_dishes_trigger
  before insert on public.place_dishes
  for each row
  execute function public.limit_place_dishes();

-- ------------------------------------------------------------------------------
-- 3. Owner Save Dish RPC: owner_save_dish()
-- Adds or updates a dish catalog entry and place-dish junction link.
-- Enforces 2-60 character dish name. Place ownership or admin rights verified by RLS.
-- ------------------------------------------------------------------------------
drop function if exists public.owner_save_dish(uuid, text, smallint, boolean);

create or replace function public.owner_save_dish(
  p_place_id uuid,
  p_dish_name text,
  p_price_tier smallint default null,
  p_is_popular boolean default true
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_clean_name text;
  v_dish_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required to manage dishes';
  end if;

  -- Dish name validation (2 - 60 characters after trim)
  v_clean_name := trim(p_dish_name);
  if length(v_clean_name) < 2 or length(v_clean_name) > 60 then
    raise exception 'Dish name must be between 2 and 60 characters';
  end if;

  -- Price tier validation (1 - 5)
  if p_price_tier is not null and (p_price_tier < 1 or p_price_tier > 5) then
    raise exception 'Price tier must be between 1 and 5';
  end if;

  -- Insert into dishes catalog on conflict (lower(name)) do nothing
  insert into public.dishes (name)
  values (v_clean_name)
  on conflict (lower(name)) do nothing;

  -- Resolve the dish ID
  select id
  into v_dish_id
  from public.dishes
  where lower(name) = lower(v_clean_name)
  limit 1;

  if v_dish_id is null then
    raise exception 'Failed to resolve dish';
  end if;

  -- Upsert into place_dishes junction (RLS applies)
  insert into public.place_dishes (
    place_id,
    dish_id,
    price_tier,
    is_popular,
    updated_at
  )
  values (
    p_place_id,
    v_dish_id,
    p_price_tier,
    coalesce(p_is_popular, true),
    now()
  )
  on conflict (place_id, dish_id) do update set
    price_tier = excluded.price_tier,
    is_popular = excluded.is_popular,
    updated_at = now();

  return v_dish_id;
end;
$$;

revoke execute on function public.owner_save_dish(uuid, text, smallint, boolean) from public, anon;
grant execute on function public.owner_save_dish(uuid, text, smallint, boolean) to authenticated;

-- ------------------------------------------------------------------------------
-- 4. Owner Remove Dish RPC: owner_remove_dish()
-- Removes a linked dish from a food place. RLS policies enforce authorization.
-- ------------------------------------------------------------------------------
drop function if exists public.owner_remove_dish(uuid, uuid);

create or replace function public.owner_remove_dish(
  p_place_id uuid,
  p_dish_id uuid
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required to remove dishes';
  end if;

  delete from public.place_dishes
  where place_id = p_place_id
    and dish_id = p_dish_id;
end;
$$;

revoke execute on function public.owner_remove_dish(uuid, uuid) from public, anon;
grant execute on function public.owner_remove_dish(uuid, uuid) to authenticated;

-- ------------------------------------------------------------------------------
-- 5. Owner Reply To Review RPC: owner_reply_to_review()
-- Creates or updates an official business reply to a customer review.
-- Only the owner of the place associated with the review can reply.
-- ------------------------------------------------------------------------------
drop function if exists public.owner_reply_to_review(uuid, text);

create or replace function public.owner_reply_to_review(
  p_review_id uuid,
  p_body text
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_clean_body text;
  v_place_owner_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required to reply to reviews';
  end if;

  -- Body validation (1 - 500 characters after trim)
  v_clean_body := trim(p_body);
  if length(v_clean_body) < 1 or length(v_clean_body) > 500 then
    raise exception 'Reply must be between 1 and 500 characters';
  end if;

  -- Verify the review exists and caller is the owner of the review's place
  select p.owner_id
  into v_place_owner_id
  from public.reviews r
  join public.places p on p.id = r.place_id
  where r.id = p_review_id;

  if v_place_owner_id is null or v_place_owner_id <> auth.uid() then
    raise exception 'Only the place owner can reply';
  end if;

  -- Upsert reply with updated_at timestamp
  insert into public.review_replies (
    review_id,
    place_owner_id,
    body,
    updated_at
  )
  values (
    p_review_id,
    auth.uid(),
    v_clean_body,
    now()
  )
  on conflict (review_id) do update set
    body = excluded.body,
    updated_at = now();
end;
$$;

revoke execute on function public.owner_reply_to_review(uuid, text) from public, anon;
grant execute on function public.owner_reply_to_review(uuid, text) to authenticated;

-- ------------------------------------------------------------------------------
-- 6. Owner Delete Reply RPC: owner_delete_reply()
-- Deletes an official owner reply from a review. RLS policies enforce authorization.
-- ------------------------------------------------------------------------------
drop function if exists public.owner_delete_reply(uuid);

create or replace function public.owner_delete_reply(
  p_review_id uuid
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required to delete replies';
  end if;

  delete from public.review_replies
  where review_id = p_review_id;
end;
$$;

revoke execute on function public.owner_delete_reply(uuid) from public, anon;
grant execute on function public.owner_delete_reply(uuid) to authenticated;

-- ------------------------------------------------------------------------------
-- 7. Owner Dashboard: get_my_owned_places()
-- Returns all places owned by the authenticated user along with counts
-- of unreplied customer reviews for priority attention.
-- ------------------------------------------------------------------------------
drop function if exists public.get_my_owned_places();

create or replace function public.get_my_owned_places()
returns table (
  id uuid,
  name text,
  place_type text,
  status text,
  cover_url text,
  rating_avg numeric,
  rating_count int,
  unreplied_reviews int
)
language plpgsql
security invoker
stable
set search_path = public
as $$
begin
  return query
  select
    p.id,
    p.name,
    p.place_type,
    p.status,
    p.cover_url,
    p.rating_avg,
    p.rating_count,
    (
      select count(*)::int
      from public.reviews r
      where r.place_id = p.id
        and not exists (
          select 1
          from public.review_replies rr
          where rr.review_id = r.id
        )
    ) as unreplied_reviews
  from public.places p
  where p.owner_id = auth.uid()
  order by p.created_at desc;
end;
$$;

revoke execute on function public.get_my_owned_places() from public, anon;
grant execute on function public.get_my_owned_places() to authenticated;

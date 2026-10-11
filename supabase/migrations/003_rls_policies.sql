-- ==============================================================================
-- Migration: 003_rls_policies.sql
-- Description: Row Level Security (RLS) policies and least-privilege grants
-- Order of execution: 3 of 4
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Enable RLS on EVERY table
-- ------------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.admins enable row level security;
alter table public.places enable row level security;
alter table public.place_claims enable row level security;
alter table public.dishes enable row level security;
alter table public.place_dishes enable row level security;
alter table public.reviews enable row level security;
alter table public.review_replies enable row level security;
alter table public.favourites enable row level security;
alter table public.follows enable row level security;

-- ------------------------------------------------------------------------------
-- 2. Profiles Table Policies
-- Select for everyone; no client insert (trigger only); update own row; no delete.
-- ------------------------------------------------------------------------------
drop policy if exists "profiles_select_all" on public.profiles;
create policy "profiles_select_all"
  on public.profiles
  for select
  using (true);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- ------------------------------------------------------------------------------
-- 3. Admins Table Policies
-- RLS enabled with NO policies. Direct client queries are completely blocked.
-- ------------------------------------------------------------------------------
-- (No policies created - table is accessible only by security definer functions/service role)

-- ------------------------------------------------------------------------------
-- 4. Places Table Policies
-- Select approved OR creator OR owner OR admin.
-- Insert: authenticated (forced to created_by = auth.uid() by trigger).
-- Update: owner or admin.
-- Delete: admin only.
-- ------------------------------------------------------------------------------
drop policy if exists "places_select_policy" on public.places;
create policy "places_select_policy"
  on public.places
  for select
  using (
    status = 'approved'
    or created_by = auth.uid()
    or owner_id = auth.uid()
    or public.is_admin()
  );

drop policy if exists "places_insert_authenticated" on public.places;
create policy "places_insert_authenticated"
  on public.places
  for insert
  to authenticated
  with check (
    auth.uid() is not null
    and (created_by = auth.uid() or public.is_admin())
  );

drop policy if exists "places_update_owner_or_admin" on public.places;
create policy "places_update_owner_or_admin"
  on public.places
  for update
  to authenticated
  using (
    owner_id = auth.uid()
    or public.is_admin()
  )
  with check (
    owner_id = auth.uid()
    or public.is_admin()
  );

drop policy if exists "places_delete_admin_only" on public.places;
create policy "places_delete_admin_only"
  on public.places
  for delete
  to authenticated
  using (public.is_admin());

-- ------------------------------------------------------------------------------
-- 5. Place Claims Table Policies
-- Users insert for themselves and view their own; admin views and updates all.
-- ------------------------------------------------------------------------------
drop policy if exists "place_claims_insert_self" on public.place_claims;
create policy "place_claims_insert_self"
  on public.place_claims
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "place_claims_select_own_or_admin" on public.place_claims;
create policy "place_claims_select_own_or_admin"
  on public.place_claims
  for select
  to authenticated
  using (
    auth.uid() = user_id
    or public.is_admin()
  );

drop policy if exists "place_claims_update_admin" on public.place_claims;
create policy "place_claims_update_admin"
  on public.place_claims
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ------------------------------------------------------------------------------
-- 6. Dishes Table Policies
-- Public select; authenticated insert.
-- ------------------------------------------------------------------------------
drop policy if exists "dishes_select_all" on public.dishes;
create policy "dishes_select_all"
  on public.dishes
  for select
  using (true);

drop policy if exists "dishes_insert_authenticated" on public.dishes;
create policy "dishes_insert_authenticated"
  on public.dishes
  for insert
  to authenticated
  with check (auth.uid() is not null);

-- ------------------------------------------------------------------------------
-- 7. Place Dishes Table Policies
-- Public select; owner or admin can insert, update, or delete.
-- ------------------------------------------------------------------------------
drop policy if exists "place_dishes_select_all" on public.place_dishes;
create policy "place_dishes_select_all"
  on public.place_dishes
  for select
  using (true);

drop policy if exists "place_dishes_insert_owner_or_admin" on public.place_dishes;
create policy "place_dishes_insert_owner_or_admin"
  on public.place_dishes
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.places p
      where p.id = place_id
        and (p.owner_id = auth.uid() or public.is_admin())
    )
  );

drop policy if exists "place_dishes_update_owner_or_admin" on public.place_dishes;
create policy "place_dishes_update_owner_or_admin"
  on public.place_dishes
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.places p
      where p.id = place_id
        and (p.owner_id = auth.uid() or public.is_admin())
    )
  )
  with check (
    exists (
      select 1
      from public.places p
      where p.id = place_id
        and (p.owner_id = auth.uid() or public.is_admin())
    )
  );

drop policy if exists "place_dishes_delete_owner_or_admin" on public.place_dishes;
create policy "place_dishes_delete_owner_or_admin"
  on public.place_dishes
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.places p
      where p.id = place_id
        and (p.owner_id = auth.uid() or public.is_admin())
    )
  );

-- ------------------------------------------------------------------------------
-- 8. Reviews Table Policies
-- Public select; users can insert, update, and delete only their own reviews.
-- ------------------------------------------------------------------------------
drop policy if exists "reviews_select_all" on public.reviews;
create policy "reviews_select_all"
  on public.reviews
  for select
  using (true);

drop policy if exists "reviews_insert_own" on public.reviews;
create policy "reviews_insert_own"
  on public.reviews
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "reviews_update_own" on public.reviews;
create policy "reviews_update_own"
  on public.reviews
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "reviews_delete_own" on public.reviews;
create policy "reviews_delete_own"
  on public.reviews
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- ------------------------------------------------------------------------------
-- 9. Review Replies Table Policies
-- Public select; place owner can write replies to reviews on their place.
-- ------------------------------------------------------------------------------
drop policy if exists "review_replies_select_all" on public.review_replies;
create policy "review_replies_select_all"
  on public.review_replies
  for select
  using (true);

drop policy if exists "review_replies_insert_owner" on public.review_replies;
create policy "review_replies_insert_owner"
  on public.review_replies
  for insert
  to authenticated
  with check (
    auth.uid() = place_owner_id
    and exists (
      select 1
      from public.reviews r
      join public.places p on p.id = r.place_id
      where r.id = review_id
        and p.owner_id = auth.uid()
    )
  );

drop policy if exists "review_replies_update_owner" on public.review_replies;
create policy "review_replies_update_owner"
  on public.review_replies
  for update
  to authenticated
  using (
    auth.uid() = place_owner_id
    and exists (
      select 1
      from public.reviews r
      join public.places p on p.id = r.place_id
      where r.id = review_id
        and p.owner_id = auth.uid()
    )
  )
  with check (
    auth.uid() = place_owner_id
    and exists (
      select 1
      from public.reviews r
      join public.places p on p.id = r.place_id
      where r.id = review_id
        and p.owner_id = auth.uid()
    )
  );

drop policy if exists "review_replies_delete_owner" on public.review_replies;
create policy "review_replies_delete_owner"
  on public.review_replies
  for delete
  to authenticated
  using (
    auth.uid() = place_owner_id
    or public.is_admin()
  );

-- ------------------------------------------------------------------------------
-- 10. Favourites Table Policies
-- All operations restricted strictly to user's own rows.
-- ------------------------------------------------------------------------------
drop policy if exists "favourites_select_own" on public.favourites;
create policy "favourites_select_own"
  on public.favourites
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "favourites_insert_own" on public.favourites;
create policy "favourites_insert_own"
  on public.favourites
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "favourites_update_own" on public.favourites;
create policy "favourites_update_own"
  on public.favourites
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "favourites_delete_own" on public.favourites;
create policy "favourites_delete_own"
  on public.favourites
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- ------------------------------------------------------------------------------
-- 11. Follows Table Policies
-- Public select; insert and delete restricted to follower_id = auth.uid().
-- ------------------------------------------------------------------------------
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

-- ------------------------------------------------------------------------------
-- 12. Least-Privilege Grants and Revocations
-- Revoke broad defaults and assign granular permissions for anon and authenticated
-- ------------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;

-- Revoke everything on admins table
revoke all on public.admins from anon, authenticated;

-- Public read permissions
grant select on public.profiles to anon, authenticated;
grant select on public.places to anon, authenticated;
grant select on public.dishes to anon, authenticated;
grant select on public.place_dishes to anon, authenticated;
grant select on public.reviews to anon, authenticated;
grant select on public.review_replies to anon, authenticated;
grant select on public.follows to anon, authenticated;

-- Authenticated-only read permissions
grant select on public.place_claims to authenticated;
grant select on public.favourites to authenticated;

-- Authenticated write permissions
grant update on public.profiles to authenticated;
grant insert, update, delete on public.places to authenticated;
grant insert, update on public.place_claims to authenticated;
grant insert on public.dishes to authenticated;
grant insert, update, delete on public.place_dishes to authenticated;
grant insert, update, delete on public.reviews to authenticated;
grant insert, update, delete on public.review_replies to authenticated;
grant insert, update, delete on public.favourites to authenticated;
grant insert, delete on public.follows to authenticated;

-- Grant execution permissions for helper and search functions
grant execute on function public.is_admin to anon, authenticated;
grant execute on function public.place_quality_score to anon, authenticated;
grant execute on function public.search_places to anon, authenticated;

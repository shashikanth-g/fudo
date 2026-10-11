-- ==============================================================================
-- Migration: 001_tables.sql
-- Description: Core schema definitions, PostGIS geography, indexes, and constraints
-- Order of execution: 1 of 4
-- ==============================================================================

-- 1. Enable Required Extensions
create extension if not exists postgis;
create extension if not exists pg_trgm;

-- ------------------------------------------------------------------------------
-- 2. Profiles Table
-- Holds public user profiles linked 1:1 with auth.users
-- ------------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null check (username ~ '^[a-zA-Z0-9_.]{3,30}$'),
  display_name text,
  avatar_url text,
  bio text check (char_length(bio) <= 200),
  account_type text not null default 'user' check (account_type in ('user', 'owner')),
  is_verified boolean not null default false,
  followers_count int not null default 0 check (followers_count >= 0),
  following_count int not null default 0 check (following_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Case-insensitive unique username index
create unique index if not exists profiles_username_lower_idx on public.profiles (lower(username));

-- ------------------------------------------------------------------------------
-- 3. Admins Table
-- Restricted access table indicating system admin users.
-- Strictly no direct client-side access allowed via RLS.
-- ------------------------------------------------------------------------------
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------------------------
-- 4. Places Table
-- Stores restaurants, stalls, and cafes with PostGIS geospatial coordinates.
-- ------------------------------------------------------------------------------
create table if not exists public.places (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  place_type text not null check (
    place_type in (
      'street_food',
      'restaurant',
      'cafe',
      'resto_bar',
      'bakery_desserts',
      'beverages',
      'fast_food'
    )
  ),
  description text,
  address text,
  location geography(Point, 4326) not null,
  cover_url text,
  price_tier smallint check (price_tier between 1 and 5), -- 1: <50, 2: 50-100, 3: 100-200, 4: 200-500, 5: 500+
  diet_type text check (diet_type in ('veg', 'non_veg', 'both')),
  timings jsonb,
  owner_id uuid references public.profiles(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  source text,
  rating_avg numeric(3, 2) not null default 0.00 check (rating_avg >= 0.00 and rating_avg <= 5.00),
  rating_count int not null default 0 check (rating_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Spatial and filter indexes for places
create index if not exists places_location_gist on public.places using gist (location);
create index if not exists places_status_type_tier_idx on public.places (status, place_type, price_tier);
create index if not exists places_name_trgm_idx on public.places using gin (name gin_trgm_ops);

-- ------------------------------------------------------------------------------
-- 5. Place Claims Table
-- Tracks business claim requests by registered users for unowned/unclaimed places.
-- ------------------------------------------------------------------------------
create table if not exists public.place_claims (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references public.places(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (place_id, user_id)
);

-- ------------------------------------------------------------------------------
-- 6. Dishes Table
-- Normalized catalogue of dishes for culinary tagging and search.
-- ------------------------------------------------------------------------------
create table if not exists public.dishes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists dishes_name_lower_idx on public.dishes (lower(name));
create index if not exists dishes_name_trgm_idx on public.dishes using gin (name gin_trgm_ops);

-- ------------------------------------------------------------------------------
-- 7. Place Dishes Table
-- Many-to-many junction connecting dishes to places.
-- ------------------------------------------------------------------------------
create table if not exists public.place_dishes (
  place_id uuid not null references public.places(id) on delete cascade,
  dish_id uuid not null references public.dishes(id) on delete cascade,
  price_tier smallint check (price_tier between 1 and 5),
  is_popular boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (place_id, dish_id)
);

-- ------------------------------------------------------------------------------
-- 8. Reviews Table
-- User ratings, multi-dimensional feedback, and review text.
-- ------------------------------------------------------------------------------
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references public.places(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  taste smallint check (taste between 1 and 5),
  value smallint check (value between 1 and 5),
  hygiene smallint check (hygiene between 1 and 5),
  body text check (char_length(body) <= 1000),
  media_urls text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (place_id, user_id)
);

create index if not exists reviews_place_id_idx on public.reviews (place_id);

-- ------------------------------------------------------------------------------
-- 9. Review Replies Table
-- Official replies from place owners to user reviews (1 reply per review).
-- ------------------------------------------------------------------------------
create table if not exists public.review_replies (
  review_id uuid primary key references public.reviews(id) on delete cascade,
  place_owner_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------------------------
-- 10. Favourites Table
-- User bookmarks (want_to_visit or visited).
-- ------------------------------------------------------------------------------
create table if not exists public.favourites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  place_id uuid not null references public.places(id) on delete cascade,
  list_type text not null default 'want_to_visit' check (list_type in ('want_to_visit', 'visited')),
  created_at timestamptz not null default now(),
  primary key (user_id, place_id)
);

create index if not exists favourites_user_id_idx on public.favourites (user_id);

-- ------------------------------------------------------------------------------
-- 11. Follows Table
-- Social graph for food enthusiasts.
-- ------------------------------------------------------------------------------
create table if not exists public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

create index if not exists follows_following_id_idx on public.follows (following_id);
create index if not exists follows_follower_id_idx on public.follows (follower_id);

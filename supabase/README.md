# Supabase Database Migrations - Fudo (Phase 1)

This directory contains the complete Phase 1 database schema, triggers, security policies, and sample seed data for **Fudo**.

> ⚠️ **Important**: Do not run these files via client scripts or CLI scripts with secret keys. Execute these migrations directly in your **Supabase Dashboard -> SQL Editor**.

---

## 🗂️ Migration Files & Run Order

Execute the SQL files in `supabase/migrations/` in the following numerical order:

| Step  | File                                                                                | Description                                                                                                                                                                                                                     |
| :---- | :---------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **1** | [`001_tables.sql`](./migrations/001_tables.sql)                                     | Enables `postgis` & `pg_trgm` extensions, defines 10 core tables with constraints and indexes (`profiles`, `admins`, `places`, `place_claims`, `dishes`, `place_dishes`, `reviews`, `review_replies`, `favourites`, `follows`). |
| **2** | [`002_functions_triggers.sql`](./migrations/002_functions_triggers.sql)             | Implements timestamp triggers, user provisioning trigger (`handle_new_user`), column protection triggers, dynamic rating aggregator, Bayesian quality score calculation, and the geospatial RPC `search_places()`.              |
| **3** | [`003_rls_policies.sql`](./migrations/003_rls_policies.sql)                         | Enables Row Level Security (RLS) on all tables, establishes strict access control rules, and grants least-privilege permissions to `anon` and `authenticated` roles.                                                            |
| **4** | [`004_seed_sample_data.sql`](./migrations/004_seed_sample_data.sql)                 | Seeds 12 realistic sample food places in Bengaluru (Indiranagar, Koramangala, Jayanagar, Malleshwaram, MG Road, Whitefield) and 10 popular dishes linked via `place_dishes`.                                                    |
| **5** | [`005_trigger_dashboard_bypass.sql`](./migrations/005_trigger_dashboard_bypass.sql) | Redefines `protect_profile_columns()` and `protect_place_columns()` to allow direct changes from Supabase Dashboard / SQL Editor (no API login) and `service_role`, while maintaining strict restrictions on app users.         |
| **6** | [`006_security_fixes.sql`](./migrations/006_security_fixes.sql)                     | Implements nested-trigger bypass (`pg_trigger_depth() > 1`), locks `place_id`/`user_id` on reviews, enforces `status = 'pending'` on claims, anonymizes usernames (`fudo_` + hex), and refreshes least-privilege grants.        |
| **7** | [`007_search_v2.sql`](./migrations/007_search_v2.sql)                               | Search v2: `is_open_now()` helper (supports overnight shifts, Asia/Kolkata timezone), `search_places()` v2 with `diets` & `open_now` filters and `place_lat`/`place_lng`/`is_open` outputs, `search_suggestions()` RPC, and `display_name <= 50` limit. |
| **8** | [`008_place_profile.sql`](./migrations/008_place_profile.sql)                       | Place profile RPCs: `get_place_details(p_place_id)` (detailed place info, aggregated taste/value/hygiene ratings, open status, owner verified, lat/lng) and `get_place_reviews(p_place_id, p_page_size, p_page_offset)` (paginated reviews with reviewer profile and owner reply). |
| **9** | [`009_favourites.sql`](./migrations/009_favourites.sql)                             | Favourites management: `get_my_favourites()` RPC (returns authenticated user's saved places, list type filtering, distance calculation, open_now status) and 500 max favourites limit trigger per user. |
| **10** | [`010_reviews_hardening.sql`](./migrations/010_reviews_hardening.sql)               | Reviews hardening & Place profile: `get_place_details()` updated with `is_mine` flag, `limit_reviews_per_day()` (20 per 24h), `normalize_review()` (whitespace trim), and `media_urls <= 5` constraint. |
| **11** | [`011_review_media_storage.sql`](./migrations/011_review_media_storage.sql)       | Review media storage: creates public `review-media` bucket (2 MB limit, JPEG/PNG/WebP), user-folder RLS policies on `storage.objects`, and `validate_review_media()` trigger preventing unauthorized URLs. |

---

## ⏰ Place Timings JSONB Format (`places.timings`)

Operating schedules for food places are stored in the `places.timings` `jsonb` column:

```json
{
  "open": "12:00",
  "close": "01:00",
  "days": ["Everyday"]
}
```

- **`open`**: Opening time string in 24-hour format `"HH:MI"` (e.g. `"07:30"`, `"12:00"`, `"16:00"`).
- **`close`**: Closing time string in 24-hour format `"HH:MI"` (e.g. `"21:00"`, `"22:30"`, `"01:00"`, `"00:00"`). Ranges passing midnight (where `close` is earlier than `open`) are supported.
- **`days`**: JSON array of day strings (e.g. `["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]` or `["Everyday"]`).
- **Timezone**: Evaluated in `Asia/Kolkata` timezone (per-place timezones come later).
- **Unknown status**: If `timings` is `null` or empty (`{}`), `is_open_now()` returns `null` (unknown).

---

## 🧪 How to Test

After executing the SQL files in the Supabase SQL Editor, verify the setup with these test queries:

### 1. Test Geospatial Search v2 (`search_places`)

In the SQL Editor, execute:

```sql
-- Search places within 10 km of Indiranagar that are currently open and serve veg
select id, name, place_type, diet_type, is_open, place_lat, place_lng, distance_m, quality_score
from public.search_places(
  lat := 12.9784,
  lng := 77.6408,
  radius_m := 10000,
  diets := array['veg', 'both'],
  open_now := true
);
```

### 2. Test Autocomplete Search Suggestions (`search_suggestions`)

```sql
-- Autocomplete suggestions for 'dosa' (returns matching dishes first, then places)
select * from public.search_suggestions('dosa', 8);

-- Autocomplete suggestions for 'ind'
select * from public.search_suggestions('ind', 5);
```

### 3. Test Open Now Helper (`is_open_now`)

```sql
-- Test overnight hours at 00:30 on Tuesday (open 12:00 to 01:00 Everyday)
select public.is_open_now(
  '{"open": "12:00", "close": "01:00", "days": ["Everyday"]}'::jsonb,
  '2026-10-13 00:30:00+05:30'::timestamptz
); -- Returns true
```

### 4. Test Text & Dish Matching

```sql
-- Search places matching 'Dosa' (matches both place names and linked dishes)
select id, name, place_type, price_tier, rating_avg, distance_m, quality_score
from public.search_places(
  q := 'Dosa',
  lat := 12.9784,
  lng := 77.6408
);
```

### 5. Verify RLS Enforcement

```sql
-- Verify that direct queries to admins are blocked
select * from public.admins;
```

### 6. Test Place Details RPC (`get_place_details`)

```sql
-- Retrieve complete place profile details, dimension averages, and status
select *
from public.get_place_details(
  (select id from public.places where status = 'approved' limit 1)
);
```

### 7. Test Place Reviews RPC (`get_place_reviews`)

```sql
-- Retrieve paginated reviews (newest first) with reviewer profile and owner reply
select *
from public.get_place_reviews(
  p_place_id := (select id from public.places where status = 'approved' limit 1),
  p_page_size := 10,
  p_page_offset := 0
);
```

### 8. Test Favourites RPC (`get_my_favourites`)

```sql
-- Retrieve current user's favourites (filtered by 'want_to_visit' with distance calculation)
select *
from public.get_my_favourites(
  p_list_type := 'want_to_visit',
  p_lat := 12.9784,
  p_lng := 77.6408,
  p_page_size := 20,
  p_page_offset := 0
);
```

### 9. Test Place Details Ownership (`is_mine`)

```sql
-- Verify get_place_details returns is_mine column
select id, name, is_owner_verified, has_owner, is_mine
from public.get_place_details(
  (select id from public.places where status = 'approved' limit 1)
);
```

### 10. Test Review Media URL Validation

```sql
-- Attempting to insert an external or unauthorized URL raises an exception:
-- 'Review photos must be uploaded through Fudo'
insert into public.reviews (place_id, user_id, rating, media_urls)
values (
  (select id from public.places limit 1),
  auth.uid(),
  5,
  array['https://external-unauthorized-site.com/image.jpg']
);
```

---

## 📷 Review Media Storage (`review-media` Bucket)

Migration `011_review_media_storage.sql` configures Supabase Storage for review photos:

- **Bucket Name**: `review-media`
- **Visibility**: Public (`public = true`), allowing direct CDN delivery of images via public object URLs without requiring anonymous select policies.
- **File Size Limit**: `2097152` bytes (2 MB per file).
- **Allowed MIME Types**: `image/jpeg`, `image/png`, `image/webp`.
- **Storage Policies (`storage.objects`)**:
  - `review_media_insert_own`: Authenticated users may upload only into their own user folder: `(storage.foldername(name))[1] = auth.uid()::text`.
  - `review_media_delete_own`: Authenticated users may delete files only from their own user folder.
  - No update policy (uploaded photos are immutable).
  - No list/select policy for `anon` (public bucket delivers object URLs directly).
- **Validation Trigger (`validate_review_media_trigger`)**:
  - Validates all items in `public.reviews.media_urls` before insert or update.
  - Every URL must start with `https://` and contain `/storage/v1/object/public/review-media/<user_id>/`.
  - External links or other users' files raise exception: `'Review photos must be uploaded through Fudo'`.
- **Orphan File Handling**:
  - When reviews are deleted, the associated image objects remain in the storage bucket.
  - Deleted reviews leave orphan files in storage, which are designed to be cleaned up periodically via a dedicated background cleanup job / Edge Function.

---

## 🧹 Cleaning Up Seed Data

To remove all sample seed records without affecting user data or table structures, execute in the SQL Editor:

```sql
delete from public.places where source = 'seed' and created_by is null;
```

_(All linked rows in `place_dishes` will automatically cascade and be removed)._

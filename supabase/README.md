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
| **12** | [`012_add_and_claim_place.sql`](./migrations/012_add_and_claim_place.sql)         | Place submission, duplicate detection, ownership claiming & admin helpers: public `place-media` storage bucket + user folder RLS, cover validation trigger on `places`, 5/day submission rate limit trigger, `find_similar_places()` duplicate detection RPC, `submit_place()` RPC, `claim_place()` RPC with constraints on `place_claims`, and admin helpers (`approve_place`, `reject_place`, `approve_claim`, `reject_claim`). |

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

### 11. Test Duplicate Detection (`find_similar_places`)

```sql
-- Search for duplicate / similar approved places within 150m of Indiranagar coordinates
select id, name, place_type, address, distance_m, has_owner
from public.find_similar_places(
  p_name := 'Corner House',
  p_lat := 12.9784,
  p_lng := 77.6408,
  p_radius_m := 150
);
```

### 12. Test Place Submission RPC (`submit_place`)

```sql
-- As an authenticated user, submit a new place for review:
select public.submit_place(
  p_name := 'Chai Point Indiranagar',
  p_place_type := 'beverages',
  p_lat := 12.9785,
  p_lng := 77.6410,
  p_address := '100 Feet Rd, Indiranagar, Bengaluru',
  p_description := 'Great cutting chai and snacks',
  p_price_tier := 1::smallint,
  p_diet_type := 'veg',
  p_cover_url := null
);
```

### 13. Test Place Claim RPC (`claim_place`)

```sql
-- As an authenticated user, claim an approved unowned place:
select public.claim_place(
  p_place_id := '<APPROVED_PLACE_UUID>',
  p_note := 'I am the co-founder and general manager of this branch.',
  p_contact_phone := '+919876543210'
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

## 🏪 Place Media Storage (`place-media` Bucket)

Migration `012_add_and_claim_place.sql` configures Supabase Storage for place cover images:

- **Bucket Name**: `place-media`
- **Visibility**: Public (`public = true`), enabling direct CDN delivery via public object URLs.
- **File Size Limit**: `2097152` bytes (2 MB per file).
- **Allowed MIME Types**: `image/jpeg`, `image/png`, `image/webp`.
- **Storage Policies (`storage.objects`)**:
  - `place_media_insert_own`: Authenticated users may upload only into their own user folder: `(storage.foldername(name))[1] = auth.uid()::text`.
  - `place_media_delete_own`: Authenticated users may delete files only from their own user folder.
- **Validation Trigger (`validate_place_cover_trigger`)**:
  - Validates `public.places.cover_url` before insert or update.
  - Skips checks for admin users, SQL Editor, and `service_role`.
  - For normal users, cover URL must be `null` or start with `https://` and contain `/storage/v1/object/public/place-media/<user_id>/`.
  - Non-conforming URLs raise: `'Place photos must be uploaded through Fudo'`.

---

## 👑 Admin Workflow Helpers (SQL Editor Only)

Migration `012_add_and_claim_place.sql` includes 4 security-invoker admin helper functions with execution revoked from `public`, `anon`, and `authenticated`. These functions run directly in the **Supabase Dashboard -> SQL Editor** (or via `service_role`).

### 1. View Pending Submissions & Claims

```sql
-- View all places awaiting approval
select id, name, place_type, address, created_by, created_at
from public.places
where status = 'pending'
order by created_at asc;

-- View all claims awaiting review
select
  c.id as claim_id,
  c.place_id,
  p.name as place_name,
  c.user_id as claimant_id,
  pr.username as claimant_username,
  c.note,
  c.contact_phone,
  c.created_at
from public.place_claims c
join public.places p on p.id = c.place_id
join public.profiles pr on pr.id = c.user_id
where c.status = 'pending'
order by c.created_at asc;
```

### 2. Approve a Submitted Place (`approve_place`)

Sets `status = 'approved'` and updates `updated_at`.

```sql
-- Replace with the place UUID to approve
select public.approve_place('00000000-0000-0000-0000-000000000000'::uuid);
```

### 3. Reject a Submitted Place (`reject_place`)

Sets `status = 'rejected'` and updates `updated_at`.

```sql
-- Replace with the place UUID to reject
select public.reject_place('00000000-0000-0000-0000-000000000000'::uuid);
```

### 4. Approve an Ownership Claim (`approve_claim`)

Approves the claim, assigns `places.owner_id` to the claimant, rejects other pending claims for that place, and optionally marks the claimant's profile as verified (`profiles.is_verified = true`).

```sql
-- Approve claim and mark claimant verified (default: p_verify = true)
select public.approve_claim('00000000-0000-0000-0000-000000000000'::uuid);

-- Approve claim WITHOUT marking claimant verified
select public.approve_claim('00000000-0000-0000-0000-000000000000'::uuid, p_verify := false);
```

### 5. Reject an Ownership Claim (`reject_claim`)

Sets the claim status to `'rejected'`.

```sql
-- Replace with the claim UUID to reject
select public.reject_claim('00000000-0000-0000-0000-000000000000'::uuid);
```

---

## 🧹 Cleaning Up Seed Data

To remove all sample seed records without affecting user data or table structures, execute in the SQL Editor:

```sql
delete from public.places where source = 'seed' and created_by is null;
```

_(All linked rows in `place_dishes` will automatically cascade and be removed)._

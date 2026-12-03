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
| **13** | [`013_admin_backend.sql`](./migrations/013_admin_backend.sql)                     | Admin backend: `admin_actions` audit log table (RLS enabled, direct access revoked), `admin_overview()`, `admin_list_pending_places()`, `admin_list_claims()`, `admin_list_places()`, `admin_list_owners()`, `admin_review_place()`, `admin_review_claim()`, `admin_set_verified()`, and `admin_list_actions()`. All functions are security definer, search_path = '', requiring `public.is_admin()`. |
| **14** | [`014_owner_tools.sql`](./migrations/014_owner_tools.sql)                         | Owner tools & place management: `validate_place_edit()` trigger on `places` (2-80 char name, 300 char desc, 200 char address, allowed place_type), `limit_place_dishes()` trigger (50 dishes max), `owner_save_dish()` RPC, `owner_remove_dish()` RPC, `owner_reply_to_review()` RPC, `owner_delete_reply()` RPC, and `get_my_owned_places()` dashboard RPC with `unreplied_reviews` counter. |
| **15** | [`015_fix_admin_pending_places.sql`](./migrations/015_fix_admin_pending_places.sql) | PostGIS schema qualification fix: recreates `admin_list_pending_places()` with `::public.geometry` casts so that type resolution succeeds under `set search_path = ''`. |
| **16** | [`016_fix_admin_coalesce.sql`](./migrations/016_fix_admin_coalesce.sql)             | SQL syntax constructs fix: removes invalid schema qualification from `coalesce()`, `nullif()`, `greatest()`, `least()`, `btrim()`, and `char_length()` in `validate_place_edit()` and `limit_place_dishes()`, and redeploys verified admin review functions (`admin_review_place`, `admin_review_claim`, `admin_set_verified`). |
| **17** | [`017_owner_places_suggestions_hours.sql`](./migrations/017_owner_places_suggestions_hours.sql) | Owner places, user suggestions & opening hours: enforces owner-only adding/claiming via `is_owner_account()`, locks `profiles.account_type`, auto-links `owner_id = created_by` on approval in `admin_review_place()`, adds `place_suggestions` table with 5/day rate limit and admin review RPCs, validates opening hours format in `places.timings`, and upgrades `submit_place()` to store `p_timings`. |
| **18** | [`018_profile_settings_delete_account.sql`](./migrations/018_profile_settings_delete_account.sql) | Profile settings & account deletion: public `avatars` bucket (2 MB, jpeg/png/webp) + user folder RLS, `validate_profile_avatar()` trigger, `normalize_profile()` trigger (trims text, lowercases username, stores null for empty bio), and security definer `delete_my_account(p_confirm)` RPC with cascade tracking and audit logging. |
| **19** | [`019_fix_nested_validation.sql`](./migrations/019_fix_nested_validation.sql)       | Nested trigger bypass & field-level validation: fixes account deletion cascades and follow count updates across `places`, `profiles`, and `reviews`. Enforces rule: "Validation triggers must skip nested trigger calls (pg_trigger_depth() > 1) and only validate fields that changed." |
| **20** | [`020_posts.sql`](./migrations/020_posts.sql)                                       | Community posts (photos & videos) for food places: public `post-media` bucket (25 MB limit for videos & photos; JPEG, PNG, WebP, MP4, QuickTime), table `public.posts` (1-5 photos or 1 video with thumbnail), RLS policies, daily 10-post rate limiting, text normalization, column immutability, and media URL validation. |
| **21** | [`021_craves_feed.sql`](./migrations/021_craves_feed.sql)                           | Craves food discovery feed: partial index on `posts (place_id)` where `status = 'active'`, GiST index on `places (location)`, and `get_craves_feed()` RPC supporting 'nearby' & 'all' scopes, distance calculation, 72-hour half-life engagement scoring, and stable ordering. |
| **22** | [`022_likes_comments.sql`](./migrations/022_likes_comments.sql)                     | Likes, comments & feed personalization: `post_likes` and `post_comments` tables, strict RLS and counter triggers, rate limiting, and RPCs (`set_post_like`, `add_post_comment`, `delete_post_comment`, `get_post_comments`, `get_craves_feed` with `liked_by_me`). |
| **23** | [`023_follows_profiles.sql`](./migrations/023_follows_profiles.sql)                 | Follows table hardening, exact counter recomputation (`update_follow_counts`), rate limiting (60/hour), target validation, and profile RPCs (`set_follow`, `get_public_profile`, `get_follow_list`, `get_user_posts`). |
| **24** | [`024_notifications.sql`](./migrations/024_notifications.sql)                 | In-app notifications: `notifications` table (types `yum`, `comment`, `follow`, `review`, `review_reply`), creation & cleanup triggers, RLS, and RPCs (`get_notifications`, `get_unread_notification_count`, `mark_notifications_read`, `delete_my_notification`). |
| **25** | [`025_chat.sql`](./migrations/025_chat.sql)                                         | Realtime chat & direct messaging: `conversations`, `conversation_members`, `messages`, and `user_blocks` tables, strict RLS & Realtime publication, message request workflow, 3-message limit for unanswered requests, user blocking, and discovery RPCs (`start_direct_conversation`, `send_message`, `respond_to_request`, `get_conversations`, `get_messages`, `get_unread_chat_count`, `get_request_count`). |
| **26** | [`026_chat_sharing.sql`](./migrations/026_chat_sharing.sql)                         | Chat sharing & message deletion: `get_share_targets()` candidate discovery (profiles followed and active direct chats, search filtering, recent sorting), `share_to_users()` batch-sharing RPC (1 to 5 recipients limit with isolated per-recipient exception handling), and `delete_my_message()` message deletion RPC (marks status as 'removed' and recomputes conversation activity and preview). |
| **27** | [`027_group_chats.sql`](./migrations/027_group_chats.sql)                           | Group chats: group conversation creation (1-19 members, 20 max, mutual follows & block checks, 5/day rate limit), admin controls (`is_group_admin`, `add_group_members`, `remove_group_member`, `set_group_admin`, `rename_group`), `leave_conversation` with auto-admin succession, candidate discovery (`get_group_candidates`), member listing (`get_group_members`), and updated `get_conversations` supporting groups. |
| **28** | [`028_group_polish.sql`](./migrations/028_group_polish.sql)                         | Group polish: system messages (`created`, `joined`, `left`, `removed`, `renamed`, `admin_added`, `photo_changed`), group photo upload & management (`group-media` bucket, `set_group_photo`), always-listed active groups in inbox, destination-based sharing into groups (`get_share_destinations`, `share_to_destinations`), and unread count / rate limit refinements (system messages ignored by unread counts and rate limits, preview untouched). |
| **29** | [`029_group_polls.sql`](./migrations/029_group_polls.sql)                         | Group polls (votes): `polls`, `poll_options`, and `poll_votes` tables with strict RLS isolation (no direct client access), `messages` kind 'poll' with `poll_id`, helper `poll_is_open`, and RPCs (`create_poll`, `vote_poll`, `close_poll`, `get_poll`, `get_poll_voters`). Enforces 2-5 places, 15m-24h duration, max 3 open polls per group, max 5 polls per day per person, clock-based and manual closing, ties as joint winners, and group-only restriction. |
| **30** | [`030_stories.sql`](./migrations/030_stories.sql)                                 | Stories (ephemeral 24h photo & video updates): public `story-media` storage bucket (25 MB limit for photos & videos; JPEG, PNG, WebP, MP4, QuickTime), tables `public.stories` and `public.story_views` with strict RLS isolation (no direct client policies, access exclusively via SECURITY DEFINER), helper `can_view_stories_of` (follower + bidirectional unblocked check), and RPCs (`create_story`, `get_story_feed`, `get_user_stories`, `mark_story_viewed`, `get_story_viewers`, `delete_my_story`). |
| **31** | [`031_read_receipts.sql`](./migrations/031_read_receipts.sql)                     | Read receipts & unread audit: `get_conversation_reads` RPC returning read timestamps (`last_read_at`) for other active members in a conversation (excluding pending, declined, and left members), audit confirming unified unread message rule across `mark_conversation_read`, `get_conversations`, and `get_unread_chat_count`. |
| **32** | [`032_owner_stories.sql`](./migrations/032_owner_stories.sql)                     | Owner stories (public place stories): `audience` ('followers', 'public') and `label` ('special', 'fresh', 'offer', 'notice') on `stories`, private helper `story_is_visible` (per-story visibility), recreated `get_user_stories` (with audience and label) and `mark_story_viewed`, and RPCs (`create_owner_story`, `get_nearby_owner_stories`, `get_places_story_status`). |
| **33** | [`033_fix_owner_stories_aggregates.sql`](./migrations/033_fix_owner_stories_aggregates.sql) | Fix PostgreSQL aggregate error: replaces invalid `max(uuid)` in `get_nearby_owner_stories` and `get_places_story_status` with deterministic `(array_agg(col order by created_at desc, story_id desc))[1]`. |
| **34** | [`035_reports.sql`](./migrations/035_reports.sql)                                   | User reports & content moderation: `reports` table (RLS on, no client policies), rate limiting (20/day), content snapshots, and RPCs (`report_content`, `admin_list_reports`, `admin_set_report_status`, `admin_open_report_count`). |
| **35** | [`036_moderation.sql`](./migrations/036_moderation.sql)                             | Moderation actions, user sanctions, notices, appeals & restriction enforcement triggers: `moderation_actions`, `user_sanctions`, `moderation_notices`, `appeals` tables, `enforce_not_restricted_trigger` on content tables, admin action RPCs, notice management RPCs, and user appeal RPC. |
| **36** | [`037_owner_insights.sql`](./migrations/037_owner_insights.sql)                     | Place telemetry & owner insights analytics: `place_events` table (RLS on, locked down), deduplicated & rate-limited event tracking (`track_place_event`), security-definer helper `can_see_place_insights`, and owner analytics RPCs (`get_place_insights_summary`, `get_place_insights_daily`, `get_place_view_hours`, `get_place_top_posts`, `get_owner_insights_overview`). |
| **37** | [`038_feed_ranking.sql`](./migrations/038_feed_ranking.sql)                         | Craves feed ranking v2 & post telemetry: `post_views`, `post_share_events`, and `post_stats` tables (RLS on, locked down), `record_post_view()` and `record_post_share()` RPCs, and upgraded `get_craves_feed()` with `p_as_of`, engagement conversion, Bayesian place quality, distance decay, exploration boost, seen-post demotion, and author/place diversity. |





---

## 💬 Group Polish & System Messages (Migration 028)

Migration `028_group_polish.sql` refines group chat interactions, auditability, and sharing capabilities:

### 1. System Messages & Events
- **System Events**:
  - `created`: Recorded when a group is created (actor = group creator).
  - `joined`: Recorded for each member added to the group (actor = admin, target = added member).
  - `left`: Recorded before a member leaves the group (actor = departing member).
  - `removed`: Recorded when an admin removes a member (actor = admin, target = removed member).
  - `renamed`: Recorded when an admin renames the group (actor = admin, body = new group name).
  - `admin_added`: Recorded when a member is promoted to admin (actor = existing admin or auto-succession, target = promoted member).
  - `photo_changed`: Recorded when the group avatar photo is updated or cleared (actor = admin).
- **Behavior & Rules**:
  - Inserted exclusively via private helper `public.add_system_message()`, which is executable only by security definer functions.
  - **No Preview Change**: System messages never touch or update `conversations.last_message_at` or `conversations.last_message_preview`.
  - **No Unread Count**: System messages are excluded from unread message counting in `get_conversations()` and `get_unread_chat_count()`.
  - **No Rate Limit Impact**: System messages do not count towards the 20 messages/minute client rate limit or the 3-message request limit.
  - **Undeletable by Clients**: `delete_my_message()` strictly rejects system messages (raises `'Message not found'`).
  - **Rich Output**: `get_messages()` returns system message metadata via `system_event`, `target_user_id`, `target_display_name`, and `target_username`.

### 2. Group Photos & Storage
- `conversations.avatar_url` column holds group display image URLs.
- Dedicated `group-media` Supabase Storage bucket (public, 2 MB max file size, JPEG/PNG/WebP) with authenticated user folder policies (`group_media_insert_own`, `group_media_delete_own`).
- `set_group_photo(p_conversation_id, p_avatar_url)` RPC allows group admins to update or clear the group avatar with path verification (`/storage/v1/object/public/group-media/<user_id>/...`).

### 3. Always-Listed Active Groups
- Active groups are permanently retained in the user's inbox list returned by `get_conversations()`. The 1-hour empty conversation hiding rule applies exclusively to direct chats.
- `get_conversations()` includes `group_avatar_url` in its output.

### 4. Destination-Based Sharing
- `get_share_destinations(p_query, p_page_size, p_page_offset)` returns both followed individuals and active group chats, sorted with recent chats first, then latest message time, and title/name.
- `share_to_destinations(p_user_ids, p_conversation_ids, p_kind, p_post_id, p_place_id, p_body)` enables sharing posts and places across 1 to 5 total destinations (direct users and groups) in a single atomic transaction with per-recipient error isolation.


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

## 🛡️ Admin Backend System (Migration 013)

Migration `013_admin_backend.sql` introduces an enterprise-grade administrative backend suite with audit logging, operational metrics, submission reviews, ownership claim verifications, and user account management.

### Security Architecture

- **Strict Access Control**: Every administrative function is `security definer` with `set search_path = ''` (preventing search-path hijack vulnerabilities). All schema references are explicitly qualified (e.g., `public.places`, `public.ST_Y`, `public.similarity`).
- **Authorization Guard**: The first statement in every function validates admin privileges:
  ```sql
  if not public.is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  ```
- **Execution Rights**: Public and anonymous access is explicitly revoked (`revoke execute from public, anon`), and granted only to `authenticated` users who belong to `public.admins`.
- **Immutable Audit Logging**: Actions are recorded into `public.admin_actions` with RLS enabled and zero direct access policies.

---

### Promoting an Admin User

To grant administrative privileges to a user, execute the following SQL snippet in the Supabase SQL Editor:

```sql
-- Make a user an admin by their email address:
insert into public.admins (user_id)
select id from auth.users
where email = 'YOUR_EMAIL'
on conflict do nothing;
```

---

### Testing Admin RPCs in Supabase SQL Editor

To simulate an authenticated session as an admin user directly inside the Supabase SQL Editor without affecting production data, use `set_config('request.jwt.claims', ...)` inside a rolled-back transaction:

```sql
begin;
  -- 1. Simulate authenticated JWT session (replace YOUR_ADMIN_UUID with the user's UUID)
  select set_config(
    'request.jwt.claims',
    '{"sub": "YOUR_ADMIN_UUID", "role": "authenticated"}',
    true
  );

  -- 2. Switch local role to authenticated
  set local role authenticated;

  -- 3. Verify admin authorization & query operational metrics
  select * from public.admin_overview();

  -- 4. Test pending place listings with duplicate detection
  select id, name, place_type, possible_duplicates, submitter_username
  from public.admin_list_pending_places(p_page_size := 5, p_page_offset := 0);

  -- 5. Test ownership claim listings
  select id, status, place_name, claimant_username, contact_phone
  from public.admin_list_claims(p_status := 'pending', p_page_size := 5, p_page_offset := 0);

  -- 6. Test place directory search
  select id, name, status, rating_avg, owner_username
  from public.admin_list_places(p_query := null, p_status := null, p_page_size := 5, p_page_offset := 0);

  -- 7. Test owner directory listing
  select id, username, display_name, is_verified, owned_places_count
  from public.admin_list_owners(p_page_size := 5, p_page_offset := 0);

  -- 8. Test administrative audit log
  select id, action, target_type, target_id, note, admin_username, created_at
  from public.admin_list_actions(p_page_size := 5, p_page_offset := 0);

-- 9. Rollback transaction so test actions do not persist
rollback;
```

---

### RPC Functions & Tables Reference

#### 1. Table: `public.admin_actions`
Immutable audit log of all administrative interventions.
- **Columns**: `id` (uuid, PK), `admin_id` (uuid, references `auth.users`), `action` (text), `target_type` (text), `target_id` (uuid), `note` (text), `created_at` (timestamptz).
- **Access**: Row Level Security enabled with no policies; all permissions revoked from `public`, `anon`, and `authenticated`. Accessible strictly via security definer admin functions.

#### 2. `admin_overview()`
Returns single-row operational counts across the system:
- `pending_places`: Count of places with `status = 'pending'`.
- `pending_claims`: Count of ownership claims with `status = 'pending'`.
- `approved_places`: Count of places with `status = 'approved'`.
- `total_users`: Total profiles in the system.
- `owner_accounts`: Profiles with `account_type = 'owner'`.
- `verified_owners`: Profiles with `account_type = 'owner'` and `is_verified = true`.
- `total_reviews`: Total reviews submitted across all places.
- `reviews_last_7_days`: Reviews created within the last 7 days (`now() - interval '7 days'`).

#### 3. `admin_list_pending_places(p_page_size int default 20, p_page_offset int default 0)`
Lists places awaiting review, ordered oldest first (`created_at asc`).
- **Pagination**: `p_page_size` capped between 1 and 50.
- **Includes**: Full place information, coordinates (`place_lat`, `place_lng`), submitter profile (`submitter_id`, `submitter_username`, `submitter_display_name`, `submitter_account_type`), and `possible_duplicates`.
- **Duplicate Detection**: Evaluates approved places within 150 meters with matching name (`ILIKE` substring or `similarity >= 0.35`).

#### 4. `admin_list_claims(p_status text default 'pending', p_page_size int default 20, p_page_offset int default 0)`
Lists ownership claims filtered by status (`'pending'`, `'approved'`, or `'rejected'`), ordered newest first (`created_at desc`).
- **Validation**: Rejects invalid status values with friendly exceptions.
- **Includes**: Claim details, contact phone, place information (`place_name`, `place_address`), and claimant profile (`claimant_username`, `claimant_display_name`, `claimant_is_verified`).

#### 5. `admin_list_places(p_query text default null, p_status text default null, p_page_size int default 20, p_page_offset int default 0)`
Searches the entire place directory by name and status.
- **Filters**: Optional substring name filter (`ILIKE`) and status filter (`'pending'`, `'approved'`, `'rejected'`).
- **Output**: Place details, status, rating metrics (`rating_avg`, `rating_count`), owner username, submitter ID (`created_by`), and source. Ordered newest first.

#### 6. `admin_list_owners(p_page_size int default 20, p_page_offset int default 0)`
Lists all business owner profiles.
- **Filter**: Profiles where `account_type = 'owner'` OR who own at least one place.
- **Output**: `id`, `username`, `display_name`, `is_verified`, `owned_places_count`, and `created_at`.

#### 7. `admin_review_place(p_place_id uuid, p_decision text, p_reason text default null)`
Updates place review status and writes an audit log.
- **Decisions**:
  - `'approve'` -> Sets `places.status = 'approved'`.
  - `'reject'` -> Sets `places.status = 'rejected'` (requires `p_reason` >= 3 chars).
  - `'reopen'` -> Sets `places.status = 'pending'`.
- **Audit**: Inserts into `admin_actions` with `action = 'place_' || p_decision`, `target_type = 'place'`, `target_id = p_place_id`, `note = p_reason`.
- **Returns**: The new place status string.

#### 8. `admin_review_claim(p_claim_id uuid, p_decision text, p_verify boolean default true, p_reason text default null)`
Adjudicates place ownership claims.
- **Decisions**:
  - `'approve'`:
    - Validates claim is currently `pending` and place does not already have an owner.
    - Sets claim status to `'approved'`.
    - Sets `places.owner_id = claimant_id` and ensures `places.status = 'approved'`.
    - Automatically rejects other competing pending claims for that place.
    - If `p_verify` is true (default), marks claimant `profiles.is_verified = true`.
  - `'reject'`:
    - Requires `p_reason` >= 3 characters.
    - Sets claim status to `'rejected'`.
- **Audit**: Inserts into `admin_actions` with `action = 'claim_' || p_decision`.
- **Returns**: The new claim status string.

#### 9. `admin_set_verified(p_profile_id uuid, p_verified boolean, p_reason text default null)`
Directly manages verification badges for user or business profiles.
- **Rules**: Reason >= 3 characters required when revoking verification (`p_verified = false`).
- **Audit**: Inserts into `admin_actions` with `action = 'profile_verify'` or `'profile_unverify'`.
- **Returns**: The new boolean verification state.

#### 10. `admin_list_actions(p_page_size int default 20, p_page_offset int default 0)`
Chronological audit log of all administrative actions, ordered newest first (`created_at desc`).
- **Output**: Action ID, action name, target type and ID, admin note, timestamp, and executing admin's `admin_username`.

---

## 🍽️ Owner Tools & Place Management (`014_owner_tools.sql`)

Migration `014` equips verified business owners with tools to curate their menu dishes, manage profile edits with validation guards, reply to customer reviews, and monitor unreplied feedback on their dashboard.

### Validation & Limits Triggers

1. **`validate_place_edit_trigger` on `public.places` (`BEFORE UPDATE`)**:
   - Always normalizes `new.name` using `btrim(new.name)`.
   - Bypasses check for Supabase Dashboard, SQL Editor, `service_role`, or system admins.
   - Enforces 2-80 characters for name.
   - Enforces at most 300 characters for `description` and 200 characters for `address`.
   - Validates that `place_type` belongs to the allowed catalog list (`'street_food'`, `'restaurant'`, `'cafe'`, `'resto_bar'`, `'bakery_desserts'`, `'beverages'`, `'fast_food'`).

2. **`limit_place_dishes_trigger` on `public.place_dishes` (`BEFORE INSERT`)**:
   - Limits each food place to at most 50 linked dishes.
   - Bypasses check for admins and dashboard operations.
   - Raises exception `'Dish limit reached (50)'` when limit is exceeded.

### Owner RPC Functions

1. **`owner_save_dish(p_place_id uuid, p_dish_name text, p_price_tier smallint default null, p_is_popular boolean default true) returns uuid`**:
   - Normalizes and validates dish name (2-60 characters).
   - Inserts into `public.dishes` on conflict by `lower(name)` do nothing, resolving existing or newly created dish ID.
   - Upserts into `public.place_dishes` junction with price tier and popularity.
   - Existing RLS policies enforce that only the place owner or an admin can manage the menu.
   - Returns the resolved dish UUID.

2. **`owner_remove_dish(p_place_id uuid, p_dish_id uuid) returns void`**:
   - Deletes the dish link from `public.place_dishes`.
   - Protected by existing RLS policies (`place_dishes_delete_owner_or_admin`).

3. **`owner_reply_to_review(p_review_id uuid, p_body text) returns void`**:
   - Validates reply body (1-500 characters after trim).
   - Verifies the target review exists and the caller is the owner of the review's place (`places.owner_id = auth.uid()`), otherwise raises `'Only the place owner can reply'`.
   - Upserts into `public.review_replies` on conflict `(review_id)` updating `body` and `updated_at = now()`.

4. **`owner_delete_reply(p_review_id uuid) returns void`**:
   - Deletes the official reply from `public.review_replies`.
   - Protected by RLS (`review_replies_delete_owner`).

5. **`get_my_owned_places() returns table (...)`**:
   - Returns all places where `owner_id = auth.uid()`, ordered newest first.
   - Computes `unreplied_reviews` (count of customer reviews for that place without an official owner reply).
   - Returns: `id`, `name`, `place_type`, `status`, `cover_url`, `rating_avg`, `rating_count`, `unreplied_reviews`.

---

## 🧭 PostGIS & pg_trgm Empty search_path Rule (`015_fix_admin_pending_places.sql`)

Migration `015` fixes an issue where calling `public.admin_list_pending_places()` failed with `ERROR 42704: type "geometry" does not exist` when `set search_path = ''` is used for security definer hardening.

### Core Rule
> **Rule**: PostGIS and pg_trgm live in the schema public. In functions with an empty search_path, always schema-qualify PostGIS and pg_trgm types, functions and casts, for example `::public.geometry` and `public.ST_Y`.

- In PostgreSQL, type casts like `::geometry` or `::geography` look up types according to the active `search_path`. When `search_path = ''`, unqualified types cannot be resolved.
- Replaced unqualified `p.location::geometry` with `p.location::public.geometry` in `admin_list_pending_places()`.

---

## ⚙️ SQL Syntax Constructs vs. Schema Objects Rule (`016_fix_admin_coalesce.sql`)

Migration `016` fixes an issue where operations triggering updates to `public.places` (such as `public.admin_review_place()`) failed with `ERROR 42883: function pg_catalog.coalesce(text, unknown) does not exist`.

### Core Rule
> **Rule**: Never schema-qualify SQL constructs such as coalesce, nullif, greatest, least. Always schema-qualify tables and extension objects (public.ST_Y, ::public.geometry) in functions with an empty search_path.

- In SQL and PostgreSQL, constructs like `coalesce`, `nullif`, `greatest`, `least`, `case`, `exists`, and `in` are language syntax constructs built directly into the parser/grammar, not catalog functions in `pg_catalog`. Qualifying them (e.g. `pg_catalog.coalesce(...)`) causes PostgreSQL to search for a non-existent catalog function and throw error 42883.
- Standard built-in SQL functions like `now()`, `btrim()`, `char_length()`, `lower()`, and `count()` also do not need schema qualification.
- Extension types and functions (such as PostGIS `public.ST_Y`, `::public.geometry` and pg_trgm `public.similarity`) and user tables (`public.places`, `public.admin_actions`) must always be schema-qualified with `public.` when functions run under `set search_path = ''`.


---

## 🍽️ Owner Places, User Suggestions & Hours (`017_owner_places_suggestions_hours.sql`)

Migration `017` introduces owner-only restrictions, place suggestions for normal users, account-type protection, owner auto-linking on approval, and strict opening hours validation.

### Key Components

1. **Owner-Only Adding and Claiming**:
   - `public.is_owner_account() returns boolean`: Security definer function checking if `auth.uid()` has `account_type = 'owner'` in `public.profiles`.
   - `public.require_owner_account() returns trigger`: Applied BEFORE INSERT on `public.places` (`require_owner_account_places_trigger`) and `public.place_claims` (`require_owner_account_claims_trigger`). Bypassed for admins, SQL Editor/Dashboard, and `service_role`; otherwise raises `42501` `'Only food owner accounts can add or claim places'`.

2. **Account Type Protection**:
   - `public.protect_account_type() returns trigger`: Applied BEFORE UPDATE on `public.profiles` (`protect_account_type_trigger`). Prevents changing `account_type` once created (bypassed for admins/service_role).

3. **Auto-Link Owner on Approval**:
   - `public.admin_review_place()`: When decision is `'approve'`, if `owner_id is null` and the submitter (`created_by`) has `account_type = 'owner'`, automatically sets `places.owner_id = created_by`.
   - Includes one-time data fix linking previously approved places by owner accounts.

4. **Place Suggestions for Normal Users**:
   - Table `public.place_suggestions`: Tracks submissions from non-owners with `id`, `user_id`, `name` (2-80 chars), `area` (<= 100 chars), `note` (<= 300 chars), `status` (`'new'`, `'done'`, `'dismissed'`), and `created_at`.
   - RLS policies: Users can view and insert their own suggestions.
   - Rate limit trigger `limit_place_suggestions_trigger`: Limits users to at most 5 suggestions per rolling 24 hours.
   - RPC `public.suggest_place(p_name, p_area, p_note) returns uuid`: Client-facing function to submit a place suggestion.
   - Admin RPC `public.admin_list_suggestions(p_status, p_page_size, p_page_offset)`: Paginated suggestions list (oldest first for `'new'`).
   - Admin RPC `public.admin_review_suggestion(p_id, p_status)`: Updates status to `'done'`, `'dismissed'`, or `'new'` and logs to `public.admin_actions`.

5. **Opening Hours Validation & Submit Upgrade**:
   - `public.is_valid_timings(p_timings jsonb) returns boolean`: Immutable validator verifying format `{"open": "HH:MM", "close": "HH:MM", "days": ["Mon", ...]}` with valid 24h times (00:00 to 23:59) and allowed days.
   - `public.validate_place_timings() returns trigger`: Applied BEFORE INSERT OR UPDATE on `public.places`.
   - `public.submit_place()`: Recreated with new parameter `p_timings jsonb default null`, storing opening hours directly on place creation.

---

## 👤 Profile Settings & Account Deletion (`018_profile_settings_delete_account.sql`)

Migration `018` introduces profile photo storage, text normalization, and account deletion functionality.

### Key Components

1. **Avatar Storage**:
   - Bucket `avatars`: Public bucket with a 2 MB file size limit and strict MIME types (`image/jpeg`, `image/png`, `image/webp`).
   - Policies `avatars_insert_own` and `avatars_delete_own`: Scoped to the authenticated user's dedicated folder `((storage.foldername(name))[1] = auth.uid()::text)`. No client update or list policies.

2. **Avatar URL Validation**:
   - `public.validate_profile_avatar() returns trigger`: Applied BEFORE INSERT OR UPDATE on `public.profiles` (`validate_profile_avatar_trigger`). Bypassed for admins, Dashboard, and `service_role`. Ensures `avatar_url` is null or points to an authenticated Fudo avatar upload (`https://` URL containing `/storage/v1/object/public/avatars/<user_id>/`).

3. **Profile Text Normalization**:
   - `public.normalize_profile() returns trigger`: Applied BEFORE INSERT OR UPDATE on `public.profiles` (`normalize_profile_trigger`). Trims `display_name` and `bio`, converts empty `bio` to `NULL`, and lowercases the `username`.

4. **Account Deletion RPC**:
   - `public.delete_my_account(p_confirm text) returns void`: Security definer function allowing authenticated users to delete their own account.
     - Validates that caller is authenticated (`28000: 'Not signed in'`).
     - Requires exact confirmation string `p_confirm = 'DELETE'` (`'Type DELETE to confirm'`).
     - Rejects admin accounts (`'Admin accounts cannot be deleted from the app'`).
     - Logs the deletion event in `public.admin_actions` with `action = 'account_deleted'`, `target_type = 'user'`, `target_id = auth.uid()`, and `admin_id = auth.uid()` without personal data.
     - Deletes the caller's row from `auth.users`, cascading deletions to `public.profiles` and dependent tables (`reviews`, `review_replies`, `favourites`, `follows`, `place_claims`, `place_suggestions`), while food places remain in the directory with `owner_id` and `created_by` set to `NULL`.
     - *Storage note*: Uploaded storage files remain as orphans in the user's bucket folder and can be pruned by an asynchronous cleanup job.

---

## 🛡️ Nested Trigger Bypass & Field-Level Validation (`019_fix_nested_validation.sql`)

Migration `019` resolves cascading failure bugs during account deletion (`delete_my_account`), place rating recalculation (`update_place_rating`), and social interactions (`update_follow_counts`).

### Core Architectural Rule

> **Rule**: "Validation triggers must skip nested trigger calls (`pg_trigger_depth() > 1`) and only validate fields that changed."

### The Bug Class Resolved

1. **Account Deletion Cascade (`delete_my_account`)**:
   - Deleting an account cascades to `reviews`. The trigger `update_place_rating_trigger` (security definer) fires `AFTER DELETE ON reviews` and updates `public.places` (`rating_avg`, `rating_count`, `updated_at`).
   - Prior to migration 019, `validate_place_cover()` ran on this place update and verified that the place's `cover_url` matched `/storage/v1/object/public/place-media/<auth.uid()>/`. Because `auth.uid()` was the deleted user (not the place owner who originally uploaded the cover), it raised `'Place photos must be uploaded through Fudo'` and aborted the account deletion.
   - Foreign key cascade `ON DELETE SET NULL` on `places.owner_id` and `places.created_by` similarly fired `BEFORE UPDATE` triggers on `places`.

2. **Follow Count Updates (`update_follow_counts`)**:
   - Following or unfollowing a user (or cascade-deleting follows) triggers `update_follow_counts()`, updating `followers_count` on the other user's `public.profiles` row.
   - Prior to migration 019, `validate_profile_avatar()` ran on that row update and checked whether `avatar_url` matched `auth.uid()`. Since `auth.uid()` was the follower and not the profile owner, it raised `'Profile photos must be uploaded through Fudo'` and aborted the follow operation.

### Trigger Functions Recreated in 019

All trigger functions skip nested triggers when `pg_trigger_depth() > 1` and only validate fields when `tg_op = 'INSERT'` or when the respective column has changed:

1. **`public.validate_place_cover()`** (BEFORE INSERT OR UPDATE on `public.places`):
   - Bypassed for SQL Editor/Dashboard, `service_role`, and admins.
   - Skips when `pg_trigger_depth() > 1`.
   - Validates `cover_url` only when `tg_op = 'INSERT' or new.cover_url is distinct from old.cover_url`.

2. **`public.validate_profile_avatar()`** (BEFORE INSERT OR UPDATE on `public.profiles`):
   - Bypassed for SQL Editor/Dashboard, `service_role`, and admins.
   - Skips when `pg_trigger_depth() > 1`.
   - Validates `avatar_url` only when `tg_op = 'INSERT' or new.avatar_url is distinct from old.avatar_url`.

3. **`public.validate_place_timings()`** (BEFORE INSERT OR UPDATE on `public.places`):
   - Bypassed for SQL Editor/Dashboard, `service_role`, and admins.
   - Skips when `pg_trigger_depth() > 1`.
   - Validates `timings` only when `tg_op = 'INSERT' or new.timings is distinct from old.timings`.

4. **`public.validate_place_edit()`** (BEFORE UPDATE on `public.places`):
   - Bypassed for SQL Editor/Dashboard, `service_role`, and admins.
   - Skips when `pg_trigger_depth() > 1`.
   - Validates `name`, `description`, `address`, and `place_type` only when the respective column changed.

5. **Audited Triggers Updated with the Same Rules**:
   - `public.protect_account_type()` (public.profiles): Skips when `pg_trigger_depth() > 1`.
   - `public.normalize_profile()` (public.profiles): Skips when `pg_trigger_depth() > 1`; normalizes `username`, `display_name`, and `bio` only when changed.
   - `public.validate_review_media()` (public.reviews): Adds admin bypass, skips `pg_trigger_depth() > 1`, and validates `media_urls` only when inserting or when `media_urls` changed.
   - `public.normalize_review()` (public.reviews): Skips when `pg_trigger_depth() > 1`; trims `body` only when changed.
   - `public.prevent_review_key_changes()` (public.reviews): Skips when `pg_trigger_depth() > 1`.
   - `public.require_owner_account()` (public.places & public.place_claims): Skips when `pg_trigger_depth() > 1`.
   - `public.limit_place_submissions()` (public.places): Skips when `pg_trigger_depth() > 1`.

---

## 📸 Community Posts & 25 MB Media Storage (`020_posts.sql`)

Migration `020_posts.sql` introduces place-linked community posts with photo albums (1-5 images) and short food videos (1 video with required cover thumbnail).

### 1. Storage: Bucket `'post-media'` & 25 MB Limit
- **Bucket Configuration**:
  - `id`: `'post-media'`, public: `true`.
  - `file_size_limit`: `26214400` bytes (25 MB) to accommodate short food videos and high-res photography.
  - `allowed_mime_types`: `array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime']`.
- **Storage Policies on `storage.objects`**:
  - `post_media_insert_own`: Authenticated users can insert objects only into their dedicated user folder: `(storage.foldername(name))[1] = auth.uid()::text`.
  - `post_media_delete_own`: Authenticated users can delete objects only from their dedicated user folder.
  - No client update or anonymous list policies.

### 2. Table: `public.posts`
- **Columns**: `id` (uuid pk), `user_id` (fk profiles cascade), `place_id` (fk places cascade), `media_type` ('photo' | 'video'), `media_urls` (text[]), `thumbnail_url` (text), `caption` (text, <= 300 chars), `dish_name` (text, <= 60 chars), `like_count` (int, default 0), `comment_count` (int, default 0), `status` ('active' | 'hidden' | 'removed'), `created_at`, `updated_at`.
- **Constraint**: `chk_post_media_counts`:
  - For `media_type = 'photo'`: `cardinality(media_urls)` must be between 1 and 5.
  - For `media_type = 'video'`: `cardinality(media_urls)` must be exactly 1.
- **Indexes**:
  - `idx_posts_active_created`: `(created_at desc) where status = 'active'` for feed queries.
  - `idx_posts_place_created`: `(place_id, created_at desc)` for place profile post streams.
  - `idx_posts_user_created`: `(user_id, created_at desc)` for user profile post grids and rate-limit lookups.
  - `idx_posts_dish_name_trgm`: Trigram GIN index on `lower(dish_name)` for culinary search.

### 3. RLS Policies & Least-Privilege Grants
- **Select**: Visible if `status = 'active'`, author is current user (`user_id = auth.uid()`), or user is admin (`public.is_admin()`).
- **Insert**: Authenticated users only, with `user_id = auth.uid()` and `status = 'active'`.
- **Update**: Restricted to own posts (`user_id = auth.uid()`) or admin.
- **Delete**: Restricted to own posts or admin.
- **Grants**: `select` granted to `anon, authenticated`; `insert, update, delete` granted to `authenticated`.

### 4. Safety & Validation Triggers (Security Invoker, `search_path = ''`)
All triggers follow the 3 safety rules: (a) skip for dashboard, `service_role`, or admin, (b) skip when `pg_trigger_depth() > 1`, and (c) only process/validate affected fields:
1. **`normalize_post_trigger`**: Trims `caption`, `dish_name`, and empty `thumbnail_url`, storing `null` for empty strings.
2. **`protect_post_columns_trigger`**: Prevents non-admins from altering immutable fields on update (`id`, `user_id`, `place_id`, `media_type`, `media_urls`, `thumbnail_url`, `like_count`, `comment_count`, `status`, `created_at`). Only `caption` and `dish_name` may be edited.
3. **`check_post_place_trigger`**: Verifies `place_id` points to an existing `places` record with `status = 'approved'`. Raises `'You can only post about approved places'`.
4. **`limit_posts_per_day_trigger`**: Limits each user to at most 10 posts per 24 hours. Raises `'Daily post limit reached'`.
5. **`validate_post_media_trigger`**:
   - Enforces that video posts have a `thumbnail_url` and photo posts have none.
   - Enforces that every URL in `media_urls` and `thumbnail_url` starts with `https://` and contains `/storage/v1/object/public/post-media/<user_id>/`. Raises `'Post media must be uploaded through Fudo'`.

---

## 🍽️ Craves Feed Architecture (`021_craves_feed.sql`)

Migration 021 introduces the community food discovery feed function `public.get_craves_feed()` and supporting performance indexes.

### 1. Function Overview
- **Name**: `public.get_craves_feed(p_scope, p_lat, p_lng, p_radius_m, p_page_size, p_page_offset)`
- **Security**: `security invoker` (strictly respects Row Level Security on `posts`, `places`, and `profiles`).
- **Search Path**: `public`.
- **Execution Grants**: Executable by `anon` and `authenticated` roles.

### 2. Parameters & Scopes
- **`p_scope`**: Either `'nearby'` or `'all'`. Any other value raises `'Invalid feed scope'`.
  - `'nearby'`: Requires valid `p_lat` and `p_lng` (raises `'Location required for nearby feed'`). Only returns posts whose place location is within `least(p_radius_m, 100000)` metres using `ST_DWithin`.
  - `'all'`: Global feed across all approved places without a distance restriction. Calculates `distance_m` if `p_lat` and `p_lng` are provided, otherwise returns `null`.
- **`p_radius_m`**: Search radius in metres for nearby scope (default 25,000 m / 25 km, capped at 100,000 m / 100 km).
- **`p_page_size`**: Paging size (default 10, capped at 20).
- **`p_page_offset`**: Paging offset (default 0, minimum 0).

### 3. Filtering & Visibility
- Only includes posts with `status = 'active'`.
- Only includes places with `status = 'approved'`.
- Seamlessly joins `places` for venue details (`place_name`, `place_type`, `price_tier`, `diet_type`, ratings, lat/lng, and live `is_open` status via `is_open_now(timings)`).
- Seamlessly joins `profiles` for creator info (`author_username`, `author_display_name`, `author_avatar_url`, and `author_is_verified`).

### 4. Ranking Algorithm (`feed_score` with 72-Hour Half-Life)
The feed balances engagement signals (likes, comments, author audience) with exponential recency decay:

$$\text{feed\_score} = \left( 1 + 3 \times \text{like\_count} + 5 \times \text{comment\_count} + 2 \times \ln(1 + \text{followers\_count}) \right) \times 0.5^{\frac{\text{age\_in\_hours}}{72}}$$

- **Base Engagement Score**:
  - Starting baseline score of `1`.
  - **Likes**: Weighted at `3` points per like.
  - **Comments**: Weighted at `5` points per comment (stronger signal of active discussion).
  - **Author Followers**: Scaled logarithmically ($2 \times \ln(1 + \text{followers})$) to prevent high-follower accounts from dominating entirely while still granting established food critics a natural visibility boost.
- **72-Hour Half-Life Decay**:
  - Calculated as $\text{power}(0.5, \text{age\_in\_seconds} / 3600.0 / 72.0)$.
  - The engagement score halves every 72 hours (3 days).
  - After 6 days, score is reduced to 25%; after 9 days, 12.5%.
  - Fresh posts with moderate engagement organically outrank older viral posts, keeping the Craves feed active and timely.
- **Stable Ordering**:
  - Primary sort: `feed_score desc`
  - Secondary sort: `created_at desc`
  - Tertiary tiebreaker: `post_id` (guarantees deterministic pagination without duplicates or skipped items).

### 5. Performance Indexes
- **`idx_posts_place_active`**: Composite partial index on `public.posts (place_id) where status = 'active'` for fast filtering and place joins.
- **`places_location_gist`**: GiST index on `public.places (location)` for high-performance spatial range queries (`ST_DWithin` and `ST_Distance`).

### 6. Testing the Feed in SQL Editor

```sql
-- 1. Test global feed (page 1, top 10 ranked posts)
select post_id, author_username, place_name, like_count, comment_count, feed_score, created_at
from public.get_craves_feed(p_scope := 'all', p_page_size := 10);

-- 2. Test nearby feed within 15 km of Indiranagar, Bengaluru
select post_id, author_username, place_name, distance_m, place_is_open, feed_score
from public.get_craves_feed(
  p_scope := 'nearby',
  p_lat := 12.9784,
  p_lng := 77.6408,
  p_radius_m := 15000,
  p_page_size := 10
);
```

---

## 022: Post Likes, Comments, Engagement Counters & Feed Personalization (`022_likes_comments.sql`)

Migration 022 implements social engagement features for community posts: liking posts, posting comments, rate limiting abuse prevention, robust counter synchronisation, and personalised feed flags.

### 1. Schema & Security Architecture

#### `public.post_likes`
- **Primary Key**: `(user_id, post_id)` ensuring a user can like a post at most once.
- **Foreign Keys**: `user_id` $\rightarrow$ `profiles.id` (ON DELETE CASCADE), `post_id` $\rightarrow$ `posts.id` (ON DELETE CASCADE).
- **Index**: `idx_post_likes_post_id` on `post_id` for count and lookup performance.
- **RLS Policies**:
  - `post_likes_select`: Users can select their own likes (`user_id = auth.uid()`) or admins.
  - `post_likes_insert`: Authenticated users can insert with `user_id = auth.uid()`.
  - `post_likes_delete`: Users can delete their own likes (`user_id = auth.uid()`) or admins.
- **Triggers**:
  - `check_like_post_trigger` (`BEFORE INSERT`, security invoker): Ensures target post exists and has `status = 'active'`.
  - `limit_likes_trigger` (`BEFORE INSERT`, security invoker): Enforces a rate limit of 200 likes per hour per user.

#### `public.post_comments`
- **Columns**: `id`, `post_id`, `user_id`, `body` (1-500 trimmed characters), `status` (`'active' | 'hidden' | 'removed'`), `created_at`.
- **Indexes**:
  - `idx_post_comments_post_active` on `(post_id, created_at desc) where status = 'active'`.
  - `idx_post_comments_user_created` on `(user_id, created_at desc)`.
- **RLS Policies**:
  - `post_comments_select`: Select where `status = 'active' or user_id = auth.uid() or is_admin()`, and the post row is visible under posts RLS.
  - `post_comments_insert`: Authenticated users with `user_id = auth.uid()` and `status = 'active'`.
  - `post_comments_delete`: Comment author (`user_id = auth.uid()`), post owner (`posts.user_id = auth.uid()`), or admin.
  - No client update policy (comments are immutable).
- **Triggers**:
  - `check_comment_post_trigger` (`BEFORE INSERT`, security invoker): Ensures target post exists and is active.
  - `limit_comments_trigger` (`BEFORE INSERT`, security invoker): Enforces a rate limit of 30 comments per hour per user.
  - `normalize_comment_trigger` (`BEFORE INSERT`, security invoker): Trims whitespace and prevents empty comments.
  - `protect_comment_columns_trigger` (`BEFORE UPDATE`, security invoker): Blocks non-admin comment editing.

### 2. Counter Design (`posts.like_count` & `posts.comment_count`)

Rather than fragile delta increments (`count + 1` / `count - 1`), counters use exact recomputation triggers:
- **`update_post_like_count()`**:
  - `AFTER INSERT OR DELETE ON public.post_likes`
  - Recomputes `posts.like_count = (select count(*)::int from public.post_likes where post_id = affected_post_id)`.
  - Executes as `SECURITY DEFINER` with `search_path = ''`.
  - Skips gracefully during cascade deletion if the post row has already been removed.
- **`update_post_comment_count()`**:
  - `AFTER INSERT OR DELETE OR UPDATE OF status ON public.post_comments`
  - Recomputes `posts.comment_count = (select count(*)::int from public.post_comments where post_id = affected_post_id and status = 'active')`.
  - Executes as `SECURITY DEFINER` with `search_path = ''`.
  - Handles status changes (e.g. comment hidden or removed) and updates both new and old post IDs if altered.

### 3. Client RPC Functions

All client RPC functions run as `SECURITY INVOKER` with `search_path = public`:
- **`set_post_like(p_post_id uuid, p_liked boolean) returns int`**:
  - Toggles like record for the signed-in user (`auth.uid()`).
  - Returns the post's updated `like_count`.
- **`add_post_comment(p_post_id uuid, p_body text) returns uuid`**:
  - Validates authentication and body length (1-500 chars).
  - Inserts active comment and returns its UUID.
- **`delete_post_comment(p_comment_id uuid) returns void`**:
  - Deletes the comment governed by `post_comments_delete` RLS policy.
- **`get_post_comments(p_post_id uuid, p_page_size int default 20, p_page_offset int default 0)`**:
  - Returns active comments ordered newest first (`created_at desc, id desc`).
  - Joins `profiles` for author info (`author_username`, `author_display_name`, `author_avatar_url`, `author_is_verified`).
  - Computes `is_mine` and `can_delete` flags (both false for anonymous callers).
  - Available to `anon` and `authenticated` roles.

### 4. Feed Personalization (`liked_by_me`)

Recreates `get_craves_feed()` from Migration 021 with an added final column:
- **`liked_by_me boolean`**: Evaluates `exists (select 1 from post_likes where user_id = auth.uid() and post_id = po.id)` when signed in (false for anonymous users).
- Allows the client feed UI to render the active heart state immediately without secondary network requests.

### 5. Testing in SQL Editor

```sql
-- 1. Test set_post_like
select public.set_post_like(
  p_post_id := '00000000-0000-0000-0000-000000000001'::uuid,
  p_liked := true
);

-- 2. Test add_post_comment
select public.add_post_comment(
  p_post_id := '00000000-0000-0000-0000-000000000001'::uuid,
  p_body := 'Best butter chicken in town! Highly recommend.'
);

-- 3. Test get_post_comments
select comment_id, author_username, body, is_mine, can_delete, created_at
from public.get_post_comments(
  p_post_id := '00000000-0000-0000-0000-000000000001'::uuid,
  p_page_size := 10
);

-- 4. Test get_craves_feed with liked_by_me
select post_id, place_name, like_count, comment_count, liked_by_me, feed_score
from public.get_craves_feed(p_scope := 'all', p_page_size := 5);
```

---

## 023: Follows Hardening, Social Graph Triggers & Public Profiles (`023_follows_profiles.sql`)

Migration 023 hardens the social graph on `public.follows`, enforces counter integrity across account deletions, and provides discovery RPCs for user profiles and user posts.

### 1. Follows Table Schema & Triggers

- **`created_at` timestamp**: Ensures `public.follows` has a `timestamptz not null default now()` column.
- **Composite Indexes**: Adds `(following_id, created_at desc)` and `(follower_id, created_at desc)` for fast paginated listing.
- **Accurate Counter Recomputation (`update_follow_counts`)**: Replaces simple increment/decrement with an exact `count(*)` recomputation for both `follower_id` and `following_id`. Safe under cascade deletions where one user's profile is deleted (the non-matching update is a harmless no-op).
- **Target Account Validation (`check_follow_target`)**: `BEFORE INSERT` trigger ensuring the target `following_id` exists in `public.profiles`, raising `'That account does not exist'` otherwise. Bypasses service_role, dashboard, and nested triggers.
- **Rate Limiting (`limit_follows`)**: `BEFORE INSERT` trigger restricting users to a maximum of 60 follows per rolling hour, raising `'Too many follows, slow down'` when exceeded.

### 2. Social & Profile RPCs

- **`set_follow(p_user_id uuid, p_follow boolean) returns int`**:
  - Security invoker, authenticated only.
  - Requires active session (raises `'Not signed in'` with errcode `28000`).
  - Disallows self-following (`'You cannot follow yourself'`).
  - Inserts or deletes the follow relationship idempotently and returns the target profile's updated `followers_count`.
- **`get_public_profile(p_user_id uuid)`**:
  - Available to `anon` and `authenticated`.
  - Returns `id`, `username`, `display_name`, `avatar_url`, `bio`, `account_type`, `is_verified`, `followers_count`, `following_count`, `posts_count` (active posts only), `total_yums` (sum of `like_count` on active posts), `is_following` (whether current user follows `p_user_id`), and `is_me`.
  - Returns zero rows when profile is not found. Never returns private fields or emails.
- **`get_follow_list(p_user_id uuid, p_kind text, p_page_size int default 20, p_page_offset int default 0)`**:
  - Available to `anon` and `authenticated`.
  - `p_kind` must be `'followers'` or `'following'`.
  - Paginated (page size capped at 30, newest first).
  - Returns `user_id`, `username`, `display_name`, `avatar_url`, `account_type`, `is_verified`, `is_following`, `is_me`, and `followed_at`.
- **`get_user_posts(p_user_id uuid, p_page_size int default 18, p_page_offset int default 0)`**:
  - Available to `anon` and `authenticated`.
  - Returns active posts for approved places by `p_user_id`, newest first (`created_at desc, id desc`), capped at 30 per page. Subject to Row Level Security.

### 3. Testing in SQL Editor

```sql
-- 1. Test set_follow
select public.set_follow(
  p_user_id := '00000000-0000-0000-0000-000000000002'::uuid,
  p_follow := true
);

-- 2. Test get_public_profile
select * from public.get_public_profile('00000000-0000-0000-0000-000000000002'::uuid);

-- 3. Test get_follow_list (followers)
select * from public.get_follow_list(
  p_user_id := '00000000-0000-0000-0000-000000000002'::uuid,
  p_kind := 'followers',
  p_page_size := 10
);

-- 4. Test get_user_posts
select * from public.get_user_posts(
  p_user_id := '00000000-0000-0000-0000-000000000002'::uuid,
  p_page_size := 12
);
```

---

## 024: In-App Notifications & Event Triggers (`024_notifications.sql`)

Migration 024 establishes the in-app notification infrastructure for social and engagement actions across Fudo, with automatic creation and cleanup triggers and client RPCs.

### 1. Notifications Table Schema (`public.notifications`)

- **Columns**: `id`, `recipient_id` (not null, cascades), `actor_id` (not null, cascades), `type` (check: `yum`, `comment`, `follow`, `review`, `review_reply`), `post_id` (cascades), `comment_id` (cascades), `place_id` (cascades), `review_id` (cascades), `read_at`, `created_at`.
- **Constraint**: `chk_notifications_not_self check (recipient_id <> actor_id)`.
- **Indexes**:
  - `(recipient_id, created_at desc)` for paginated feed queries.
  - `(recipient_id) where read_at is null` for unread count queries.
  - Foreign key lookups on `post_id`, `comment_id`, and `review_id`.
- **RLS & Security**: RLS enabled. Authenticated users can only `select` rows where `recipient_id = auth.uid()`. Direct client insert, update, and delete are blocked.

### 2. Creation Triggers (`AFTER INSERT`, Security Definer, `search_path = ''`)

All creation triggers skip when the actor is the recipient (`recipient_id = actor_id`), and are safe under cascading operations:
- **`post_likes` -> `yum`**: Creates a notification for the post's author (`posts.user_id`). Skips if an identical `(recipient_id, actor_id, 'yum', post_id)` notification already exists.
- **`post_comments` -> `comment`**: Creates a notification for the post's author when comment status is `'active'`.
- **`follows` -> `follow`**: Creates a notification for the followed user (`following_id`). Skips duplicate follow notifications for that pair.
- **`reviews` -> `review`**: Creates a notification for the place owner (`places.owner_id`). Skipped if the place has no owner.
- **`review_replies` -> `review_reply`**: Creates a notification for the review's author (`reviews.user_id`) from the place owner (`review_replies.place_owner_id`).

### 3. Cleanup Triggers (`AFTER DELETE`, Security Definer, `search_path = ''`)

- **`post_likes`**: Deleting a post like removes the matching `yum` notification for that actor and post, avoiding ghost notifications when a user un-yums.
- **`follows`**: Deleting a follow removes the matching `follow` notification for that pair.
- **`post_comments`**: Foreign key cascade on `comment_id` automatically removes the notification when the comment is deleted.
- **`review_replies`**: Deleting an owner reply removes the matching `review_reply` notification.
- **`reviews`**: Foreign key cascade on `review_id` automatically cleans up review notifications when the review is deleted.

### 4. Client RPC Functions

- **`get_notifications(p_page_size int default 20, p_page_offset int default 0)`**:
  - Security invoker, authenticated only.
  - Returns paginated notifications for the current user (`auth.uid()`), newest first (`created_at desc, id desc`), capped at 30 per page.
  - Includes actor profile data, post thumbnail URL (using post `thumbnail_url` or first item of `media_urls`), place ID and name, truncated comment body (up to 120 chars), `is_following_actor` (for follow notifications), and `is_read` boolean.
  - Uses left joins so removed/hidden posts or places do not conceal notifications.
- **`get_unread_notification_count() returns int`**:
  - Security invoker. Returns the total count of unread notifications (`read_at is null`) for the current user, or `0` if not signed in.
- **`mark_notifications_read(p_ids uuid[] default null) returns int`**:
  - Security definer (`search_path = ''`). Sets `read_at = now()` on current user's unread notifications matching `p_ids` (or all unread notifications if `p_ids` is `null`). Returns count of updated notifications.
- **`delete_my_notification(p_id uuid) returns void`**:
  - Security definer (`search_path = ''`). Deletes the notification only if `recipient_id = auth.uid()`.

### 5. Testing in SQL Editor

```sql
-- 1. Test get_notifications
select * from public.get_notifications(p_page_size := 10, p_page_offset := 0);

-- 2. Test get_unread_notification_count
select public.get_unread_notification_count();

-- 3. Mark specific notifications as read
select public.mark_notifications_read(array['00000000-0000-0000-0000-000000000001'::uuid]);

-- 4. Mark all my notifications as read
select public.mark_notifications_read(null);

-- 5. Delete a notification
select public.delete_my_notification('00000000-0000-0000-0000-000000000001'::uuid);
```

---

## 💬 Migration 025: Realtime Chat, Messaging, Requests & Blocking

Migration 025 delivers the complete database foundation for direct conversations, rich content sharing (posts and places), message requests, rate-limiting, and blocking.

> 🔒 **Security & Encryption Notice**:
> Chat messages and member records are strongly protected by PostgreSQL Row-Level Security (RLS) policies and security definer RPC functions with empty search paths (`set search_path = ''`). Clients have **no direct insert, update, or delete privileges** on chat tables. However, message bodies are **not end-to-end encrypted (E2EE)** at rest and can be queried by database administrators with direct table access.

### 1. Tables & Schema

- **`public.conversations`**:
  - `id uuid default gen_random_uuid() primary key`
  - `kind text not null check (kind in ('direct', 'group'))`
  - `title text check (title is null or char_length(title) <= 60)`
  - `direct_key text unique`: Canonical key for direct chats formatted as `least(user_a, user_b)::text || ':' || greatest(user_a, user_b)::text`. Prevents duplicate direct conversations.
  - `created_by uuid references public.profiles(id) on delete set null`
  - `created_at timestamptz not null default now()`
  - `last_message_at timestamptz`, `last_message_preview text`
  - Index on `(last_message_at desc nulls last)`.
- **`public.conversation_members`**:
  - `conversation_id uuid references public.conversations(id) on delete cascade`
  - `user_id uuid references public.profiles(id) on delete cascade`
  - `role text not null default 'member' check (role in ('member', 'admin'))`
  - `state text not null default 'active' check (state in ('active', 'pending', 'declined', 'left'))`
  - `requested_by uuid references public.profiles(id) on delete set null`
  - `joined_at timestamptz not null default now()`, `last_read_at timestamptz`
  - `primary key (conversation_id, user_id)`
  - Index on `(user_id, state)`.
- **`public.messages`**:
  - `id uuid default gen_random_uuid() primary key`
  - `conversation_id uuid not null references public.conversations(id) on delete cascade`
  - `sender_id uuid not null references public.profiles(id) on delete cascade`
  - `kind text not null check (kind in ('text', 'post', 'place'))`
  - `body text check (body is null or char_length(body) <= 2000)`
  - `post_id uuid references public.posts(id) on delete set null`
  - `place_id uuid references public.places(id) on delete set null`
  - `status text not null default 'active' check (status in ('active', 'removed'))`
  - `created_at timestamptz not null default now()`
  - Constraint: `check ((kind = 'text' and body is not null) or (kind = 'post') or (kind = 'place'))`
  - Indexes on `(conversation_id, created_at desc, id desc)`, `(sender_id, created_at desc)`, `(post_id)`, and `(place_id)`.
- **`public.user_blocks`**:
  - `blocker_id uuid references public.profiles(id) on delete cascade`
  - `blocked_id uuid references public.profiles(id) on delete cascade`
  - `created_at timestamptz not null default now()`
  - `primary key (blocker_id, blocked_id)`, `check (blocker_id <> blocked_id)`.

### 2. Request Rules & 3-Message Limit

- **Direct Chat Initiation (`start_direct_conversation`)**:
  - If both users mutually follow each other (rows in `public.follows` both ways), both members are immediately set to `state = 'active'`.
  - If they do not mutually follow, the caller is `state = 'active'` and the recipient is `state = 'pending'` with `requested_by = auth.uid()` (message request).
  - If a direct conversation already exists and the caller previously declined or left, their state is restored to `'active'` only if the conversation is not a pending request from the other side.
- **Unanswered Request Protection**:
  - For direct chats where the other user is still `'pending'` (an unanswered request sent by the caller), the caller can send **at most 3 messages in total**.
  - Any subsequent attempt raises `'Wait for them to accept your request'`.
- **Request Response (`respond_to_request`)**:
  - The recipient can accept (`state = 'active'`) or decline (`state = 'declined'`).

### 3. User Blocking Mechanics

- **`set_user_block(p_user_id, p_block)`**:
  - Cannot block oneself.
  - Adding a block inserts into `public.user_blocks` and automatically updates the caller's membership state in the direct chat (if one exists) to `'left'`.
  - Helper `public.is_blocked_between(p_a, p_b)` returns `true` if a block exists in either direction.
  - When blocked in either direction, messaging between the two users is blocked with `'You cannot message this account'`, and the other user's profile info in `get_conversations` is masked with `null`.

### 4. Client RPC Functions

All functions are `SECURITY DEFINER` with `set search_path = ''` and check `auth.uid() is null` (throwing error code `'28000'` when not signed in):

- **`start_direct_conversation(p_user_id uuid) returns uuid`**: Starts or retrieves a direct conversation.
- **`send_message(p_conversation_id uuid, p_kind text, p_body text, p_post_id uuid, p_place_id uuid) returns uuid`**: Sends a text, post, or place message. Rate limits callers to max 20 messages per minute.
- **`respond_to_request(p_conversation_id uuid, p_accept boolean) returns void`**: Accepts or declines an incoming message request.
- **`mark_conversation_read(p_conversation_id uuid) returns void`**: Sets `last_read_at = now()`.
- **`leave_conversation(p_conversation_id uuid) returns void`**: Sets caller's state to `'left'`.
- **`set_user_block(p_user_id uuid, p_block boolean) returns void`**: Toggles user block.
- **`get_blocked_users(p_page_size int, p_page_offset int) returns table`**: Lists users blocked by current user.
- **`get_conversations(p_filter text, p_page_size int, p_page_offset int) returns table`**: Lists conversations for `'inbox'` (active members) or `'requests'` (pending incoming requests), with unread count capped at 99.
- **`get_messages(p_conversation_id uuid, p_page_size int, p_before timestamptz) returns table`**: Reverse-chronological paginated messages with rich card join data for active posts and approved places.
- **`get_unread_chat_count() returns int`**: Count of active conversations with unread messages from others (capped at 99).
- **`get_request_count() returns int`**: Count of pending incoming message requests.

### 5. Testing in SQL Editor

```sql
-- 1. Start or resume a direct conversation
select public.start_direct_conversation('00000000-0000-0000-0000-000000000002'::uuid);

-- 2. Send a text message
select public.send_message(
  p_conversation_id := '11111111-1111-1111-1111-111111111111'::uuid,
  p_kind := 'text',
  p_body := 'Hey! Want to check out that cafe?'
);

-- 3. Fetch inbox conversations
select * from public.get_conversations('inbox', 20, 0);

-- 4. Fetch pending requests
select * from public.get_conversations('requests', 20, 0);

-- 5. Fetch messages
select * from public.get_messages('11111111-1111-1111-1111-111111111111'::uuid, 30, null);

-- 6. Check unread chat badge count
select public.get_unread_chat_count();

-- 7. Block a user
select public.set_user_block('00000000-0000-0000-0000-000000000002'::uuid, true);
```

### 14. Test Chat Sharing & Message Deletion (`026_chat_sharing.sql`)

```sql
-- 1. Discover share targets (search query optional; recent chats sorted first)
select * from public.get_share_targets('ravi', 30, 0);

-- 2. Share a post or place to 1-5 users (strict 1 to 5 recipient limit, per-recipient error reporting)
select * from public.share_to_users(
  p_user_ids := array['00000000-0000-0000-0000-000000000002'::uuid],
  p_kind := 'post',
  p_post_id := '22222222-2222-2222-2222-222222222222'::uuid,
  p_body := 'Check this out!'
);

-- 3. Delete/unsend own message (marks status as 'removed' and recomputes conversation preview)
select public.delete_my_message('33333333-3333-3333-3333-333333333333'::uuid);
```

### 15. Test Group Chats (`027_group_chats.sql`)

```sql
-- 1. Create a group with mutual follows (title 1-60 chars, 1-19 friends, max 5 groups created per day)
select public.create_group(
  p_title := 'Biryani Explorers',
  p_user_ids := array['00000000-0000-0000-0000-000000000002'::uuid]
);

-- 2. Check if caller is admin
select public.is_group_admin('44444444-4444-4444-4444-444444444444'::uuid);

-- 3. Get candidates to add (must follow each other, not blocked, not already in group)
select * from public.get_group_candidates('44444444-4444-4444-4444-444444444444'::uuid, 'priya', 30, 0);

-- 4. Add members (only admin, mutual follows, max 20 active members)
select public.add_group_members(
  p_conversation_id := '44444444-4444-4444-4444-444444444444'::uuid,
  p_user_ids := array['00000000-0000-0000-0000-000000000003'::uuid]
);

-- 5. List group members (admins first)
select * from public.get_group_members('44444444-4444-4444-4444-444444444444'::uuid);

-- 6. Promote or demote admin (cannot demote last admin)
select public.set_group_admin('44444444-4444-4444-4444-444444444444'::uuid, '00000000-0000-0000-0000-000000000002'::uuid, true);

-- 7. Rename group (1-60 characters)
select public.rename_group('44444444-4444-4444-4444-444444444444'::uuid, 'Bangalore Biryani Club');

-- 8. Remove member (admin only)
select public.remove_group_member('44444444-4444-4444-4444-444444444444'::uuid, '00000000-0000-0000-0000-000000000003'::uuid);

-- 9. Leave group (auto-promotes earliest joined active member if no admins remain)
select public.leave_conversation('44444444-4444-4444-4444-444444444444'::uuid);
```

### 16. Test Group Polls (`029_group_polls.sql`)

```sql
-- 1. Create a poll in a group chat (2-5 places, 15m to 24h duration, default 360m)
select public.create_poll(
  p_conversation_id := '44444444-4444-4444-4444-444444444444'::uuid,
  p_title := 'Where should we eat lunch?',
  p_place_ids := array[
    '11111111-1111-1111-1111-111111111111'::uuid,
    '22222222-2222-2222-2222-222222222222'::uuid
  ],
  p_duration_minutes := 120
);

-- 2. Cast or change vote on an open poll
select public.vote_poll(
  p_poll_id := '55555555-5555-5555-5555-555555555555'::uuid,
  p_option_id := '66666666-6666-6666-6666-666666666666'::uuid
);

-- 3. Retract / delete vote
select public.vote_poll(
  p_poll_id := '55555555-5555-5555-5555-555555555555'::uuid,
  p_option_id := null
);

-- 4. Get poll details with option metrics and winner computation
select * from public.get_poll('55555555-5555-5555-5555-555555555555'::uuid);

-- 5. List voters for a specific option (page size capped at 50)
select * from public.get_poll_voters(
  p_poll_id := '55555555-5555-5555-5555-555555555555'::uuid,
  p_option_id := '66666666-6666-6666-6666-666666666666'::uuid,
  p_page_size := 30
);

-- 6. Manually close a poll (creator or group admin only)
select public.close_poll('55555555-5555-5555-5555-555555555555'::uuid);
```

### 17. Test Stories (`030_stories.sql`)

```sql
-- 1. Create a photo story with optional place tagging and caption (max 150 chars)
select public.create_story(
  p_media_type := 'photo',
  p_media_url := 'https://your-project.supabase.co/storage/v1/object/public/story-media/' || auth.uid()::text || '/story_01.jpg',
  p_thumbnail_url := null,
  p_caption := 'Late night cravings at Nagarjuna!',
  p_place_id := '11111111-1111-1111-1111-111111111111'::uuid
);

-- 2. Create a video story (requires thumbnail_url in the user folder)
select public.create_story(
  p_media_type := 'video',
  p_media_url := 'https://your-project.supabase.co/storage/v1/object/public/story-media/' || auth.uid()::text || '/story_02.mp4',
  p_thumbnail_url := 'https://your-project.supabase.co/storage/v1/object/public/story-media/' || auth.uid()::text || '/story_02_thumb.jpg',
  p_caption := 'Fresh filter coffee brew ☕'
);

-- 3. Get story feed for current user (me first if active stories exist, then unseen, then rest)
select * from public.get_story_feed(p_page_size := 30, p_page_offset := 0);

-- 4. Get stories of a specific user (oldest first, only viewable if following & unblocked)
select * from public.get_user_stories('00000000-0000-0000-0000-000000000002'::uuid);

-- 5. Mark a story as viewed (idempotent, no-op for own or expired stories)
select public.mark_story_viewed('77777777-7777-7777-7777-777777777777'::uuid);

-- 6. View story viewers (author only, newest view first)
select * from public.get_story_viewers('77777777-7777-7777-7777-777777777777'::uuid, p_page_size := 30, p_page_offset := 0);

-- 7. Soft-delete my active story
select public.delete_my_story('77777777-7777-7777-7777-777777777777'::uuid);
```

### 18. Test Read Receipts & Unread Audit (`031_read_receipts.sql`)

```sql
-- 1. Fetch read timestamps of other active members in a conversation
select * from public.get_conversation_reads('33333333-3333-3333-3333-333333333333'::uuid);

-- 2. Mark conversation as read (updates caller's last_read_at to now())
select public.mark_conversation_read('33333333-3333-3333-3333-333333333333'::uuid);

-- 3. Verify unread badge count (counts active chats with active, non-system unread messages)
select public.get_unread_chat_count();

-- 4. Verify conversation list unread_count per conversation
select conversation_id, kind, title, unread_count from public.get_conversations('inbox', 20, 0);
```

### 19. Test Owner Stories (`032_owner_stories.sql`)

```sql
-- 1. Create a public owner story for an approved place owned by the caller
select public.create_owner_story(
  p_media_type := 'photo',
  p_media_url := 'https://your-project.supabase.co/storage/v1/object/public/story-media/' || auth.uid()::text || '/owner_01.jpg',
  p_thumbnail_url := null,
  p_caption := 'Weekend special: Ghee roast dosa with filter coffee!',
  p_place_id := '11111111-1111-1111-1111-111111111111'::uuid,
  p_label := 'special'
);

-- 2. Fetch nearby places with active public owner stories
select * from public.get_nearby_owner_stories(
  p_lat := 12.9716,
  p_lng := 77.5946,
  p_radius_m := 10000,
  p_page_size := 20
);

-- 3. Batch check story status for up to 50 places
select * from public.get_places_story_status(
  array['11111111-1111-1111-1111-111111111111'::uuid, '22222222-2222-2222-2222-222222222222'::uuid]
);

-- 4. Fetch stories of an author (includes both followers-only if followed, and public stories)
select story_id, place_name, audience, label, seen, created_at
from public.get_user_stories('00000000-0000-0000-0000-000000000002'::uuid);
```



---

## 🗳️ Group Polls (Votes) (Migration 029)

Migration `029_group_polls.sql` introduces interactive place voting in group chats:

### 1. Schema & Strict Security Isolation
- **Tables**:
  - `public.polls`: Stores poll definitions (`conversation_id`, `created_by`, `title` (1-80 chars), `status` ('open'|'closed'), `closes_at`, `closed_at`, `created_at`).
  - `public.poll_options`: Stores candidate places (`place_id` references `places(id) on delete set null`, snapshot `place_name`, `position` smallint, unique per poll).
  - `public.poll_votes`: Tracks 1 vote per member per poll (`primary key (poll_id, user_id)`).
- **Zero Client Access**: RLS is enabled on all three tables with `REVOKE ALL FROM anon, authenticated, public;` and no client policies. All operations occur strictly via `SECURITY DEFINER` functions with `search_path = ''`.
- **No Invalid Constraints**: `closes_at` is not constrained against `created_at`, allowing tests to simulate expired polls by moving timestamps into the past.

### 2. Business Rules
- **Group Only**: Votes are restricted to group conversations where the caller is an active member. Direct chats raise `'Votes are for group chats'`.
- **2 to 5 Places**: Requires between 2 and 5 distinct approved places. Nulls are dropped and duplicates de-duplicated while preserving order.
- **Duration**: Duration must be between 15 and 1440 minutes (24 hours). Default is 360 minutes (6 hours).
- **Group Concurrency**: A group may have at most 3 open polls concurrently (`'This group already has 3 open votes'`).
- **Daily Rate Limit**: Users can start up to 5 polls in any rolling 24-hour window (`'Too many votes started today'`).
- **Clock-Based Closing**: Polls automatically evaluate as `'closed'` when `now() >= closes_at` without requiring background cron workers or triggers.
- **Manual Closing**: The poll creator or any active group admin can close a poll early via `close_poll()`.
- **Ties & Winners**: When a poll is closed and has at least one vote, all options tied for the highest vote count are marked with `is_winner = true`. If 0 votes were cast, no winner is declared.
- **Message Integration**:
  - Automatically inserts an active message with `kind = 'poll'` and `poll_id`.
  - Sets conversation preview to `'Started a vote'`.
  - Poll messages cannot be unsent via `delete_my_message()` (raises `'Message not found'`).
  - Unread counts and message rate limits treat poll messages like normal messages.

---

## 📸 Stories (Ephemeral Updates) (Migration 030)

Migration `030_stories.sql` introduces 24-hour ephemeral photos and videos for users and followers:

### 1. Storage & Strict Isolation
- **Storage Bucket (`story-media`)**:
  - Public bucket with a 25 MB file size limit (`file_size_limit: 26214400`).
  - Allowed MIME types: `image/jpeg`, `image/png`, `image/webp`, `video/mp4`, `video/quicktime`.
  - Storage policies: `story_media_insert_own` and `story_media_delete_own` restrict uploads and deletions strictly to the user's own folder (`(storage.foldername(name))[1] = auth.uid()::text`).
  - No update policy; no list policy for anon.
  - File naming: the media bucket is public with random file names (UUIDs or timestamps) uploaded to user folders.
  - Files of expired stories remain in storage until the scheduled background cleanup job runs.
- **Zero Client Access on Tables**:
  - `public.stories` and `public.story_views` have RLS enabled with `REVOKE ALL FROM anon, authenticated, public;` and no client policies.
  - All operations take place strictly through `SECURITY DEFINER` functions with `search_path = ''`.

### 2. Business Rules & Privacy
- **Followers Only**:
  - Stories are visible only to the author themselves or to users who follow the author (`public.follows` check in `can_view_stories_of`).
- **Blocked People Never See Them**:
  - Visibility strictly enforces bidirectional block checks via `public.is_blocked_between(auth.uid(), p_author_id)`. If either user has blocked the other, stories are invisible.
- **24 Hours by the Clock**:
  - `stories.expires_at` defaults to `now() + interval '24 hours'`.
  - Queries filter active stories with `s.status = 'active' and s.expires_at > now()`.
  - Expiration is determined directly by the clock without needing cron workers or database triggers.
  - No check constraint ties `expires_at` to `created_at` (allowing test suites to simulate expiration by moving `expires_at` into the past).
- **Video & Photo Media Constraints**:
  - `media_type` must be `'photo'` or `'video'`.
  - Videos require a `thumbnail_url` in the user's storage folder (`(media_type = 'video' and thumbnail_url is not null)`).
  - Photos must not have a thumbnail (`(media_type = 'photo' and thumbnail_url is null)`).
  - 15-second video duration limit is enforced client-side in the application.
- **Daily Rate Limit**:
  - Users can publish at most 20 stories in any rolling 24-hour window (`'Daily story limit reached'`).
- **Caption & Tagging**:
  - Caption length is capped at 150 characters (`char_length(caption) <= 150`).
  - Optional `place_id` reference must point to an `'approved'` place (`'That place is not available'`).
- **Feed & Story Views**:
  - `get_story_feed()` returns grouped author items: current user first (only if active stories exist), followed by accounts with unseen stories, followed by remaining authors, sorted by `latest_story_at desc, user_id asc`.
  - `get_user_stories()` returns an author's active stories in chronological order (oldest first). View counts are visible only to the story author (null for others).
  - `mark_story_viewed()` records views idempotently (`on conflict do nothing`) and ignores own or unviewable stories.
  - `get_story_viewers()` permits only the story author to view the viewer list (`'Only the author can see who viewed'`).
  - `delete_my_story()` soft-deletes the story by setting `status = 'removed'`.

---

## 👁️ Read Receipts & Unread Consistency (Migration 031)

Migration `031_read_receipts.sql` introduces conversation read receipts and audits unread message logic across all chat functions:

### 1. Read Receipts (`get_conversation_reads`)
- **Signature**: `public.get_conversation_reads(p_conversation_id uuid) returns table (user_id uuid, last_read_at timestamptz)`
- **Security & Authorization**:
  - `SECURITY DEFINER` with `search_path = ''`.
  - Strictly requires authenticated caller (`auth.uid() is not null`).
  - Requires caller to be a member of the conversation via `public.is_conversation_member(p_conversation_id)` (checks `active` or `pending` membership); otherwise raises `'You are not part of this conversation'`.
- **Target Audience Filtering**:
  - Returns one row per **OTHER** member (`user_id <> auth.uid()`).
  - Filters strictly to `state = 'active'` (never returns members in `'pending'`, `'declined'`, or `'left'` states).
  - Returns `last_read_at` (nullable `timestamptz`).
  - Ordered deterministically by `cm.last_read_at desc nulls last, cm.user_id asc`.

### 2. Unified Unread Message Definition & Audit
All three read and unread calculation functions adhere to the exact same contract:
- **Unread Message Rule**:
  A message is counted as unread for the current user if and only if:
  1. `m.sender_id <> auth.uid()` (sent by someone else)
  2. `m.status = 'active'` (message has not been deleted/unsent)
  3. `m.kind <> 'system'` (system event notices do not trigger unread counters)
  4. `(my_cm.last_read_at is null or m.created_at > my_cm.last_read_at)` (received after caller's last read mark, or all messages if caller has never read the chat)
- **Functions Audited**:
  - `public.mark_conversation_read(p_conversation_id uuid)`:
    - Unconditionally sets `last_read_at = now()` for caller's membership in the conversation where `state in ('active', 'pending')`.
    - Safe to call repeatedly without errors (0 rows updated if user is not a member or has left).
  - `public.get_unread_chat_count()`:
    - Returns the count of conversations (capped at 99) where the caller is an `active` member and at least one message meets the unread criteria.
  - `public.get_conversations(p_filter, p_page_size, p_page_offset)`:
    - Computes `unread_count` (capped at 99) for each returned conversation using the identical message criteria.

---

## 🏪 Owner Stories (Public Place Stories) (Migration 032)

Migration `032_owner_stories.sql` introduces public place stories posted by verified food place owners:

### 1. Schema Extensions
- **`public.stories` Columns**:
  - `audience text not null default 'followers'`: constrained by `stories_audience_check` to `'followers'` or `'public'`.
  - `label text`: constrained by `stories_label_check` to `null` or one of `'special'`, `'fresh'`, `'offer'`, `'notice'`.
  - Check constraint intentionally omits requirements on `place_id` or `label` so place deletion cleanly cascades to set `place_id` to null without constraint violations.
- **Index**:
  - `idx_stories_public_place_created` on `(place_id, created_at desc) where audience = 'public' and status = 'active'`.

### 2. Visibility Model (`story_is_visible`)
- **Per-Story Visibility**:
  - A story is visible to caller `auth.uid()` if:
    1. Caller is the author (`p_author_id = auth.uid()`).
    2. Neither user has blocked the other (`not is_blocked_between(auth.uid(), p_author_id)`).
    3. `audience = 'public'` (public stories are open to anyone not blocked).
    4. `audience = 'followers'` and the caller follows the author (`follows` row exists).
- **Private Helper**:
  - `public.story_is_visible(p_author_id uuid, p_audience text)` is declared `SECURITY DEFINER`, `search_path = ''`, `stable`, and revoked from all roles (only callable internally by other definer functions).
- **Function Updates**:
  - `get_user_stories(p_user_id)`: evaluates visibility per story via `story_is_visible(s.user_id, s.audience)`, exposes `audience` and `label` as the last 2 output columns.
  - `mark_story_viewed(p_story_id)`: evaluates per-story visibility before recording view.
  - `get_story_feed()`: untouched, correctly continues to show followed authors and own stories.

### 3. Owner Story Creation (`create_owner_story`)
- **Eligibility**:
  - Requires caller profile with `account_type = 'owner'` and `is_verified = true` (`'Only verified owners can post public stories'`).
  - Requires valid `place_id` pointing to an approved place (`'That place is not available'`) where `owner_id = auth.uid()` (`'You can only post for your own places'`).
  - Requires valid label from `'special'`, `'fresh'`, `'offer'`, `'notice'` (`'Choose a label'`).
- **Media Rules**:
  - Reuses identical media validation from `create_story` (photo vs video thumbnail rules, storage folder prefix, caption btrim and 150 char limit).
- **Rate Limits**:
  - Capped at **10 public owner stories per rolling 24 hours** (`'Daily owner story limit reached'`).
  - Also enforced against the overarching limit of **20 total stories per rolling 24 hours** (`'Daily story limit reached'`).

### 4. Discovery & Status RPCs
- **`get_nearby_owner_stories(p_lat, p_lng, p_radius_m, p_page_size)`**:
  - Finds approved places within `least(p_radius_m, 50000)` metres using `ST_DWithin`.
  - Filters to places having at least one active, unexpired public story visible to the caller (`story_is_visible(author, 'public')`).
  - Computes `unseen_count` (excluding caller's own stories) and `has_unseen`.
  - Ordered by `has_unseen desc, latest_story_at desc, place_id asc`.
  - Page size capped at 30.
- **`get_places_story_status(p_place_ids)`**:
  - Takes an array of up to 50 place IDs.
  - Returns batch story indicator status (`story_count`, `unseen_count`, `has_unseen`, `latest_story_at`).

---

## 🔧 Owner Stories Aggregate Fix (Migration 033)

Migration `033_fix_owner_stories_aggregates.sql` fixes PostgreSQL `ERROR 42883: function max(uuid) does not exist`:

### 1. Root Cause
- PostgreSQL does not provide built-in `max()` or `min()` aggregate operators for the `uuid` or `boolean` data types.
- In `032_owner_stories.sql`, both `get_nearby_owner_stories` and `get_places_story_status` used `max(case when vps.rn = 1 then vps.user_id end)` inside the `aggregated_places` CTE, causing execution to fail with `ERROR 42883`.

### 2. Solution
- Replaces `max(case when vps.rn = 1 then vps.user_id end)` with the deterministic array slice:
  ```sql
  (array_agg(vps.user_id order by vps.created_at desc, vps.story_id desc))[1] as top_user_id
  ```
- Similarly updates `top_label` in `get_nearby_owner_stories` to:
  ```sql
  (array_agg(vps.label order by vps.created_at desc, vps.story_id desc))[1] as top_label
  ```
- All parameters, return tables, security definer settings, `search_path = ''`, access grants (`authenticated`), and validation logic are preserved identically.

---

## 🚩 User Reports & Content Moderation (Migration 035)

Migration `035_reports.sql` introduces the foundational reporting and content moderation system for community safety:

### 1. Schema & Isolation
- **Table: `public.reports`**:
  - `id` (uuid, PK)
  - `reporter_id` (uuid, references `public.profiles(id)`)
  - `target_type` (text: `'post'`, `'comment'`, `'story'`, `'place'`, `'review'`, `'message'`, `'profile'`)
  - `target_id` (uuid, unconstrained to allow content removal without breaking report records)
  - `target_user_id` (uuid, references `public.profiles(id)`)
  - `reason` (text: `'spam'`, `'not_food'`, `'inappropriate'`, `'abusive'`, `'violence'`, `'fake'`, `'copyright'`, `'scam'`, `'wrong_info'`, `'other'`)
  - `details` (text, max 500 characters)
  - `target_summary` (text, snapshot max 200 characters)
  - `target_media_url` (text)
  - `status` (text: `'open'`, `'reviewing'`, `'actioned'`, `'dismissed'`)
  - `resolution_note` (text, max 500 characters)
  - `reviewed_by` (uuid, references `public.profiles(id)`)
  - `reviewed_at` (timestamptz)
  - `created_at` (timestamptz)
- **Security & Anonymity**:
  - Row Level Security (RLS) is enabled with **NO policies** and all permissions revoked from `public`, `anon`, and `authenticated`.
  - All writes and reads happen exclusively through `SECURITY DEFINER` functions with search path cleared (`search_path = ''`).
  - Reporter identities are completely hidden from content authors and normal users; only verified administrators can view who submitted a report.
- **Unique Constraint**:
  - Unique index `idx_reports_unique_reporter` on `(reporter_id, target_type, target_id)` prevents duplicate reports from the same user for the same content item.

### 2. Client Reporting: `report_content`
- Validates the target type and reason against strict enum-style checks.
- Enforces a rate limit of **20 reports per user within a 24-hour window**.
- **Content Verification & Self-Report Block**:
  - **`post`**: Must be active; captures caption/dish snapshot and thumbnail/first image. Authors cannot report their own posts.
  - **`comment`**: Must be active; captures comment body. Authors cannot report their own comments.
  - **`story`**: Must be active, unexpired, and visible via `public.story_is_visible`. Authors cannot report their own stories.
  - **`place`**: Must be approved; captures place name and address. Verified place owners or creators cannot report their own places.
  - **`review`**: Must exist; captures review body and first media URL. Reviewers cannot report their own reviews.
  - **`message`**: Must be active, text/post/place share, and caller must be a conversation member (`public.is_conversation_member`). Senders cannot report their own messages.
  - **`profile`**: Must exist; captures display name/username and avatar. Users cannot report their own profile.
- **Snapshot Capture**:
  - Automatically records `target_summary` (truncated to 200 characters) and `target_media_url` at the time of report so administrators retain context even if the content is later edited.

### 3. Admin Moderation Tools
- **`admin_list_reports(p_status, p_target_type, p_page_size, p_page_offset)`**:
  - Lists reports with reporter profile (`reporter_username`), target user profile (`target_username`, `target_display_name`), and aggregate report volume (`same_target_reports`).
  - **Queue Ordering**: Active review queues (`'open'` and `'reviewing'`) are ordered **oldest first** so oldest pending reports are processed promptly; resolved reports (`'actioned'`, `'dismissed'`) are ordered **newest first**.
- **`admin_set_report_status(p_report_id, p_status, p_note)`**:
  - Transitions report status to `'reviewing'` or `'dismissed'`.
  - Dismissals strictly require an explanatory resolution note (`>= 3` characters).
  - Automatically writes an immutable audit record to `public.admin_actions` (`action = 'report_' || p_status`, `target_type = 'report'`).
  - *(Note: The status `'actioned'` is reserved for direct content removal actions in the subsequent migration).*
- **`admin_open_report_count()`**:
  - Returns the real-time count of pending reports with status `'open'` for admin navigation badges.

---

## 🛡️ Moderation Actions, Sanctions, Notices & Appeals (Migration 036)

Migration `036_moderation.sql` implements the full enforcement and resolution suite for community safety:

### 1. Schema & Isolation
- **`public.moderation_actions`**:
  - Audit log for all moderator interventions: action (`'hide'`, `'remove'`, `'warn'`, `'suspend'`, `'ban'`), target type, target id, target user id, reason, notes, snapshot jsonb, and linked report.
- **`public.user_sanctions`**:
  - Active and historical user sanctions: kind (`'suspension'`, `'ban'`), reason, message, starts_at, ends_at, revoked_at, revoked_by.
- **`public.moderation_notices`**:
  - User-facing moderation notices: kind (`'warning'`, `'content_removed'`, `'suspension'`, `'ban'`, `'sanction_lifted'`, `'appeal_result'`), title, body, content summary, read_at.
- **`public.appeals`**:
  - Formal appeals submitted by users against moderation actions (enforces unique appeal per user per action): message (10-500 chars), status (`'open'`, `'upheld'`, `'overturned'`), admin note, resolved_by, resolved_at.
- **Security & RLS**:
  - Row Level Security (RLS) is enabled on all 4 tables with **NO direct client policies**. All access is mediated through `SECURITY DEFINER` functions with `search_path = ''`. Permissions are strictly revoked from `public`, `anon`, and `authenticated`.

### 2. Admin Moderation Tools
- **`admin_moderate_content(p_report_id, p_action, p_reason, p_note)`**:
  - Executes content actions (`'hide'` or `'remove'`) on reported posts, comments, stories, messages, reviews, or places.
  - Updates target content status, captures content snapshot, records `moderation_actions` and `admin_actions`, marks linked reports as `'actioned'`, and dispatches an official `moderation_notice` to the author.
- **`admin_warn_user(p_user_id, p_reason, p_message, p_report_id)`**:
  - Issues a formal warning notice without account restrictions.
- **`admin_suspend_user(p_user_id, p_days, p_reason, p_message, p_report_id)`**:
  - Suspends a user for 1 to 365 days. Active sanctions block new content creation via triggers.
- **`admin_ban_user(p_user_id, p_reason, p_message, p_report_id)`**:
  - Permanently bans an abusive account (`ends_at = null`).
- **`admin_lift_sanction(p_sanction_id, p_note)`**:
  - Manually lifts an active suspension or ban, immediately restoring content creation capabilities, and notifies the user with a `sanction_lifted` notice.
- **`admin_user_moderation_summary(p_user_id)`**:
  - Summarizes a user's infraction history (warnings, removals, suspensions, bans) and active sanction status.
- **`admin_list_appeals(p_status, p_page_size, p_page_offset)`**:
  - Returns paginated user appeals with author profile, moderation action context, and original content summary.
- **`admin_open_appeal_count()`**:
  - Returns the count of pending appeals (`status = 'open'`) for admin badges.
- **`admin_resolve_appeal(p_appeal_id, p_decision, p_note)`**:
  - Decides an appeal (`'upheld'` or `'overturned'`). If overturned, the associated user sanction is automatically revoked and posting rights restored. Dispatches an `appeal_result` notice with moderator notes.

### 3. User Restriction & Notices
- **`get_my_restriction()`**:
  - Queries active sanctions for the signed-in user. If suspended or banned, returns the sanction kind, expiration time (`ends_at`), and reason message.
- **`get_my_notices(p_page_size, p_page_offset)`**:
  - Lists the user's moderation notices along with appeal eligibility (`can_appeal = true` within 14 days of action) and status.
- **`get_unread_notice_count()`**:
  - Real-time counter of unread notices for in-app badge indicators.
- **`mark_notices_read(p_ids)`**:
  - Marks specified or all moderation notices as read.
- **`submit_appeal(p_notice_id, p_message)`**:
  - Allows an author to appeal an actioned content removal, warning, or sanction once within 14 days of occurrence.

### 4. Enforcement Triggers (`enforce_not_restricted_trigger`)
- Implemented as a `BEFORE INSERT` trigger on all content creation tables:
  - `public.posts` (`user_id`)
  - `public.post_comments` (`user_id`)
  - `public.messages` (`sender_id`, skips `kind = 'system'`)
  - `public.stories` (`user_id`)
  - `public.reviews` (`user_id`)
  - `public.place_suggestions` (`user_id`)
  - `public.places` (`created_by`, skips seed places where `created_by is null`)
- **Behavior for Suspended or Banned Users**:
  - **BLOCKED**: Cannot create posts, post comments, send user chat messages, post stories, write reviews, suggest places, or add new places.
  - **ALLOWED**: Can continue reading feeds, places, reviews, comments, and messages; can delete their own existing content or account; can leave groups; can block users; can submit reports; and can view notices and file appeals.
- **Bypass**:
  - The check safely bypasses for service role / SQL Editor operations (`coalesce(auth.role(), '') in ('', 'service_role')`) and verified admins (`public.is_admin()`).

---

## 📈 Owner Insights & Place Telemetry (Migration 037)

Migration `037_owner_insights.sql` introduces place interaction telemetry and multi-window analytical metrics for verified business owners:

### 1. Telemetry Table (`public.place_events`)
- **Structure**:
  - `id` (uuid, primary key)
  - `place_id` (uuid references `places.id` on delete cascade)
  - `viewer_id` (uuid references `profiles.id` on delete set null)
  - `event` (text check `event in ('view', 'directions', 'share')`)
  - `created_at` (timestamptz default `now()`)
- **Security & Privacy**:
  - Row Level Security (RLS) is enabled with **NO policies and all permissions revoked** from `anon` and `authenticated`.
  - All writes occur strictly via the `public.track_place_event()` SECURITY DEFINER function.
  - **Viewer identities are never exposed**: `viewer_id` is recorded solely for deduplication and abuse prevention. Owners and analytical RPCs only see aggregated counts.
  - **Retention & Maintenance Note**: Telemetry tables accumulate rows quickly. Old `place_events` rows should be cleaned up by a scheduled maintenance job later (e.g., pruning events older than 90 days).

### 2. Event Recording & Deduplication (`track_place_event`)
- **Signature**: `track_place_event(p_place_id uuid, p_event text) returns void`
- **Validation & Safe Bailouts**:
  - Requires signed-in authenticated user (`errcode = '28000'`).
  - Raises exception `'Invalid event'` if `p_event` is not `'view'`, `'directions'`, or `'share'`.
  - Silently ignores (returns without writing) if:
    1. The place does not exist or is not `status = 'approved'`.
    2. **Owner visits**: Place's `owner_id = auth.uid()` (owners cannot inflate their own metrics).
    3. **Admin visits**: Internal admin usage (`public.is_admin()`) is excluded.
    4. **Deduplication window**: The same viewer triggered the same event on the same place within:
       - **30 minutes** for `'view'`
       - **5 minutes** for `'directions'` and `'share'`
    5. **Rate limiting**: The viewer has triggered 300 or more events across the platform within the last hour.

### 3. Owner Access Helper (`can_see_place_insights`)
- **Signature**: `can_see_place_insights(p_place_id uuid) returns boolean`
- **Security**:
  - `STABLE SECURITY DEFINER` with search_path = `''`.
  - Revoked from `public`, `anon`, and `authenticated` (internal helper only).
  - Returns `true` only if the place exists and the caller is either the verified `owner_id` or an admin.

### 4. Analytical RPCs
All insight RPCs require authentication, validate `p_days in (7, 30)` (raising `'Choose 7 or 30 days'`), and verify ownership via `can_see_place_insights` (raising `'Only the place owner can see insights'` with `errcode = '42501'`).

- **`get_place_insights_summary(p_place_id uuid, p_days int default 7)`**:
  - Returns exactly 10 metric rows comparing the current window `[now() - p_days, now())` against the previous window `[now() - 2*p_days, now() - p_days)`:
    1. `views`: Total non-deduplicated view events
    2. `unique_viewers`: Distinct non-null viewers who viewed the place
    3. `directions`: Directions tap events
    4. `shares`: Place share events
    5. `saves`: Added to user favourites (`favourites.place_id`)
    6. `yums`: Likes on posts tagged to this place (`post_likes` joined on `posts.place_id`)
    7. `comments`: Active comments on posts of this place (`post_comments.status = 'active'`)
    8. `reviews`: Reviews written for this place
    9. `story_views`: Views on stories posted for this place (`story_views` joined on `stories.place_id`)
    10. `posts`: Active community posts created for this place (`posts.status = 'active'`)
- **`get_place_insights_daily(p_place_id uuid, p_days int default 7)`**:
  - Returns daily trends (`day`, `views`, `directions`, `saves`, `yums`) for each of the last `p_days` calendar days in the `Asia/Kolkata` time zone, oldest first.
  - Generates full calendar date series (zero-filled for quiet days) and buckets timestamps by Kolkata dates.
- **`get_place_view_hours(p_place_id uuid, p_days int default 7)`**:
  - Returns exactly 24 rows (`hour` 0 to 23, `views`) in the `Asia/Kolkata` time zone representing hourly distribution of views within the current analytical window.
- **`get_place_top_posts(p_place_id uuid, p_days int default 7, p_limit int default 5)`**:
  - Returns active posts for this place that received at least one yum or comment in the current window.
  - Ordered by `yums_in_period + comments_in_period desc, created_at desc`.
  - `p_limit` is capped at 10 (defaults to 5).
  - Fallbacks to `media_urls[1]` if `thumbnail_url` is not set.
- **`get_owner_insights_overview(p_days int default 7)`**:
  - Returns a portfolio overview for all approved places owned by the caller (`owner_id = auth.uid()`).
  - Columns: `place_id`, `place_name`, `place_cover_url`, `views`, `directions`, `saves`, `yums`, `views_previous`.
  - Ordered by current views descending, then place name ascending. No admin bypass shortcut.

---

## 🔥 Craves Feed Ranking V2 & Post Telemetry (Migration 038)

Migration `038_feed_ranking.sql` upgrades Craves discovery with view/share telemetry, conversion-based engagement scoring, Bayesian place quality, distance decay, exploration boosts, seen-post demotion, author/place diversity, and stable pagination.

### 1. Tables (`post_views`, `post_share_events`, `post_stats`)
- **`public.post_views`**: Tracks `(post_id, viewer_id)` primary key, `view_count`, `max_watched_ms`, `first_viewed_at`, and `last_viewed_at`.
- **`public.post_share_events`**: Logs individual post share events `(id, post_id, user_id, created_at)` for deduplication and rate limiting.
- **`public.post_stats`**: Aggregated counters per post `(post_id, unique_viewers, views, shares, updated_at)`, kept separate from `public.posts` so the `posts` allow-list protection triggers remain untouched.
- **Security & Privacy**:
  - RLS is enabled on all three tables with **NO policies** and **all grants revoked** from `public`, `anon`, and `authenticated`.
  - **Viewers are never exposed**: `viewer_id` is stored solely for counting (`unique_viewers`) and demoting already-seen posts in the caller's feed.
  - **Retention & Maintenance Note**: Old `post_share_events` and `post_views` rows should be cleaned up by a scheduled maintenance job later (for example, pruning rows older than 90 days).

### 2. Counting Rules (`record_post_view`, `record_post_share`)
Both functions require authentication (`Not signed in` / `28000` if anonymous) and silently return without writing for any guard condition:
- **`record_post_view(p_post_id uuid, p_watched_ms int)`**:
  - Requires `p_watched_ms >= 2000` (caps stored `max_watched_ms` at `600000`).
  - Post must be `active`, its place `approved`, author not the caller, and no block (`is_blocked_between`) between caller and author.
  - Rate limit: skips if caller already has `>= 600` `post_views` rows with `last_viewed_at` in the last hour.
  - **First view**: inserts `post_views` (`view_count = 1`) and increments `post_stats.unique_viewers` and `post_stats.views`.
  - **Repeat view after 30 minutes**: increments `post_views.view_count`, updates `last_viewed_at = now()`, raises `max_watched_ms = greatest(old, new)`, and increments `post_stats.views`.
  - **Repeat view within 30 minutes**: only raises `max_watched_ms = greatest(old, new)`; leaves `last_viewed_at` and `post_stats` untouched.
- **`record_post_share(p_post_id uuid)`**:
  - Post must be `active`, its place `approved`, and author not the caller.
  - Dedupe/Rate limit: skips if caller shared the same post in the last 5 minutes, or has `>= 100` share events in the last hour.
  - Inserts into `post_share_events` and increments `post_stats.shares`.

### 3. Feed V2 (`get_craves_feed`)
- **Stable Pagination (`p_as_of`)**: Accepts an optional 7th parameter `p_as_of timestamptz default null` (defaults to `now()`). All age and 60-day candidate window calculations use `v_as_of` so scrolling across pages stays stable (posts newer than `p_as_of` are not excluded).
- **Visibility & Candidate Window**: `SECURITY DEFINER` (`search_path = ''`), explicitly filtering `posts.status = 'active'`, `places.status = 'approved'`, `created_at > v_as_of - interval '60 days'`, and excluding blocked authors via `is_blocked_between` when signed in.
- **Score Formula & Constants**:
  - `likes = posts.like_count`, `comments = posts.comment_count`, `views = coalesce(post_stats.unique_viewers, 0)`, `shares = coalesce(post_stats.shares, 0)`
  - `engagement = 3.0 * likes + 5.0 * comments + 4.0 * shares`
  - `age_h = greatest(0, extract(epoch from (as_of - created_at)) / 3600.0)`
  - `decay = power(0.5, age_h / 48.0)` (48-hour half-life)
  - `reach = ln(1 + engagement)`
  - `conversion = 8.0 * (engagement + 1) / (views + 25.0)`
  - `author = 0.5 * ln(1 + profiles.followers_count)`
  - `quality = 0.8 * (place_quality_score(rating_avg, rating_count) - 3.5)`
  - `verified = 0.3` when the place's owner profile (`places.owner_id`) is verified, else `0`
  - `explore = 1.0` when `age_h < 24.0` and `views < 20`, else `0`
  - `raw = greatest(0.1, 1.0 + reach + conversion + author + quality + verified + explore)`
  - `distance_factor`:
    - When `distance_m` is present: `'nearby'` uses `1.0 / (1.0 + (distance_m / 1000.0) / 15.0)`; `'all'` uses `0.6 + 0.4 / (1.0 + (distance_m / 1000.0) / 200.0)`
    - When `distance_m` is null: `1.0`
  - **Seen-post demotion (`seen_factor`)**: `0.5` for the caller's own post; `0.15` if the caller has a `post_views` row for the post; `1.0` otherwise (and `1.0` for anonymous callers).
  - `base_score = raw * decay * distance_factor * seen_factor`
- **Diversity Rules**:
  - `author_rank` partitioned by `author_id` ordered by `base_score desc, created_at desc, post_id`: posts with `author_rank > 2` are multiplied by `0.3`.
  - `place_rank` partitioned by `place_id` ordered by `base_score desc, created_at desc, post_id`: posts with `place_rank > 3` are multiplied by `0.5`.
  - `feed_score = base_score * author_diversity * place_diversity`, ordered by `feed_score desc, created_at desc, post_id`.

---

## 🧹 Cleaning Up Seed Data

To remove all sample seed records without affecting user data or table structures, execute in the SQL Editor:

```sql
delete from public.places where source = 'seed' and created_by is null;
```

_(All linked rows in `place_dishes` will automatically cascade and be removed)._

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

---

## 🧪 How to Test

After executing the 6 SQL files in the Supabase SQL Editor, verify the setup with these test queries:

### 1. Test Geospatial Search (`search_places`)

In the SQL Editor, execute:

```sql
-- Search places within 10 km of Indiranagar (lat: 12.9784, lng: 77.6408)
select *
from public.search_places(
  lat := 12.9784,
  lng := 77.6408,
  radius_m := 10000
);
```

### 2. Test Text & Dish Matching

```sql
-- Search places matching 'Dosa' (matches both place names and linked dishes)
select id, name, place_type, price_tier, rating_avg, distance_m, quality_score
from public.search_places(
  q := 'Dosa',
  lat := 12.9784,
  lng := 77.6408
);
```

### 3. Verify RLS Enforcement

```sql
-- Verify that direct queries to admins are blocked
select * from public.admins;
```

---

## 🧹 Cleaning Up Seed Data

To remove all sample seed records without affecting user data or table structures, execute in the SQL Editor:

```sql
delete from public.places where source = 'seed' and created_by is null;
```

_(All linked rows in `place_dishes` will automatically cascade and be removed)._

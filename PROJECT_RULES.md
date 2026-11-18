# Project Rules - Fudo Mobile Application

These rules must be followed across all tasks and development workflows in this codebase:

1. **TypeScript Strict Mode & No `any`**
   - TypeScript strict mode is enabled.
   - Never use `any`. Always use explicit, strict interfaces, type aliases, or generics. Use `unknown` with runtime type narrowing if types are truly dynamic.

2. **Feature-Based Architecture**
   - Feature-specific code lives under `src/features/<feature>/` (e.g. `map`, `craves`, `favourites`, `chat`, `profile`):
     - `components/` - Feature-specific UI components
     - `hooks/` - Feature-specific hooks
     - `api/` - Feature data access / service layer
     - `types/` - Feature domain models and types
   - Shared cross-cutting code belongs in:
     - `src/components/` - Shared UI primitives and widgets
     - `src/lib/` - Shared utilities, helpers, storage, network clients
     - `src/theme/` - Design tokens (colors, spacing, radius, typography) and `useTheme`
     - `src/config/` - App configuration (app name, tagline, tab metadata)

3. **Separation of Data Access Layer**
   - All data fetching, caching, and mutations must live in a dedicated API/data layer in `src/features/<feature>/api/` or `src/lib/api/`.
   - Never perform direct network or database queries inside screen components.
   - Screens and UI components consume data exclusively via hooks or service abstractions so data providers can be easily swapped.

4. **Pagination for All Lists & Feeds**
   - Every list, stream, or feed must implement pagination (page or cursor-based).
   - Never load an entire dataset into memory at once.

5. **List Performance & Image Optimization**
   - Use `FlashList` or `FlatList` for long lists with stable `keyExtractor` and optimized item rendering.
   - Keep images small, dimension-constrained, and cached (using `expo-image`).

6. **Theme Tokens & Centralized Strings (No Hardcoding)**
   - Do not hardcode hex colors, arbitrary padding/margins, or raw copy in components.
   - Use design tokens from `useTheme()` (`colors`, `spacing`, `radius`, `typography`).
   - Centralize app copy and tab labels in `src/config/` and feature configs.

7. **Expo Go Compatibility & Dependency Discipline**
   - Only use libraries that are 100% compatible with Expo Go.
   - Always ask before adding any new dependencies.
   - Use `npx expo install <package>` to guarantee SDK-aligned versions.

8. **Component Quality & Robust State Handling**
   - Build small, single-responsibility, reusable components.
   - Every screen and feed must explicitly handle and display loading, empty, and error states.

9. **PostGIS and pg_trgm Schema Qualification**
   - PostGIS and pg_trgm live in the schema public. In functions with an empty search_path, always schema-qualify PostGIS and pg_trgm types, functions and casts, for example `::public.geometry` and `public.ST_Y`.

10. **SQL Syntax Constructs vs Schema Qualification**
    - Never schema-qualify SQL constructs such as coalesce, nullif, greatest, least. Always schema-qualify tables and extension objects (public.ST_Y, ::public.geometry) in functions with an empty search_path.

11. **Nested Trigger and Field Validation Rule**
    - Validation triggers must skip nested trigger calls (pg_trigger_depth() > 1) and only validate fields that changed.

12. **Postgres Aggregates on UUID and Boolean**
    - Postgres has no max() or min() for uuid or boolean: use (array_agg(col order by ...))[1] or cast to text and back.


# Fudo Share Links & Deep Linking Guide

This document describes the URL formats, routing architecture, local testing instructions in Expo Go, and the production release checklist for Universal Links (iOS) and App Links (Android).

---

## 1. Share URL Formats

All user-facing share links use clean, shareable paths hosted on `webBaseUrl` (`https://anioku.com`):

| Entity | Public Share URL Format | App Route Mapping |
| :--- | :--- | :--- |
| **Post** | `https://anioku.com/p/{uuid}` | `/post/{uuid}` |
| **Place** | `https://anioku.com/place/{uuid}` | `/place/{uuid}` |
| **User Profile** | `https://anioku.com/u/{uuid}` | `/user/{uuid}` |

### Validation & Security
Incoming links are parsed and sanitized by `parseIncomingLink()` in `src/features/share/utils/links.ts`.
- Entity IDs must strictly match RFC 4122 UUID format (`^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$`).
- Any malformed URL, invalid path, or non-UUID identifier returns `null` and safely falls back to `/`. The app will never navigate to arbitrary or unvalidated input.

---

## 2. In-App Routing Architecture

- **`src/app/+native-intent.tsx`**:
  Exports `redirectSystemPath({ path, initial })` which normalizes incoming deep links into internal Expo Router routes (`/p/{id}` -> `/post/{id}`, `/u/{id}` -> `/user/{id}`, `/place/{id}` -> `/place/{id}`).
- **Self-Profile Routing**:
  Opening a link to your own profile automatically redirects to the Profile tab (`/(tabs)/profile`) rather than rendering an uneditable public profile.
- **Logged-Out Handling**:
  If a user opens a link while logged out, the target is saved in memory (`src/features/share/utils/pending-link.ts`, never stored on disk). Once the user signs in and completes onboarding, the app automatically transitions to the intended destination. The pending target is cleared on sign out.
- **Back Navigation**:
  All destination screens check `router.canGoBack()`; if opened directly via a deep link with an empty navigation stack, the back button seamlessly navigates to `/(tabs)`.

---

## 3. How to Test in Expo Go

In development, Expo Go uses the `exp://` protocol with a `/--/` path prefix separator.

### Finding Your Dev Server IP
Start your development server:
```bash
npx expo start
```
Note your local IP displayed in the terminal (e.g. `192.168.1.15:8081`).

### Running Deep Link Tests via Terminal
Use `npx uri-scheme` or ADB / iOS Simulator:

#### On Android (Device or Emulator):
```bash
# 1. Test Post link in Expo Go
npx uri-scheme open "exp://<YOUR-LAPTOP-IP>:8081/--/p/11111111-1111-4111-a111-111111111111" --android

# 2. Test Place link in Expo Go
npx uri-scheme open "exp://<YOUR-LAPTOP-IP>:8081/--/place/22222222-2222-4222-a222-222222222222" --android

# 3. Test Profile link in Expo Go
npx uri-scheme open "exp://<YOUR-LAPTOP-IP>:8081/--/u/33333333-3333-4333-a333-333333333333" --android

# 4. Test Custom Scheme (Development build or installed standalone app)
npx uri-scheme open "fudo://p/11111111-1111-4111-a111-111111111111" --android
```

#### On iOS Simulator:
```bash
# 1. Test Post link in Expo Go
npx uri-scheme open "exp://<YOUR-LAPTOP-IP>:8081/--/p/11111111-1111-4111-a111-111111111111" --ios

# 2. Test Custom Scheme
npx uri-scheme open "fudo://p/11111111-1111-4111-a111-111111111111" --ios
```

---

## 4. Production Release Checklist

When deploying to production with standalone builds (`eas build`), configure Universal Links (iOS) and Android App Links so users seamlessly open the app without browser redirects.

### Step 1: Web Landing Page & Meta Tags
Host a web page at `https://anioku.com` for `/p/{id}`, `/place/{id}`, and `/u/{id}`:
- Render OpenGraph meta tags (`og:title`, `og:description`, `og:image`) so iMessage, WhatsApp, Slack, and Twitter generate previews.
- Include a fallback banner with smart app download buttons linking to the Apple App Store and Google Play Store.

### Step 2: Apple Universal Links Setup (iOS)
1. **Associated Domains in `app.json`**:
   Add the associated domain under `expo.ios.associatedDomains`:
   ```json
   {
     "expo": {
       "ios": {
         "associatedDomains": [
           "applinks:anioku.com"
         ]
       }
     }
   }
   ```
2. **Host `apple-app-site-association` (AASA)**:
   Host a JSON file at `https://anioku.com/.well-known/apple-app-site-association` (no `.json` extension, HTTPS only, `Content-Type: application/json`):
   ```json
   {
     "applinks": {
       "apps": [],
       "details": [
         {
           "appID": "<TEAM_ID>.<BUNDLE_IDENTIFIER>",
           "paths": ["/p/*", "/place/*", "/u/*"]
         }
       ]
     }
   }
   ```

### Step 3: Android App Links Setup
1. **Intent Filters in `app.json`**:
   Add intent filters under `expo.android.intentFilters`:
   ```json
   {
     "expo": {
       "android": {
         "intentFilters": [
           {
             "action": "VIEW",
             "autoVerify": true,
             "data": [
               { "scheme": "https", "host": "anioku.com", "pathPrefix": "/p" },
               { "scheme": "https", "host": "anioku.com", "pathPrefix": "/place" },
               { "scheme": "https", "host": "anioku.com", "pathPrefix": "/u" }
             ],
             "category": ["BROWSABLE", "DEFAULT"]
           }
         ]
       }
     }
   }
   ```
2. **Host `assetlinks.json`**:
   Host the Digital Asset Links verification file at `https://anioku.com/.well-known/assetlinks.json`:
   ```json
   [
     {
       "relation": ["delegate_permission/common.handle_all_urls"],
       "target": {
         "namespace": "android_app",
         "package_name": "<PACKAGE_NAME>",
         "sha256_cert_fingerprints": ["<YOUR_RELEASE_KEY_SHA256_FINGERPRINT>"]
       }
     }
   ]
   ```


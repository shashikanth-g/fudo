# Fudo 🍽️

> **Find great food near you** — A modern food discovery social app built with Expo (React Native), TypeScript, and Expo Router.

Fudo combines interactive map search for food spots, a Craves short-form video discovery feed, saved favourites, foodie chat, and user explorer profiles.

---

## 📱 Features

- **Map Discovery**: Interactive search and exploration of local dining spots, cafes, and hidden gems.
- **Craves**: Full-screen short-form food video reviews and culinary creations from local foodies.
- **Saved Favourites**: Curated lists of bookmark-worthy restaurants and dishes.
- **Foodie Chat**: Social messaging, food recommendations, and dining plans.
- **Profile**: Personal dining journey, reviews, badges, and taste preferences.

---

## 🛠 Tech Stack

- **Framework**: [Expo](https://expo.dev/) (SDK 57, Expo Go compatible)
- **Navigation**: [Expo Router](https://docs.expo.dev/router/introduction/) (File-based tabs layout)
- **Language**: TypeScript (strict mode, no `any`)
- **Typography**: Inter (via `@expo-google-fonts/inter`)
- **Icons**: `@expo/vector-icons` (Ionicons outline set)
- **Styling**: Warm modern minimalism design tokens (`src/theme`) with automatic light & dark mode support
- **Code Quality**: ESLint (`eslint-config-expo`) & Prettier

---

## 📁 Project Architecture

This project strictly follows the rules in [`PROJECT_RULES.md`](./PROJECT_RULES.md):

```text
├── assets/                     # App icons, splash screens, assets
├── src/
│   ├── app/                    # Expo Router routes
│   │   ├── _layout.tsx         # Root layout (Inter font loading, splash screen, status bar)
│   │   └── (tabs)/             # Tab navigator shell
│   │       ├── _layout.tsx     # Bottom tab bar (styled with theme tokens)
│   │       ├── index.tsx       # Map tab
│   │       ├── craves.tsx      # Craves tab
│   │       ├── favourites.tsx  # Favourites tab
│   │       ├── chat.tsx        # Chat tab
│   │       └── profile.tsx     # Profile tab
│   ├── components/             # Reusable shared UI primitives
│   │   └── placeholder-screen.tsx
│   ├── config/                 # Centralized app configuration & tab copy
│   │   ├── app.ts              # App name, tagline, tab metadata
│   │   └── index.ts
│   ├── features/               # Feature-sliced modules
│   │   ├── map/                # Map discovery (components, api, types)
│   │   ├── craves/             # Craves video feed (components, api, types)
│   │   ├── favourites/         # Saved places (components, api, types)
│   │   ├── chat/               # Conversations & messages (components, api, types)
│   │   └── profile/            # User explorer profile (components, api, types)
│   ├── lib/                    # Shared library clients & utilities
│   │   ├── supabase.ts         # Supabase client with AsyncStorage & AppState auto-refresh
│   │   └── health.ts           # Backend connectivity check
│   ├── theme/                  # Design tokens & dynamic theme hook
│       ├── tokens.ts           # Warm minimalist light & dark palettes, spacing, radius, fonts
│       ├── use-theme.ts        # useTheme hook tracking system color scheme
│       └── index.ts
├── .env.example                # Example environment variables template
├── PROJECT_RULES.md            # Architecture, data access, and styling rules
└── app.json                    # Expo configuration
```

---

## 🚀 Getting Started

### 1. Prerequisites

- [Node.js](https://nodejs.org/) (v18 or higher recommended)
- [Expo Go](https://expo.dev/go) app installed on your iOS or Android device

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Supabase Environment Variables

Copy the example environment file:

```bash
cp .env.example .env
```

_(On Windows PowerShell: `Copy-Item .env.example .env`)_

Open `.env` and add your project credentials from your [Supabase Dashboard](https://supabase.com/dashboard) (navigate to **Project Settings** > **API**):

- `EXPO_PUBLIC_SUPABASE_URL`: Your Supabase Project URL (e.g. `https://your-project-id.supabase.co`)
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`: Your Supabase Project API Key (`anon` / `public` key)

> ⚠️ **Important**: Only use the public `anon` key. Never use or expose secret keys in the mobile application.

### 4. Start the Development Server

```bash
npx expo start
```

### 5. Open in Expo Go

- **iOS**: Open the Camera app on your iPhone and scan the QR code displayed in your terminal (or press `s` to switch to Expo Go account login).
- **Android**: Open the **Expo Go** app on your Android device and scan the QR code.
- **Web**: Press `w` in the terminal to view in your web browser.

---

## 📜 Available Scripts

| Command                        | Description                                 |
| :----------------------------- | :------------------------------------------ |
| `npm start` / `npx expo start` | Start the Expo development server           |
| `npm run android`              | Launch on connected Android device/emulator |
| `npm run ios`                  | Launch on iOS simulator (macOS required)    |
| `npm run web`                  | Launch the app in your web browser          |
| `npm run lint`                 | Run ESLint validation                       |
| `npm run format`               | Format source code with Prettier            |
| `npm run format:check`         | Check code formatting with Prettier         |
| `npm run typecheck`            | Run TypeScript typecheck (`tsc --noEmit`)   |

---

## 🎨 Design Tokens

- **Light Mode**:
  - Background: `#FAF7F2`
  - Surface: `#FFFFFF`
  - Text: `#1F1B16`
  - Text Muted: `#6B645C`
  - Border: `#E8E2D9`
  - Primary Accent: `#F26B1D` (Warm Orange)
  - Success: `#2E9E5B`
  - Danger: `#D64545`
- **Dark Mode**: Warm dark hues (`#151311` background, `#1F1C18` surface, `#FAF7F2` text).
- **Spacing Scale**: 4, 8, 12, 16, 24, 32
- **Radius Scale**: 8, 12, 20

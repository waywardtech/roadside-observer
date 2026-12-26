# Roadside Observer

**A private travel journal for the things you spot on the road.** Take a photo, add a note, and keep it on your phone: regional plate designs, museum decals, park stickers and roadside culture. No account, no server.

> **Status:** early prototype. Photo capture, notes and on-device storage are written. Subject tags and PDF export are drafted in `src/` but not connected to the app yet.

Built with Expo and React Native for iPhone and Android.

## Positioning

This project is intentionally a **manual travel journal and collecting app**. It does **not** automate license plate recognition, sticker profiling, law-enforcement lookups, or surveillance workflows. All information is user-entered and stored locally on-device.

## Current MVP vs. In-Progress v2

- **Working in `App.tsx` today:**
  - Request camera permission & live camera preview (`expo-camera`)
  - Capture photo with a text note
  - Copy new photos into app document storage before saving their paths. Use **Keep cached photos in journal** to copy older JPEGs still present in the current app cache. Missing photos cannot be recovered. A failed copy leaves the original record and note intact. The gallery remains accessible without camera permission. Removing the app can remove the journal.
  - Save and list entries locally in SQLite (`src/services/database.ts`)
- **Scaffolded in `src/` for v2 (not yet wired into `App.tsx`):**
  - Subject tagging UI & constants (`src/components/SubjectChips.tsx`, `src/constants/subjects.ts`)
  - Shared `RoadsideEntry` schema & PDF report export (`src/types.ts`, `src/services/reportService.ts`)
  - Schema migration notes (`src/services/database_v2_patch.txt`)

## Tech stack

- Expo SDK 53 · React Native 0.79 · TypeScript
- `expo-camera` · `expo-sqlite` · `expo-print` · `expo-sharing`

## Getting started

You need [Node.js](https://nodejs.org) 20 or later, plus Xcode (iPhone, on a Mac) or Android Studio (Android).

```bash
git clone https://github.com/waywardtech/roadside-observer.git
cd roadside-observer
npm install
npm run ios       # or: npm run android
```

Either command builds the app and opens it in a simulator or on a connected phone. Use a real phone to take photos: the iPhone simulator has no camera.

This project uses Expo SDK 53. The Expo Go app from the app stores supports only recent SDKs, so it may not open this one; the commands above don't need it. There is no web version.

Check the types with `npm run typecheck`.

## License

[MIT License](LICENSE) © 2026 Daniel Teixeira-Gomes.

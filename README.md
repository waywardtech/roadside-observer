# Roadside Observer

> **Status:** Early working MVP (`App.tsx` implements camera capture, quick notes, and local SQLite persistence). Extended catalog, subject-chip tagging, gallery filtering, and PDF export modules are scaffolded in `src/` and awaiting v2 wiring.

Roadside Observer is an Expo + React Native mobile app for **manual vehicle travel logging and collecting** — documenting road trips, regional plate designs, museum decals, park stickers, and roadside culture with local-only SQLite storage.

## Positioning

This project is intentionally a **manual travel journal and collecting app**. It does **not** automate license plate recognition, sticker profiling, law-enforcement lookups, or surveillance workflows. All information is user-entered and stored locally on-device.

## Current MVP vs. In-Progress v2

- **Working in `App.tsx` today:**
  - Request camera permission & live camera preview (`expo-camera`)
  - Capture photo with a text note
  - Save and list entries locally in SQLite (`src/services/database.ts`)
- **Scaffolded in `src/` for v2 (not yet wired into `App.tsx`):**
  - Subject tagging UI & constants (`src/components/SubjectChips.tsx`, `src/constants/subjects.ts`)
  - Shared `RoadsideEntry` schema & PDF report export (`src/types.ts`, `src/services/reportService.ts`)
  - Schema migration notes (`src/services/database_v2_patch.txt`)

## Tech stack

- Expo SDK 53 · React Native 0.79 · TypeScript
- `expo-camera` · `expo-sqlite` · `expo-print` · `expo-sharing`

## Getting started

```bash
npm install
npx expo start
```

Use the Expo QR flow or run `npm run ios`, `npm run android`, or `npm run web` (type-check with `npm run typecheck`).

## License

[MIT License](LICENSE) © 2026 Daniel Teixeira-Gomes.

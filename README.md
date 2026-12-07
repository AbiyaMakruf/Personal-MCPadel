# MC Padel

Mobile-first padel tournament manager for the **MC Padel Community** (Bandung). Create Americano / Mexicano / KOTH / Knockout style sessions, score matches live, share a public live page, and export results.

- Production: https://mcpadel.my.id (alias of https://mcpadel.vercel.app)
- Instagram: [@mcpadelbandung](https://www.instagram.com/mcpadelbandung)

## Features

- **19 match formats** (Americano, Mexicano, Smart Mexicano, Mixicano, Mix Americano, Club Americano/Mexicano, Team variants, KOTH, Knockout, Group + Knockout, ...) with a PDLUP-style match type picker.
- **Matchmaker** (`src/lib/matchmaker.ts`): balanced pairing, multi-court 2-opt optimisation, late players, smart reshuffle, symmetric knockout byes.
- **Leaderboard** matching PDLUP rules (W-L-T, Diff, `+M` compensation for missed games), sortable by Points or Wins, with player analysis modal, Rest/Away cards, and `Join R#` / `Left R#` / `Not Arrived` badges (all participants remain on the leaderboard).
- **Mid-game management** (`Players & Courts`): 2-button `Active / Inactive` attendance flow (`Not Arrived` / `Left Early` and `Catch Up Games` / `Late Normal Rotation`), mobile-friendly Rename Participant popup modal, participant delete confirmation, and in-game `TiebreakingRule` editing via `Edit Tournament`.
- **Host & Live views** (`/tournament/[id]` & `/live/[id]`): unified 3-tab vertical bottom navigation (`Rounds`, `Leaderboard`, `Documentation`), 6s spectator auto-polling, and instant `Documentation` refresh.
- **Mobile & iOS PWA UX**: Pull-to-Refresh (`PullToRefresh` + `mcpadel:refresh` event for Add-to-Home-Screen PWA), quick round navigation, collapse/expand all, per-match autosave (atomic `PATCH`), synchronous server sync, and cross-device delete tombstones.
- **Uncompressed photo documentation**: direct client-to-Vercel-Blob uploads (`@vercel/blob/client`, up to 25 MB) with real-time progress bar animation, lightbox, original-quality download, and delete confirmation.
- **Analytics & storage** (`/profile` & `/profile/stats`): accordion website visitor analytics (`/api/visit`), player & court statistics, and live storage usage meters for Vercel Blob & Neon Postgres (`/api/storage-stats`).
- **Reclub import**: imports player names only (never overrides the tournament name).
- **Share**: QR + live link, and **transparent PNG leaderboard templates** (6 overlay styles; 16:9, 1:1, 4:5, 9:16; Top N selector; MC Padel logo) for layering on Instagram photos.
- **Exports**: PDF, Excel.
- **Bilingual** UI (English / Bahasa Indonesia) and PWA support.

## Tech Stack

Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · Neon Postgres (`@neondatabase/serverless`) · Vercel Blob (`@vercel/blob` & `@vercel/blob/client`) · lucide-react · jsPDF / xlsx · qrcode.react

## Getting Started

```bash
npm install
# create .env.local (see Environment variables below)
npm run dev                  # http://localhost:3000
npm run build                # production build
```

### Environment variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` (or `NEON_DATABASE_URL` / `POSTGRES_URL`) | Neon Postgres connection string. Without it the app falls back to local/in-memory behaviour and short links are not persistent. |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob token for photo documentation uploads and storage stats. |

Never commit `.env*` files (they are git-ignored).

## Project Structure

```
src/
  app/                 Next.js routes (/, /create-tournament, /tournament/[id], /live/[id], /discover, /profile, /profile/stats)
    api/               reclub, tournaments (+ [id], [id]/match), upload (+ client), visit, storage-stats
  components/          UI (ShareModal, MatchTypePicker, ManageParticipantsModal, PlayerAnalysisModal, PhotoLightboxModal, PullToRefresh, VisitTracker, ...)
  context/AppContext   Global state, settings, synchronous tournament sync & Pull-to-Refresh
  lib/                 matchmaker.ts, db.ts, storage.ts, exports.ts
public/                logo, icons, service worker
```

## Deployment

Deployed on Vercel:

```bash
npx vercel --prod --yes
```

## License

Private project. All rights reserved.

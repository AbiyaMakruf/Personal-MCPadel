# MC Padel

Mobile-first padel tournament manager for the **MC Padel Community** (Bandung). Create Americano / Mexicano / KOTH / Knockout style sessions, score matches live, share a public live page, and export results.

- Production: https://mcpadel.my.id (alias of https://mcpadel.vercel.app)
- Instagram: [@mcpadelbandung](https://www.instagram.com/mcpadelbandung)

## Screenshots

<table>
  <tr>
    <td align="center">
      <img src="docs/screenshots/home.png" alt="Home — Tournament List" width="250" /><br />
      <sub><b>Home — Tournament List</b><br />Sort, group by month, status filters &amp; quick actions</sub>
    </td>
    <td align="center">
      <img src="docs/screenshots/create-tournament.png" alt="Create Tournament" width="250" /><br />
      <sub><b>Create Tournament</b><br />19 match formats, courts, scoring &amp; Americano settings</sub>
    </td>
    <td align="center">
      <img src="docs/screenshots/live-intro.png" alt="Live Intro — Court Reveal" width="250" /><br />
      <sub><b>Live Intro — Court Reveal</b><br />Animated burgundy court doors on shared live links</sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <img src="docs/screenshots/live-rounds.png" alt="Live View — Rounds" width="250" /><br />
      <sub><b>Live View — Rounds</b><br />Real-time match scores per court (no login needed)</sub>
    </td>
    <td align="center">
      <img src="docs/screenshots/live-leaderboard.png" alt="Live View — Leaderboard" width="250" /><br />
      <sub><b>Live View — Leaderboard</b><br />Auto-sorted standings with W, +/- Diff &amp; Points</sub>
    </td>
    <td align="center">
      <img src="docs/screenshots/stats.png" alt="Analytics &amp; Statistics" width="250" /><br />
      <sub><b>Analytics &amp; Statistics</b><br />Visitor tracking, player retention, chemistry &amp; form</sub>
    </td>
  </tr>
</table>

## Features

- **19 match formats** (Americano, Mexicano, Smart Mexicano, Mixicano, Mix Americano, Club Americano/Mexicano, Team variants, KOTH, Knockout, Group + Knockout, ...) with a PDLUP-style match type picker.
- **Matchmaker & Americano Settings** (`src/lib/matchmaker.ts`): balanced pairing, global rest & partner rotation optimizer, multi-court 2-opt optimisation, PDLUP-parity court usage (`Fill All Courts` vs `Allow Fewer Courts`), late players, auto-regenerate on manual R1 edit, smart reshuffle, and symmetric knockout byes.
- **Leaderboard** matching PDLUP rules (W-L-T, Diff, `+M` compensation for missed games), sortable by Points or Wins, with player analysis modal, Rest/Away cards, and `Join R#` / `Left R#` / `Not Arrived` badges (all participants remain on the leaderboard).
- **Mid-game management** (`Players & Courts`): 2-button `Active / Inactive` attendance flow (`Not Arrived` / `Left Early` and `Catch Up Games` / `Late Normal Rotation`), mobile-friendly Rename Participant popup modal, participant delete confirmation, and in-game `TiebreakingRule` editing via `Edit Tournament`.
- **Host & Live views** (`/tournament/[id]` & `/live/[id]`): animated **Court Reveal** intro (`LiveIntroOverlay`) on shared live links, unified 3-tab vertical bottom navigation (`Rounds`, `Leaderboard`, `Documentation`), 6s spectator auto-polling, and instant `Documentation` refresh.
- **Mobile & iOS PWA UX**: Pull-to-Refresh (`PullToRefresh` + `mcpadel:refresh` event for Add-to-Home-Screen PWA), quick round navigation, collapse/expand all, per-match autosave (atomic `PATCH`), synchronous server sync, cross-device delete tombstones, and a custom MC Padel-themed **404 page** (`not-found.tsx`).
- **Uncompressed photo documentation**: direct client-to-Vercel-Blob uploads (`@vercel/blob/client`, up to 25 MB) with real-time progress bar animation, lightbox, original-quality download, and delete confirmation.
- **Analytics & storage** (`/profile` & `/profile/stats`): accordion website visitor analytics (`/api/visit`), player retention & "Miss You List", cross-tournament chemistry, 5-session form trend & consistency score, persistent player alias merger (`/api/aliases`), court statistics, and live storage usage meters for Vercel Blob & Neon Postgres (`/api/storage-stats`).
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
docs/
  screenshots/         Mobile UI screenshots displayed in this README
src/
  app/                 Next.js routes (/, /create-tournament, /tournament/[id], /live/[id], /live/demo, /profile, /profile/stats, /profile/documentation, not-found.tsx)
    api/               reclub, tournaments (+ [id], [id]/match), aliases, upload (+ client), visit, storage-stats
  components/          UI (LiveIntroOverlay, ShareModal, MatchTypePicker, ManageParticipantsModal, PlayerAnalysisModal, PhotoLightboxModal, PullToRefresh, VisitTracker, ...)
  context/AppContext   Global state, settings, synchronous tournament sync & Pull-to-Refresh
  lib/                 matchmaker.ts, playerAnalytics.ts, recapExport.ts, db.ts, storage.ts, exports.ts
public/                logo, icons, service worker
```

## Deployment

Deployed on Vercel:

```bash
npx vercel --prod --yes
```

## License

Private project. All rights reserved.

# MC Padel

Mobile-first padel tournament manager for the **MC Padel Community** (Bandung). Create Americano / Mexicano / KOTH / Knockout style sessions, score matches live, share a public live page, and export results.

- Production: https://mcpadel.my.id (alias of https://mcpadel.vercel.app)
- Instagram: [@mcpadelbandung](https://www.instagram.com/mcpadelbandung)

## Features

- **19 match formats** (Americano, Mexicano, Smart Mexicano, Mixicano, Mix Americano, Club Americano/Mexicano, Team variants, KOTH, Knockout, Group + Knockout, ...) with a PDLUP-style match type picker.
- **Matchmaker** (`src/lib/matchmaker.ts`): balanced pairing, multi-court 2-opt optimisation, late players, smart reshuffle, symmetric knockout byes.
- **Leaderboard** matching PDLUP rules (W-L-T, Diff, `+M` compensation for missed games), sortable by Points or Wins, with player analysis modal and Rest/Away player cards.
- **Live page** `/live/[id]` for spectators: Rounds, Leaderboard, Documentation tabs, 6s auto-polling.
- **Mobile UX**: quick round navigation, collapse/expand all, per-match autosave (atomic `PATCH`).
- **Photo documentation** uploaded to Vercel Blob, with lightbox, download and delete confirmation.
- **Reclub import** (players only; never overrides the tournament name).
- **Share**: QR + live link, and **transparent PNG leaderboard templates** (6 overlay styles; 16:9, 1:1, 4:5, 9:16; Top N selector; MC Padel logo) for layering on Instagram photos.
- **Exports**: PDF, Excel.
- **Bilingual** UI (English / Bahasa Indonesia) and PWA support.

## Tech Stack

Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · Neon Postgres (`@neondatabase/serverless`) · Vercel Blob (`@vercel/blob`) · lucide-react · jsPDF / xlsx · qrcode.react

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
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob token for photo documentation uploads. |

Never commit `.env*` files (they are git-ignored).

## Project Structure

```
src/
  app/                 Next.js routes (/, /create-tournament, /tournament/[id], /live/[id], /discover, /profile)
    api/               reclub, tournaments (+ [id], [id]/match), upload
  components/          UI (ShareModal, MatchTypePicker, PlayerAnalysisModal, PhotoLightboxModal, ...)
  context/AppContext   Global state, settings, tournament sync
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

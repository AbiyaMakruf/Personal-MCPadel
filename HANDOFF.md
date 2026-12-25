# Project Handoff — MC Padel

- **Last Updated:** 2026-12-26 03:13 +07:00
- **Last Device:** Windows
- **Active Branch / Commit:** `main` (Multi-account RBAC: `admin`, `zhorif`, `demo1`–`demo3`)
- **Live Production URL:** `https://mcpadel.my.id`

## Completed
- **Multi-Account RBAC & Demo Isolation (`src/lib/accounts.ts`, `src/lib/serverAuth.ts`, `src/app/api/auth/route.ts`, `src/lib/db.ts`, `src/lib/storage.ts`, `src/context/AppContext.tsx`):**
  - Added `admin` (`admin` / `admin`) with full cross-account visibility & moderation: account filter chips + owner pills on Home (`/`), Accounts Overview card + account filter on `/profile/stats`, full Documentation & Storage Usage access.
  - Preserved `zhorif` (`zhorif` / `zhorif`) with all existing tournaments & aliases (`ownerId` defaults to `'zhorif'`; backfilled `account_player_aliases` from `player_aliases` idempotently).
  - Added 3 isolated demo accounts: `demo1` (`mcpadel1`), `demo2` (`mcpadel2`), `demo3` (`mcpadel3`). Each has isolated tournaments, player aliases, and namespaced `localStorage`.
  - **Demo gating:** Locked Documentation upload (`PRO` badge + card in `/tournament/[id]` Documentation tab, Finish modal, `/profile` Documentation Gallery card, `/profile/documentation`, and server-side `403` on `/api/upload` & `/api/upload/client`). Hidden Storage Usage card (`/profile`) and Website tab (`/profile/stats`, defaults to `Players`). Core tournament features stay unlocked for testimonials.
- **GitHub README Screenshots Gallery (`README.md`, `docs/screenshots/`):** Captured 6 crisp mobile-viewport (390×844 @ 2x DPR, production build) screenshots (`home.png`, `create-tournament.png`, `live-intro.png`, `live-rounds.png`, `live-leaderboard.png`, `stats.png`) and embedded a 3×2 showcase table in `README.md`. Refreshed outdated feature and route entries (removed `/discover`, added Court Reveal intro, Americano Settings, custom 404, and analytics updates).
- **Global Rest & Partner Rotation Optimizer (`src/lib/matchmaker.ts`):**
  - Replaced `participants`-index-biased stable sort with `selectOptimalPlayingPool` + `lastRestRound` / `restPairCount` tracking and 1-round lookahead.
  - Updated `estimateAmericanoFullPlan` (`fill_all`) for 2v2 Americano (`6p / 1c` = `7` rounds matching PDLUP).
  - Verified on 6 players (`Vatya`, `Fida`, `Abiya Makruf`, `Zidane`, `Izmi`, `Dina`, 1 court): **7/7 unique rest pairs**, **14/14 unique partner pairs**, **0 consecutive rests**, and fair `4–5` games per player — plus **7/7 unique rest pairs** in the R2 late-joiner scenario.
- **Manual Customize Round 1 Auto-Regeneration (`src/app/tournament/[id]/page.tsx`):**
  - Editing Round 1 manually in *Customize Round* **before Round 1 starts** now automatically regenerates Rounds 2..N around the customized Round 1 (matching Reshuffle behavior). Editing Round 2+ or editing after Round 1 has started leaves subsequent rounds untouched.
- **Court Reveal Intro on `/live/[id]` (`src/app/live/[id]/page.tsx`, `src/components/LiveIntroOverlay.tsx`):** Integrated the approved `court-reveal` sliding burgundy court-door intro animation onto shared live links (`/live/[id]`) with real tournament name, format, optional location (hidden when empty), and live status. Triggers once on page open (~2.4s auto-open + Skip button) and never re-triggers on background polling.
- **Live Intro Animation Showcase (`/live/demo`):** Added reusable `src/components/LiveIntroOverlay.tsx` + GPU-accelerated keyframes in `src/app/globals.css` + standalone preview page `src/app/live/demo/page.tsx` showcasing 3 MC Padel styles (`court-reveal`, `luxury-splash`, `rally-loader`) with auto-advance (~2.4s), Skip button, Replay, Light/Dark toggle, and shareable `?style=` link copy (without modifying `/live/[id]`).
- **Remove `/discover` Page:** Deleted `src/app/discover/page.tsx` and updated `src/app/not-found.tsx` to remove the `/discover` link/`Compass` icon, replacing the secondary actions with a full-width Go Back button.
- **Windows Environment Setup:** Installed Node.js LTS (`v26.15.1` / `npm 11.21.3`), configured Git identity (`abiyamakruf`), installed `node_modules`, linked Vercel (`abiyamakruf/mcpadel`), pulled `.env.local` (`DATABASE_URL` & `BLOB_READ_WRITE_TOKEN` verified), and updated `.gitignore` with `.vercel` and `.env*`.
- **Custom MC Padel 404 Page (`src/app/not-found.tsx`):** Added a custom bilingual (ID/EN), light/dark-mode compatible 404 page matching MC Padel theme tokens (`--bg-page`, `--primary`, `--gold`, `.mc-net-pattern`), stylized padel court + out-of-bounds ball SVG, and Home / Go Back / Discover actions (outside `AppShell` so unauthenticated visitors see it cleanly).
- **Multi-Device Workflow Setup:** Added `.agents/rules/multi-device-workflow.md` (`always_on`), `.gitattributes` (LF line-endings), and `HANDOFF.md`.
- **Americano Settings & PDLUP Parity (`src/lib/matchmaker.ts`, `src/app/create-tournament/page.tsx`, `src/components/TournamentInfoModal.tsx`):**
  - Added **Americano Settings** across all 8 Americano-family formats: `Number of Rounds` (`Full (Round Robin)` enabled; `By Rounds` & `By Duration` disabled) and `Court Usage` (`Fill All Courts` with PDLUP `Math.floor` parity vs `Allow Fewer Courts` with `Math.ceil` exact Round Robin).
  - Added `allow_fewer` final-round court cap for `club_team_americano` (verified in automated & live Chrome UAT).
- **Fixed-Partner / Team UX & Full Reclub Names (`src/components/AssignTeamsModal.tsx`, `src/app/create-tournament/page.tsx`):**
  - `AssignTeamsModal` uses clean `A & B` naming and preserves full Reclub names in `Participant.members`.
  - Added 1-tap Reclub clipboard paste button, inline participant/team rename popup, and Individual ↔ Team format switch reset confirmation modal.
- **Statistics Enhancements #4, #6, #7, #12 (`src/lib/playerAnalytics.ts`, `src/app/profile/stats/page.tsx`, `src/app/api/aliases/route.ts`, `src/lib/db.ts`, `src/lib/recapExport.ts`):**
  - **#4:** Player Retention, Cohort & "Miss You List" (with 1-tap copy).
  - **#6:** Cross-Tournament Chemistry (Best Partner, Most Frequent Partner, Toughest Rival, Top Community Duos) + split team members by `members`.
  - **#7:** 5-Session Form Trend & Consistency Score (`0–100`).
  - **#12:** Persistent `player_aliases` merger in Neon Postgres + smart duplicate suggestions, synced with Story Recap (SG) PNG generator.
- **Earlier Shipped Features:** `/profile/documentation` grouped gallery, `/api/visit` bot/prefetch filter, Home Sort By (`date_desc` default) & Group By accordions, in-game Edit Tournament settings (`+M` & scoring rule with confirmation/warnings), and Vercel Blob auto-delete on tournament deletion.

## In Progress / Blockers
- None. Working tree is clean and live production is healthy (`HTTP 200`).

## Next Steps
- Optional remaining statistics items from the analyst roadmap (`#1`–`#3` Website funnel/traffic, `#5` Monthly MVP Power Ranking, `#8` Late/Early leave discipline, `#9`–`#11` Court demand heatmap & throughput).
- Optional P0 server-side auth & API route protection.

## Environment Notes
- Required `.env.local` keys (do not commit `.env*`; never store values here):
  - `DATABASE_URL` (Neon Postgres)
  - `BLOB_READ_WRITE_TOKEN` (Vercel Blob)
- On a new Windows or macOS machine:
  1. `git pull`
  2. `npm install`
  3. Pull env vars via `npx vercel env pull .env.local` (or copy `.env.local` securely)
  4. `npm run dev`

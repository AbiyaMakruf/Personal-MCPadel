# Project Handoff — MC Padel

- **Last Updated:** 2026-12-26 23:20 +07:00
- **Last Device:** Windows
- **Active Branch / Commit:** `main` (Landing page English copywriting polish)
- **Live Production URL:** `https://mcpadel.my.id`

## Completed
- **Landing Page Copywriting Polish (`src/components/LandingPage.tsx`):** Updated English hero sub-headline, CTA labels, 3 feature cards, and profile mockup footer note to natural, benefit-focused phrasing (no CSS/layout/logic changes).
- **Admin Scalability, Instant Player Cache & UX Polish (`src/app/admin/page.tsx`, `src/context/PlayerDataContext.tsx`, `src/app/player/layout.tsx`, `src/components/AvatarLightbox.tsx`, `src/app/player/notifications/page.tsx`, `src/app/announcements/page.tsx`, `src/app/api/player/avatar/route.ts`, `src/app/api/players/[username]/route.ts`, `src/app/terms/page.tsx`):**
  - Rebuilt `/admin` with mobile **hamburger left slide-over sidebar drawer**, dynamic host dropdown (replaces hardcoded quick cards), removed *Full Statistics* link and embedded full **Analytics** sub-tabs (*Website & Demographics*, *Players*, *Courts*, *Storage*), exposed player `phone`, `gender`, `date_of_birth` (+ auto age), `email` (Desktop table + Mobile cards), clickable avatar lightbox, and **Export Excel (`.xlsx`)**.
  - Added `PlayerDataContext` with `sessionStorage` stale-while-revalidate caching wrapped in `src/app/player/layout.tsx` for instant 0ms switching across History, Stats, Profile, and Notifications.
  - Replaced buggy `NotificationBell` popup with dedicated pages: `/player/notifications` (**Mark All Read**) and `/announcements` (Host/Admin broadcast).
  - Updated `/terms` & `/register` ToS modal disclosing admin-only access to gender, DOB, and phone for demographics & operations.
  - Added clickable `AvatarLightbox` across Player pages, `/p/[username]`, and `/admin`; added live avatar preview + **Remove Photo** (`DELETE /api/player/avatar`) inside Profile Settings; moved **Logout** outside the Preferences accordion so it's always visible.
  - Updated `/p/[username]` Private mode to Instagram-style (shows clickable avatar, name, `@username`, bio, and **Total Sessions** while hiding Win Rate, detailed stats, and match history).
- **Community Player Platform — Phase 3 (`src/lib/mail.ts`, `src/components/NotificationBell.tsx`, `src/app/admin/page.tsx`, `src/app/api/notifications/*`, `src/app/api/announcements/route.ts`, `src/app/api/admin/overview/route.ts`, `src/app/api/auth/forgot-password/route.ts`, `src/app/api/auth/reset-password/route.ts`, `src/app/api/cron/player-digest/route.ts`, `src/app/forgot-password/page.tsx`, `src/app/reset-password/page.tsx`, `vercel.json`):**
  - Added Neon Postgres `notifications` and `password_reset_tokens` tables idempotently in `ensureSchema()`.
  - Added in-app **Notifications & Announcements**: header `NotificationBell` (Player: 🔔 unread badge + **Mark All Read**; Host/Admin: compact announcement composer to *All Registered Players* or *Specific Tournament*; disabled on `demo1`–`demo3`). `LinkPlayersModal` automatically fires `'match_linked'` notifications when new links are saved.
  - Added responsive **Desktop + Mobile Admin Dashboard** (`/admin`): left sidebar + wide grid on desktop (`lg:`), compact horizontal pill tabs on mobile (`Overview`, `Tournaments`, `Players`, `Announcements`, `Analytics & Storage`). `admin` logins route directly to `/admin`.
  - Added **Mailtrap Email Sending API** client (`src/lib/mail.ts`), **Forgot / Reset Password** flow (`/forgot-password`, `/reset-password`), and weekly Monday cron digest (`/api/cron/player-digest` via `vercel.json`).
- **Community Player Platform — Phase 2 (`src/components/LinkPlayersModal.tsx`, `src/components/PlayerShell.tsx`, `src/lib/playerProfileStats.ts`, `src/app/api/players/*`, `src/app/api/host/player-links/route.ts`, `src/app/api/player/*`, `src/app/player/*`, `src/app/p/[username]/page.tsx`):**
  - Added **Link Players (`@`)** inside `/tournament/[id]` header `⋮` menu (works on **both Active AND Finished/Past** tournaments; hidden on `demo1`–`demo3`). Features live `@username` autocomplete, 1-tap **Auto-Match**, manual override for duplicate names, and saved `host_player_links` auto-linking on new tournaments (`POST /api/tournaments`).
  - Added minimalist 3-tab mobile **Player Dashboard** (`PlayerShell`):
    - `/player` (**History**): summary strip, linked tournament cards, and **Remove/Reject Match** modal (`POST /api/player/unlink-match`); hosts can re-link anytime.
    - `/player/stats` (**Stats**): compact KPI overview + collapsed-by-default accordions (5-Session Form Trend, Best Partners, Toughest Rivals, Formats Played, Favorite Venues).
    - `/player/profile` (**Profile**): **Public/Private toggle**, **Copy Share Link**, and collapsed-by-default accordions for *Profile Settings* (Avatar upload max 2 MB, Name, Gender, DOB, Phone, Bio) and *Preferences & Account*.
  - Added shareable **Public / Private Profile** (`/p/[username]`) backed by `GET /api/players/[username]` (strictly hides `email`, `phone`, and `date_of_birth`).
- **Community Player Platform — Phase 1 (`src/lib/password.ts`, `src/lib/db.ts`, `src/lib/accounts.ts`, `src/lib/serverAuth.ts`, `src/app/api/auth/*`, `src/components/LandingPage.tsx`, `src/app/login/page.tsx`, `src/app/register/page.tsx`, `src/app/terms/page.tsx`, `src/app/player/page.tsx`):**
  - Added Neon Postgres `users` and `host_player_links` tables idempotently inside `ensureSchema()`.
  - Implemented `scrypt` salted password hashing + HMAC-SHA256 signed `httpOnly` session cookie (`mcpadel_session`).
  - Added `POST /api/auth/register` (validates Name, Email, Username, Password, Repeat Password, disables Host role, requires ToS), `GET /api/auth/check-username` (live username availability check + reserved words), and updated `/api/auth` to authenticate built-in accounts (`admin`, `zhorif`, `demo1`–`demo3`) AND DB `player` accounts via username or email.
  - Built responsive Desktop + Mobile `LandingPage` at `/` for logged-out visitors, standalone `/login`, `/register` (with inline ToS modal + Host *Coming Soon*), `/terms`, and Phase 1 `/player` home. Preserved 100% of existing Host/Admin `/` workflows.
  - Added optional `linkedUsername` and `linkedUserId` to `Participant` in `src/types/tournament.ts`.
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
- Deploy Phase 3 to Vercel production (`npx vercel --prod --yes`).
- Configure Mailtrap Sending Domain (`mcpadel.my.id` DNS SPF/DKIM/DMARC) and add optional env vars to Vercel to activate outbound emails: `AUTH_SECRET`, `MAILTRAP_API_TOKEN`, `MAIL_FROM`, `CRON_SECRET`.

## Environment Notes
- Required `.env.local` keys (do not commit `.env*`; never store values here):
  - `DATABASE_URL` (Neon Postgres)
  - `BLOB_READ_WRITE_TOKEN` (Vercel Blob)
- On a new Windows or macOS machine:
  1. `git pull`
  2. `npm install`
  3. Pull env vars via `npx vercel env pull .env.local` (or copy `.env.local` securely)
  4. `npm run dev`

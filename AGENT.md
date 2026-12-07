# AGENT.md

Guidance for AI coding agents working on **MC Padel** (Next.js 15, React 19, Tailwind v4, Neon Postgres, Vercel Blob).

## Commands

- `npm run dev` – dev server
- `npm run build` – **must exit 0 before any deploy/commit claiming completion** (type-checks + lint)
- `npx vercel --prod --yes` – deploy to production (https://mcpadel.vercel.app, alias https://mcpadel.my.id)

## Hard rules

1. **Strict EN/ID parity.** Every user-facing string (labels, buttons, `aria-label`, placeholders, canvas text) must have both English and Indonesian via `isId = settings.language === 'id'`. No Indonesian text in `en` mode and vice versa.
2. **Mobile-first (390px viewport).** Touch-friendly controls, no horizontal overflow. The app is used in phone browsers and iOS Add-to-Home-Screen PWA.
3. **iOS PWA Viewport.** Never add `viewportFit: 'cover'` in `src/app/layout.tsx` while `appleWebApp.statusBarStyle: 'black-translucent'` is active — it extends the header underneath the iPhone status bar/Dynamic Island in standalone PWA mode.
4. **Rules of Hooks.** In `src/app/tournament/[id]/page.tsx`, ALL hooks (`useState`, `useMemo`, `useEffect`, etc.) must stay **above** the first early `return` (`if (!hydrated ...)`), otherwise page refresh triggers React Error #310.
5. **Dropdowns:** always use `src/components/SelectField.tsx`, never raw `<select>`.
6. **Destructive actions need a confirmation modal** (delete photo, delete participant, reshuffle, etc.).
7. **Instagram handle:** always `@mcpadelbandung` (https://www.instagram.com/mcpadelbandung).
8. **Never commit secrets.** `.env*` is git-ignored; use `DATABASE_URL` and `BLOB_READ_WRITE_TOKEN` from env only.
9. **Reclub import** imports player names only; never touch the tournament name.
10. **Share image templates** must stay transparent by default (`clearRect`), have no footer text, and include the MC Padel logo.

## Architecture notes

- `src/lib/matchmaker.ts` – all pairing/scheduling logic (Americano, Mexicano family, KOTH, Knockout, Group+Knockout, `reshuffleRoundSmart`). Changes here need careful testing for repeat partners/opponents, byes and multi-court cases.
- Leaderboard logic mirrors PDLUP (`pdlup.com`): `+M = floor(globalAvgPerGame * missedDiff)`; "By Wins" sort: wins → win rate → diff → total points → H2H → name. `computeLeaderboard` keeps **all** participants (including `left` and `inactive`) and attaches `joinedAtRound`/`leftAtRound` so `Join R#`, `Left R#`, and `Not Arrived` badges render on both Host and Live views. Do not alter without verifying against a PDLUP reference tournament.
- `src/lib/db.ts` – Neon access (`tournaments`, `deleted_tournaments` tombstones, `site_visits`). Match scores save atomically via `PATCH /api/tournaments/[id]/match`. `GET /api/tournaments/[id]` must keep `dynamic = 'force-dynamic'` and `Cache-Control: no-store, max-age=0`.
- `src/context/AppContext.tsx` – global state, `tournamentsRef.current` for synchronous `PUT` (`keepalive: true`, `cache: 'no-store'`), server tombstone sync for cross-device deletes, and `refreshTournaments()` for Pull-to-Refresh.
- `src/components/PullToRefresh.tsx` & `src/components/AppShell.tsx` – iOS PWA Pull-to-Refresh dispatching `mcpadel:refresh` + `refreshTournaments()` + `router.refresh()`. Bottom nav bars use `pb-[env(safe-area-inset-bottom)]` and vertical `flex-col` icon-above-label tabs.
- `src/components/ManageParticipantsModal.tsx` – 2-button `Active / Inactive` attendance flow (with `Not Arrived` / `Left Early` and `Catch Up Games` / `Late Normal Rotation` sub-options), dedicated Rename Participant popup modal (`text-base` input + clear `X`), and delete confirmation.
- Host tournament view (`src/app/tournament/[id]/page.tsx`) – 3 bottom tabs (`Rounds`, `Leaderboard`, `Documentation`); summary metadata card and finished/locked banner appear on `Rounds` tab only; `TiebreakingRule` is edited in `Edit Tournament` modal (not cluttered onto the Leaderboard header).
- Live page (`/live/[id]`) – polls every 6s and immediately on switching to `Documentation`; tabs: `Rounds`, `Leaderboard`, `Documentation` (community CTA only on `Documentation`).
- Photos – **uncompressed** original-quality client uploads directly to Vercel Blob via `@vercel/blob/client` (`src/app/api/upload/client/route.ts`, max 25 MB) with real-time `onUploadProgress` bar animation; `PhotoLightboxModal.tsx` preserves original file extensions on download. `src/app/api/upload/route.ts` also supports `DELETE` cleanup.
- Analytics & Storage – `VisitTracker.tsx` + `src/app/api/visit/route.ts` feed accordion visitor stats on `/profile/stats`; `src/app/api/storage-stats/route.ts` queries Vercel Blob `list()` + Neon `pg_database_size` for `/profile`.
- `src/lib/exports.ts` – PDF/Excel export and canvas leaderboard image rendering (`renderLeaderboardCanvas`, `IMAGE_ASPECT_RATIOS`, `LEADERBOARD_IMAGE_TEMPLATES`).

## Workflow expectations

- Make focused edits; keep existing style (Tailwind with CSS variables like `var(--primary)`).
- After changes: `npm run build`, deploy if requested, then verify key routes return 200 (`/`, `/create-tournament`, `/tournament/<id>`, `/live/<id>`).
- Reply to the user concisely (user speaks Indonesian).

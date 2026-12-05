# AGENT.md

Guidance for AI coding agents working on **MC Padel** (Next.js 15, React 19, Tailwind v4, Neon Postgres, Vercel Blob).

## Commands

- `npm run dev` – dev server
- `npm run build` – **must exit 0 before any deploy/commit claiming completion** (type-checks + lint)
- `npx vercel --prod --yes` – deploy to production (https://mcpadel.vercel.app, alias https://mcpadel.my.id)

## Hard rules

1. **Strict EN/ID parity.** Every user-facing string (labels, buttons, `aria-label`, placeholders, canvas text) must have both English and Indonesian via `isId = settings.language === 'id'`. No Indonesian text in `en` mode and vice versa.
2. **Mobile-first (390px viewport).** Touch-friendly controls, no horizontal overflow. The app is used in phone browsers.
3. **Dropdowns:** always use `src/components/SelectField.tsx`, never raw `<select>`.
4. **Destructive actions need a confirmation modal** (delete photo, reshuffle, etc.).
5. **Instagram handle:** always `@mcpadelbandung` (https://www.instagram.com/mcpadelbandung).
6. **Never commit secrets.** `.env*` is git-ignored; use `DATABASE_URL` and `BLOB_READ_WRITE_TOKEN` from env only.
7. **Reclub import** imports player names only; never touch the tournament name.
8. **Share image templates** must stay transparent by default (`clearRect`), have no footer text, and include the MC Padel logo.

## Architecture notes

- `src/lib/matchmaker.ts` – all pairing/scheduling logic (Americano, Mexicano family, KOTH, Knockout, Group+Knockout, `reshuffleRoundSmart`). Changes here need careful testing for repeat partners/opponents, byes and multi-court cases.
- Leaderboard logic mirrors PDLUP (`pdlup.com`): `+M = floor(globalAvgPerGame * missedDiff)`; "By Wins" sort: wins → win rate → diff → total points → H2H → name. Do not alter without verifying against a PDLUP reference tournament.
- `src/lib/db.ts` – Neon access; match scores saved atomically through `PATCH /api/tournaments/[id]/match` (avoid overwriting the whole tournament for single score edits).
- `src/context/AppContext.tsx` – global state, `replaceTournamentLocal`, settings.
- `src/lib/exports.ts` – PDF/Excel export and canvas leaderboard image rendering (`renderLeaderboardCanvas`, `IMAGE_ASPECT_RATIOS`, `LEADERBOARD_IMAGE_TEMPLATES`).
- Live page `/live/[id]` polls every 6s; tabs: Rounds, Leaderboard, Documentation (community CTA only on Documentation).
- Photos: `src/app/api/upload/route.ts` → Vercel Blob (compressed client-side).

## Workflow expectations

- Make focused edits; keep existing style (Tailwind with CSS variables like `var(--primary)`).
- After changes: `npm run build`, then verify key routes return 200 (`/`, `/create-tournament`, `/tournament/<id>`, `/live/<id>`).
- Reply to the user concisely (user speaks Indonesian).

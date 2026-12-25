import { neon } from '@neondatabase/serverless';
import { advanceKnockoutWinners } from '@/lib/matchmaker';
import { Match, Tournament } from '@/types/tournament';

function getDatabaseUrl(): string | undefined {
  return (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.NEON_DATABASE_URL
  );
}

export function isDbConfigured(): boolean {
  return Boolean(getDatabaseUrl());
}

const globalForCache = globalThis as unknown as {
  __mcpadelShortCache?: Map<string, Tournament>;
};

function getWarmCache(): Map<string, Tournament> {
  if (!globalForCache.__mcpadelShortCache) {
    globalForCache.__mcpadelShortCache = new Map<string, Tournament>();
  }
  return globalForCache.__mcpadelShortCache;
}

/** Store a tournament snapshot in warm server memory when Postgres is not configured. */
export function setWarmCacheTournament(tournament: Tournament): void {
  getWarmCache().set(tournament.id, tournament);
}

/** Retrieve a tournament snapshot from warm server memory. */
export function getWarmCacheTournament(id: string): Tournament | null {
  return getWarmCache().get(id) || null;
}

/** List all tournament snapshots stored in warm server memory. */
export function listWarmCacheTournaments(): Tournament[] {
  return Array.from(getWarmCache().values());
}

/** Remove a tournament snapshot from warm server memory. */
export function deleteWarmCacheTournament(id: string): void {
  getWarmCache().delete(id);
}

function getSql() {
  const url = getDatabaseUrl();
  if (!url) {
    throw new Error('DATABASE_URL is not configured');
  }
  return neon(url);
}

let schemaReady = false;

export async function ensureSchema(): Promise<void> {
  if (schemaReady) return;
  const sql = getSql();
  await sql`
    CREATE TABLE IF NOT EXISTS tournaments (
      id TEXT PRIMARY KEY,
      data JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS deleted_tournaments (
      id TEXT PRIMARY KEY,
      deleted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS site_visits (
      id BIGSERIAL PRIMARY KEY,
      visitor_id TEXT NOT NULL,
      path TEXT NOT NULL,
      device TEXT NOT NULL DEFAULT 'desktop',
      is_new BOOLEAN NOT NULL DEFAULT FALSE,
      ts TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS site_visits_ts_idx ON site_visits (ts)`;
  await sql`
    CREATE TABLE IF NOT EXISTS player_aliases (
      alias TEXT PRIMARY KEY,
      canonical TEXT NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS account_player_aliases (
      owner_id TEXT NOT NULL,
      alias TEXT NOT NULL,
      canonical TEXT NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (owner_id, alias)
    )
  `;
  await sql`
    INSERT INTO account_player_aliases (owner_id, alias, canonical, updated_at)
    SELECT 'zhorif', alias, canonical, updated_at FROM player_aliases
    ON CONFLICT (owner_id, alias) DO NOTHING
  `;
  schemaReady = true;
}

export function getSqlClient() {
  return getSql();
}

/** IDs of tournaments deleted on the server (tombstones) so stale devices cannot resurrect them. */
export async function dbListDeletedIds(): Promise<string[]> {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`SELECT id FROM deleted_tournaments`;
  return rows.map((r) => r.id as string);
}

export async function dbIsDeleted(id: string): Promise<boolean> {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`SELECT 1 FROM deleted_tournaments WHERE id = ${id} LIMIT 1`;
  return rows.length > 0;
}

export async function dbListTournaments(): Promise<Tournament[]> {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT data FROM tournaments
    ORDER BY updated_at DESC
  `;
  return rows.map((r) => r.data as Tournament);
}

export async function dbListTournamentsByOwner(ownerId?: string): Promise<Tournament[]> {
  await ensureSchema();
  const sql = getSql();
  if (!ownerId || ownerId === 'all') {
    const rows = await sql`
      SELECT data FROM tournaments
      ORDER BY updated_at DESC
    `;
    return rows.map((r) => r.data as Tournament);
  }
  const normalized = ownerId.trim().toLowerCase();
  if (normalized === 'zhorif') {
    const rows = await sql`
      SELECT data FROM tournaments
      WHERE COALESCE(NULLIF(LOWER(data->>'ownerId'), ''), 'zhorif') = 'zhorif'
      ORDER BY updated_at DESC
    `;
    return rows.map((r) => r.data as Tournament);
  }
  const rows = await sql`
    SELECT data FROM tournaments
    WHERE LOWER(COALESCE(data->>'ownerId', '')) = ${normalized}
    ORDER BY updated_at DESC
  `;
  return rows.map((r) => r.data as Tournament);
}

export async function dbGetTournament(id: string): Promise<Tournament | null> {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT data FROM tournaments
    WHERE id = ${id}
    LIMIT 1
  `;
  if (rows.length === 0) return null;
  return rows[0].data as Tournament;
}

export type UpsertTournamentResult =
  | { status: 'saved' }
  | { status: 'deleted' }
  | { status: 'conflict'; serverTournament: Tournament };

/**
 * Upserts a tournament into Neon Postgres.
 * Rejects writes for deleted (tombstoned) IDs and enforces optimistic locking when expectedUpdatedAt is supplied.
 */
export async function dbUpsertTournament(
  tournament: Tournament,
  expectedUpdatedAt?: string
): Promise<UpsertTournamentResult> {
  await ensureSchema();
  const sql = getSql();
  if (await dbIsDeleted(tournament.id)) return { status: 'deleted' };

  if (expectedUpdatedAt) {
    const existing = await dbGetTournament(tournament.id);
    if (existing?.updatedAt) {
      const serverMs = Date.parse(existing.updatedAt);
      const expectedMs = Date.parse(expectedUpdatedAt);
      if (!Number.isNaN(serverMs) && !Number.isNaN(expectedMs) && serverMs > expectedMs) {
        return { status: 'conflict', serverTournament: existing };
      }
    }
  }

  const payload = JSON.stringify(tournament);
  await sql`
    INSERT INTO tournaments (id, data, updated_at)
    VALUES (${tournament.id}, ${payload}::jsonb, NOW())
    ON CONFLICT (id)
    DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()
  `;
  return { status: 'saved' };
}

export async function dbDeleteTournament(id: string): Promise<void> {
  await ensureSchema();
  const sql = getSql();
  await sql`DELETE FROM tournaments WHERE id = ${id}`;
  await sql`INSERT INTO deleted_tournaments (id) VALUES (${id}) ON CONFLICT (id) DO NOTHING`;
}

export interface LogItem {
  id: string;
  timestamp: string;
  message: string;
}

export type PatchMatchResult =
  | { status: 'ok'; tournament: Tournament }
  | { status: 'not_found' }
  | { status: 'locked' };

/** Fallback per-match atomic update in warm server memory when Postgres is not configured. */
export function patchWarmCacheTournamentMatch(
  id: string,
  roundNumber: number,
  updatedMatch: Match,
  logEntry?: LogItem
): PatchMatchResult {
  const existing = getWarmCacheTournament(id);
  if (!existing) return { status: 'not_found' };
  if (existing.status === 'finished') return { status: 'locked' };

  let nextRounds = existing.rounds.map((r) =>
    r.number === roundNumber
      ? {
          ...r,
          matches: r.matches.map((m) => (m.id === updatedMatch.id ? updatedMatch : m)),
        }
      : r
  );
  if (existing.format === 'knockout' || existing.format === 'group_stage') {
    nextRounds = advanceKnockoutWinners(nextRounds);
  }
  const updated: Tournament = {
    ...existing,
    rounds: nextRounds,
    updatedAt: new Date().toISOString(),
    logs: logEntry ? [logEntry, ...existing.logs] : existing.logs,
  };
  setWarmCacheTournament(updated);
  return { status: 'ok', tournament: updated };
}

/** Atomically update a single match score inside PostgreSQL JSONB so concurrent court updates never overwrite each other. */
export async function dbPatchTournamentMatch(
  id: string,
  roundNumber: number,
  updatedMatch: Match,
  logEntry?: LogItem
): Promise<PatchMatchResult> {
  await ensureSchema();
  const sql = getSql();
  const matchJson = JSON.stringify(updatedMatch);
  const now = new Date().toISOString();
  const logArrayJson = JSON.stringify(logEntry ? [logEntry] : []);
  const hasLog = Boolean(logEntry);

  const rows = await sql`
    UPDATE tournaments
    SET data = jsonb_set(
      jsonb_set(
        jsonb_set(
          data,
          '{rounds}',
          (
            SELECT jsonb_agg(
              CASE
                WHEN (r->>'number')::int = ${roundNumber} THEN
                  jsonb_set(
                    r,
                    '{matches}',
                    (
                      SELECT jsonb_agg(
                        CASE WHEN m->>'id' = ${updatedMatch.id} THEN ${matchJson}::jsonb ELSE m END
                      )
                      FROM jsonb_array_elements(r->'matches') m
                    )
                  )
                ELSE r
              END
            )
            FROM jsonb_array_elements(data->'rounds') r
          )
        ),
        '{updatedAt}',
        to_jsonb(${now}::text)
      ),
      '{logs}',
      CASE
        WHEN ${hasLog} THEN (${logArrayJson}::jsonb || COALESCE(data->'logs', '[]'::jsonb))
        ELSE COALESCE(data->'logs', '[]'::jsonb)
      END
    ),
    updated_at = NOW()
    WHERE id = ${id} AND COALESCE(data->>'status', 'active') <> 'finished'
    RETURNING data
  `;

  if (rows.length === 0) {
    const existing = await dbGetTournament(id);
    if (!existing) return { status: 'not_found' };
    return { status: 'locked' };
  }

  let updated = rows[0].data as Tournament;
  if (updated.format === 'knockout' || updated.format === 'group_stage') {
    const advancedRounds = advanceKnockoutWinners(updated.rounds);
    updated = { ...updated, rounds: advancedRounds };
    await dbUpsertTournament(updated);
  }
  return { status: 'ok', tournament: updated };
}

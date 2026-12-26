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
  await sql`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'player',
      avatar_url TEXT,
      gender TEXT,
      date_of_birth TEXT,
      phone TEXT,
      bio TEXT,
      is_public BOOLEAN NOT NULL DEFAULT TRUE,
      tos_accepted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      email_verified_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_idx ON users (LOWER(email))`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS users_username_lower_idx ON users (LOWER(username))`;
  await sql`
    CREATE TABLE IF NOT EXISTS host_player_links (
      owner_id TEXT NOT NULL,
      normalized_name TEXT NOT NULL,
      linked_username TEXT NOT NULL,
      linked_user_id TEXT NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (owner_id, normalized_name)
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      link_url TEXT,
      sender_username TEXT,
      is_read BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS notifications_user_idx
    ON notifications (user_id, is_read, created_at DESC)
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL,
      used_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  schemaReady = true;
}

export interface DbUser {
  id: string;
  name: string;
  email: string;
  username: string;
  password_hash: string;
  role: string;
  avatar_url: string | null;
  gender: string | null;
  date_of_birth: string | null;
  phone: string | null;
  bio: string | null;
  is_public: boolean;
  tos_accepted_at: string;
  email_verified_at: string | null;
  created_at: string;
  updated_at: string;
}

export async function dbIsUsernameTaken(username: string): Promise<boolean> {
  await ensureSchema();
  const sql = getSql();
  const normalized = username.trim().toLowerCase();
  const rows = await sql`
    SELECT 1 FROM users WHERE LOWER(username) = ${normalized} LIMIT 1
  `;
  return rows.length > 0;
}

export async function dbIsEmailTaken(email: string): Promise<boolean> {
  await ensureSchema();
  const sql = getSql();
  const normalized = email.trim().toLowerCase();
  const rows = await sql`
    SELECT 1 FROM users WHERE LOWER(email) = ${normalized} LIMIT 1
  `;
  return rows.length > 0;
}

export async function dbCreateUser(input: {
  id: string;
  name: string;
  email: string;
  username: string;
  passwordHash: string;
  role?: 'player';
}): Promise<DbUser> {
  await ensureSchema();
  const sql = getSql();
  const email = input.email.trim().toLowerCase();
  const username = input.username.trim().toLowerCase();
  const name = input.name.trim();
  const role = input.role || 'player';
  const rows = await sql`
    INSERT INTO users (id, name, email, username, password_hash, role, tos_accepted_at)
    VALUES (${input.id}, ${name}, ${email}, ${username}, ${input.passwordHash}, ${role}, NOW())
    RETURNING *
  `;
  return rows[0] as DbUser;
}

export async function dbFindUserByLogin(login: string): Promise<DbUser | null> {
  await ensureSchema();
  const sql = getSql();
  const key = login.trim().toLowerCase();
  const rows = await sql`
    SELECT * FROM users
    WHERE LOWER(username) = ${key} OR LOWER(email) = ${key}
    LIMIT 1
  `;
  return rows.length > 0 ? (rows[0] as DbUser) : null;
}

export async function dbFindUserById(id: string): Promise<DbUser | null> {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT * FROM users WHERE id = ${id} LIMIT 1
  `;
  return rows.length > 0 ? (rows[0] as DbUser) : null;
}

export async function dbFindUserByUsername(username: string): Promise<DbUser | null> {
  await ensureSchema();
  const sql = getSql();
  const key = username.trim().toLowerCase();
  const rows = await sql`
    SELECT * FROM users WHERE LOWER(username) = ${key} LIMIT 1
  `;
  return rows.length > 0 ? (rows[0] as DbUser) : null;
}

export async function dbListRegisteredPlayers(query = '', limit = 8): Promise<
  Array<{ id: string; username: string; name: string; avatar_url: string | null }>
> {
  await ensureSchema();
  const sql = getSql();
  const q = query.trim().toLowerCase();
  if (!q) {
    const rows = await sql`
      SELECT id, username, name, avatar_url FROM users
      WHERE role = 'player'
      ORDER BY created_at DESC
      LIMIT ${limit}
    `;
    return rows as Array<{ id: string; username: string; name: string; avatar_url: string | null }>;
  }
  const pattern = `%${q}%`;
  const rows = await sql`
    SELECT id, username, name, avatar_url FROM users
    WHERE role = 'player'
      AND (LOWER(username) LIKE ${pattern} OR LOWER(name) LIKE ${pattern})
    ORDER BY
      CASE WHEN LOWER(username) LIKE ${`${q}%`} THEN 0 ELSE 1 END,
      name ASC
    LIMIT ${limit}
  `;
  return rows as Array<{ id: string; username: string; name: string; avatar_url: string | null }>;
}

export async function dbUpdateUserProfile(
  userId: string,
  patch: {
    name?: string;
    avatarUrl?: string | null;
    gender?: string | null;
    dateOfBirth?: string | null;
    phone?: string | null;
    bio?: string | null;
    isPublic?: boolean;
  }
): Promise<DbUser | null> {
  await ensureSchema();
  const sql = getSql();
  const existing = await dbFindUserById(userId);
  if (!existing) return null;

  const nextName = patch.name !== undefined ? patch.name.trim() : existing.name;
  const nextAvatar = patch.avatarUrl !== undefined ? patch.avatarUrl : existing.avatar_url;
  const nextGender = patch.gender !== undefined ? patch.gender : existing.gender;
  const nextDob = patch.dateOfBirth !== undefined ? patch.dateOfBirth : existing.date_of_birth;
  const nextPhone = patch.phone !== undefined ? patch.phone : existing.phone;
  const nextBio = patch.bio !== undefined ? patch.bio : existing.bio;
  const nextPublic = patch.isPublic !== undefined ? patch.isPublic : existing.is_public;

  const rows = await sql`
    UPDATE users
    SET
      name = ${nextName},
      avatar_url = ${nextAvatar},
      gender = ${nextGender},
      date_of_birth = ${nextDob},
      phone = ${nextPhone},
      bio = ${nextBio},
      is_public = ${nextPublic},
      updated_at = NOW()
    WHERE id = ${userId}
    RETURNING *
  `;
  return rows.length > 0 ? (rows[0] as DbUser) : null;
}

export interface HostPlayerLinkEntry {
  linkedUsername: string;
  linkedUserId: string;
}

export async function dbListHostPlayerLinks(
  ownerId: string
): Promise<Record<string, HostPlayerLinkEntry>> {
  await ensureSchema();
  const sql = getSql();
  const key = ownerId.trim().toLowerCase();
  const rows = await sql`
    SELECT normalized_name, linked_username, linked_user_id
    FROM host_player_links
    WHERE owner_id = ${key}
  `;
  const map: Record<string, HostPlayerLinkEntry> = {};
  for (const r of rows) {
    const nameKey = String(r.normalized_name || '').trim().toLowerCase();
    const u = String(r.linked_username || '').trim().toLowerCase();
    const id = String(r.linked_user_id || '').trim();
    if (nameKey && u && id) {
      map[nameKey] = { linkedUsername: u, linkedUserId: id };
    }
  }
  return map;
}

export async function dbUpsertHostPlayerLinks(
  ownerId: string,
  links: Array<{ normalizedName: string; linkedUsername: string; linkedUserId: string }>
): Promise<void> {
  if (links.length === 0) return;
  await ensureSchema();
  const sql = getSql();
  const key = ownerId.trim().toLowerCase();
  for (const item of links) {
    const nameKey = item.normalizedName.trim().toLowerCase();
    const u = item.linkedUsername.trim().toLowerCase();
    const id = item.linkedUserId.trim();
    if (!nameKey || !u || !id) continue;
    await sql`
      INSERT INTO host_player_links (owner_id, normalized_name, linked_username, linked_user_id, updated_at)
      VALUES (${key}, ${nameKey}, ${u}, ${id}, NOW())
      ON CONFLICT (owner_id, normalized_name) DO UPDATE SET
        linked_username = EXCLUDED.linked_username,
        linked_user_id = EXCLUDED.linked_user_id,
        updated_at = NOW()
    `;
  }
}

export async function dbListTournamentsLinkedToPlayer(
  userId: string,
  username: string
): Promise<Tournament[]> {
  await ensureSchema();
  const sql = getSql();
  const uLower = username.trim().toLowerCase();
  const rows = await sql`
    SELECT data FROM tournaments
    WHERE EXISTS (
      SELECT 1 FROM jsonb_array_elements(COALESCE(data->'participants', '[]'::jsonb)) p
      WHERE (p->>'linkedUserId' = ${userId})
         OR (LOWER(COALESCE(p->>'linkedUsername', '')) = ${uLower})
    )
    ORDER BY COALESCE(data->>'date', updated_at::text) DESC
  `;
  return rows.map((r) => r.data as Tournament);
}

export interface DbNotification {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string;
  link_url: string | null;
  sender_username: string | null;
  is_read: boolean;
  created_at: string;
}

export async function dbCreateNotifications(
  items: Array<{
    id: string;
    userId: string;
    type: 'match_linked' | 'announcement' | 'system';
    title: string;
    body: string;
    linkUrl?: string | null;
    senderUsername?: string | null;
  }>
): Promise<void> {
  if (items.length === 0) return;
  await ensureSchema();
  const sql = getSql();
  for (const n of items) {
    await sql`
      INSERT INTO notifications (id, user_id, type, title, body, link_url, sender_username)
      VALUES (
        ${n.id},
        ${n.userId},
        ${n.type},
        ${n.title},
        ${n.body},
        ${n.linkUrl || null},
        ${n.senderUsername || null}
      )
    `;
  }
}

export async function dbListUserNotifications(
  userId: string,
  limit = 30
): Promise<{ notifications: DbNotification[]; unreadCount: number }> {
  await ensureSchema();
  const sql = getSql();
  const [rows, countRows] = await Promise.all([
    sql`
      SELECT * FROM notifications
      WHERE user_id = ${userId}
      ORDER BY created_at DESC
      LIMIT ${limit}
    `,
    sql`
      SELECT COUNT(*)::int AS cnt FROM notifications
      WHERE user_id = ${userId} AND is_read = FALSE
    `,
  ]);
  return {
    notifications: rows as DbNotification[],
    unreadCount: Number(countRows[0]?.cnt || 0),
  };
}

export async function dbMarkNotificationRead(userId: string, id: string): Promise<void> {
  await ensureSchema();
  const sql = getSql();
  await sql`
    UPDATE notifications SET is_read = TRUE
    WHERE user_id = ${userId} AND id = ${id}
  `;
}

export async function dbMarkAllNotificationsRead(userId: string): Promise<void> {
  await ensureSchema();
  const sql = getSql();
  await sql`
    UPDATE notifications SET is_read = TRUE
    WHERE user_id = ${userId} AND is_read = FALSE
  `;
}

export async function dbListAllPlayers(): Promise<
  Array<{
    id: string;
    name: string;
    username: string;
    email: string;
    avatar_url: string | null;
    is_public: boolean;
    gender: string | null;
    date_of_birth: string | null;
    phone: string | null;
    bio: string | null;
    created_at: string;
  }>
> {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT id, name, username, email, avatar_url, is_public, gender, date_of_birth, phone, bio, created_at
    FROM users
    WHERE role = 'player'
    ORDER BY created_at DESC
  `;
  return rows as Array<{
    id: string;
    name: string;
    username: string;
    email: string;
    avatar_url: string | null;
    is_public: boolean;
    gender: string | null;
    date_of_birth: string | null;
    phone: string | null;
    bio: string | null;
    created_at: string;
  }>;
}

export async function dbCreatePasswordResetToken(
  userId: string,
  tokenHash: string,
  expiresAtIso: string
): Promise<void> {
  await ensureSchema();
  const sql = getSql();
  await sql`
    INSERT INTO password_reset_tokens (token_hash, user_id, expires_at)
    VALUES (${tokenHash}, ${userId}, ${expiresAtIso}::timestamptz)
  `;
}

export async function dbConsumePasswordResetToken(tokenHash: string): Promise<string | null> {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    UPDATE password_reset_tokens
    SET used_at = NOW()
    WHERE token_hash = ${tokenHash}
      AND used_at IS NULL
      AND expires_at > NOW()
    RETURNING user_id
  `;
  return rows.length > 0 ? String(rows[0].user_id) : null;
}

export async function dbUpdateUserPassword(userId: string, passwordHash: string): Promise<void> {
  await ensureSchema();
  const sql = getSql();
  await sql`
    UPDATE users SET password_hash = ${passwordHash}, updated_at = NOW()
    WHERE id = ${userId}
  `;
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

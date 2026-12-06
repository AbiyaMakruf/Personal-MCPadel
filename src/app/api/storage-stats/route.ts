import { NextResponse } from 'next/server';
import { list } from '@vercel/blob';
import { ensureSchema, getSqlClient, isDbConfigured } from '@/lib/db';

const BLOB_LIMIT_BYTES = 1024 * 1024 * 1024; // 1 GB (Vercel Blob Hobby quota)
const DB_LIMIT_BYTES = 512 * 1024 * 1024; // 512 MB (Neon Free tier quota)

export async function GET() {
  const blobConfigured = Boolean(process.env.BLOB_READ_WRITE_TOKEN);
  const dbConfigured = isDbConfigured();

  let blobUsedBytes = 0;
  let blobFileCount = 0;
  let blobError: string | undefined;

  if (blobConfigured) {
    try {
      let cursor: string | undefined;
      for (let page = 0; page < 20; page++) {
        const res = await list({ cursor, limit: 1000 });
        for (const item of res.blobs) {
          blobUsedBytes += item.size;
          blobFileCount++;
        }
        if (!res.hasMore || !res.cursor) break;
        cursor = res.cursor;
      }
    } catch (err) {
      console.error('Storage stats blob error:', err);
      blobError = 'Failed to read Blob usage';
    }
  }

  let dbUsedBytes = 0;
  let dbTournamentCount = 0;
  let dbError: string | undefined;

  if (dbConfigured) {
    try {
      await ensureSchema();
      const sql = getSqlClient();
      const [tCountRow] = await sql`SELECT COUNT(*)::int AS cnt FROM tournaments`;
      dbTournamentCount = Number(tCountRow?.cnt || 0);

      try {
        const [sizeRow] = await sql`SELECT pg_database_size(current_database())::bigint AS bytes`;
        dbUsedBytes = Number(sizeRow?.bytes || 0);
      } catch {
        const [relRow] = await sql`
          SELECT (
            COALESCE(pg_total_relation_size('tournaments'), 0) +
            COALESCE(pg_total_relation_size('deleted_tournaments'), 0) +
            COALESCE(pg_total_relation_size('site_visits'), 0)
          )::bigint AS bytes
        `;
        dbUsedBytes = Number(relRow?.bytes || 0);
      }
    } catch (err) {
      console.error('Storage stats db error:', err);
      dbError = 'Failed to read database usage';
    }
  }

  return NextResponse.json(
    {
      blob: {
        configured: blobConfigured,
        usedBytes: blobUsedBytes,
        limitBytes: BLOB_LIMIT_BYTES,
        fileCount: blobFileCount,
        ...(blobError ? { error: blobError } : {}),
      },
      database: {
        configured: dbConfigured,
        usedBytes: dbUsedBytes,
        limitBytes: DB_LIMIT_BYTES,
        tournamentCount: dbTournamentCount,
        ...(dbError ? { error: dbError } : {}),
      },
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

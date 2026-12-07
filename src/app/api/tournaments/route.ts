import { NextRequest, NextResponse } from 'next/server';
import {
  dbListDeletedIds,
  dbListTournaments,
  dbUpsertTournament,
  isDbConfigured,
  listWarmCacheTournaments,
  setWarmCacheTournament,
} from '@/lib/db';
import { Tournament } from '@/types/tournament';

export async function GET() {
  if (!isDbConfigured()) {
    return NextResponse.json({
      configured: false,
      tournaments: listWarmCacheTournaments(),
    });
  }
  try {
    const [tournaments, deletedIds] = await Promise.all([
      dbListTournaments(),
      dbListDeletedIds(),
    ]);
    return NextResponse.json(
      { configured: true, tournaments, deletedIds },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('GET /api/tournaments error:', err);
    return NextResponse.json(
      { configured: true, error: 'Failed to load tournaments from Neon' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  let body: { tournament?: Tournament } | null = null;
  try {
    body = (await req.json()) as { tournament?: Tournament };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }
  if (!body?.tournament?.id) {
    return NextResponse.json({ error: 'Invalid tournament payload' }, { status: 400 });
  }

  if (!isDbConfigured()) {
    setWarmCacheTournament(body.tournament);
    return NextResponse.json({ configured: false, saved: true, fallback: 'memory' });
  }
  try {
    const result = await dbUpsertTournament(body.tournament);
    if (result.status === 'deleted') {
      return NextResponse.json({ configured: true, saved: false, deleted: true });
    }
    return NextResponse.json({ configured: true, saved: true });
  } catch (err) {
    console.error('POST /api/tournaments error:', err);
    return NextResponse.json(
      { configured: true, error: 'Failed to save tournament to Neon' },
      { status: 500 }
    );
  }
}

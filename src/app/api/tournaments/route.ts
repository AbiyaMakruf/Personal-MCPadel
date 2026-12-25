import { NextRequest, NextResponse } from 'next/server';
import { getTournamentOwner } from '@/lib/accounts';
import {
  dbListDeletedIds,
  dbListTournamentsByOwner,
  dbUpsertTournament,
  isDbConfigured,
  listWarmCacheTournaments,
  setWarmCacheTournament,
} from '@/lib/db';
import { getRequestAccount } from '@/lib/serverAuth';
import { Tournament } from '@/types/tournament';

export async function GET(req: NextRequest) {
  const account = getRequestAccount(req);
  const requestedOwner = req.nextUrl.searchParams.get('owner')?.trim().toLowerCase();
  const effectiveOwner = account?.canViewAllAccounts
    ? requestedOwner && requestedOwner !== 'all'
      ? requestedOwner
      : undefined
    : account?.username || 'zhorif';

  if (!isDbConfigured()) {
    const all = listWarmCacheTournaments();
    const filtered = effectiveOwner
      ? all.filter((t) => getTournamentOwner(t) === effectiveOwner)
      : all;
    return NextResponse.json({
      configured: false,
      tournaments: filtered,
    });
  }
  try {
    const [tournaments, deletedIds] = await Promise.all([
      dbListTournamentsByOwner(effectiveOwner),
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

  const account = getRequestAccount(req);
  const ownerId =
    account && !account.canViewAllAccounts
      ? account.username
      : getTournamentOwner(body.tournament);
  const tournament: Tournament = { ...body.tournament, ownerId };

  if (!isDbConfigured()) {
    setWarmCacheTournament(tournament);
    return NextResponse.json({ configured: false, saved: true, fallback: 'memory' });
  }
  try {
    const result = await dbUpsertTournament(tournament);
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

import { NextRequest, NextResponse } from 'next/server';
import {
  dbDeleteTournament,
  dbGetTournament,
  dbUpsertTournament,
  deleteWarmCacheTournament,
  getWarmCacheTournament,
  isDbConfigured,
  setWarmCacheTournament,
} from '@/lib/db';
import { Tournament } from '@/types/tournament';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isDbConfigured()) {
    const cached = getWarmCacheTournament(id);
    return NextResponse.json(
      { configured: false, tournament: cached },
      { status: cached ? 200 : 404, headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  }
  try {
    const tournament = await dbGetTournament(id);
    if (!tournament) {
      return NextResponse.json(
        { configured: true, tournament: null },
        { status: 404, headers: { 'Cache-Control': 'no-store, max-age=0' } }
      );
    }
    return NextResponse.json(
      { configured: true, tournament },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (err) {
    console.error('GET /api/tournaments/[id] error:', err);
    return NextResponse.json(
      { configured: true, error: 'Failed to fetch tournament' },
      { status: 500, headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  let body: { tournament?: Tournament } | null = null;
  try {
    body = (await req.json()) as { tournament?: Tournament };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }
  if (!body?.tournament || body.tournament.id !== id) {
    return NextResponse.json({ error: 'Invalid tournament payload' }, { status: 400 });
  }

  if (!isDbConfigured()) {
    setWarmCacheTournament(body.tournament);
    return NextResponse.json({ configured: false, saved: true, fallback: 'memory' });
  }
  try {
    const saved = await dbUpsertTournament(body.tournament);
    if (!saved) return NextResponse.json({ configured: true, saved: false, deleted: true });
    return NextResponse.json({ configured: true, saved: true });
  } catch (err) {
    console.error('PUT /api/tournaments/[id] error:', err);
    return NextResponse.json(
      { configured: true, error: 'Failed to update tournament' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isDbConfigured()) {
    deleteWarmCacheTournament(id);
    return NextResponse.json({ configured: false, deleted: true });
  }
  try {
    await dbDeleteTournament(id);
    return NextResponse.json({ configured: true, deleted: true });
  } catch (err) {
    console.error('DELETE /api/tournaments/[id] error:', err);
    return NextResponse.json(
      { configured: true, error: 'Failed to delete tournament' },
      { status: 500 }
    );
  }
}

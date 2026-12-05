import { NextRequest, NextResponse } from 'next/server';
import {
  dbPatchTournamentMatch,
  isDbConfigured,
  patchWarmCacheTournamentMatch,
} from '@/lib/db';
import { uid } from '@/lib/matchmaker';
import { Match } from '@/types/tournament';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  let body: { roundNumber?: number; match?: Match; logMessage?: string } | null = null;
  try {
    body = (await req.json()) as {
      roundNumber?: number;
      match?: Match;
      logMessage?: string;
    };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  if (
    typeof body?.roundNumber !== 'number' ||
    !body?.match ||
    typeof body.match.id !== 'string'
  ) {
    return NextResponse.json({ error: 'Invalid match patch payload' }, { status: 400 });
  }

  const logEntry = body.logMessage
    ? {
        id: uid('log'),
        timestamp: new Date().toISOString(),
        message: body.logMessage,
      }
    : undefined;

  if (!isDbConfigured()) {
    const res = patchWarmCacheTournamentMatch(id, body.roundNumber, body.match, logEntry);
    if (res.status === 'not_found') {
      return NextResponse.json({ configured: false, error: 'Tournament not found' }, { status: 404 });
    }
    if (res.status === 'locked') {
      return NextResponse.json({ configured: false, error: 'Tournament is finished' }, { status: 409 });
    }
    return NextResponse.json({ configured: false, saved: true, tournament: res.tournament });
  }

  try {
    const res = await dbPatchTournamentMatch(id, body.roundNumber, body.match, logEntry);
    if (res.status === 'not_found') {
      return NextResponse.json({ configured: true, error: 'Tournament not found' }, { status: 404 });
    }
    if (res.status === 'locked') {
      return NextResponse.json({ configured: true, error: 'Tournament is finished' }, { status: 409 });
    }
    return NextResponse.json({ configured: true, saved: true, tournament: res.tournament });
  } catch (err) {
    console.error('PATCH /api/tournaments/[id]/match error:', err);
    return NextResponse.json(
      { configured: true, error: 'Failed to update match score' },
      { status: 500 }
    );
  }
}

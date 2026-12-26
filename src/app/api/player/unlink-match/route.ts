import { NextRequest, NextResponse } from 'next/server';
import { dbGetTournament, dbUpsertTournament, isDbConfigured } from '@/lib/db';
import { getRequestAccountAsync } from '@/lib/serverAuth';

export async function POST(req: NextRequest) {
  const account = await getRequestAccountAsync(req);
  if (!account || account.role !== 'player' || !account.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!isDbConfigured()) {
    return NextResponse.json({ error: 'Database not configured' }, { status: 503 });
  }

  let body: { tournamentId?: string; participantId?: string } | null = null;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const tournamentId = String(body?.tournamentId || '').trim();
  const participantId = String(body?.participantId || '').trim();
  if (!tournamentId || !participantId) {
    return NextResponse.json({ error: 'Missing tournamentId or participantId' }, { status: 400 });
  }

  try {
    const tournament = await dbGetTournament(tournamentId);
    if (!tournament) {
      return NextResponse.json({ error: 'Tournament not found' }, { status: 404 });
    }

    const uLower = account.username.trim().toLowerCase();
    let changed = false;
    const updatedParticipants = tournament.participants.map((p) => {
      if (p.id !== participantId) return p;
      const matchesUser =
        p.linkedUserId === account.id ||
        (p.linkedUsername || '').trim().toLowerCase() === uLower;
      if (!matchesUser) return p;
      changed = true;
      const copy = { ...p };
      delete copy.linkedUsername;
      delete copy.linkedUserId;
      return copy;
    });

    if (!changed) {
      return NextResponse.json(
        { error: 'This participant is not linked to your account.' },
        { status: 403 }
      );
    }

    const updatedTournament = {
      ...tournament,
      participants: updatedParticipants,
      updatedAt: new Date().toISOString(),
    };
    await dbUpsertTournament(updatedTournament);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('POST /api/player/unlink-match error:', err);
    return NextResponse.json({ error: 'Failed to remove match link' }, { status: 500 });
  }
}

import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  dbCreateNotifications,
  dbGetTournament,
  dbListAllPlayers,
  isDbConfigured,
} from '@/lib/db';
import { getRequestAccountAsync } from '@/lib/serverAuth';

export async function POST(req: NextRequest) {
  const account = await getRequestAccountAsync(req);
  if (!account || (account.role !== 'organizer' && account.role !== 'admin')) {
    return NextResponse.json(
      { error: 'Only hosts and admins can send announcements.' },
      { status: 403 }
    );
  }
  if (!isDbConfigured()) {
    return NextResponse.json({ error: 'Database not configured' }, { status: 503 });
  }

  let body: {
    title?: string;
    body?: string;
    target?: 'all_players' | 'tournament';
    tournamentId?: string;
  } | null = null;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const title = String(body?.title || '').trim().slice(0, 120);
  const message = String(body?.body || '').trim().slice(0, 600);
  const target = body?.target === 'tournament' ? 'tournament' : 'all_players';
  const tournamentId = String(body?.tournamentId || '').trim();

  if (!title || !message) {
    return NextResponse.json(
      { error: 'Title and message are required.' },
      { status: 400 }
    );
  }

  try {
    const userIds = new Set<string>();
    let linkUrl: string | null = '/player';

    if (target === 'tournament') {
      if (!tournamentId) {
        return NextResponse.json({ error: 'Tournament ID is required.' }, { status: 400 });
      }
      const tournament = await dbGetTournament(tournamentId);
      if (!tournament) {
        return NextResponse.json({ error: 'Tournament not found.' }, { status: 404 });
      }
      linkUrl = `/live/${tournamentId}`;
      for (const p of tournament.participants) {
        if (p.linkedUserId) userIds.add(p.linkedUserId);
      }
    } else {
      const players = await dbListAllPlayers();
      for (const p of players) userIds.add(p.id);
    }

    const items = Array.from(userIds).map((userId) => ({
      id: randomUUID(),
      userId,
      type: 'announcement' as const,
      title,
      body: message,
      linkUrl,
      senderUsername: account.username,
    }));

    await dbCreateNotifications(items);
    return NextResponse.json({ ok: true, sentCount: items.length });
  } catch (err) {
    console.error('POST /api/announcements error:', err);
    return NextResponse.json({ error: 'Failed to send announcement' }, { status: 500 });
  }
}

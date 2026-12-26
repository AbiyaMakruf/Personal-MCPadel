import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { dbCreateNotifications, isDbConfigured } from '@/lib/db';
import { getRequestAccountAsync } from '@/lib/serverAuth';

export async function POST(req: NextRequest) {
  const account = await getRequestAccountAsync(req);
  if (!account || (account.role !== 'organizer' && account.role !== 'admin')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  if (!isDbConfigured()) {
    return NextResponse.json({ ok: true, sentCount: 0 });
  }
  try {
    const body = (await req.json()) as {
      tournamentId?: string;
      tournamentName?: string;
      recipients?: Array<{ userId: string; username: string }>;
    };
    const tournamentId = String(body.tournamentId || '').trim();
    const tournamentName = String(body.tournamentName || 'Tournament').trim();
    const recipients = Array.isArray(body.recipients) ? body.recipients : [];
    if (!tournamentId || recipients.length === 0) {
      return NextResponse.json({ ok: true, sentCount: 0 });
    }

    const uniqueUserIds = new Set<string>();
    const notifications = [];
    for (const r of recipients) {
      if (!r.userId || uniqueUserIds.has(r.userId)) continue;
      uniqueUserIds.add(r.userId);
      notifications.push({
        id: randomUUID(),
        userId: r.userId,
        type: 'match_linked' as const,
        title: `New Match Linked: ${tournamentName}`,
        body: `@${account.username} linked your account (@${r.username}) to "${tournamentName}". Check your match history & stats!`,
        linkUrl: `/live/${tournamentId}`,
        senderUsername: account.username,
      });
    }

    await dbCreateNotifications(notifications);
    return NextResponse.json({ ok: true, sentCount: notifications.length });
  } catch (err) {
    console.error('POST /api/notifications/match-linked error:', err);
    return NextResponse.json({ ok: false, error: 'failed' }, { status: 500 });
  }
}

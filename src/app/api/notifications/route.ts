import { NextRequest, NextResponse } from 'next/server';
import {
  dbListUserNotifications,
  dbMarkAllNotificationsRead,
  dbMarkNotificationRead,
  isDbConfigured,
} from '@/lib/db';
import { getRequestAccountAsync } from '@/lib/serverAuth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const account = await getRequestAccountAsync(req);
  if (!account || account.role !== 'player' || !account.id) {
    return NextResponse.json({ notifications: [], unreadCount: 0 });
  }
  if (!isDbConfigured()) {
    return NextResponse.json({ notifications: [], unreadCount: 0 });
  }
  try {
    const data = await dbListUserNotifications(account.id, 30);
    return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
  } catch (err) {
    console.error('GET /api/notifications error:', err);
    return NextResponse.json({ notifications: [], unreadCount: 0 }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const account = await getRequestAccountAsync(req);
  if (!account || account.role !== 'player' || !account.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!isDbConfigured()) {
    return NextResponse.json({ notifications: [], unreadCount: 0 });
  }
  try {
    const body = (await req.json()) as { id?: string; markAll?: boolean };
    if (body.markAll) {
      await dbMarkAllNotificationsRead(account.id);
    } else if (body.id) {
      await dbMarkNotificationRead(account.id, body.id);
    }
    const data = await dbListUserNotifications(account.id, 30);
    return NextResponse.json(data);
  } catch (err) {
    console.error('PATCH /api/notifications error:', err);
    return NextResponse.json({ error: 'Failed to update notifications' }, { status: 500 });
  }
}

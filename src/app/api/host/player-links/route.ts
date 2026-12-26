import { NextRequest, NextResponse } from 'next/server';
import {
  dbListHostPlayerLinks,
  dbUpsertHostPlayerLinks,
  isDbConfigured,
} from '@/lib/db';
import { getRequestAccountAsync } from '@/lib/serverAuth';

export const dynamic = 'force-dynamic';

function resolveOwner(
  account: { role: string; username: string },
  requestedOwner?: string | null
): string {
  if (account.role === 'admin' && requestedOwner && requestedOwner !== 'all') {
    return requestedOwner.trim().toLowerCase();
  }
  return account.role === 'admin' ? 'zhorif' : account.username;
}

export async function GET(req: NextRequest) {
  const account = await getRequestAccountAsync(req);
  if (!account || (account.role !== 'organizer' && account.role !== 'admin')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  if (!isDbConfigured()) {
    return NextResponse.json({ links: {} });
  }
  try {
    const ownerId = resolveOwner(account, req.nextUrl.searchParams.get('owner'));
    const links = await dbListHostPlayerLinks(ownerId);
    return NextResponse.json(
      { links, ownerId },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (err) {
    console.error('GET /api/host/player-links error:', err);
    return NextResponse.json({ links: {}, error: 'failed' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const account = await getRequestAccountAsync(req);
  if (!account || (account.role !== 'organizer' && account.role !== 'admin')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  if (!isDbConfigured()) {
    return NextResponse.json({ ok: true, links: {} });
  }
  try {
    const body = (await req.json()) as {
      ownerId?: string;
      links?: Array<{ name: string; linkedUsername: string; linkedUserId: string }>;
    };
    const ownerId = resolveOwner(account, body.ownerId);
    const items = (body.links || [])
      .filter((x) => x.name && x.linkedUsername && x.linkedUserId)
      .map((x) => ({
        normalizedName: x.name.trim().toLowerCase(),
        linkedUsername: x.linkedUsername.trim().toLowerCase(),
        linkedUserId: x.linkedUserId.trim(),
      }));

    await dbUpsertHostPlayerLinks(ownerId, items);
    const links = await dbListHostPlayerLinks(ownerId);
    return NextResponse.json({ ok: true, links, ownerId });
  } catch (err) {
    console.error('PUT /api/host/player-links error:', err);
    return NextResponse.json({ ok: false, error: 'failed' }, { status: 500 });
  }
}

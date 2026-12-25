import { NextRequest, NextResponse } from 'next/server';
import { ensureSchema, getSqlClient, isDbConfigured } from '@/lib/db';
import { getRequestAccount } from '@/lib/serverAuth';

function resolveOwnerId(req: NextRequest, bodyOwner?: string): string {
  const account = getRequestAccount(req);
  if (account?.canViewAllAccounts) {
    const q = (bodyOwner || req.nextUrl.searchParams.get('owner') || '').trim().toLowerCase();
    return q && q !== 'all' ? q : 'zhorif';
  }
  return account?.username || 'zhorif';
}

async function listAliasesMap(ownerId: string): Promise<Record<string, string>> {
  await ensureSchema();
  const sql = getSqlClient();
  const rows = await sql`
    SELECT alias, canonical FROM account_player_aliases
    WHERE owner_id = ${ownerId}
    ORDER BY alias ASC
  `;
  const aliases: Record<string, string> = {};
  for (const r of rows) {
    const k = String(r.alias || '').trim().toLowerCase();
    const v = String(r.canonical || '').trim();
    if (k && v) aliases[k] = v;
  }
  return aliases;
}

export async function GET(req: NextRequest) {
  if (!isDbConfigured()) {
    return NextResponse.json({ configured: false, aliases: {} });
  }
  try {
    const ownerId = resolveOwnerId(req);
    const aliases = await listAliasesMap(ownerId);
    return NextResponse.json(
      { configured: true, aliases, ownerId },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (err) {
    console.error('GET /api/aliases error:', err);
    return NextResponse.json({ configured: true, aliases: {}, error: 'failed' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  if (!isDbConfigured()) {
    return NextResponse.json({ configured: false, aliases: {} });
  }
  try {
    const body = (await req.json()) as { alias?: string; canonical?: string; owner?: string };
    const ownerId = resolveOwnerId(req, body.owner);
    const rawAlias = String(body.alias || '').trim();
    const canonical = String(body.canonical || '').trim();
    const aliasKey = rawAlias.toLowerCase();
    const canonicalKey = canonical.toLowerCase();

    if (!aliasKey || !canonical || aliasKey === canonicalKey) {
      return NextResponse.json({ error: 'Invalid alias or canonical name' }, { status: 400 });
    }

    await ensureSchema();
    const sql = getSqlClient();

    // Flatten any existing aliases that pointed to aliasKey so chains stay 1-hop
    await sql`
      UPDATE account_player_aliases
      SET canonical = ${canonical}, updated_at = NOW()
      WHERE owner_id = ${ownerId} AND LOWER(canonical) = ${aliasKey}
    `;

    await sql`
      INSERT INTO account_player_aliases (owner_id, alias, canonical, updated_at)
      VALUES (${ownerId}, ${aliasKey}, ${canonical}, NOW())
      ON CONFLICT (owner_id, alias) DO UPDATE SET
        canonical = EXCLUDED.canonical,
        updated_at = NOW()
    `;

    const aliases = await listAliasesMap(ownerId);
    return NextResponse.json({ configured: true, aliases, ownerId });
  } catch (err) {
    console.error('PUT /api/aliases error:', err);
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  if (!isDbConfigured()) {
    return NextResponse.json({ configured: false, aliases: {} });
  }
  try {
    const body = (await req.json()) as { alias?: string; owner?: string };
    const ownerId = resolveOwnerId(req, body.owner);
    const aliasKey = String(body.alias || '').trim().toLowerCase();
    if (!aliasKey) {
      return NextResponse.json({ error: 'Missing alias' }, { status: 400 });
    }
    await ensureSchema();
    const sql = getSqlClient();
    await sql`
      DELETE FROM account_player_aliases
      WHERE owner_id = ${ownerId} AND alias = ${aliasKey}
    `;
    const aliases = await listAliasesMap(ownerId);
    return NextResponse.json({ configured: true, aliases, ownerId });
  } catch (err) {
    console.error('DELETE /api/aliases error:', err);
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  }
}

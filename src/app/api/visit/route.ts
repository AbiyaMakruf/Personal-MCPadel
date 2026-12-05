import { NextRequest, NextResponse } from 'next/server';
import { ensureSchema, getSqlClient, isDbConfigured } from '@/lib/db';

export async function POST(req: NextRequest) {
  if (!isDbConfigured()) return NextResponse.json({ configured: false });
  try {
    const b = (await req.json()) as {
      visitorId?: string;
      path?: string;
      device?: string;
      isNew?: boolean;
    };
    const vid = String(b.visitorId || '').slice(0, 64);
    if (!vid) return NextResponse.json({ error: 'bad request' }, { status: 400 });
    const path = String(b.path || '/').slice(0, 120);
    const device = b.device === 'mobile' ? 'mobile' : 'desktop';
    await ensureSchema();
    const sql = getSqlClient();
    await sql`INSERT INTO site_visits (visitor_id, path, device, is_new) VALUES (${vid}, ${path}, ${device}, ${Boolean(b.isNew)})`;
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('POST /api/visit error:', err);
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  }
}

export async function GET() {
  if (!isDbConfigured()) return NextResponse.json({ configured: false });
  try {
    await ensureSchema();
    const sql = getSqlClient();
    const [tot] = await sql`
      SELECT COUNT(*)::int AS views,
        COUNT(DISTINCT visitor_id)::int AS uniq,
        COUNT(DISTINCT visitor_id) FILTER (WHERE ts > NOW() - INTERVAL '1 day')::int AS uniq_1d,
        COUNT(DISTINCT visitor_id) FILTER (WHERE ts > NOW() - INTERVAL '7 days')::int AS uniq_7d,
        COUNT(DISTINCT visitor_id) FILTER (WHERE ts > NOW() - INTERVAL '30 days')::int AS uniq_30d,
        COUNT(*) FILTER (WHERE ts > NOW() - INTERVAL '1 day')::int AS views_1d,
        COUNT(DISTINCT visitor_id) FILTER (WHERE is_new)::int AS new_visitors,
        MIN(ts) AS since
      FROM site_visits`;
    const daily = await sql`
      SELECT to_char(day, 'MM-DD') AS d, COUNT(*)::int AS views, COUNT(DISTINCT visitor_id)::int AS uniq
      FROM (SELECT visitor_id, (ts AT TIME ZONE 'Asia/Jakarta')::date AS day
            FROM site_visits WHERE ts > NOW() - INTERVAL '14 days') x
      GROUP BY day ORDER BY day`;
    const pages = await sql`
      SELECT path, COUNT(*)::int AS views FROM site_visits
      GROUP BY path ORDER BY views DESC LIMIT 8`;
    const devices = await sql`
      SELECT device, COUNT(DISTINCT visitor_id)::int AS uniq FROM site_visits GROUP BY device`;
    const returning = await sql`
      SELECT COUNT(*)::int AS n FROM (
        SELECT visitor_id FROM (
          SELECT visitor_id, (ts AT TIME ZONE 'Asia/Jakarta')::date AS day FROM site_visits) y
        GROUP BY visitor_id HAVING COUNT(DISTINCT day) > 1) x`;
    return NextResponse.json(
      { configured: true, totals: tot, daily, pages, devices, returning: returning[0]?.n ?? 0 },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('GET /api/visit error:', err);
    return NextResponse.json({ configured: true, error: 'failed' }, { status: 500 });
  }
}

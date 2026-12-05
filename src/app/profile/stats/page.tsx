'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, Building2, ChevronDown, Eye, Smartphone, Calendar, Clock, MapPin, Trophy, Users } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useApp } from '@/context/AppContext';
import { Tournament } from '@/types/tournament';

type Tab = 'site' | 'players' | 'courts';

const DAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAYS_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

interface PlayerStat {
  key: string;
  name: string;
  sessions: number;
  matches: number;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  days: number[];
  hours: number[];
  courts: Record<string, number>;
  locations: Record<string, number>;
}

function top<T extends string | number>(counts: Record<T, number>): { key: T; n: number } | null {
  let best: { key: T; n: number } | null = null;
  for (const k of Object.keys(counts) as T[]) {
    if (!best || counts[k] > best.n) best = { key: k, n: counts[k] };
  }
  return best;
}

function argMax(arr: number[]): number {
  let bi = 0;
  arr.forEach((v, i) => {
    if (v > arr[bi]) bi = i;
  });
  return arr[bi] > 0 ? bi : -1;
}

function fmtHour(h: number): string {
  return `${String(h).padStart(2, '0')}:00`;
}

function Bars({
  items,
  color = 'var(--primary)',
}: {
  items: { label: string; value: number }[];
  color?: string;
}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="space-y-1.5">
      {items.map((it) => (
        <div key={it.label} className="flex items-center gap-2 text-[11px]">
          <span className="w-16 shrink-0 truncate font-semibold text-[var(--text-secondary)]">
            {it.label}
          </span>
          <div className="h-3 flex-1 overflow-hidden rounded-full bg-[var(--bg-elevated)]">
            <div
              className="h-full rounded-full"
              style={{ width: `${(it.value / max) * 100}%`, background: color }}
            />
          </div>
          <span className="w-8 shrink-0 text-right font-bold">{it.value}</span>
        </div>
      ))}
    </div>
  );
}

function Card({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 space-y-3">
      <h2 className="flex items-center gap-2 font-display text-sm font-bold">
        <Icon className="h-4 w-4 text-[var(--primary)]" />
        {title}
      </h2>
      {children}
    </section>
  );
}

function Accordion({
  title,
  icon: Icon,
  defaultOpen = false,
  children,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] overflow-hidden">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-2 p-4 text-left"
      >
        <span className="flex items-center gap-2 font-display text-sm font-bold">
          <Icon className="h-4 w-4 text-[var(--primary)]" />
          {title}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>
      {open && <div className="space-y-3 border-t border-[var(--border-warm)] p-4">{children}</div>}
    </section>
  );
}

interface VisitStats {
  configured: boolean;
  error?: string;
  totals?: {
    views: number;
    uniq: number;
    uniq_1d: number;
    uniq_7d: number;
    uniq_30d: number;
    views_1d: number;
    new_visitors: number;
    since: string | null;
  };
  daily?: { d: string; views: number; uniq: number }[];
  pages?: { path: string; views: number }[];
  devices?: { device: string; uniq: number }[];
  returning?: number;
}

function computeStats(tournaments: Tournament[]) {
  const players = new Map<string, PlayerStat>();
  const courts: Record<string, { matches: number; tournaments: Set<string> }> = {};
  const locations: Record<string, number> = {};
  const formats: Record<string, number> = {};
  const days = Array(7).fill(0) as number[];
  const hours = Array(24).fill(0) as number[];
  const months: Record<string, number> = {};
  let totalMatches = 0;
  let totalPlayerSlots = 0;

  for (const t of tournaments) {
    const d = new Date(t.date);
    const valid = !Number.isNaN(d.getTime());
    const day = valid ? d.getDay() : -1;
    const hour = valid ? d.getHours() : -1;
    if (valid) {
      days[day]++;
      hours[hour]++;
      const mk = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      months[mk] = (months[mk] || 0) + 1;
    }
    formats[t.format] = (formats[t.format] || 0) + 1;
    if (t.location) locations[t.location] = (locations[t.location] || 0) + 1;

    const byId = new Map<string, PlayerStat>();
    for (const p of t.participants) {
      const key = p.name.trim().toLowerCase();
      if (!key) continue;
      let ps = players.get(key);
      if (!ps) {
        ps = {
          key,
          name: p.name.trim(),
          sessions: 0,
          matches: 0,
          wins: 0,
          losses: 0,
          ties: 0,
          pointsFor: 0,
          days: Array(7).fill(0),
          hours: Array(24).fill(0),
          courts: {},
          locations: {},
        };
        players.set(key, ps);
      }
      ps.sessions++;
      totalPlayerSlots++;
      if (valid) {
        ps.days[day]++;
        ps.hours[hour]++;
      }
      if (t.location) ps.locations[t.location] = (ps.locations[t.location] || 0) + 1;
      byId.set(p.id, ps);
    }

    for (const r of t.rounds) {
      for (const m of r.matches) {
        if (!m.finished) continue;
        totalMatches++;
        const cn = m.courtName || `Court ${m.courtIndex + 1}`;
        if (!courts[cn]) courts[cn] = { matches: 0, tournaments: new Set() };
        courts[cn].matches++;
        courts[cn].tournaments.add(t.id);

        const apply = (ids: string[], mine: number, theirs: number) => {
          for (const id of ids) {
            const ps = byId.get(id);
            if (!ps) continue;
            ps.matches++;
            ps.pointsFor += mine;
            ps.courts[cn] = (ps.courts[cn] || 0) + 1;
            if (mine > theirs) ps.wins++;
            else if (mine < theirs) ps.losses++;
            else ps.ties++;
          }
        };
        apply(m.sideA, m.scoreA, m.scoreB);
        apply(m.sideB, m.scoreB, m.scoreA);
      }
    }
  }

  return {
    players: Array.from(players.values()),
    courts,
    locations,
    formats,
    days,
    hours,
    months,
    totalMatches,
    avgPlayers: tournaments.length ? totalPlayerSlots / tournaments.length : 0,
  };
}

export default function StatsPage() {
  const { tournaments, settings } = useApp();
  const isId = settings.language === 'id';
  const DAYS = isId ? DAYS_ID : DAYS_EN;
  const [tab, setTab] = useState<Tab>('site');
  const [query, setQuery] = useState('');
  const [openKey, setOpenKey] = useState<string | null>(null);

  const stats = useMemo(() => computeStats(tournaments), [tournaments]);
  const [visits, setVisits] = useState<VisitStats | null>(null);
  useEffect(() => {
    fetch('/api/visit', { cache: 'no-store' })
      .then((r) => r.json())
      .then(setVisits)
      .catch(() => setVisits({ configured: true, error: 'failed' }));
  }, []);

  const tabs: { id: Tab; label: string }[] = [
    { id: 'site', label: isId ? 'Website' : 'Website' },
    { id: 'players', label: isId ? 'Pemain' : 'Players' },
    { id: 'courts', label: isId ? 'Lapangan' : 'Courts' },
  ];

  const hourItems = stats.hours
    .map((v, h) => ({ label: fmtHour(h), value: v }))
    .filter((x) => x.value > 0);
  const monthItems = Object.entries(stats.months)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-8)
    .map(([k, v]) => ({ label: k, value: v }));
  const formatItems = Object.entries(stats.formats)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([k, v]) => ({ label: k.replace(/_/g, ' '), value: v }));
  const courtItems = Object.entries(stats.courts)
    .sort((a, b) => b[1].matches - a[1].matches)
    .slice(0, 12)
    .map(([k, v]) => ({ label: k, value: v.matches }));
  const locationItems = Object.entries(stats.locations)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([k, v]) => ({ label: k, value: v }));

  const sortedPlayers = [...stats.players].sort(
    (a, b) => b.sessions - a.sessions || b.matches - a.matches || a.name.localeCompare(b.name)
  );
  const filteredPlayers = sortedPlayers.filter((p) =>
    p.name.toLowerCase().includes(query.trim().toLowerCase())
  );
  const topWinners = [...stats.players]
    .filter((p) => p.matches >= 3)
    .sort((a, b) => b.wins / b.matches - a.wins / a.matches || b.matches - a.matches)
    .slice(0, 5);

  const empty = tournaments.length === 0;

  return (
    <AppShell title={isId ? 'Statistik' : 'Statistics'} showBack>
      <div className="space-y-4 pb-8">
        <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-[var(--bg-elevated)] p-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-xl py-2 text-xs font-bold transition ${
                tab === t.id
                  ? 'bg-[var(--bg-surface)] text-[var(--primary)] shadow-xs'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {empty && tab !== 'site' && (
          <p className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 text-center text-xs text-[var(--text-secondary)]">
            {isId
              ? 'Belum ada data turnamen untuk dianalisis.'
              : 'No tournament data to analyse yet.'}
          </p>
        )}

        {tab === 'site' && (
          <>
            <Accordion
              title={isId ? 'Pengunjung (Visitors)' : 'Visitors'}
              icon={Eye}
              defaultOpen
            >
              {!visits ? (
                <p className="text-xs text-[var(--text-muted)]">
                  {isId ? 'Memuat...' : 'Loading...'}
                </p>
              ) : !visits.configured || visits.error || !visits.totals ? (
                <p className="text-xs text-[var(--text-muted)]">
                  {isId
                    ? 'Data pengunjung belum tersedia (database belum terhubung).'
                    : 'Visitor data unavailable (database not connected).'}
                </p>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { l: isId ? 'Pengunjung Unik' : 'Unique Visitors', v: visits.totals.uniq },
                      { l: isId ? 'Total Page Views' : 'Total Page Views', v: visits.totals.views },
                      { l: isId ? 'Unik 24 Jam' : 'Unique (24h)', v: visits.totals.uniq_1d },
                      { l: isId ? 'Unik 7 Hari' : 'Unique (7d)', v: visits.totals.uniq_7d },
                      { l: isId ? 'Unik 30 Hari' : 'Unique (30d)', v: visits.totals.uniq_30d },
                      { l: isId ? 'Views 24 Jam' : 'Views (24h)', v: visits.totals.views_1d },
                      { l: isId ? 'Pengunjung Baru' : 'New Visitors', v: visits.totals.new_visitors },
                      { l: isId ? 'Pengunjung Kembali' : 'Returning Visitors', v: visits.returning ?? 0 },
                    ].map((c) => (
                      <div
                        key={c.l}
                        className="rounded-2xl bg-[var(--bg-surface-soft)] p-2.5 text-center"
                      >
                        <p className="font-display text-lg font-extrabold text-[var(--primary)]">
                          {c.v}
                        </p>
                        <p className="text-[10px] text-[var(--text-muted)]">{c.l}</p>
                      </div>
                    ))}
                  </div>
                  {visits.totals.since && (
                    <p className="text-[10px] text-[var(--text-muted)]">
                      {isId ? 'Dihitung sejak' : 'Tracking since'}{' '}
                      {new Date(visits.totals.since).toLocaleDateString(isId ? 'id-ID' : 'en-US')}
                    </p>
                  )}
                </>
              )}
            </Accordion>

            {visits?.totals && (
              <>
                <Accordion
                  title={isId ? 'Pengunjung 14 Hari Terakhir' : 'Visitors – Last 14 Days'}
                  icon={BarChart3}
                >
                  <Bars
                    items={(visits.daily || []).map((x) => ({ label: x.d, value: x.uniq }))}
                  />
                  <p className="text-[10px] text-[var(--text-muted)]">
                    {isId ? 'Jumlah pengunjung unik per hari.' : 'Unique visitors per day.'}
                  </p>
                </Accordion>
                <Accordion title={isId ? 'Halaman Terpopuler' : 'Top Pages'} icon={Eye}>
                  <Bars
                    items={(visits.pages || []).map((x) => ({ label: x.path, value: x.views }))}
                  />
                </Accordion>
                <Accordion title={isId ? 'Perangkat' : 'Devices'} icon={Smartphone}>
                  <Bars
                    items={(visits.devices || []).map((x) => ({
                      label:
                        x.device === 'mobile'
                          ? isId
                            ? 'HP'
                            : 'Mobile'
                          : isId
                          ? 'Laptop/PC'
                          : 'Desktop',
                      value: x.uniq,
                    }))}
                  />
                </Accordion>
              </>
            )}

            {!empty && (
              <>
                <Accordion title={isId ? 'Ringkasan Turnamen' : 'Tournament Overview'} icon={Trophy}>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { label: isId ? 'Turnamen' : 'Tournaments', value: tournaments.length },
                      { label: isId ? 'Pemain Unik' : 'Unique Players', value: stats.players.length },
                      { label: isId ? 'Match Selesai' : 'Matches Played', value: stats.totalMatches },
                      {
                        label: isId ? 'Rata-rata Pemain' : 'Avg Players',
                        value: stats.avgPlayers.toFixed(1),
                      },
                    ].map((c) => (
                      <div
                        key={c.label}
                        className="rounded-2xl bg-[var(--bg-surface-soft)] p-2.5 text-center"
                      >
                        <p className="font-display text-lg font-extrabold text-[var(--primary)]">
                          {c.value}
                        </p>
                        <p className="text-[10px] text-[var(--text-muted)]">{c.label}</p>
                      </div>
                    ))}
                  </div>
                </Accordion>
                <Accordion title={isId ? 'Hari Paling Ramai' : 'Busiest Days'} icon={Calendar}>
                  <Bars items={stats.days.map((v, i) => ({ label: DAYS[i], value: v }))} />
                </Accordion>
                <Accordion title={isId ? 'Jam Mulai Sesi' : 'Session Start Hours'} icon={Clock}>
                  <Bars items={hourItems} />
                </Accordion>
                <Accordion
                  title={isId ? 'Turnamen per Bulan' : 'Tournaments per Month'}
                  icon={BarChart3}
                >
                  <Bars items={monthItems} />
                </Accordion>
                <Accordion title={isId ? 'Format Terpopuler' : 'Popular Formats'} icon={Trophy}>
                  <Bars items={formatItems} />
                </Accordion>
              </>
            )}
          </>
        )}

        {!empty && tab === 'players' && (
          <>
            {topWinners.length > 0 && (
              <Card
                title={isId ? 'Win Rate Tertinggi (min. 3 match)' : 'Top Win Rate (min. 3 matches)'}
                icon={Trophy}
              >
                <div className="space-y-1.5">
                  {topWinners.map((p, i) => (
                    <div key={p.key} className="flex items-center justify-between text-xs">
                      <span className="font-semibold">
                        {i + 1}. {p.name}
                      </span>
                      <span className="font-bold text-[var(--primary)]">
                        {Math.round((p.wins / p.matches) * 100)}% · {p.wins}/{p.matches}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            <Card title={isId ? 'Paling Sering Ikut Sesi' : 'Most Frequent Attendees'} icon={Users}>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isId ? 'Cari pemain...' : 'Search player...'}
                className="w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-xs outline-none focus:border-[var(--primary)]"
              />
              <div className="space-y-1.5">
                {filteredPlayers.slice(0, 50).map((p, i) => {
                  const open = openKey === p.key;
                  const bestDay = argMax(p.days);
                  const bestHour = argMax(p.hours);
                  const bestCourt = top(p.courts);
                  const bestLoc = top(p.locations);
                  return (
                    <div
                      key={p.key}
                      className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)]"
                    >
                      <button
                        type="button"
                        onClick={() => setOpenKey(open ? null : p.key)}
                        className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left"
                      >
                        <span className="min-w-0 truncate text-xs font-bold">
                          {i + 1}. {p.name}
                        </span>
                        <span className="shrink-0 text-[11px] font-bold text-[var(--primary)]">
                          {p.sessions} {isId ? 'sesi' : 'sessions'}
                        </span>
                      </button>
                      {open && (
                        <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-[var(--border-warm)] px-3 py-2.5 text-[11px]">
                          <span className="text-[var(--text-muted)]">
                            {isId ? 'Match' : 'Matches'}
                          </span>
                          <span className="text-right font-bold">{p.matches}</span>
                          <span className="text-[var(--text-muted)]">W-L-T</span>
                          <span className="text-right font-bold">
                            {p.wins}-{p.losses}-{p.ties}
                          </span>
                          <span className="text-[var(--text-muted)]">Win rate</span>
                          <span className="text-right font-bold">
                            {p.matches ? Math.round((p.wins / p.matches) * 100) : 0}%
                          </span>
                          <span className="text-[var(--text-muted)]">
                            {isId ? 'Hari favorit' : 'Favourite day'}
                          </span>
                          <span className="text-right font-bold">
                            {bestDay >= 0 ? DAYS[bestDay] : '-'}
                          </span>
                          <span className="text-[var(--text-muted)]">
                            {isId ? 'Jam biasa ikut' : 'Usual hour'}
                          </span>
                          <span className="text-right font-bold">
                            {bestHour >= 0 ? fmtHour(bestHour) : '-'}
                          </span>
                          <span className="text-[var(--text-muted)]">
                            {isId ? 'Lapangan favorit' : 'Favourite court'}
                          </span>
                          <span className="text-right font-bold">
                            {bestCourt ? `${bestCourt.key} (${bestCourt.n})` : '-'}
                          </span>
                          <span className="text-[var(--text-muted)]">
                            {isId ? 'Lokasi favorit' : 'Favourite venue'}
                          </span>
                          <span className="truncate text-right font-bold">
                            {bestLoc ? bestLoc.key : '-'}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
                {filteredPlayers.length === 0 && (
                  <p className="py-3 text-center text-xs text-[var(--text-muted)]">
                    {isId ? 'Pemain tidak ditemukan.' : 'No players found.'}
                  </p>
                )}
              </div>
              <p className="text-[10px] text-[var(--text-muted)]">
                {isId
                  ? 'Hari & jam diambil dari tanggal/jam sesi turnamen. Nama pemain dicocokkan tanpa membedakan huruf besar/kecil.'
                  : 'Day & hour come from the tournament session date/time. Player names are matched case-insensitively.'}
              </p>
            </Card>
          </>
        )}

        {!empty && tab === 'courts' && (
          <>
            <Card title={isId ? 'Lapangan Paling Sering Dipakai' : 'Most Used Courts'} icon={Building2}>
              {courtItems.length ? (
                <Bars items={courtItems} />
              ) : (
                <p className="text-xs text-[var(--text-muted)]">
                  {isId ? 'Belum ada match selesai.' : 'No finished matches yet.'}
                </p>
              )}
            </Card>
            <Card title={isId ? 'Lokasi Paling Sering' : 'Most Frequent Venues'} icon={MapPin}>
              {locationItems.length ? (
                <Bars items={locationItems} />
              ) : (
                <p className="text-xs text-[var(--text-muted)]">
                  {isId
                    ? 'Isi kolom lokasi saat membuat turnamen untuk melihat statistik ini.'
                    : 'Fill in the location field when creating tournaments to see this.'}
                </p>
              )}
            </Card>
          </>
        )}
      </div>
    </AppShell>
  );
}

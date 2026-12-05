'use client';

import React, { useMemo, useState } from 'react';
import { Calendar, MapPin, Search, Shield, Trophy, Users } from 'lucide-react';
import AppShell from '@/components/AppShell';
import SelectField from '@/components/SelectField';
import { useApp } from '@/context/AppContext';

const COMMUNITIES = [
  'Jakarta · MC Padel Arena',
  'Bandung · MC Padel Dago',
  'Surabaya · MC Padel West',
  'Bali · Canggu Padel Club',
  'Singapore · Marina Padel',
  'Madrid · Club de Pádel',
];

const SAMPLE_EVENTS = [
  {
    id: 'ev1',
    title: 'MC Padel Sunday Morning Americano',
    community: 'Jakarta · MC Padel Arena',
    date: '2026-12-06',
    format: 'Americano · 4 Courts',
    formatId: 'Americano · 4 Lapangan',
    spots: '14 / 16 Players',
    spotsId: '14 / 16 Pemain',
  },
  {
    id: 'ev2',
    title: 'MC Burgundy Cup — Mexicano Pro',
    community: 'Jakarta · MC Padel Arena',
    date: '2026-12-12',
    format: 'Mexicano · 6 Courts',
    formatId: 'Mexicano · 6 Lapangan',
    spots: '20 / 24 Players',
    spotsId: '20 / 24 Pemain',
  },
  {
    id: 'ev3',
    title: 'King of the Hill Night Session',
    community: 'Bandung · MC Padel Dago',
    date: '2026-12-14',
    format: 'KOTH · 3 Courts',
    formatId: 'KOTH · 3 Lapangan',
    spots: '10 / 12 Players',
    spotsId: '10 / 12 Pemain',
  },
  {
    id: 'ev4',
    title: 'Mixicano Community Social',
    community: 'Bali · Canggu Padel Club',
    date: '2026-12-20',
    format: 'Mixicano · 4 Courts',
    formatId: 'Mixicano · 4 Lapangan',
    spots: '16 / 16 Full',
    spotsId: '16 / 16 Penuh',
  },
];

const SAMPLE_PLAYERS = [
  { name: 'Abiya M.', username: '@abiya.mc', rating: '4.5', matches: 42, club: 'MC Padel Arena' },
  { name: 'Raka Pratama', username: '@raka.padel', rating: '4.2', matches: 31, club: 'MC Padel Arena' },
  { name: 'Nadia Putri', username: '@nadia.p', rating: '4.4', matches: 28, club: 'MC Padel Dago' },
  { name: 'Dimas Wijaya', username: '@dimas.w', rating: '3.9', matches: 19, club: 'MC Padel West' },
  { name: 'Clara Tan', username: '@clara.t', rating: '4.6', matches: 54, club: 'Canggu Padel Club' },
  { name: 'Rafael Cruz', username: '@rafa.cruz', rating: '4.8', matches: 67, club: 'MC Padel Arena' },
];

export default function DiscoverPage() {
  const { tournaments, settings, haptic } = useApp();
  const isId = settings.language === 'id';

  const [tab, setTab] = useState<'clubs' | 'events' | 'players'>('clubs');
  const [selectedCommunity, setSelectedCommunity] = useState(COMMUNITIES[0]);
  const [communityModal, setCommunityModal] = useState(false);
  const [eventQuery, setEventQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [playerQuery, setPlayerQuery] = useState('');

  // Merge local tournament players into discoverable player list
  const allPlayers = useMemo(() => {
    const map = new Map(SAMPLE_PLAYERS.map((p) => [p.name.toLowerCase(), p]));
    for (const t of tournaments) {
      for (const p of t.participants) {
        const key = p.name.toLowerCase();
        if (!map.has(key)) {
          map.set(key, {
            name: p.name,
            username: `@${p.name.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
            rating: '4.0',
            matches: 1,
            club: selectedCommunity.split('·')[1]?.trim() || 'MC Padel',
          });
        }
      }
    }
    return Array.from(map.values());
  }, [tournaments, selectedCommunity]);

  const filteredEvents = SAMPLE_EVENTS.filter((e) => {
    if (eventQuery && !e.title.toLowerCase().includes(eventQuery.toLowerCase())) return false;
    if (dateFilter && e.date !== dateFilter) return false;
    return true;
  });

  const filteredPlayers =
    playerQuery.trim().length >= 3
      ? allPlayers.filter(
          (p) =>
            p.name.toLowerCase().includes(playerQuery.trim().toLowerCase()) ||
            p.username.toLowerCase().includes(playerQuery.trim().toLowerCase())
        )
      : [];

  return (
    <AppShell title={isId ? 'MC Padel · Jelajahi' : 'MC Padel · Discover'}>
      <div className="space-y-4">
        {/* Sub-tabs */}
        <div className="grid grid-cols-3 gap-1 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-1">
          {(
            [
              { id: 'clubs', label: isId ? 'Klub' : 'Clubs' },
              { id: 'events', label: isId ? 'Acara' : 'Events' },
              { id: 'players', label: isId ? 'Pemain' : 'Players' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                haptic();
                setTab(item.id);
              }}
              className={`rounded-xl py-2 text-xs font-bold transition ${
                tab === item.id
                  ? 'bg-[var(--primary)] text-[#F7F2E7] shadow-xs'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === 'clubs' && (
          <div className="space-y-4">
            <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 text-center space-y-3 shadow-xs">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)]">
                <MapPin className="h-6 w-6" />
              </div>
              <div>
                <h2 className="font-display text-base font-extrabold">
                  {isId ? 'Pilih komunitas di dekatmu' : 'Choose a community near you'}
                </h2>
                <p className="mt-1 text-xs font-semibold text-[var(--primary)]">
                  {selectedCommunity}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCommunityModal(true)}
                className="rounded-2xl bg-[var(--primary)] px-5 py-2.5 text-xs font-bold text-[#F7F2E7] hover:bg-[var(--primary-hover)]"
              >
                {isId ? 'Pilih Komunitas' : 'Select community'}
              </button>
            </div>

            <div className="space-y-2.5">
              <h3 className="px-1 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                {isId ? 'Klub MC Padel Pilihan' : 'Featured MC Padel Clubs'}
              </h3>
              {COMMUNITIES.map((club) => (
                <div
                  key={club}
                  onClick={() => {
                    haptic();
                    setSelectedCommunity(club);
                  }}
                  className={`flex cursor-pointer items-center justify-between rounded-2xl border p-3.5 transition ${
                    selectedCommunity === club
                      ? 'border-[var(--primary)] bg-[var(--primary-soft)]/50'
                      : 'border-[var(--border-warm)] bg-[var(--bg-surface)]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--primary)] text-[#F7F2E7]">
                      <Shield className="h-5 w-5 text-[var(--gold)]" />
                    </div>
                    <div>
                      <p className="text-sm font-bold">{club}</p>
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        {isId
                          ? 'Americano & Mexicano rutin setiap minggu'
                          : 'Active weekly Americano & Mexicano'}
                      </p>
                    </div>
                  </div>
                  {selectedCommunity === club && (
                    <span className="rounded-full bg-[var(--primary)] px-2.5 py-0.5 text-[10px] font-bold text-[#F7F2E7]">
                      {isId ? 'Dipilih' : 'Selected'}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'events' && (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1 min-w-0">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
                <input
                  type="text"
                  placeholder={isId ? 'Cari acara...' : 'Search events...'}
                  value={eventQuery}
                  onChange={(e) => setEventQuery(e.target.value)}
                  className="w-full min-w-0 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] pl-9 pr-3 py-2.5 text-sm outline-none"
                />
              </div>
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="w-full sm:w-auto min-w-0 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] px-3 py-2.5 text-xs font-medium outline-none"
              />
            </div>

            <div className="space-y-3">
              {filteredEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-4 space-y-2 shadow-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--gold-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--primary)]">
                      <Trophy className="h-3 w-3 text-[var(--gold)]" />
                      {isId ? ev.formatId : ev.format}
                    </span>
                    <span className="text-xs font-semibold text-[var(--text-muted)] flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {ev.date}
                    </span>
                  </div>
                  <h3 className="font-display text-base font-bold">{ev.title}</h3>
                  <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                    <span className="flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-[var(--primary)]" />
                      {ev.community}
                    </span>
                    <span className="flex items-center gap-1 font-semibold">
                      <Users className="h-3.5 w-3.5" />
                      {isId ? ev.spotsId : ev.spots}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'players' && (
          <div className="space-y-3">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
              <input
                type="text"
                placeholder={
                  isId
                    ? 'Cari nama pemain (min. 3 huruf)...'
                    : 'Search for players (min. 3 characters)...'
                }
                value={playerQuery}
                onChange={(e) => setPlayerQuery(e.target.value)}
                className="w-full rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] pl-10 pr-4 py-3 text-sm outline-none focus:border-[var(--primary)]"
              />
            </div>

            {playerQuery.trim().length < 3 ? (
              <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-6 text-center text-xs text-[var(--text-secondary)]">
                {isId
                  ? 'Ketik minimal 3 karakter untuk mencari pemain MC Padel (mis. "abi", "raka", "clara").'
                  : 'Enter at least 3 characters to search MC Padel players (e.g. "abi", "raka", "clara").'}
              </div>
            ) : filteredPlayers.length === 0 ? (
              <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-6 text-center text-xs text-[var(--text-secondary)]">
                {isId
                  ? `Tidak ada pemain yang cocok dengan "${playerQuery}".`
                  : `No players matched "${playerQuery}".`}
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredPlayers.map((p) => (
                  <div
                    key={p.username}
                    className="flex items-center justify-between rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-3.5"
                  >
                    <div>
                      <p className="font-display text-sm font-bold">{p.name}</p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {p.username} · {p.club}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="rounded-full bg-[var(--primary-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--primary)]">
                        {isId ? 'Tingkat' : 'Lvl'} {p.rating}
                      </span>
                      <p className="mt-1 text-[10px] text-[var(--text-muted)]">
                        {p.matches} {isId ? 'match' : 'matches'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Community Selector Modal */}
      {communityModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-sm rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 space-y-4 animate-mc-pop">
            <h3 className="font-display text-lg font-bold">
              {isId ? 'Pilih Komunitas' : 'Select Community'}
            </h3>
            <SelectField
              value={selectedCommunity}
              onChange={(e) => setSelectedCommunity(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2.5 text-sm font-medium outline-none"
            >
              {COMMUNITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </SelectField>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCommunityModal(false)}
                className="rounded-xl border border-[var(--border-warm)] py-2.5 text-xs font-bold"
              >
                {isId ? 'Tutup' : 'Close'}
              </button>
              <button
                type="button"
                onClick={() => {
                  haptic();
                  setCommunityModal(false);
                }}
                className="rounded-xl bg-[var(--primary)] py-2.5 text-xs font-bold text-[#F7F2E7]"
              >
                {isId ? 'Simpan' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

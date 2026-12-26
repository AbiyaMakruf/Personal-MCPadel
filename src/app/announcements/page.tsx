'use client';

import React, { useState } from 'react';
import { Loader2, Megaphone, Send } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useApp } from '@/context/AppContext';

export default function AnnouncementsPage() {
  const { tournaments, currentAccount, isDemo, settings, haptic } = useApp();
  const isId = settings.language === 'id';

  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annTarget, setAnnTarget] = useState<'all_players' | 'tournament'>('all_players');
  const [annTournamentId, setAnnTournamentId] = useState('');
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState('');
  const [isError, setIsError] = useState(false);

  const canSend =
    Boolean(currentAccount) &&
    !isDemo &&
    (currentAccount?.role === 'organizer' || currentAccount?.role === 'admin');

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    haptic();
    setSending(true);
    setNotice('');
    setIsError(false);
    try {
      const res = await fetch('/api/announcements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: annTitle,
          body: annBody,
          target: annTarget,
          tournamentId: annTarget === 'tournament' ? annTournamentId : undefined,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok) {
        setNotice(
          isId
            ? `Pengumuman berhasil dikirim ke ${data.sentCount} player.`
            : `Announcement sent to ${data.sentCount} player(s).`
        );
        setAnnTitle('');
        setAnnBody('');
      } else {
        setIsError(true);
        setNotice(data?.error || (isId ? 'Gagal mengirim pengumuman.' : 'Failed to send.'));
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <AppShell title={isId ? 'Pengumuman' : 'Announcements'} showBack>
      <div className="space-y-4">
        <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--gold-soft)] text-[var(--primary)]">
              <Megaphone className="h-5 w-5" />
            </span>
            <div>
              <h1 className="font-display text-base font-extrabold text-[var(--primary)]">
                {isId ? 'Kirim Pengumuman ke Player' : 'Send Announcement to Players'}
              </h1>
              <p className="text-[11px] text-[var(--text-muted)]">
                {isId
                  ? 'Pesan akan masuk langsung ke halaman Notifikasi player.'
                  : 'Delivered directly to players’ Notifications page.'}
              </p>
            </div>
          </div>

          {!canSend ? (
            <p className="rounded-2xl bg-[var(--danger-soft)] p-4 text-xs font-bold text-[var(--danger)]">
              {isId
                ? 'Hanya Host & Admin yang dapat mengirim pengumuman.'
                : 'Only Hosts & Admins can send announcements.'}
            </p>
          ) : (
            <form onSubmit={handleSend} className="space-y-3.5">
              {notice && (
                <p
                  className={`rounded-2xl px-3.5 py-2.5 text-xs font-bold ${
                    isError
                      ? 'bg-[var(--danger-soft)] text-[var(--danger)]'
                      : 'bg-[var(--success-soft)] text-[var(--success)]'
                  }`}
                >
                  {notice}
                </p>
              )}

              <div>
                <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                  {isId ? 'Target Penerima' : 'Target Audience'}
                </label>
                <select
                  value={annTarget}
                  onChange={(e) => setAnnTarget(e.target.value as 'all_players' | 'tournament')}
                  className="mt-1 w-full rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3.5 py-2.5 text-sm outline-none"
                >
                  <option value="all_players">
                    {isId ? 'Semua Player Terdaftar' : 'All Registered Players'}
                  </option>
                  <option value="tournament">
                    {isId ? 'Player di Turnamen Tertentu' : 'Specific Tournament Players'}
                  </option>
                </select>
              </div>

              {annTarget === 'tournament' && (
                <div>
                  <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                    {isId ? 'Pilih Turnamen' : 'Select Tournament'}
                  </label>
                  <select
                    required
                    value={annTournamentId}
                    onChange={(e) => setAnnTournamentId(e.target.value)}
                    className="mt-1 w-full rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3.5 py-2.5 text-sm outline-none"
                  >
                    <option value="">{isId ? 'Pilih...' : 'Choose...'}</option>
                    {tournaments.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                  {isId ? 'Judul' : 'Title'}
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder={
                    isId ? 'mis. Jadwal Mabar Minggu Ini' : 'e.g. Weekend Session Open'
                  }
                  className="mt-1 w-full rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3.5 py-2.5 text-sm outline-none"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                  {isId ? 'Pesan' : 'Message'}
                </label>
                <textarea
                  rows={4}
                  required
                  maxLength={600}
                  value={annBody}
                  onChange={(e) => setAnnBody(e.target.value)}
                  placeholder={
                    isId ? 'Tulis informasi untuk player...' : 'Write announcement details...'
                  }
                  className="mt-1 w-full rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3.5 py-2.5 text-sm outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={sending}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--primary)] py-3 text-xs font-extrabold text-[#F7F2E7] disabled:opacity-60"
              >
                {sending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4 text-[var(--gold)]" />
                )}
                {isId ? 'Kirim Pengumuman' : 'Send Announcement'}
              </button>
            </form>
          )}
        </div>
      </div>
    </AppShell>
  );
}

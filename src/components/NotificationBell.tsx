'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, CheckCheck, Loader2, Megaphone, Send, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  link_url: string | null;
  sender_username: string | null;
  is_read: boolean;
  created_at: string;
}

export default function NotificationBell() {
  const { currentAccount, isPlayer, isDemo, tournaments, settings, haptic } = useApp();
  const isId = settings.language === 'id';

  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);

  // Host/Admin announcement composer state
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annTarget, setAnnTarget] = useState<'all_players' | 'tournament'>('all_players');
  const [annTournamentId, setAnnTournamentId] = useState('');
  const [sending, setSending] = useState(false);
  const [sentNotice, setSentNotice] = useState('');

  const canBroadcast =
    Boolean(currentAccount) &&
    !isDemo &&
    (currentAccount?.role === 'organizer' || currentAccount?.role === 'admin');

  const loadNotifications = useCallback(async () => {
    if (!isPlayer) return;
    setLoading(true);
    try {
      const res = await fetch('/api/notifications', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setItems(Array.isArray(data?.notifications) ? data.notifications : []);
        setUnreadCount(Number(data?.unreadCount || 0));
      }
    } finally {
      setLoading(false);
    }
  }, [isPlayer]);

  useEffect(() => {
    if (isPlayer) {
      loadNotifications();
    }
  }, [isPlayer, loadNotifications]);

  if (!currentAccount || isDemo) return null;

  const handleMarkAllRead = async () => {
    haptic();
    const res = await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ markAll: true }),
    });
    if (res.ok) {
      const data = await res.json();
      setItems(Array.isArray(data?.notifications) ? data.notifications : []);
      setUnreadCount(Number(data?.unreadCount || 0));
    }
  };

  const handleMarkOneRead = async (id: string) => {
    const res = await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      const data = await res.json();
      setItems(Array.isArray(data?.notifications) ? data.notifications : []);
      setUnreadCount(Number(data?.unreadCount || 0));
    }
  };

  const handleSendAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    haptic();
    setSending(true);
    setSentNotice('');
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
        setSentNotice(
          isId
            ? `Pengumuman terkirim ke ${data.sentCount} player.`
            : `Announcement sent to ${data.sentCount} player(s).`
        );
        setAnnTitle('');
        setAnnBody('');
      } else {
        setSentNotice(data?.error || (isId ? 'Gagal mengirim.' : 'Failed to send.'));
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          haptic();
          setOpen(true);
          if (isPlayer) loadNotifications();
        }}
        aria-label={isPlayer ? 'Notifications' : 'Send Announcement'}
        className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] text-[var(--primary)] hover:bg-[var(--bg-elevated)] transition"
      >
        {isPlayer ? <Bell className="h-4 w-4" /> : <Megaphone className="h-4 w-4" />}
        {isPlayer && unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--danger)] px-1 text-[9px] font-extrabold text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-4">
          <div className="flex w-full max-w-md max-h-[85dvh] flex-col rounded-t-3xl sm:rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden animate-mc-pop">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border-warm)] px-5 py-4">
              <h2 className="flex items-center gap-2 font-display text-base font-extrabold text-[var(--primary)]">
                {isPlayer ? (
                  <>
                    <Bell className="h-4 w-4 text-[var(--gold)]" />
                    {isId ? 'Notifikasi' : 'Notifications'}
                  </>
                ) : (
                  <>
                    <Megaphone className="h-4 w-4 text-[var(--gold)]" />
                    {isId ? 'Kirim Pengumuman' : 'Send Announcement'}
                  </>
                )}
              </h2>
              <div className="flex items-center gap-1.5">
                {isPlayer && unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="inline-flex items-center gap-1 rounded-full bg-[var(--gold-soft)] px-2.5 py-1 text-[10px] font-bold text-[var(--primary)]"
                  >
                    <CheckCheck className="h-3 w-3" />
                    {isId ? 'Baca Semua' : 'Mark All Read'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-elevated)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {isPlayer ? (
              <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                {loading && items.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[var(--text-muted)]">
                    {isId ? 'Memuat...' : 'Loading...'}
                  </p>
                ) : items.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[var(--text-muted)]">
                    {isId ? 'Belum ada notifikasi.' : 'No notifications yet.'}
                  </p>
                ) : (
                  items.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => {
                        if (!n.is_read) handleMarkOneRead(n.id);
                      }}
                      className={`rounded-2xl border p-3 text-xs space-y-1 transition ${
                        n.is_read
                          ? 'border-[var(--border-warm)] bg-[var(--bg-surface-soft)] opacity-80'
                          : 'border-[var(--gold)] bg-[var(--gold-soft)]/40'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-bold text-[var(--text-primary)]">{n.title}</p>
                        {!n.is_read && (
                          <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[var(--primary)]" />
                        )}
                      </div>
                      <p className="leading-relaxed text-[var(--text-secondary)]">{n.body}</p>
                      <div className="flex items-center justify-between pt-1 text-[10px] text-[var(--text-muted)]">
                        <span>
                          {new Date(n.created_at).toLocaleString(isId ? 'id-ID' : 'en-US', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        {n.link_url && (
                          <Link
                            href={n.link_url}
                            onClick={() => setOpen(false)}
                            className="font-bold text-[var(--primary)] hover:underline"
                          >
                            {isId ? 'Buka →' : 'Open →'}
                          </Link>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            ) : canBroadcast ? (
              <form onSubmit={handleSendAnnouncement} className="p-5 space-y-3">
                {sentNotice && (
                  <p className="rounded-xl bg-[var(--success-soft)] px-3 py-2 text-xs font-bold text-[var(--success)]">
                    {sentNotice}
                  </p>
                )}

                <div>
                  <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                    {isId ? 'Target Penerima' : 'Target Audience'}
                  </label>
                  <select
                    value={annTarget}
                    onChange={(e) =>
                      setAnnTarget(e.target.value as 'all_players' | 'tournament')
                    }
                    className="mt-1 w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-xs font-semibold outline-none"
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
                      className="mt-1 w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-xs font-semibold outline-none"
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
                    className="mt-1 w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm outline-none"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                    {isId ? 'Pesan' : 'Message'}
                  </label>
                  <textarea
                    rows={3}
                    required
                    maxLength={600}
                    value={annBody}
                    onChange={(e) => setAnnBody(e.target.value)}
                    placeholder={
                      isId ? 'Tulis informasi untuk player...' : 'Write announcement details...'
                    }
                    className="mt-1 w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm outline-none"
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
                    <Send className="h-3.5 w-3.5 text-[var(--gold)]" />
                  )}
                  {isId ? 'Kirim Pengumuman' : 'Send Announcement'}
                </button>
              </form>
            ) : null}
          </div>
        </div>
      )}
    </>
  );
}

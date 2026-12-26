'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Bell, CheckCheck, RefreshCw } from 'lucide-react';
import PlayerShell from '@/components/PlayerShell';
import { useApp } from '@/context/AppContext';
import { usePlayerData } from '@/context/PlayerDataContext';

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

export default function PlayerNotificationsPage() {
  const { settings, haptic } = useApp();
  const { setUnreadCount } = usePlayerData();
  const isId = settings.language === 'id';

  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadNotifications = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    try {
      const res = await fetch('/api/notifications', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        const nextItems = Array.isArray(data?.notifications) ? data.notifications : [];
        const nextUnread = Number(data?.unreadCount || 0);
        setItems(nextItems);
        setUnread(nextUnread);
        setUnreadCount(nextUnread);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [setUnreadCount]);

  useEffect(() => {
    loadNotifications(false);
  }, [loadNotifications]);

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
      setUnread(0);
      setUnreadCount(0);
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
      const nextUnread = Number(data?.unreadCount || 0);
      setUnread(nextUnread);
      setUnreadCount(nextUnread);
    }
  };

  return (
    <PlayerShell title={isId ? 'Notifikasi' : 'Notifications'}>
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/player"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--primary)] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {isId ? 'Kembali' : 'Back'}
          </Link>

          <div className="flex items-center gap-1.5">
            {unread > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1 rounded-full bg-[var(--gold-soft)] border border-[var(--gold)]/60 px-3 py-1.5 text-[11px] font-bold text-[var(--primary)]"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                {isId ? 'Tandai Semua Dibaca' : 'Mark All Read'}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                haptic();
                loadNotifications(true);
              }}
              aria-label="Refresh notifications"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-warm)] bg-[var(--bg-surface)] text-[var(--primary)]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="space-y-2.5">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-20 rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] animate-pulse"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-8 text-center space-y-2">
            <Bell className="mx-auto h-8 w-8 text-[var(--gold)]" />
            <p className="font-display text-sm font-bold">
              {isId ? 'Belum Ada Notifikasi' : 'No Notifications Yet'}
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              {isId
                ? 'Info tautan match baru dan pengumuman komunitas akan muncul di sini.'
                : 'Newly linked matches and community announcements will appear here.'}
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {items.map((n) => (
              <div
                key={n.id}
                onClick={() => {
                  if (!n.is_read) handleMarkOneRead(n.id);
                }}
                className={`rounded-3xl border p-4 text-xs space-y-1.5 transition cursor-pointer ${
                  n.is_read
                    ? 'border-[var(--border-warm)] bg-[var(--bg-surface)] opacity-85'
                    : 'border-[var(--gold)] bg-[var(--gold-soft)]/45 shadow-xs'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-display text-sm font-bold text-[var(--text-primary)]">
                    {n.title}
                  </p>
                  {!n.is_read && (
                    <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--primary)]" />
                  )}
                </div>
                <p className="leading-relaxed text-[var(--text-secondary)]">{n.body}</p>
                <div className="flex items-center justify-between pt-1 text-[11px] text-[var(--text-muted)]">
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
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!n.is_read) handleMarkOneRead(n.id);
                      }}
                      className="font-bold text-[var(--primary)] hover:underline"
                    >
                      {isId ? 'Buka →' : 'Open →'}
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </PlayerShell>
  );
}

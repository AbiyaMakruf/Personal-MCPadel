'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, Megaphone } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useOptionalPlayerData } from '@/context/PlayerDataContext';

export default function NotificationBell() {
  const { currentAccount, isPlayer, isDemo, haptic } = useApp();
  const playerData = useOptionalPlayerData();
  const [fallbackUnread, setFallbackUnread] = useState(0);

  useEffect(() => {
    if (!isPlayer || playerData) return;
    fetch('/api/notifications', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setFallbackUnread(Number(d.unreadCount || 0));
      })
      .catch(() => {});
  }, [isPlayer, playerData]);

  if (!currentAccount || isDemo) return null;

  const unreadCount = playerData ? playerData.unreadCount : fallbackUnread;
  const href = isPlayer ? '/player/notifications' : '/announcements';

  return (
    <Link
      href={href}
      onClick={() => haptic()}
      aria-label={isPlayer ? 'Notifications' : 'Announcements'}
      className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] text-[var(--primary)] hover:bg-[var(--bg-elevated)] transition"
    >
      {isPlayer ? <Bell className="h-4 w-4" /> : <Megaphone className="h-4 w-4" />}
      {isPlayer && unreadCount > 0 && (
        <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--danger)] px-1 text-[9px] font-extrabold text-white">
          {unreadCount > 9 ? '9+' : unreadCount}
        </span>
      )}
    </Link>
  );
}

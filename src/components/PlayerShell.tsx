'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { BarChart3, History, User } from 'lucide-react';
import NotificationBell from '@/components/NotificationBell';
import { useApp } from '@/context/AppContext';

export default function PlayerShell({
  title,
  children,
}: {
  title?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { isAuthenticated, isPlayer, hydrated, settings, haptic } = useApp();
  const isId = settings.language === 'id';

  useEffect(() => {
    if (!hydrated) return;
    if (!isAuthenticated) {
      router.replace('/login');
    } else if (!isPlayer) {
      router.replace('/');
    }
  }, [hydrated, isAuthenticated, isPlayer, router]);

  if (!hydrated || !isAuthenticated || !isPlayer) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-[var(--bg-page)] mc-net-pattern">
        <div className="h-12 w-12 rounded-full border-4 border-[var(--gold)] border-t-[var(--primary)] animate-spin" />
      </div>
    );
  }

  const tabs = [
    { href: '/player', label: isId ? 'Riwayat' : 'History', icon: History, active: pathname === '/player' },
    {
      href: '/player/stats',
      label: isId ? 'Statistik' : 'Stats',
      icon: BarChart3,
      active: pathname.startsWith('/player/stats'),
    },
    {
      href: '/player/profile',
      label: isId ? 'Profil' : 'Profile',
      icon: User,
      active: pathname.startsWith('/player/profile'),
    },
  ];

  return (
    <div className="min-h-dvh w-full flex flex-col bg-[var(--bg-page)] text-[var(--text-primary)] mc-net-pattern">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-warm)] bg-[var(--bg-surface)]/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between gap-2 px-4">
          <Link href="/player" onClick={() => haptic()} className="flex items-center gap-2 min-w-0">
            <img
              src="/logo.jpeg"
              alt="MC Padel"
              className="h-8 w-8 shrink-0 rounded-full object-cover ring-2 ring-[var(--gold)]"
            />
            <div className="min-w-0 leading-tight">
              <span className="block font-display text-base font-extrabold text-[var(--primary)] truncate">
                {title || 'MC Padel'}
              </span>
              <span className="block font-script text-[11px] text-[var(--text-secondary)] truncate">
                {isId ? 'Player Area' : 'Player Area'}
              </span>
            </div>
          </Link>
          <NotificationBell />
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-4 pb-24">{children}</main>

      {/* 3-Tab Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border-warm)] bg-[var(--bg-surface)]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto grid h-16 max-w-2xl grid-cols-3 gap-1 px-3 py-1.5">
          {tabs.map((t) => {
            const Icon = t.icon;
            return (
              <Link
                key={t.href}
                href={t.href}
                onClick={() => haptic()}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl transition ${
                  t.active
                    ? 'bg-[var(--primary-soft)] text-[var(--primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="h-4.5 w-4.5" />
                <span className="text-[11px] font-bold">{t.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

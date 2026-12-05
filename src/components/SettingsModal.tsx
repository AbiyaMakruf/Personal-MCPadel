'use client';

import React from 'react';
import { X, Sun, Moon, Smartphone, Globe, Sparkles, Instagram, MessageSquare, LogOut } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { WinnerHighlightStyle } from '@/types/tournament';
import SelectField from '@/components/SelectField';

export default function SettingsModal() {
  const { openSettings, setOpenSettings, settings, updateSettings, logout, haptic } = useApp();

  if (!openSettings) return null;

  const isId = settings.language === 'id';

  const highlightOptions: { value: WinnerHighlightStyle; label: string }[] = [
    { value: 'none', label: isId ? 'Tidak ada' : 'None' },
    { value: 'gold_border', label: isId ? 'Bingkai Emas' : 'Gold Border' },
    { value: 'burgundy_badge', label: isId ? 'Lencana Burgundy' : 'Burgundy Badge' },
    { value: 'emerald_glow', label: isId ? 'Sorotan Hijau' : 'Emerald Glow' },
  ];

  const cardHighlightClass =
    settings.winnerHighlight === 'gold_border'
      ? 'ring-2 ring-[var(--gold)] bg-[var(--gold-soft)]/40'
      : settings.winnerHighlight === 'burgundy_badge'
      ? 'ring-2 ring-[var(--primary)] bg-[var(--primary-soft)]/50'
      : settings.winnerHighlight === 'emerald_glow'
      ? 'ring-2 ring-[var(--success)] bg-[var(--success-soft)]/50'
      : 'bg-[var(--bg-surface-soft)]';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] shadow-2xl animate-mc-pop">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--border-warm)] bg-[var(--bg-surface)] px-5 py-4">
          <div className="flex items-center gap-2">
            <img src="/logo.jpeg" alt="MC Padel" className="h-7 w-7 rounded-full object-cover" />
            <h2 className="font-display text-lg font-bold">
              {isId ? 'Pengaturan Aplikasi' : 'App Settings'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setOpenSettings(false)}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-5">
          {/* Configuration */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {isId ? 'Konfigurasi' : 'Configuration'}
            </h3>

            {/* Language */}
            <div className="flex items-center justify-between rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-4 py-3">
              <div className="flex items-center gap-3">
                <Globe className="h-4.5 w-4.5 text-[var(--primary)]" />
                <span className="text-sm font-medium">{isId ? 'Bahasa' : 'Language'}</span>
              </div>
              <SelectField
                value={settings.language}
                onChange={(e) => {
                  haptic();
                  updateSettings({ language: e.target.value as 'en' | 'id' });
                }}
                compact
                className="rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm font-medium outline-none"
              >
                <option value="en">English</option>
                <option value="id">Bahasa Indonesia</option>
              </SelectField>
            </div>

            {/* Theme */}
            <div className="flex items-center justify-between rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-4 py-3">
              <div className="flex items-center gap-3">
                {settings.theme === 'light' ? (
                  <Sun className="h-4.5 w-4.5 text-[var(--gold)]" />
                ) : (
                  <Moon className="h-4.5 w-4.5 text-[var(--gold)]" />
                )}
                <span className="text-sm font-medium">
                  {isId ? 'Mode Tampilan' : 'Theme Mode'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  haptic();
                  updateSettings({ theme: settings.theme === 'light' ? 'dark' : 'light' });
                }}
                className="rounded-xl bg-[var(--primary)] px-3.5 py-1.5 text-xs font-bold text-[#F7F2E7] transition hover:bg-[var(--primary-hover)]"
              >
                {settings.theme === 'light'
                  ? isId
                    ? 'Mode Terang'
                    : 'Light Mode'
                  : isId
                  ? 'Mode Gelap'
                  : 'Dark Mode'}
              </button>
            </div>

            {/* Haptics */}
            <div className="flex items-center justify-between rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-4 py-3">
              <div className="flex items-center gap-3">
                <Smartphone className="h-4.5 w-4.5 text-[var(--primary)]" />
                <span className="text-sm font-medium">{isId ? 'Getaran Haptik' : 'Haptics'}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  const next = !settings.haptics;
                  updateSettings({ haptics: next });
                  if (next) haptic();
                }}
                className={`h-6 w-11 rounded-full transition p-0.5 ${
                  settings.haptics ? 'bg-[var(--primary)]' : 'bg-[var(--border-strong)]'
                }`}
              >
                <div
                  className={`h-5 w-5 rounded-full bg-white transition-transform ${
                    settings.haptics ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </section>

          {/* Customize Game Card */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                {isId ? 'Kustomisasi Kartu Match' : 'Customize Game Card'}
              </h3>
              <span className="text-[11px] text-[var(--text-muted)]">
                {isId ? 'Perangkat ini' : 'Local device'}
              </span>
            </div>

            <div className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--gold)]" />
                  {isId ? 'Sorotan Pemenang' : 'Winner Highlight'}
                </span>
                <SelectField
                  value={settings.winnerHighlight}
                  onChange={(e) => {
                    haptic();
                    updateSettings({ winnerHighlight: e.target.value as WinnerHighlightStyle });
                  }}
                  compact
                  className="rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium outline-none"
                >
                  {highlightOptions.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </SelectField>
              </div>

              {/* Live Preview Card */}
              <div className="rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-2.5 sm:p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-[var(--primary)]">
                    {isId ? 'Court 1 · Pratinjau' : 'Court 1 · Preview'}
                  </span>
                  {settings.winnerHighlight === 'burgundy_badge' && (
                    <span className="rounded-full bg-[var(--primary)] px-2 py-0.5 text-[10px] font-bold text-[#F7F2E7]">
                      {isId ? 'MENANG' : 'WIN'}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5 sm:gap-2 text-xs">
                  <div className={`min-w-0 rounded-lg p-2 ${cardHighlightClass}`}>
                    <p className="font-semibold truncate">{isId ? 'Pemain A' : 'Player A'}</p>
                    <p className="font-semibold truncate">{isId ? 'Pemain B' : 'Player B'}</p>
                  </div>
                  <div className="flex items-center gap-1 font-display text-sm sm:text-base font-extrabold shrink-0">
                    <span className="rounded-lg bg-[var(--primary)] px-2 py-1 text-[#F7F2E7]">
                      12
                    </span>
                    <span className="text-[var(--text-muted)]">-</span>
                    <span className="rounded-lg bg-[var(--bg-elevated)] px-2 py-1">09</span>
                  </div>
                  <div className="min-w-0 rounded-lg bg-[var(--bg-surface-soft)] p-2 text-right">
                    <p className="font-semibold truncate">{isId ? 'Pemain C' : 'Player C'}</p>
                    <p className="font-semibold truncate">{isId ? 'Pemain D' : 'Player D'}</p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Info & Community */}
          <section className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {isId ? 'Komunitas MC Padel' : 'MC Padel Community'}
            </h3>
            <div className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] divide-y divide-[var(--border-warm)]">
              <div className="flex items-center justify-between px-4 py-3 text-sm">
                <span className="flex items-center gap-2.5">
                  <Instagram className="h-4 w-4 text-[var(--primary)]" />
                  Instagram
                </span>
                <a
                  href="https://www.instagram.com/mcpadelbandung"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-bold text-[var(--primary)] underline decoration-[var(--gold)] underline-offset-2 hover:opacity-80"
                >
                  @mcpadelbandung
                </a>
              </div>
              <div className="flex items-center justify-between px-4 py-3 text-sm">
                <span className="flex items-center gap-2.5">
                  <MessageSquare className="h-4 w-4 text-[var(--primary)]" />
                  {isId ? 'Versi Aplikasi' : 'App Version'}
                </span>
                <span className="text-xs font-bold text-[var(--primary)]">v2.0.0</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                haptic();
                setOpenSettings(false);
                logout();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[var(--danger)]/40 bg-[var(--danger-soft)] py-3 text-xs font-bold text-[var(--danger)]"
            >
              <LogOut className="h-4 w-4" />
              {isId ? 'Keluar Akun Organizer' : 'Sign Out'}
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}

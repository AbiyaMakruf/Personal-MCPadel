'use client';

import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  RefreshCw,
  Share2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { LeaderboardEntry, Tournament } from '@/types/tournament';
import { exportTournamentToExcel, exportTournamentToPdf } from '@/lib/exports';
import { useApp } from '@/context/AppContext';

export function ExportPdfModal({
  tournament,
  leaderboard,
  onClose,
}: {
  tournament: Tournament;
  leaderboard: LeaderboardEntry[];
  onClose: () => void;
}) {
  const { haptic, settings } = useApp();
  const isId = settings.language === 'id';
  const [inColor, setInColor] = useState(true);
  const [compactView, setCompactView] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(true);
  const [exporting, setExporting] = useState(false);

  const handleExport = async () => {
    haptic();
    setExporting(true);
    try {
      await exportTournamentToPdf(tournament, leaderboard, {
        inColor,
        compactView,
        showLeaderboard,
      });
      onClose();
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 shadow-2xl animate-mc-pop space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-[var(--primary)]" />
            <h2 className="font-display text-lg font-bold">
              {isId ? 'Ekspor PDF' : 'Export PDF'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-elevated)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2.5">
          {[
            {
              label: isId
                ? 'Berwarna (MC Padel Burgundy & Emas)'
                : 'In color (MC Padel Burgundy & Gold)',
              checked: inColor,
              set: setInColor,
            },
            {
              label: isId ? 'Tampilan ringkas' : 'Compact view',
              checked: compactView,
              set: setCompactView,
            },
            {
              label: isId ? 'Tampilkan klasemen' : 'Show leaderboard',
              checked: showLeaderboard,
              set: setShowLeaderboard,
            },
          ].map((opt) => (
            <label
              key={opt.label}
              className="flex items-center justify-between rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-4 py-3 text-sm font-medium cursor-pointer"
            >
              <span>{opt.label}</span>
              <input
                type="checkbox"
                checked={opt.checked}
                onChange={(e) => opt.set(e.target.checked)}
                className="h-4 w-4 accent-[var(--primary)]"
              />
            </label>
          ))}
        </div>

        <button
          type="button"
          disabled={exporting}
          onClick={handleExport}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--primary)] py-3.5 text-sm font-bold text-[#F7F2E7] hover:bg-[var(--primary-hover)] disabled:opacity-60"
        >
          <Download className="h-4 w-4 text-[var(--gold)]" />
          {exporting
            ? isId
              ? 'Membuat PDF...'
              : 'Generating PDF...'
            : isId
            ? 'Unduh PDF'
            : 'Download PDF'}
        </button>
      </div>
    </div>
  );
}

export function ExportExcelModal({
  tournament,
  leaderboard,
  onClose,
}: {
  tournament: Tournament;
  leaderboard: LeaderboardEntry[];
  onClose: () => void;
}) {
  const { haptic, settings } = useApp();
  const isId = settings.language === 'id';
  const [downloading, setDownloading] = useState(false);

  const handleExport = async () => {
    haptic();
    setDownloading(true);
    try {
      await exportTournamentToExcel(tournament, leaderboard);
      onClose();
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 shadow-2xl animate-mc-pop space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-[var(--success)]" />
            <h2 className="font-display text-lg font-bold">
              {isId ? 'Ekspor Excel (.xlsx)' : 'Export Excel (.xlsx)'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-elevated)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] p-4 text-xs text-[var(--text-secondary)] space-y-1">
          <p className="font-bold text-[var(--text-primary)]">
            {tournament.name.replace(/[^a-z0-9_-]/gi, '_')}.xlsx
          </p>
          <p>
            {isId
              ? 'Siap diunduh dengan sheet Klasemen, Hasil Match, dan Info Turnamen.'
              : 'Ready to download with Leaderboard, Match Results, and Tournament Info sheets.'}
          </p>
        </div>

        <button
          type="button"
          disabled={downloading}
          onClick={handleExport}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--primary)] py-3.5 text-sm font-bold text-[#F7F2E7] hover:bg-[var(--primary-hover)] disabled:opacity-60"
        >
          <Download className="h-4 w-4 text-[var(--gold)]" />
          {downloading
            ? isId
              ? 'Menyiapkan .xlsx...'
              : 'Preparing .xlsx...'
            : isId
            ? 'Unduh Excel'
            : 'Download Excel'}
        </button>
      </div>
    </div>
  );
}

export function ShareAdminModal({
  tournament,
  adminKey,
  onRotateKey,
  onClose,
}: {
  tournament: Tournament;
  adminKey: string;
  onRotateKey: () => void;
  onClose: () => void;
}) {
  const { haptic, settings } = useApp();
  const isId = settings.language === 'id';
  const [copied, setCopied] = useState(false);

  const adminUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/tournament/${tournament.id}?k=${adminKey}`
      : `https://mcpadel.vercel.app/tournament/${tournament.id}?k=${adminKey}`;

  // Sync latest snapshot + adminKey immediately so co-admin links resolve from Neon Postgres
  useEffect(() => {
    if (!adminKey) return;
    fetch(`/api/tournaments/${tournament.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tournament: { ...tournament, adminKey } }),
    }).catch(() => {});
  }, [tournament, adminKey]);

  const handleCopy = async () => {
    haptic();
    await navigator.clipboard?.writeText(adminUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleShare = async () => {
    haptic();
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Co-Admin · ${tournament.name}`,
          text: isId
            ? `Link Co-Admin untuk input skor ${tournament.name} di MC Padel:`
            : `Co-Admin link to enter match scores for ${tournament.name} on MC Padel:`,
          url: adminUrl,
        });
        return;
      } catch {
        // fallback to copy
      }
    }
    handleCopy();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 shadow-2xl animate-mc-pop space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[var(--primary)]" />
            <h2 className="font-display text-lg font-bold">
              {isId ? 'Bagikan Akses Admin' : 'Share Admin Access'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-elevated)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col items-center rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] p-5">
          <div className="rounded-2xl bg-white p-3 shadow-xs border border-[var(--border-warm)]">
            <QRCodeSVG
              value={adminUrl}
              size={165}
              level="M"
              fgColor="#6B1D26"
              bgColor="#FFFFFF"
            />
          </div>
          <p className="mt-3 text-center text-xs leading-relaxed text-[var(--text-secondary)]">
            {isId
              ? 'Bagikan link atau QR ini ke Co-Admin lapangan. Mereka bisa langsung bantu input skor turnamen ini tanpa perlu login akun utama.'
              : 'Share this link or QR code with a court Co-Admin. They can enter match scores for this tournament directly without logging into the main account.'}
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2">
          <input
            type="text"
            readOnly
            value={adminUrl}
            className="min-w-0 flex-1 bg-transparent text-xs font-mono text-[var(--text-secondary)] outline-none"
          />
          <button
            type="button"
            onClick={handleCopy}
            className="shrink-0 flex items-center gap-1 rounded-xl bg-[var(--primary)] px-3 py-1.5 text-xs font-bold text-[#F7F2E7]"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? (isId ? 'Tersalin' : 'Copied') : isId ? 'Salin Link' : 'Copy Link'}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleShare}
            className="flex items-center justify-center gap-2 rounded-2xl bg-[var(--primary)] py-3 text-xs font-bold text-[#F7F2E7]"
          >
            <Share2 className="h-4 w-4" />
            {isId ? 'Bagikan Link' : 'Share Link'}
          </button>
          <button
            type="button"
            onClick={() => {
              haptic();
              onRotateKey();
            }}
            className="flex items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] py-3 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[var(--primary)]" />
            {isId ? 'Reset Link' : 'Reset Link'}
          </button>
        </div>
      </div>
    </div>
  );
}

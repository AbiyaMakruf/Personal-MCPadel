'use client';

import React, { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, Download, Image as ImageIcon, Share2, Upload, X } from 'lucide-react';
import { LeaderboardEntry, Tournament } from '@/types/tournament';
import {
  IMAGE_ASPECT_RATIOS,
  ImageAspectRatio,
  LEADERBOARD_IMAGE_TEMPLATES,
  renderLeaderboardCanvas,
} from '@/lib/exports';
import { useApp } from '@/context/AppContext';

interface ShareModalProps {
  tournament: Tournament;
  leaderboard: LeaderboardEntry[];
  onClose: () => void;
}

export default function ShareModal({ tournament, leaderboard, onClose }: ShareModalProps) {
  const { haptic, settings, dbConnected } = useApp();
  const isId = settings.language === 'id';

  const [tab, setTab] = useState<'link' | 'templates'>('link');
  const [copied, setCopied] = useState(false);
  const [selectedTemplateIdx, setSelectedTemplateIdx] = useState(0);
  const [aspectRatio, setAspectRatio] = useState<ImageAspectRatio>('16:9');
  const [startIndex, setStartIndex] = useState(0);
  const [maxPlayers, setMaxPlayers] = useState(() =>
    leaderboard.length > 6 ? 6 : Math.max(1, leaderboard.length)
  );
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const selectedTemplate =
    LEADERBOARD_IMAGE_TEMPLATES[selectedTemplateIdx] || LEADERBOARD_IMAGE_TEMPLATES[0];
  const totalPlayers = leaderboard.length;
  const maxAvailableFromStart = Math.max(1, totalPlayers - startIndex);
  const clampedMaxPlayers = Math.min(Math.max(1, maxPlayers), maxAvailableFromStart);

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/live/${tournament.id}`
      : `https://mcpadel.vercel.app/live/${tournament.id}`;

  // Ensure the latest tournament snapshot is synced for short code lookup
  useEffect(() => {
    fetch(`/api/tournaments/${tournament.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tournament }),
    }).catch(() => {});
  }, [tournament]);

  useEffect(() => {
    if (totalPlayers === 0) return;
    setStartIndex((prev) => Math.min(prev, Math.max(0, totalPlayers - 1)));
    setMaxPlayers((prev) =>
      Math.min(Math.max(1, prev), totalPlayers)
    );
  }, [totalPlayers]);

  useEffect(() => {
    if (tab !== 'templates' || !canvasRef.current) return;
    renderLeaderboardCanvas(canvasRef.current, tournament, leaderboard, selectedTemplate, {
      aspectRatio,
      startIndex,
      maxPlayers: clampedMaxPlayers,
      photoDataUrl,
      isId,
    });
  }, [
    tab,
    selectedTemplate,
    aspectRatio,
    startIndex,
    clampedMaxPlayers,
    photoDataUrl,
    tournament,
    leaderboard,
    isId,
  ]);

  const handleCopy = async () => {
    haptic();
    await navigator.clipboard?.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleNativeShare = async () => {
    haptic();
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${tournament.name} · MC Padel`,
          text: isId
            ? `Ikuti skor & klasemen langsung ${tournament.name} di MC Padel!`
            : `Follow live scores & standings for ${tournament.name} on MC Padel!`,
          url: shareUrl,
        });
        return;
      } catch {
        // fallback to copy
      }
    }
    handleCopy();
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setPhotoDataUrl(String(reader.result));
    reader.readAsDataURL(file);
  };

  const getExportFilename = () => {
    const safeName = tournament.name.replace(/[^a-z0-9]/gi, '_') || 'mcpadel';
    const ratioSlug = aspectRatio.replace(':', 'x');
    if (selectedTemplate.supportsRange && totalPlayers > 0) {
      return `${safeName}_${ratioSlug}_top${clampedMaxPlayers}.png`;
    }
    return `${safeName}_${ratioSlug}_podium.png`;
  };

  const handleDownloadImage = () => {
    haptic();
    if (!canvasRef.current) return;
    const url = canvasRef.current.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = getExportFilename();
    a.click();
  };

  const handleShareImage = async () => {
    haptic();
    if (!canvasRef.current) return;
    const filename = getExportFilename();

    const blob = await new Promise<Blob | null>((resolve) =>
      canvasRef.current?.toBlob((b) => resolve(b), 'image/png')
    );

    if (blob && typeof navigator !== 'undefined' && navigator.share) {
      const file = new File([blob], filename, { type: 'image/png' });
      try {
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: `${tournament.name} · MC Padel`,
          });
          return;
        }
      } catch {
        // user cancelled or unsupported — fall back to download
      }
    }

    handleDownloadImage();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] shadow-2xl animate-mc-pop">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--border-warm)] bg-[var(--bg-surface)] px-5 py-4">
          <h2 className="font-display text-lg font-bold">
            {isId ? 'Bagikan Turnamen' : 'Share Tournament'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-elevated)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="px-5 pt-4">
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[var(--bg-elevated)] p-1">
            <button
              type="button"
              onClick={() => setTab('link')}
              className={`rounded-xl py-2 text-xs font-bold transition ${
                tab === 'link'
                  ? 'bg-[var(--bg-surface)] text-[var(--primary)] shadow-xs'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              {isId ? 'QR & Link Live' : 'QR & Live Link'}
            </button>
            <button
              type="button"
              onClick={() => setTab('templates')}
              className={`rounded-xl py-2 text-xs font-bold transition ${
                tab === 'templates'
                  ? 'bg-[var(--bg-surface)] text-[var(--primary)] shadow-xs'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              {isId
                ? `Template Gambar (${LEADERBOARD_IMAGE_TEMPLATES.length})`
                : `Image Templates (${LEADERBOARD_IMAGE_TEMPLATES.length})`}
            </button>
          </div>
        </div>

        {tab === 'link' ? (
          <div className="p-5 space-y-5">
            <div className="flex flex-col items-center rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] p-6">
              <div className="rounded-2xl bg-white p-3 shadow-sm border border-[var(--border-warm)]">
                <QRCodeSVG
                  value={shareUrl}
                  size={180}
                  level="M"
                  fgColor="#6B1D26"
                  bgColor="#FFFFFF"
                />
              </div>
              <p className="mt-3 text-center text-xs text-[var(--text-secondary)]">
                {isId
                  ? 'Scan QR code untuk melihat skor & klasemen langsung'
                  : 'Scan QR code to view live matches & leaderboard'}
              </p>
            </div>

            <div className="flex items-center gap-2 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2">
              <input
                type="text"
                readOnly
                value={shareUrl}
                className="min-w-0 flex-1 bg-transparent text-xs text-[var(--text-secondary)] outline-none"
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

            {!dbConnected && (
              <p className="rounded-xl bg-[var(--gold-soft)]/40 px-3 py-2 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                {isId ? (
                  <>
                    Short code link aktif di server ini. Hubungkan Neon Postgres (
                    <code className="font-mono font-bold">DATABASE_URL</code>) di Vercel agar link
                    pendek permanen di semua perangkat.
                  </>
                ) : (
                  <>
                    Short link is active on this server. Connect Neon Postgres (
                    <code className="font-mono font-bold">DATABASE_URL</code>) on Vercel so short
                    links persist permanently across all devices.
                  </>
                )}
              </p>
            )}

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleNativeShare}
                className="flex items-center justify-center gap-2 rounded-2xl bg-[var(--primary)] py-3 text-sm font-bold text-[#F7F2E7]"
              >
                <Share2 className="h-4 w-4" />
                {isId ? 'Bagikan' : 'Share'}
              </button>
              <button
                type="button"
                onClick={() => setTab('templates')}
                className="flex items-center justify-center gap-2 rounded-2xl border border-[var(--gold)] bg-[var(--gold-soft)] py-3 text-sm font-bold text-[var(--primary)]"
              >
                <ImageIcon className="h-4 w-4" />
                {isId ? 'Pilih Template' : 'Select Template'}
              </button>
            </div>
          </div>
        ) : (
          <div className="p-5 space-y-3.5">
            {/* Template selector carousel */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  {isId ? 'Gaya Overlay' : 'Overlay Style'}
                </span>
                <span className="rounded-full bg-[var(--gold-soft)]/50 px-2 py-0.5 text-[10px] font-bold text-[var(--primary)]">
                  {photoDataUrl
                    ? isId
                      ? 'Dengan Foto'
                      : 'With Photo'
                    : isId
                    ? 'PNG Transparan'
                    : 'Transparent PNG'}
                </span>
              </div>
              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                {LEADERBOARD_IMAGE_TEMPLATES.map((tpl, idx) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      haptic();
                      setSelectedTemplateIdx(idx);
                    }}
                    className={`shrink-0 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                      selectedTemplateIdx === idx
                        ? 'border-[var(--primary)] bg-[var(--primary)] text-[#F7F2E7]'
                        : 'border-[var(--border-warm)] bg-[var(--bg-surface-soft)] text-[var(--text-primary)]'
                    }`}
                  >
                    {idx + 1}. {isId ? tpl.nameId : tpl.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Aspect Ratio Selector (IG Landscape / 1:1 / Feed / Story) */}
            <div className="grid grid-cols-4 gap-1.5">
              {IMAGE_ASPECT_RATIOS.map((ratio) => {
                const active = aspectRatio === ratio.id;
                const shortLabel =
                  ratio.id === '16:9'
                    ? isId
                      ? 'Lanskap'
                      : 'Landscape'
                    : ratio.id === '1:1'
                    ? isId
                      ? 'Kotak'
                      : 'Square'
                    : ratio.id === '4:5'
                    ? 'Feed'
                    : 'Story';
                return (
                  <button
                    key={ratio.id}
                    type="button"
                    onClick={() => {
                      haptic();
                      setAspectRatio(ratio.id);
                    }}
                    className={`rounded-xl border py-1.5 px-1 text-center transition ${
                      active
                        ? 'border-[var(--primary)] bg-[var(--primary)] text-[#F7F2E7]'
                        : 'border-[var(--border-warm)] bg-[var(--bg-surface-soft)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <p className="text-[11px] font-extrabold leading-tight">{ratio.id}</p>
                    <p className="text-[10px] font-medium opacity-85 leading-tight">{shortLabel}</p>
                  </button>
                );
              })}
            </div>

            {/* Canvas Preview with checkerboard transparency grid */}
            <div
              className="flex items-center justify-center rounded-2xl border border-[var(--border-warm)] p-3 overflow-hidden"
              style={{
                backgroundColor: '#1E1E1E',
                backgroundImage:
                  'repeating-conic-gradient(#2A2A2A 0% 25%, #1E1E1E 0% 50%)',
                backgroundSize: '18px 18px',
              }}
            >
              <canvas
                ref={canvasRef}
                className="max-h-[320px] max-w-full w-auto h-auto rounded-lg"
              />
            </div>

            {/* Player Count & Range Controls */}
            {selectedTemplate.supportsRange && totalPlayers > 0 && (
              <div className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="text-[11px] font-bold text-[var(--text-secondary)]">
                    {isId ? 'Tampilkan Pemain' : 'Players Shown'}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: 'Top 3', count: 3 },
                      { label: 'Top 6', count: 6 },
                      { label: 'Top 8', count: 8 },
                      { label: isId ? 'Semua' : 'All', count: totalPlayers },
                    ]
                      .filter((p, idx, arr) => p.count <= totalPlayers || idx === arr.length - 1)
                      .map((preset) => {
                        const targetCount = Math.min(preset.count, totalPlayers);
                        const isSelected = startIndex === 0 && clampedMaxPlayers === targetCount;
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => {
                              haptic();
                              setStartIndex(0);
                              setMaxPlayers(targetCount);
                            }}
                            className={`rounded-lg border px-2 py-1 text-[10px] font-bold transition ${
                              isSelected
                                ? 'border-[var(--primary)] bg-[var(--primary)] text-[#F7F2E7]'
                                : 'border-[var(--border-warm)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                  </div>
                </div>

                {totalPlayers > 3 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-0.5">
                    <div>
                      <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--text-secondary)]">
                        <span>{isId ? 'Mulai dari rank' : 'Start from rank'}</span>
                        <span className="font-bold text-[var(--primary)]">#{startIndex + 1}</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={Math.max(0, totalPlayers - 1)}
                        value={startIndex}
                        onChange={(e) => {
                          const nextStart = Number(e.target.value);
                          setStartIndex(nextStart);
                          const avail = Math.max(1, totalPlayers - nextStart);
                          if (maxPlayers > avail) setMaxPlayers(avail);
                        }}
                        className="mt-1 w-full accent-[var(--primary)]"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--text-secondary)]">
                        <span>{isId ? 'Jumlah tampil' : 'Count'}</span>
                        <span className="font-bold text-[var(--primary)]">
                          {clampedMaxPlayers} {isId ? 'pemain' : 'players'}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={maxAvailableFromStart}
                        value={clampedMaxPlayers}
                        onChange={(e) => setMaxPlayers(Number(e.target.value))}
                        className="mt-1 w-full accent-[var(--primary)]"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Actions */}
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] py-2.5 text-xs font-bold hover:bg-[var(--bg-elevated)]">
                  <Upload className="h-4 w-4 text-[var(--primary)]" />
                  {photoDataUrl
                    ? isId
                      ? 'Ganti Foto Latar'
                      : 'Change Photo'
                    : isId
                    ? 'Sisipkan Foto (Opsional)'
                    : 'Insert Photo (Optional)'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>

                {photoDataUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      haptic();
                      setPhotoDataUrl(null);
                    }}
                    aria-label={isId ? 'Hapus foto latar' : 'Remove background photo'}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] text-[var(--text-muted)] hover:text-[var(--primary)]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleShareImage}
                  className="flex items-center justify-center gap-2 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] py-3 text-xs font-bold hover:bg-[var(--bg-elevated)]"
                >
                  <Share2 className="h-4 w-4 text-[var(--primary)]" />
                  {isId ? 'Bagikan PNG' : 'Share PNG'}
                </button>

                <button
                  type="button"
                  onClick={handleDownloadImage}
                  className="flex items-center justify-center gap-2 rounded-2xl bg-[var(--primary)] py-3 text-xs font-bold text-[#F7F2E7]"
                >
                  <Download className="h-4 w-4 text-[var(--gold)]" />
                  {isId ? 'Unduh PNG' : 'Download PNG'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

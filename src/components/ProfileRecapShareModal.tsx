'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Share2, Sparkles, Upload, X } from 'lucide-react';
import { Tournament } from '@/types/tournament';
import { IMAGE_ASPECT_RATIOS, ImageAspectRatio } from '@/lib/exports';
import {
  computeProfileRecapStats,
  formatMonthKeyLabel,
  getAvailableRecapMonths,
  RECAP_TEMPLATES,
  RecapMetricKey,
  RecapPeriod,
  renderProfileRecapCanvas,
} from '@/lib/recapExport';
import SelectField from '@/components/SelectField';
import { useApp } from '@/context/AppContext';

interface ProfileRecapShareModalProps {
  tournaments: Tournament[];
  onClose: () => void;
}

export default function ProfileRecapShareModal({
  tournaments,
  onClose,
}: ProfileRecapShareModalProps) {
  const { haptic, settings } = useApp();
  const isId = settings.language === 'id';

  const availableMonths = useMemo(() => getAvailableRecapMonths(tournaments), [tournaments]);

  const [period, setPeriod] = useState<RecapPeriod>('this_month');
  const [customMonth, setCustomMonth] = useState<string>(availableMonths[0] || '');
  const [aspectRatio, setAspectRatio] = useState<ImageAspectRatio>('9:16');
  const [templateIdx, setTemplateIdx] = useState(0);
  const [customTitle, setCustomTitle] = useState('MONTHLY RECAP');
  const [customSubtitle, setCustomSubtitle] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);

  const [enabledMetrics, setEnabledMetrics] = useState<Record<RecapMetricKey, boolean>>({
    sessions: true,
    matches: true,
    uniquePlayers: true,
    topVenue: true,
    rounds: false,
    peakSchedule: false,
    topPlayers: false,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const stats = useMemo(
    () => computeProfileRecapStats(tournaments, period, customMonth, isId),
    [tournaments, period, customMonth, isId]
  );

  const selectedTemplate = RECAP_TEMPLATES[templateIdx] || RECAP_TEMPLATES[0];

  useEffect(() => {
    if (!canvasRef.current) return;
    renderProfileRecapCanvas(canvasRef.current, stats, selectedTemplate, {
      aspectRatio,
      title: customTitle.trim() || 'MC PADEL RECAP',
      subtitle: customSubtitle.trim() || stats.periodLabel,
      enabledMetrics,
      photoDataUrl,
      isId,
    });
  }, [
    stats,
    selectedTemplate,
    aspectRatio,
    customTitle,
    customSubtitle,
    enabledMetrics,
    photoDataUrl,
    isId,
  ]);

  const toggleMetric = (key: RecapMetricKey) => {
    haptic();
    setEnabledMetrics((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      // Prevent turning off every single metric
      if (!Object.values(next).some(Boolean)) return prev;
      return next;
    });
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setPhotoDataUrl(String(reader.result));
    reader.readAsDataURL(file);
  };

  const getFilename = () => {
    const slug = stats.periodLabel.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'recap';
    return `mcpadel_recap_${slug}_${aspectRatio.replace(':', 'x')}.png`;
  };

  const handleDownload = () => {
    haptic();
    if (!canvasRef.current) return;
    const a = document.createElement('a');
    a.href = canvasRef.current.toDataURL('image/png');
    a.download = getFilename();
    a.click();
  };

  const handleShare = async () => {
    haptic();
    if (!canvasRef.current) return;
    const filename = getFilename();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvasRef.current?.toBlob((b) => resolve(b), 'image/png')
    );

    if (blob && typeof navigator !== 'undefined' && navigator.share) {
      const file = new File([blob], filename, { type: 'image/png' });
      try {
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: `MC Padel Recap · ${stats.periodLabel}`,
          });
          return;
        }
      } catch {
        // fallback to download
      }
    }
    handleDownload();
  };

  const metricChips: { key: RecapMetricKey; label: string }[] = [
    { key: 'sessions', label: isId ? 'Sesi Turnamen' : 'Tournaments' },
    { key: 'matches', label: isId ? 'Match Selesai' : 'Matches' },
    { key: 'uniquePlayers', label: isId ? 'Pemain Unik' : 'Unique Players' },
    { key: 'topVenue', label: isId ? 'Venue Terfavorit' : 'Top Venue' },
    { key: 'rounds', label: isId ? 'Total Ronde' : 'Total Rounds' },
    { key: 'peakSchedule', label: isId ? 'Jam Ramai' : 'Peak Schedule' },
    { key: 'topPlayers', label: isId ? 'Top 3 Pemain' : 'Top 3 Players' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] p-5 shadow-2xl space-y-4 animate-mc-pop"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--gold-soft)] text-[var(--primary)]">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h3 className="font-display text-lg font-bold text-[var(--primary)]">
                {isId ? 'Pembuat Story Recap (SG)' : 'Recap Story Generator (SG)'}
              </h3>
              <p className="text-[11px] text-[var(--text-muted)]">
                {isId
                  ? 'PNG transparan siap tempel di Instagram Story / Feed'
                  : 'Transparent PNG ready to overlay on IG Story / Feed'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isId ? 'Tutup' : 'Close'}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-elevated)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Period Selector */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
              {isId ? 'Periode Data' : 'Period'}
            </label>
            <SelectField
              wrapperClassName="mt-1"
              value={period}
              onChange={(e) => {
                haptic();
                setPeriod(e.target.value as RecapPeriod);
              }}
              className="w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2.5 text-xs font-bold outline-none"
            >
              <option value="this_month">{isId ? 'Bulan Ini' : 'This Month'}</option>
              <option value="last_month">{isId ? 'Bulan Lalu' : 'Last Month'}</option>
              <option value="this_year">{isId ? 'Tahun Ini' : 'This Year'}</option>
              <option value="all_time">{isId ? 'Sepanjang Waktu' : 'All Time'}</option>
              <option value="custom_month">{isId ? 'Pilih Bulan...' : 'Pick Month...'}</option>
            </SelectField>
          </div>

          {period === 'custom_month' && (
            <div>
              <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                {isId ? 'Bulan' : 'Month'}
              </label>
              <SelectField
                wrapperClassName="mt-1"
                value={customMonth}
                onChange={(e) => {
                  haptic();
                  setCustomMonth(e.target.value);
                }}
                className="w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2.5 text-xs font-bold outline-none"
              >
                {availableMonths.map((mk) => (
                  <option key={mk} value={mk}>
                    {formatMonthKeyLabel(mk, isId)}
                  </option>
                ))}
              </SelectField>
            </div>
          )}
        </div>

        {/* Aspect Ratio */}
        <div>
          <label className="block text-[11px] font-bold uppercase text-[var(--text-muted)] mb-1.5">
            {isId ? 'Ukuran / Rasio' : 'Aspect Ratio'}
          </label>
          <div className="grid grid-cols-4 gap-1.5">
            {IMAGE_ASPECT_RATIOS.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  haptic();
                  setAspectRatio(r.id);
                }}
                className={`rounded-xl px-2 py-2 text-[11px] font-bold transition ${
                  aspectRatio === r.id
                    ? 'bg-[var(--primary)] text-[#F7F2E7]'
                    : 'border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] text-[var(--text-secondary)]'
                }`}
              >
                {r.id}
              </button>
            ))}
          </div>
        </div>

        {/* Template Style */}
        <div>
          <label className="block text-[11px] font-bold uppercase text-[var(--text-muted)] mb-1.5">
            {isId ? 'Gaya Template' : 'Template Style'}
          </label>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {RECAP_TEMPLATES.map((tpl, idx) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => {
                  haptic();
                  setTemplateIdx(idx);
                }}
                className={`shrink-0 rounded-xl px-3 py-2 text-xs font-bold transition ${
                  templateIdx === idx
                    ? 'bg-[var(--primary)] text-[#F7F2E7]'
                    : 'border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] text-[var(--text-secondary)]'
                }`}
              >
                {isId ? tpl.nameId : tpl.name}
              </button>
            ))}
          </div>
        </div>

        {/* Editable Title & Subtitle */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
              {isId ? 'Judul Utama' : 'Main Title'}
            </label>
            <div className="relative mt-1">
              <input
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="MONTHLY RECAP"
                className="w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] py-2 pl-3 pr-8 text-base font-semibold outline-none"
              />
              {customTitle && (
                <button
                  type="button"
                  onClick={() => setCustomTitle('')}
                  aria-label={isId ? 'Kosongkan judul' : 'Clear title'}
                  className="absolute right-2 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
              {isId ? 'Subjudul (Opsional)' : 'Subtitle (Optional)'}
            </label>
            <div className="relative mt-1">
              <input
                type="text"
                value={customSubtitle}
                onChange={(e) => setCustomSubtitle(e.target.value)}
                placeholder={stats.periodLabel}
                className="w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] py-2 pl-3 pr-8 text-base font-semibold outline-none"
              />
              {customSubtitle && (
                <button
                  type="button"
                  onClick={() => setCustomSubtitle('')}
                  aria-label={isId ? 'Kosongkan subjudul' : 'Clear subtitle'}
                  className="absolute right-2 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Metric Toggles */}
        <div>
          <label className="block text-[11px] font-bold uppercase text-[var(--text-muted)] mb-1.5">
            {isId ? 'Data yang Ditampilkan' : 'Metrics to Display'}
          </label>
          <div className="flex flex-wrap gap-1.5">
            {metricChips.map((chip) => {
              const active = enabledMetrics[chip.key];
              return (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => toggleMetric(chip.key)}
                  className={`rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                    active
                      ? 'bg-[var(--primary)] text-[#F7F2E7]'
                      : 'border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] text-[var(--text-muted)]'
                  }`}
                >
                  {active ? '✓ ' : '+ '}
                  {chip.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Canvas Preview with Checkerboard */}
        <div
          className="relative overflow-hidden rounded-2xl border border-[var(--border-warm)] flex items-center justify-center p-3"
          style={{
            backgroundImage:
              'linear-gradient(45deg, #d8cfc0 25%, transparent 25%), linear-gradient(-45deg, #d8cfc0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #d8cfc0 75%), linear-gradient(-45deg, transparent 75%, #d8cfc0 75%)',
            backgroundSize: '18px 18px',
            backgroundPosition: '0 0, 0 9px, 9px -9px, -9px 0',
            backgroundColor: '#ece4d7',
          }}
        >
          <canvas
            ref={canvasRef}
            className="max-h-[340px] w-auto max-w-full rounded-xl object-contain"
          />
          <span className="absolute top-2 right-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-bold text-white">
            {photoDataUrl ? 'Photo BG' : isId ? 'PNG Transparan' : 'Transparent PNG'}
          </span>
        </div>

        {/* Optional Photo Upload */}
        <div className="flex items-center gap-2">
          <label className="flex-1 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface-soft)] py-2.5 text-xs font-bold text-[var(--text-secondary)]">
            <Upload className="h-3.5 w-3.5" />
            {photoDataUrl
              ? isId
                ? 'Ganti Foto Latar'
                : 'Change Photo'
              : isId
              ? 'Tambah Foto Latar (Opsional)'
              : 'Add Background Photo (Optional)'}
            <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
          </label>
          {photoDataUrl && (
            <button
              type="button"
              onClick={() => {
                haptic();
                setPhotoDataUrl(null);
              }}
              className="rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2.5 text-xs font-bold text-[var(--danger)]"
            >
              {isId ? 'Transparan' : 'Transparent'}
            </button>
          )}
        </div>

        {/* Download & Share */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleDownload}
            className="flex items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] py-3 text-xs font-bold text-[var(--primary)] active:scale-95 transition"
          >
            <Download className="h-4 w-4" />
            {isId ? 'Download PNG' : 'Download PNG'}
          </button>
          <button
            type="button"
            onClick={handleShare}
            className="flex items-center justify-center gap-1.5 rounded-2xl bg-[var(--primary)] py-3 text-xs font-bold text-[#F7F2E7] shadow-sm active:scale-95 transition"
          >
            <Share2 className="h-4 w-4" />
            {isId ? 'Bagikan ke IG' : 'Share to IG'}
          </button>
        </div>
      </div>
    </div>
  );
}

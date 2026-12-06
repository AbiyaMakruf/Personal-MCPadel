'use client';

import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Trash2, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';

interface PhotoLightboxModalProps {
  photos: string[];
  activeIndex: number;
  tournamentName: string;
  onChangeIndex: (index: number) => void;
  onClose: () => void;
  onRequestDelete?: (src: string, index: number) => void;
}

export default function PhotoLightboxModal({
  photos,
  activeIndex,
  tournamentName,
  onChangeIndex,
  onClose,
  onRequestDelete,
}: PhotoLightboxModalProps) {
  const { settings, haptic } = useApp();
  const isId = settings.language === 'id';
  const [downloading, setDownloading] = useState(false);

  const safeIdx = Math.max(0, Math.min(activeIndex, photos.length - 1));
  const currentSrc = photos[safeIdx];

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && photos.length > 1) {
        onChangeIndex((safeIdx - 1 + photos.length) % photos.length);
      } else if (e.key === 'ArrowRight' && photos.length > 1) {
        onChangeIndex((safeIdx + 1) % photos.length);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [photos.length, safeIdx, onChangeIndex, onClose]);

  if (!currentSrc) return null;

  const getExtension = (mime: string, url: string): string => {
    if (mime.includes('png')) return 'png';
    if (mime.includes('webp')) return 'webp';
    if (mime.includes('gif')) return 'gif';
    if (mime.includes('heic')) return 'heic';
    if (mime.includes('heif')) return 'heif';
    if (mime.includes('jpeg') || mime.includes('jpg')) return 'jpg';
    const match = url.split('?')[0].match(/\.([a-zA-Z0-9]{2,5})$/);
    return match ? match[1].toLowerCase() : 'jpg';
  };

  const handleDownload = async () => {
    haptic();
    const safeSlug =
      tournamentName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'mc-padel';

    setDownloading(true);
    try {
      if (currentSrc.startsWith('data:')) {
        const mime = currentSrc.slice(5, currentSrc.indexOf(';'));
        const ext = getExtension(mime, currentSrc);
        const a = document.createElement('a');
        a.href = currentSrc;
        a.download = `${safeSlug}-${isId ? 'foto' : 'photo'}-${safeIdx + 1}.${ext}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        return;
      }

      const res = await fetch(currentSrc);
      if (!res.ok) throw new Error('Download failed');
      const blob = await res.blob();
      const ext = getExtension(blob.type || '', currentSrc);
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = `${safeSlug}-${isId ? 'foto' : 'photo'}-${safeIdx + 1}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(objUrl), 2000);
    } catch {
      window.open(currentSrc, '_blank', 'noopener,noreferrer');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isId ? 'Pratinjau Foto Dokumentasi' : 'Documentation Photo Preview'}
      onClick={onClose}
      className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-black/85 backdrop-blur-xs p-4 sm:p-6 animate-mc-pop"
    >
      {/* Top Bar */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex w-full max-w-2xl items-center justify-between text-white"
      >
        <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold">
          {isId ? `Foto ${safeIdx + 1} / ${photos.length}` : `Photo ${safeIdx + 1} / ${photos.length}`}
        </span>
        <button
          type="button"
          onClick={() => {
            haptic();
            onClose();
          }}
          aria-label={isId ? 'Tutup pratinjau' : 'Close preview'}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 transition"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Main Image Container */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex w-full max-w-2xl flex-1 items-center justify-center my-3"
      >
        {photos.length > 1 && (
          <button
            type="button"
            onClick={() => {
              haptic();
              onChangeIndex((safeIdx - 1 + photos.length) % photos.length);
            }}
            aria-label={isId ? 'Foto sebelumnya' : 'Previous photo'}
            className="absolute left-1 sm:left-2 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 transition"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}

        <img
          src={currentSrc}
          alt={`${isId ? 'Dokumentasi' : 'Documentation'} ${safeIdx + 1}`}
          className="max-h-[72dvh] max-w-full rounded-2xl object-contain shadow-2xl"
        />

        {photos.length > 1 && (
          <button
            type="button"
            onClick={() => {
              haptic();
              onChangeIndex((safeIdx + 1) % photos.length);
            }}
            aria-label={isId ? 'Foto berikutnya' : 'Next photo'}
            className="absolute right-1 sm:right-2 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 transition"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Bottom Action Bar */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={`grid w-full max-w-md gap-2.5 ${
          onRequestDelete ? 'grid-cols-2' : 'grid-cols-1'
        }`}
      >
        <button
          type="button"
          disabled={downloading}
          onClick={handleDownload}
          className="flex items-center justify-center gap-2 rounded-2xl bg-[var(--gold)] px-4 py-3 text-xs sm:text-sm font-extrabold text-[#2A1215] shadow-lg hover:opacity-95 disabled:opacity-60 transition"
        >
          <Download className="h-4 w-4 shrink-0" />
          <span>
            {downloading
              ? isId
                ? 'Mengunduh...'
                : 'Downloading...'
              : isId
              ? 'Unduh Foto'
              : 'Download Photo'}
          </span>
        </button>

        {onRequestDelete && (
          <button
            type="button"
            onClick={() => {
              haptic();
              onRequestDelete(currentSrc, safeIdx);
            }}
            className="flex items-center justify-center gap-2 rounded-2xl bg-[var(--danger)] px-4 py-3 text-xs sm:text-sm font-extrabold text-white shadow-lg hover:opacity-95 transition"
          >
            <Trash2 className="h-4 w-4 shrink-0" />
            <span>{isId ? 'Hapus Foto' : 'Delete Photo'}</span>
          </button>
        )}
      </div>
    </div>
  );
}

'use client';

import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface AvatarLightboxProps {
  src: string | null | undefined;
  name: string;
  username?: string;
  onClose: () => void;
}

export default function AvatarLightbox({ src, name, username, onClose }: AvatarLightboxProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={name}
      onClick={onClose}
      className="fixed inset-0 z-[120] flex flex-col items-center justify-center bg-black/85 p-6 backdrop-blur-sm animate-mc-pop"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close preview"
        className="fixed right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 transition"
      >
        <X className="h-5 w-5" />
      </button>

      <div
        onClick={(e) => e.stopPropagation()}
        className="flex flex-col items-center gap-4 text-center"
      >
        {src ? (
          <img
            src={src}
            alt={name}
            className="h-64 w-64 sm:h-80 sm:w-80 rounded-full object-cover ring-4 ring-[#D8B87E] shadow-2xl"
          />
        ) : (
          <div className="flex h-56 w-56 sm:h-64 sm:w-64 items-center justify-center rounded-full bg-gradient-to-br from-[#6B1D26] to-[#2A1215] font-display text-7xl font-extrabold text-[#F3E8D2] ring-4 ring-[#D8B87E] shadow-2xl">
            {name.slice(0, 1).toUpperCase()}
          </div>
        )}

        <div>
          <p className="font-display text-xl font-extrabold text-[#F7F2E7]">{name}</p>
          {username && <p className="text-sm font-semibold text-[#D8B87E]">@{username}</p>}
        </div>
      </div>
    </div>
  );
}

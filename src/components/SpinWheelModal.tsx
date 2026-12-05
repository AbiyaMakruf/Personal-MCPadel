'use client';

import React, { useState } from 'react';
import { Disc, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { SpinWheelItem, Tournament } from '@/types/tournament';
import { uid } from '@/lib/matchmaker';
import { useApp } from '@/context/AppContext';

interface SpinWheelModalProps {
  tournament: Tournament;
  onClose: () => void;
  onSaveWheel: (wheel: SpinWheelItem) => void;
}

const SLICE_COLORS = [
  '#6B1D26',
  '#C9A461',
  '#4E1219',
  '#D8B87E',
  '#8C2B37',
  '#A67C3B',
  '#2A1215',
  '#E6D9C2',
];

export default function SpinWheelModal({
  tournament,
  onClose,
  onSaveWheel,
}: SpinWheelModalProps) {
  const { haptic, settings } = useApp();
  const isId = settings.language === 'id';
  const [title, setTitle] = useState(
    isId ? 'Undian Acak Pemain / Hadiah' : 'Random Player / Prize Draw'
  );
  const [options, setOptions] = useState<string[]>(
    tournament.participants.map((p) => p.name)
  );
  const [newOption, setNewOption] = useState('');
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [winner, setWinner] = useState<string | null>(null);

  const validOptions = options.filter((o) => o.trim().length > 0);

  const handleAddOption = () => {
    if (!newOption.trim()) return;
    haptic();
    setOptions([...options, newOption.trim()]);
    setNewOption('');
  };

  const handleSpin = () => {
    if (spinning || validOptions.length < 2) return;
    haptic([15, 25, 15]);
    setSpinning(true);
    setWinner(null);

    const chosenIndex = Math.floor(Math.random() * validOptions.length);
    const sliceDeg = 360 / validOptions.length;
    // Pointer is at top (0 deg), calculate final angle so chosen slice lands under pointer
    const targetSliceCenter = chosenIndex * sliceDeg + sliceDeg / 2;
    const extraSpins = 360 * (5 + Math.floor(Math.random() * 3));
    const nextRotation = rotation + extraSpins + (360 - (rotation % 360)) + (360 - targetSliceCenter);

    setRotation(nextRotation);

    setTimeout(() => {
      setSpinning(false);
      const picked = validOptions[chosenIndex];
      setWinner(picked);
      haptic([20, 40, 20]);
      onSaveWheel({
        id: uid('wheel'),
        title,
        options: validOptions,
        lastWinner: picked,
        createdAt: new Date().toISOString(),
      });
    }, 3600);
  };

  // Build SVG wheel slices
  const sliceAngle = validOptions.length > 0 ? 360 / validOptions.length : 360;
  const polarToCartesian = (cx: number, cy: number, r: number, angleDeg: number) => {
    const rad = ((angleDeg - 90) * Math.PI) / 180;
    return {
      x: cx + r * Math.cos(rad),
      y: cy + r * Math.sin(rad),
    };
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] shadow-2xl animate-mc-pop">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--border-warm)] bg-[var(--bg-surface)] px-5 py-4">
            <div className="flex items-center gap-2">
            <Disc className="h-5 w-5 text-[var(--gold)]" />
            <h2 className="font-display text-lg font-bold">
              {isId ? 'Roda Undian' : 'Spin Wheel'}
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

        <div className="p-5 space-y-5">
          {/* Wheel Title */}
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {isId ? 'Judul Undian' : 'Wheel Title'}
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3.5 py-2.5 text-sm font-medium outline-none focus:border-[var(--primary)]"
            />
          </div>

          {/* Interactive SVG Wheel */}
          <div className="relative flex flex-col items-center py-2">
            {/* Pointer */}
            <div className="z-10 -mb-3 h-0 w-0 border-x-[12px] border-t-[20px] border-x-transparent border-t-[var(--primary)] drop-shadow-md" />

            <div className="relative h-64 w-64">
              <svg
                viewBox="0 0 240 240"
                className="h-full w-full drop-shadow-xl"
                style={{
                  transform: `rotate(${rotation}deg)`,
                  transition: spinning ? 'transform 3.6s cubic-bezier(0.15, 0.85, 0.25, 1)' : 'none',
                }}
              >
                {validOptions.map((opt, idx) => {
                  const startAngle = idx * sliceAngle;
                  const endAngle = startAngle + sliceAngle;
                  const start = polarToCartesian(120, 120, 114, endAngle);
                  const end = polarToCartesian(120, 120, 114, startAngle);
                  const largeArc = sliceAngle > 180 ? 1 : 0;
                  const color = SLICE_COLORS[idx % SLICE_COLORS.length];
                  const isLight = color === '#D8B87E' || color === '#E6D9C2' || color === '#C9A461';
                  const midAngle = startAngle + sliceAngle / 2;
                  const textPos = polarToCartesian(120, 120, 74, midAngle);

                  return (
                    <g key={`${opt}-${idx}`}>
                      <path
                        d={`M 120 120 L ${start.x} ${start.y} A 114 114 0 ${largeArc} 0 ${end.x} ${end.y} Z`}
                        fill={color}
                        stroke="#F7F2E7"
                        strokeWidth="1.5"
                      />
                      <text
                        x={textPos.x}
                        y={textPos.y}
                        fill={isLight ? '#2A1215' : '#F7F2E7'}
                        fontSize="10"
                        fontWeight="bold"
                        textAnchor="middle"
                        dominantBaseline="middle"
                        transform={`rotate(${midAngle - 90}, ${textPos.x}, ${textPos.y})`}
                      >
                        {opt.slice(0, 12)}
                      </text>
                    </g>
                  );
                })}
                <circle cx="120" cy="120" r="18" fill="#F7F2E7" stroke="#6B1D26" strokeWidth="4" />
              </svg>
            </div>

            {winner && (
              <div className="mt-4 flex items-center gap-2 rounded-2xl border border-[var(--gold)] bg-[var(--gold-soft)] px-4 py-2.5 text-sm font-extrabold text-[var(--primary)] animate-mc-pop">
                <Sparkles className="h-4 w-4 text-[var(--gold)]" />
                {isId ? 'Pemenang' : 'Winner'}: {winner}
              </div>
            )}

            <button
              type="button"
              onClick={handleSpin}
              disabled={spinning || validOptions.length < 2}
              className="mt-4 w-full rounded-2xl bg-[var(--primary)] py-3.5 text-sm font-extrabold text-[#F7F2E7] shadow-md hover:bg-[var(--primary-hover)] disabled:opacity-50"
            >
              {spinning
                ? isId
                  ? 'Memutar...'
                  : 'Spinning...'
                : isId
                ? 'Putar Roda'
                : 'Spin Wheel'}
            </button>
          </div>

          {/* Options Editor */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {isId ? 'Pilihan' : 'Options'} ({validOptions.length})
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder={isId ? 'Tambah pilihan...' : 'Add option...'}
                value={newOption}
                onChange={(e) => setNewOption(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddOption()}
                className="flex-1 rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm outline-none"
              />
              <button
                type="button"
                onClick={handleAddOption}
                className="rounded-xl bg-[var(--primary)] px-3.5 text-[#F7F2E7]"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-40 overflow-y-auto space-y-1.5 pt-1">
              {options.map((opt, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-1.5 text-xs font-medium"
                >
                  <span>{opt}</span>
                  <button
                    type="button"
                    onClick={() => setOptions(options.filter((_, i) => i !== idx))}
                    className="text-[var(--danger)] p-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

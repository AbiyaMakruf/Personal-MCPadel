'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, Pause, Play, Sparkles, X } from 'lucide-react';
import { Tournament } from '@/types/tournament';
import { analyzeSimulation } from '@/lib/matchmaker';
import { useApp } from '@/context/AppContext';

interface SimulationModalProps {
  tournament: Tournament;
  onClose: () => void;
}

export default function SimulationModal({ tournament, onClose }: SimulationModalProps) {
  const { settings } = useApp();
  const isId = settings.language === 'id';
  const report = analyzeSimulation(tournament);
  const fairnessText = isId
    ? report.fairnessLabel === 'Perfect'
      ? 'Sempurna'
      : report.fairnessLabel === 'Balanced'
      ? 'Seimbang'
      : 'Perlu Tinjauan'
    : report.fairnessLabel;
  const [previewRound, setPreviewRound] = useState(0);
  const [playing, setPlaying] = useState(false);

  const pMap = new Map(tournament.participants.map((p) => [p.id, p.name]));

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setPreviewRound((prev) => {
        if (prev + 1 >= tournament.rounds.length) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 1100);
    return () => clearInterval(timer);
  }, [playing, tournament.rounds.length]);

  const currentRound = tournament.rounds[previewRound];

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-surface)] shadow-2xl animate-mc-pop">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--border-warm)] bg-[var(--bg-surface)] px-5 py-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[var(--gold)]" />
            <h2 className="font-display text-lg font-bold">
              {isId ? 'Simulasi Turnamen' : 'Tournament Simulation'}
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
          {/* Fairness Banner */}
          <div className="flex items-center justify-between rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-4 py-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                {isId ? 'Keadilan Matchmaking' : 'Matchmaking Fairness'}
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                {isId ? 'Game per pemain' : 'Games per player'}: {report.minGames} – {report.maxGames}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--success-soft)] px-3 py-1 text-xs font-bold text-[var(--success)]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {fairnessText}
            </span>
          </div>

          {/* Round Preview Player */}
          {tournament.rounds.length > 0 && (
            <div className="rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">
                  {isId ? 'Pratinjau Round' : 'Preview Round'} ({previewRound + 1} /{' '}
                  {tournament.rounds.length})
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (!playing && previewRound >= tournament.rounds.length - 1) {
                        setPreviewRound(0);
                      }
                      setPlaying(!playing);
                    }}
                    className="flex items-center gap-1.5 rounded-xl bg-[var(--primary)] px-3 py-1.5 text-xs font-bold text-[#F7F2E7]"
                  >
                    {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    {playing ? (isId ? 'Jeda' : 'Pause') : isId ? 'Putar' : 'Play'}
                  </button>
                </div>
              </div>

              <input
                type="range"
                min={0}
                max={Math.max(0, tournament.rounds.length - 1)}
                value={previewRound}
                onChange={(e) => setPreviewRound(Number(e.target.value))}
                className="w-full accent-[var(--primary)]"
              />

              {currentRound && (
                <div className="space-y-2">
                  {currentRound.matches.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
                    >
                      <span className="font-bold text-[var(--primary)]">{m.courtName}</span>
                      <span className="font-medium">
                        {m.sideA.map((id) => pMap.get(id) || '?').join(' & ')}
                        <span className="mx-1.5 text-[var(--gold)] font-bold">vs</span>
                        {m.sideB.map((id) => pMap.get(id) || '?').join(' & ')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Game Distribution */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {isId ? 'Distribusi Game' : 'Game Distribution'}
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {report.gameDistribution.map((g) => (
                <div
                  key={g.id}
                  className="flex items-center justify-between rounded-xl border border-[var(--border-warm)] bg-[var(--bg-surface-soft)] px-3 py-2 text-xs"
                >
                  <span className="font-semibold truncate">{g.name}</span>
                  <span className="rounded-lg bg-[var(--primary-soft)] px-2 py-0.5 font-bold text-[var(--primary)]">
                    {g.games}G
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Partner Matrix */}
          {report.gameDistribution.length <= 16 && (
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                {isId ? 'Matriks Partner (Frekuensi Setim)' : 'Partner Matrix (Teammate Frequency)'}
              </h3>
              <div className="overflow-x-auto rounded-2xl border border-[var(--border-warm)]">
                <table className="w-full text-[11px] text-center">
                  <thead className="bg-[var(--bg-elevated)]">
                    <tr>
                      <th className="p-2 text-left">{isId ? 'Pemain' : 'Player'}</th>
                      {report.gameDistribution.map((p) => (
                        <th key={p.id} className="p-1.5 font-bold">
                          {p.name.slice(0, 4)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-warm)]">
                    {report.gameDistribution.map((p1) => (
                      <tr key={p1.id}>
                        <td className="p-2 text-left font-semibold truncate max-w-[80px]">
                          {p1.name}
                        </td>
                        {report.gameDistribution.map((p2) => {
                          const val = report.partnerMatrix[p1.id]?.[p2.id] ?? 0;
                          return (
                            <td
                              key={p2.id}
                              className={`p-1.5 ${
                                val === -1
                                  ? 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                                  : val > 0
                                  ? 'font-bold text-[var(--primary)] bg-[var(--primary-soft)]/50'
                                  : 'text-[var(--text-muted)]'
                              }`}
                            >
                              {val === -1 ? '—' : val}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

'use client';

import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';

interface PullToRefreshProps {
  onRefresh: () => Promise<void>;
  children: React.ReactNode;
  isId: boolean;
  haptic: (pattern?: number | number[]) => void;
  disabled?: boolean;
}

const THRESHOLD = 60;
const MAX_PULL = 92;

function hasScrolledAncestor(el: EventTarget | null, boundary: HTMLElement | null): boolean {
  let node = el instanceof HTMLElement ? el : null;
  while (node && node !== boundary) {
    const style = window.getComputedStyle(node);
    const overflowY = style.overflowY;
    if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollTop > 1) {
      return true;
    }
    node = node.parentElement;
  }
  return false;
}

export default function PullToRefresh({
  onRefresh,
  children,
  isId,
  haptic,
  disabled = false,
}: PullToRefreshProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const startYRef = useRef<number | null>(null);
  const startXRef = useRef<number | null>(null);
  const engagedRef = useRef(false);
  const crossedThresholdRef = useRef(false);
  const pullDistRef = useRef(0);
  const refreshingRef = useRef(false);
  const onRefreshRef = useRef(onRefresh);
  const hapticRef = useRef(haptic);

  onRefreshRef.current = onRefresh;
  hapticRef.current = haptic;

  const [pullDist, setPullDist] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const setPull = (d: number) => {
    pullDistRef.current = d;
    setPullDist(d);
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el || disabled) return;

    const resetGesture = () => {
      startYRef.current = null;
      startXRef.current = null;
      engagedRef.current = false;
      crossedThresholdRef.current = false;
    };

    const onTouchStart = (e: TouchEvent) => {
      if (refreshingRef.current || e.touches.length !== 1) return;
      if (window.scrollY > 1) return;
      const target = e.target as HTMLElement | null;
      if (
        target?.closest('[role="dialog"], [role="alertdialog"], [data-no-ptr], input, textarea, select')
      ) {
        return;
      }
      if (hasScrolledAncestor(target, el)) return;

      startYRef.current = e.touches[0].clientY;
      startXRef.current = e.touches[0].clientX;
      engagedRef.current = false;
      crossedThresholdRef.current = false;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (refreshingRef.current || startYRef.current === null || startXRef.current === null) return;
      if (window.scrollY > 1 && !engagedRef.current) {
        resetGesture();
        return;
      }

      const dy = e.touches[0].clientY - startYRef.current;
      const dx = e.touches[0].clientX - startXRef.current;

      if (!engagedRef.current) {
        if (dy < 8) return;
        if (dy <= Math.abs(dx) * 1.3) {
          resetGesture();
          return;
        }
        engagedRef.current = true;
      }

      const damped = Math.min(MAX_PULL, Math.max(0, dy * 0.48));
      if (damped > 6 && e.cancelable) {
        e.preventDefault();
      }
      if (damped >= THRESHOLD && !crossedThresholdRef.current) {
        crossedThresholdRef.current = true;
        hapticRef.current(10);
      } else if (damped < THRESHOLD) {
        crossedThresholdRef.current = false;
      }
      setPull(damped);
    };

    const onTouchEnd = async () => {
      if (!engagedRef.current) {
        resetGesture();
        return;
      }
      const dist = pullDistRef.current;
      resetGesture();

      if (dist >= THRESHOLD && !refreshingRef.current) {
        refreshingRef.current = true;
        setRefreshing(true);
        setPull(54);
        try {
          await Promise.all([
            onRefreshRef.current(),
            new Promise<void>((r) => setTimeout(r, 450)),
          ]);
        } catch {
          // ignore
        } finally {
          refreshingRef.current = false;
          setRefreshing(false);
          setPull(0);
        }
      } else {
        setPull(0);
      }
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchEnd, { passive: true });

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [disabled]);

  const active = pullDist > 2 || refreshing;
  const ready = pullDist >= THRESHOLD;
  const rotation = Math.round((pullDist / THRESHOLD) * 180);

  return (
    <div ref={containerRef} className="flex-1 flex flex-col w-full">
      <div
        aria-hidden={!active}
        className="flex items-center justify-center overflow-hidden transition-[height,opacity] duration-200 ease-out"
        style={{
          height: `${pullDist}px`,
          opacity: active ? Math.min(1, pullDist / 28) : 0,
        }}
      >
        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-warm)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-[11px] font-bold text-[var(--primary)] shadow-sm">
          <RefreshCw
            className={`h-3.5 w-3.5 shrink-0 ${refreshing ? 'animate-spin' : 'transition-transform duration-150'}`}
            style={!refreshing ? { transform: `rotate(${rotation}deg)` } : undefined}
          />
          <span>
            {refreshing
              ? isId
                ? 'Memuat ulang...'
                : 'Refreshing...'
              : ready
              ? isId
                ? 'Lepas untuk memuat ulang'
                : 'Release to refresh'
              : isId
              ? 'Tarik untuk memuat ulang'
              : 'Pull to refresh'}
          </span>
        </div>
      </div>
      {children}
    </div>
  );
}

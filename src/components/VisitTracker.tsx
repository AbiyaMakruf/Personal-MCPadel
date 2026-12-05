'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

const VID_KEY = 'mcpadel_visitor_id_v1';

function getVisitorId(): { id: string; isNew: boolean } {
  try {
    const existing = localStorage.getItem(VID_KEY);
    if (existing) return { id: existing, isNew: false };
    const id =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `v_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(VID_KEY, id);
    return { id, isNew: true };
  } catch {
    return { id: 'anon', isNew: false };
  }
}

/** Anonymous page-view beacon (random per-browser ID, no personal data). */
export default function VisitTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname) return;
    const { id, isNew } = getVisitorId();
    const path = pathname.replace(/^\/(live|tournament)\/[^/]+/, '/$1/:id');
    const device = /Mobi|Android|iPhone/i.test(navigator.userAgent) ? 'mobile' : 'desktop';
    fetch('/api/visit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visitorId: id, path, device, isNew }),
      keepalive: true,
    }).catch(() => {});
  }, [pathname]);

  return null;
}

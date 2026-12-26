'use client';

import React from 'react';
import { PlayerDataProvider } from '@/context/PlayerDataContext';

export default function PlayerLayout({ children }: { children: React.ReactNode }) {
  return <PlayerDataProvider>{children}</PlayerDataProvider>;
}

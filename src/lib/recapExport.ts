import { Tournament } from '@/types/tournament';
import { IMAGE_ASPECT_RATIOS, ImageAspectRatio } from '@/lib/exports';

export type RecapPeriod =
  | 'this_month'
  | 'last_month'
  | 'this_year'
  | 'all_time'
  | 'custom_month';

export type RecapTemplateId =
  | 'mc-burgundy'
  | 'dark-glass'
  | 'light-pills'
  | 'minimal-white'
  | 'gold-luxe';

export type RecapMetricKey =
  | 'sessions'
  | 'matches'
  | 'uniquePlayers'
  | 'topVenue'
  | 'rounds'
  | 'peakSchedule'
  | 'topPlayers';

export interface RecapTemplateDef {
  id: RecapTemplateId;
  name: string;
  nameId: string;
  cardFill: string;
  cardBorder: string;
  highlightFill: string;
  highlightBorder: string;
  titleColor: string;
  textColor: string;
  mutedColor: string;
  accentColor: string;
  badgeBg: string;
  badgeText: string;
}

export const RECAP_TEMPLATES: RecapTemplateDef[] = [
  {
    id: 'mc-burgundy',
    name: 'MC Burgundy',
    nameId: 'MC Burgundy',
    cardFill: 'rgba(107, 29, 38, 0.90)',
    cardBorder: 'rgba(216, 184, 126, 0.55)',
    highlightFill: 'rgba(78, 18, 25, 0.92)',
    highlightBorder: 'rgba(216, 184, 126, 0.7)',
    titleColor: '#F7F2E7',
    textColor: '#F7F2E7',
    mutedColor: 'rgba(247, 242, 231, 0.78)',
    accentColor: '#D8B87E',
    badgeBg: '#D8B87E',
    badgeText: '#2A1215',
  },
  {
    id: 'dark-glass',
    name: 'Dark Glass',
    nameId: 'Kaca Gelap',
    cardFill: 'rgba(22, 14, 18, 0.84)',
    cardBorder: 'rgba(255, 255, 255, 0.22)',
    highlightFill: 'rgba(34, 20, 26, 0.88)',
    highlightBorder: 'rgba(216, 184, 126, 0.5)',
    titleColor: '#FFFFFF',
    textColor: '#F7F2E7',
    mutedColor: 'rgba(247, 242, 231, 0.72)',
    accentColor: '#D8B87E',
    badgeBg: '#6B1D26',
    badgeText: '#F7F2E7',
  },
  {
    id: 'light-pills',
    name: 'Light Cream',
    nameId: 'Krem Cerah',
    cardFill: 'rgba(247, 242, 231, 0.94)',
    cardBorder: 'rgba(201, 164, 97, 0.65)',
    highlightFill: 'rgba(255, 255, 255, 0.95)',
    highlightBorder: 'rgba(107, 29, 38, 0.35)',
    titleColor: '#2A1215',
    textColor: '#2A1215',
    mutedColor: '#6E5A5C',
    accentColor: '#6B1D26',
    badgeBg: '#6B1D26',
    badgeText: '#F7F2E7',
  },
  {
    id: 'minimal-white',
    name: 'Minimal White',
    nameId: 'Putih Minimalis',
    cardFill: 'rgba(255, 255, 255, 0.16)',
    cardBorder: 'rgba(255, 255, 255, 0.45)',
    highlightFill: 'rgba(255, 255, 255, 0.22)',
    highlightBorder: 'rgba(255, 255, 255, 0.55)',
    titleColor: '#FFFFFF',
    textColor: '#FFFFFF',
    mutedColor: 'rgba(255, 255, 255, 0.82)',
    accentColor: '#F7E2B8',
    badgeBg: '#FFFFFF',
    badgeText: '#2A1215',
  },
  {
    id: 'gold-luxe',
    name: 'Gold Luxe',
    nameId: 'Emas Mewah',
    cardFill: 'rgba(216, 184, 126, 0.94)',
    cardBorder: 'rgba(42, 18, 21, 0.25)',
    highlightFill: 'rgba(42, 18, 21, 0.92)',
    highlightBorder: 'rgba(216, 184, 126, 0.65)',
    titleColor: '#2A1215',
    textColor: '#2A1215',
    mutedColor: '#4E1219',
    accentColor: '#6B1D26',
    badgeBg: '#2A1215',
    badgeText: '#D8B87E',
  },
];

export interface ProfileRecapStats {
  periodLabel: string;
  sessionsCount: number;
  matchesCount: number;
  roundsCount: number;
  uniquePlayersCount: number;
  topVenue: { name: string; count: number } | null;
  peakSchedule: { label: string; count: number } | null;
  topActivePlayers: { name: string; sessions: number }[];
}

export function getAvailableRecapMonths(tournaments: Tournament[]): string[] {
  const set = new Set<string>();
  const now = new Date();
  const currentKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  set.add(currentKey);

  for (const t of tournaments) {
    const d = new Date(t.date);
    if (Number.isNaN(d.getTime())) continue;
    set.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }

  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

export function formatMonthKeyLabel(monthKey: string, isId: boolean): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  if (!y || !m) return monthKey;
  const d = new Date(y, m - 1, 1);
  return d.toLocaleDateString(isId ? 'id-ID' : 'en-US', { month: 'long', year: 'numeric' });
}

export function computeProfileRecapStats(
  tournaments: Tournament[],
  period: RecapPeriod,
  customMonth: string,
  isId: boolean
): ProfileRecapStats {
  const now = new Date();
  const thisYear = now.getFullYear();
  const thisMonth = now.getMonth();

  const lastMonthDate = new Date(thisYear, thisMonth - 1, 1);
  const lastMonthYear = lastMonthDate.getFullYear();
  const lastMonthIdx = lastMonthDate.getMonth();

  let periodLabel = '';
  if (period === 'this_month') {
    periodLabel = now.toLocaleDateString(isId ? 'id-ID' : 'en-US', {
      month: 'long',
      year: 'numeric',
    });
  } else if (period === 'last_month') {
    periodLabel = lastMonthDate.toLocaleDateString(isId ? 'id-ID' : 'en-US', {
      month: 'long',
      year: 'numeric',
    });
  } else if (period === 'this_year') {
    periodLabel = `${isId ? 'Tahun' : 'Year'} ${thisYear}`;
  } else if (period === 'custom_month') {
    periodLabel = formatMonthKeyLabel(customMonth, isId);
  } else {
    periodLabel = isId ? 'Sepanjang Waktu' : 'All Time';
  }

  const filtered = tournaments.filter((t) => {
    if (period === 'all_time') return true;
    const d = new Date(t.date);
    if (Number.isNaN(d.getTime())) return false;
    if (period === 'this_month') {
      return d.getFullYear() === thisYear && d.getMonth() === thisMonth;
    }
    if (period === 'last_month') {
      return d.getFullYear() === lastMonthYear && d.getMonth() === lastMonthIdx;
    }
    if (period === 'this_year') {
      return d.getFullYear() === thisYear;
    }
    if (period === 'custom_month') {
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      return key === customMonth;
    }
    return true;
  });

  let matchesCount = 0;
  let roundsCount = 0;
  const playerSessions = new Map<string, { displayName: string; count: number }>();
  const venueCounts = new Map<string, { displayName: string; count: number }>();
  const scheduleCounts = new Map<string, number>();

  for (const t of filtered) {
    roundsCount += t.rounds.length;
    for (const r of t.rounds) {
      for (const m of r.matches) {
        if (m.finished) matchesCount++;
      }
    }

    const seenInTournament = new Set<string>();
    for (const p of t.participants) {
      const clean = p.name.trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (seenInTournament.has(key)) continue;
      seenInTournament.add(key);
      const prev = playerSessions.get(key);
      if (prev) {
        prev.count += 1;
      } else {
        playerSessions.set(key, { displayName: clean, count: 1 });
      }
    }

    const loc = (t.location || '').trim();
    if (loc) {
      const locKey = loc.toLowerCase();
      const prev = venueCounts.get(locKey);
      if (prev) {
        prev.count += 1;
      } else {
        venueCounts.set(locKey, { displayName: loc, count: 1 });
      }
    }

    const d = new Date(t.date);
    if (!Number.isNaN(d.getTime())) {
      const dayName = d.toLocaleDateString(isId ? 'id-ID' : 'en-US', { weekday: 'short' });
      const hourStr = `${String(d.getHours()).padStart(2, '0')}:00`;
      const schedKey = `${dayName} · ${hourStr}`;
      scheduleCounts.set(schedKey, (scheduleCounts.get(schedKey) || 0) + 1);
    }
  }

  let topVenue: { name: string; count: number } | null = null;
  for (const v of venueCounts.values()) {
    if (!topVenue || v.count > topVenue.count) {
      topVenue = { name: v.displayName, count: v.count };
    }
  }

  let peakSchedule: { label: string; count: number } | null = null;
  for (const [label, count] of scheduleCounts.entries()) {
    if (!peakSchedule || count > peakSchedule.count) {
      peakSchedule = { label, count };
    }
  }

  const topActivePlayers = Array.from(playerSessions.values())
    .sort((a, b) => b.count - a.count || a.displayName.localeCompare(b.displayName))
    .slice(0, 3)
    .map((p) => ({ name: p.displayName, sessions: p.count }));

  return {
    periodLabel,
    sessionsCount: filtered.length,
    matchesCount,
    roundsCount,
    uniquePlayersCount: playerSessions.size,
    topVenue,
    peakSchedule,
    topActivePlayers,
  };
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && ctx.measureText(cut + '…').width > maxWidth) {
    cut = cut.slice(0, -1);
  }
  return cut + '…';
}

export interface RenderRecapOptions {
  aspectRatio: ImageAspectRatio;
  title: string;
  subtitle: string;
  enabledMetrics: Record<RecapMetricKey, boolean>;
  photoDataUrl?: string | null;
  isId: boolean;
}

export async function renderProfileRecapCanvas(
  canvas: HTMLCanvasElement,
  stats: ProfileRecapStats,
  template: RecapTemplateDef,
  options: RenderRecapOptions
): Promise<void> {
  const spec =
    IMAGE_ASPECT_RATIOS.find((r) => r.id === options.aspectRatio) || IMAGE_ASPECT_RATIOS[3];
  const W = spec.width;
  const H = spec.height;
  canvas.width = W;
  canvas.height = H;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Transparent background by default
  ctx.clearRect(0, 0, W, H);

  if (options.photoDataUrl) {
    const bgImg = await loadImage(options.photoDataUrl);
    if (bgImg) {
      const scale = Math.max(W / bgImg.width, H / bgImg.height);
      const dw = bgImg.width * scale;
      const dh = bgImg.height * scale;
      ctx.drawImage(bgImg, (W - dw) / 2, (H - dh) / 2, dw, dh);
      ctx.fillStyle = 'rgba(18, 8, 10, 0.48)';
      ctx.fillRect(0, 0, W, H);
    }
  }

  const isLandscape = W > H;
  const isSquare = W === H;
  const padX = Math.round(W * 0.065);
  const contentW = W - padX * 2;
  const isId = options.isId;

  const logoImg = await loadImage('/logo.jpeg');

  // Header
  const headerTop = isLandscape ? 42 : isSquare ? 68 : 110;
  const logoSize = isLandscape ? 54 : 68;
  const logoX = padX;
  const logoY = headerTop;

  if (logoImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(logoX + logoSize / 2, logoY + logoSize / 2, logoSize / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(logoImg, logoX, logoY, logoSize, logoSize);
    ctx.restore();

    ctx.strokeStyle = '#D8B87E';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(logoX + logoSize / 2, logoY + logoSize / 2, logoSize / 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  const textX = logoX + logoSize + 18;
  const maxTextW = contentW - logoSize - 24;

  // Brand pill
  const pillW = 140;
  const pillH = 26;
  ctx.fillStyle = template.badgeBg;
  drawRoundedRect(ctx, textX, logoY + 2, pillW, pillH, 13);
  ctx.fill();
  ctx.fillStyle = template.badgeText;
  ctx.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MC PADEL', textX + pillW / 2, logoY + 2 + pillH / 2);

  // Title & Subtitle
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const titleStr = (options.title || 'MC PADEL RECAP').trim();
  const subStr = (options.subtitle || stats.periodLabel).trim();

  ctx.fillStyle = template.titleColor;
  ctx.font = `800 ${isLandscape ? 32 : 38}px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(truncateText(ctx, titleStr, maxTextW), textX, logoY + (isLandscape ? 60 : 68));

  ctx.fillStyle = template.accentColor;
  ctx.font = `700 ${isLandscape ? 18 : 22}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(truncateText(ctx, subStr, maxTextW), textX, logoY + (isLandscape ? 88 : 98));

  // Build active numeric cards & highlight strips
  const numericCards: { label: string; value: string; sub?: string }[] = [];
  if (options.enabledMetrics.sessions) {
    numericCards.push({
      label: isId ? 'Sesi Turnamen' : 'Tournaments',
      value: String(stats.sessionsCount),
    });
  }
  if (options.enabledMetrics.matches) {
    numericCards.push({
      label: isId ? 'Match Selesai' : 'Matches Played',
      value: String(stats.matchesCount),
    });
  }
  if (options.enabledMetrics.uniquePlayers) {
    numericCards.push({
      label: isId ? 'Pemain Unik' : 'Unique Players',
      value: String(stats.uniquePlayersCount),
    });
  }
  if (options.enabledMetrics.rounds) {
    numericCards.push({
      label: isId ? 'Total Ronde' : 'Total Rounds',
      value: String(stats.roundsCount),
    });
  }

  const highlights: { label: string; value: string; badge?: string }[] = [];
  if (options.enabledMetrics.topVenue) {
    highlights.push({
      label: isId ? 'Lapangan Terfavorit' : 'Most Played Venue',
      value: stats.topVenue
        ? stats.topVenue.name
        : isId
        ? 'Belum ada lokasi'
        : 'No venue data',
      badge: stats.topVenue
        ? `${stats.topVenue.count}× ${isId ? 'Sesi' : 'Sessions'}`
        : undefined,
    });
  }
  if (options.enabledMetrics.peakSchedule) {
    highlights.push({
      label: isId ? 'Jam & Hari Paling Ramai' : 'Peak Schedule',
      value: stats.peakSchedule
        ? stats.peakSchedule.label
        : isId
        ? 'Belum ada data'
        : 'No schedule data',
      badge: stats.peakSchedule
        ? `${stats.peakSchedule.count}× ${isId ? 'Sesi' : 'Sessions'}`
        : undefined,
    });
  }
  if (options.enabledMetrics.topPlayers && stats.topActivePlayers.length > 0) {
    const line = stats.topActivePlayers
      .map((p, idx) => `${idx + 1}. ${p.name} (${p.sessions}×)`)
      .join('  ·  ');
    highlights.push({
      label: isId ? 'Pemain Paling Aktif' : 'Most Active Players',
      value: line,
    });
  }

  const gap = isLandscape ? 14 : 18;
  const footerReserve = isLandscape ? 58 : 88;
  let curY = logoY + (isLandscape ? 116 : 138);
  const availH = Math.max(200, H - curY - footerReserve);

  const numRows = numericCards.length > 0 ? Math.ceil(numericCards.length / (isLandscape && numericCards.length >= 3 ? numericCards.length : 2)) : 0;
  const hlCount = highlights.length;

  // Compute balanced heights so everything fits cleanly without clipping
  const totalSlots = numRows * 1.15 + hlCount * 0.85;
  const unitH = totalSlots > 0 ? (availH - gap * Math.max(0, numRows + hlCount - 1)) / totalSlots : 120;
  const cardH = Math.min(isLandscape ? 150 : 210, Math.max(isLandscape ? 92 : 120, Math.round(unitH * 1.15)));
  const hlH = Math.min(isLandscape ? 102 : 136, Math.max(isLandscape ? 72 : 88, Math.round(unitH * 0.85)));

  // Draw numeric cards
  if (numericCards.length > 0) {
    const cols = isLandscape && numericCards.length >= 3 ? numericCards.length : Math.min(2, numericCards.length);
    const colW = (contentW - gap * (cols - 1)) / cols;

    numericCards.forEach((card, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      // Center single odd card on last row if cols === 2
      const isLastOdd = cols === 2 && idx === numericCards.length - 1 && numericCards.length % 2 === 1;
      const boxW = isLastOdd ? contentW : colW;
      const x = padX + col * (colW + gap);
      const y = curY + row * (cardH + gap);

      ctx.fillStyle = template.cardFill;
      ctx.strokeStyle = template.cardBorder;
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, x, y, boxW, cardH, 24);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = template.accentColor;
      const valFontSize = isLandscape ? 46 : cardH > 165 ? 64 : 52;
      ctx.font = `900 ${valFontSize}px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillText(card.value, x + boxW / 2, y + cardH * 0.42);

      ctx.fillStyle = template.mutedColor;
      ctx.font = `700 ${isLandscape ? 15 : 19}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillText(truncateText(ctx, card.label.toUpperCase(), boxW - 28), x + boxW / 2, y + cardH * 0.76);
    });

    curY += numRows * cardH + numRows * gap;
  }

  // Draw highlight strips
  highlights.forEach((hl) => {
    const x = padX;
    const y = curY;

    ctx.fillStyle = template.highlightFill;
    ctx.strokeStyle = template.highlightBorder;
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, x, y, contentW, hlH, 22);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = template.accentColor;
    ctx.font = `800 ${isLandscape ? 13 : 16}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillText(hl.label.toUpperCase(), x + 22, y + (isLandscape ? 28 : 34));

    let badgeW = 0;
    if (hl.badge) {
      ctx.font = `800 ${isLandscape ? 13 : 15}px "Plus Jakarta Sans", system-ui, sans-serif`;
      badgeW = Math.ceil(ctx.measureText(hl.badge).width) + 26;
      const bh = isLandscape ? 28 : 32;
      const bx = x + contentW - badgeW - 18;
      const by = y + (hlH - bh) / 2;
      ctx.fillStyle = template.badgeBg;
      drawRoundedRect(ctx, bx, by, badgeW, bh, bh / 2);
      ctx.fill();

      ctx.fillStyle = template.badgeText;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(hl.badge, bx + badgeW / 2, by + bh / 2);
    }

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = template.textColor;
    ctx.font = `800 ${isLandscape ? 21 : 25}px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif`;
    const maxValW = contentW - 44 - (badgeW > 0 ? badgeW + 18 : 0);
    ctx.fillText(truncateText(ctx, hl.value, maxValW), x + 22, y + (isLandscape ? 58 : 74));

    curY += hlH + gap;
  });

  // Footer IG handle
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = template.accentColor;
  ctx.font = `800 ${isLandscape ? 16 : 20}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText('@mcpadelbandung', W / 2, H - (isLandscape ? 28 : 44));
}

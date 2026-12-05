import { LeaderboardEntry, Tournament } from '@/types/tournament';
import { getFormatDef } from './matchmaker';

export interface PdfExportOptions {
  inColor: boolean;
  compactView: boolean;
  showLeaderboard: boolean;
}

export async function exportTournamentToPdf(
  tournament: Tournament,
  leaderboard: LeaderboardEntry[],
  options: PdfExportOptions
): Promise<void> {
  const { default: jsPDF } = await import('jspdf');
  const { default: autoTable } = await import('jspdf-autotable');

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const primaryRgb: [number, number, number] = options.inColor ? [107, 29, 38] : [45, 45, 45];
  const goldRgb: [number, number, number] = options.inColor ? [201, 164, 97] : [130, 130, 130];

  // Header Banner
  doc.setFillColor(...primaryRgb);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setFillColor(...goldRgb);
  doc.rect(0, 28, 210, 1.5, 'F');

  doc.setTextColor(247, 242, 231);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('MC PADEL', 14, 12);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text('Padel Community · Official Tournament Report', 14, 18);

  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text(tournament.name, 14, 24);

  // Meta Info
  doc.setTextColor(42, 18, 21);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  const formatName = getFormatDef(tournament.format).name;
  const dateStr = new Date(tournament.date).toLocaleString();
  doc.text(
    `Format: ${formatName}   |   Courts: ${tournament.courts.length}   |   Players: ${tournament.participants.length}   |   Date: ${dateStr}`,
    14,
    37
  );

  let cursorY = 43;

  // Leaderboard Section
  if (options.showLeaderboard) {
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('Final Standings & Leaderboard', 14, cursorY);
    cursorY += 3;

    autoTable(doc, {
      startY: cursorY,
      head: [['#', 'Player / Team', 'G', 'W-L-T', 'Diff', '+M', 'Pts', 'WR%']],
      body: leaderboard.map((e) => [
        String(e.rank),
        e.name + (e.isGuest ? ' (Guest)' : ''),
        String(e.gamesPlayed),
        `${e.wins}-${e.losses}-${e.ties}`,
        e.diff > 0 ? `+${e.diff}` : String(e.diff),
        String(e.compensationPoints),
        String(e.totalPoints),
        `${e.winRate}%`,
      ]),
      styles: {
        fontSize: options.compactView ? 8 : 9.5,
        cellPadding: options.compactView ? 1.8 : 3,
      },
      headStyles: {
        fillColor: primaryRgb,
        textColor: [247, 242, 231],
        fontStyle: 'bold',
      },
      alternateRowStyles: {
        fillColor: options.inColor ? [253, 251, 247] : [245, 245, 245],
      },
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    cursorY = (doc as any).lastAutoTable.finalY + 10;
  }

  // Rounds & Matches Section
  const participantMap = new Map(tournament.participants.map((p) => [p.id, p.name]));
  const nameOf = (ids: string[]) =>
    ids.length === 0 ? 'TBD' : ids.map((id) => participantMap.get(id) || 'Unknown').join(' & ');

  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Match Results by Round', 14, cursorY);
  cursorY += 3;

  const matchRows: string[][] = [];
  for (const round of tournament.rounds) {
    for (const m of round.matches) {
      matchRows.push([
        round.label || `Round ${round.number}`,
        m.courtName,
        nameOf(m.sideA),
        m.finished ? `${m.scoreA} - ${m.scoreB}` : 'Pending',
        nameOf(m.sideB),
      ]);
    }
  }

  autoTable(doc, {
    startY: cursorY,
    head: [['Round', 'Court', 'Side A', 'Score', 'Side B']],
    body: matchRows,
    styles: {
      fontSize: options.compactView ? 7.8 : 9,
      cellPadding: options.compactView ? 1.5 : 2.5,
    },
    headStyles: {
      fillColor: goldRgb,
      textColor: [42, 18, 21],
      fontStyle: 'bold',
    },
  });

  const safeName = tournament.name.replace(/[^a-z0-9_-]/gi, '_');
  doc.save(`${safeName}_MC_Padel.pdf`);
}

export async function exportTournamentToExcel(
  tournament: Tournament,
  leaderboard: LeaderboardEntry[]
): Promise<void> {
  const XLSX = await import('xlsx');

  const lbSheetData = leaderboard.map((e) => ({
    Rank: e.rank,
    Participant: e.name,
    Games: e.gamesPlayed,
    Missed: e.gamesMissed,
    Wins: e.wins,
    Losses: e.losses,
    Ties: e.ties,
    PointsFor: e.pointsFor,
    PointsAgainst: e.pointsAgainst,
    Diff: e.diff,
    Compensation: e.compensationPoints,
    TotalPoints: e.totalPoints,
    WinRate: `${e.winRate}%`,
  }));

  const participantMap = new Map(tournament.participants.map((p) => [p.id, p.name]));
  const nameOf = (ids: string[]) =>
    ids.length === 0 ? 'TBD' : ids.map((id) => participantMap.get(id) || 'Unknown').join(' & ');

  const matchesData = tournament.rounds.flatMap((r) =>
    r.matches.map((m) => ({
      Round: r.label || `Round ${r.number}`,
      Court: m.courtName,
      SideA: nameOf(m.sideA),
      ScoreA: m.scoreA,
      ScoreB: m.scoreB,
      SideB: nameOf(m.sideB),
      Status: m.finished ? 'Finished' : 'Pending',
    }))
  );

  const infoData = [
    { Field: 'Tournament Name', Value: tournament.name },
    { Field: 'Format', Value: getFormatDef(tournament.format).name },
    { Field: 'Scoring Type', Value: tournament.scoringType },
    { Field: 'Courts', Value: tournament.courts.join(', ') },
    { Field: 'Date', Value: new Date(tournament.date).toLocaleString() },
    { Field: 'Generated By', Value: 'MC Padel Community' },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(lbSheetData), 'Leaderboard');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(matchesData), 'Matches');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(infoData), 'Tournament Info');

  const safeName = tournament.name.replace(/[^a-z0-9_-]/gi, '_');
  XLSX.writeFile(wb, `${safeName}.xlsx`);
}

export type ImageAspectRatio = '16:9' | '1:1' | '4:5' | '9:16';

export interface AspectRatioSpec {
  id: ImageAspectRatio;
  label: string;
  labelId: string;
  width: number;
  height: number;
}

export const IMAGE_ASPECT_RATIOS: AspectRatioSpec[] = [
  { id: '16:9', label: 'Landscape 16:9', labelId: 'Lanskap 16:9', width: 1280, height: 720 },
  { id: '1:1', label: 'Square 1:1', labelId: 'Kotak 1:1', width: 1080, height: 1080 },
  { id: '4:5', label: 'Feed 4:5', labelId: 'Feed 4:5', width: 1080, height: 1350 },
  { id: '9:16', label: 'Story 9:16', labelId: 'Story 9:16', width: 1080, height: 1920 },
];

export type TemplateLayoutMode =
  | 'light_pills'
  | 'dark_glass'
  | 'burgundy_glass'
  | 'podium'
  | 'bottom_strip'
  | 'minimal_overlay';

export interface ImageTemplateDef {
  id: string;
  name: string;
  nameId: string;
  layout: TemplateLayoutMode;
  supportsRange: boolean;
}

export const LEADERBOARD_IMAGE_TEMPLATES: ImageTemplateDef[] = [
  {
    id: 'mc_light_pills',
    name: 'Light Pills',
    nameId: 'Pil Putih',
    layout: 'light_pills',
    supportsRange: true,
  },
  {
    id: 'mc_dark_glass',
    name: 'Dark Glass',
    nameId: 'Kaca Gelap',
    layout: 'dark_glass',
    supportsRange: true,
  },
  {
    id: 'mc_burgundy_glass',
    name: 'MC Burgundy',
    nameId: 'Burgundy MC',
    layout: 'burgundy_glass',
    supportsRange: true,
  },
  {
    id: 'mc_podium_overlay',
    name: 'Top 3 Podium',
    nameId: 'Podium Top 3',
    layout: 'podium',
    supportsRange: false,
  },
  {
    id: 'mc_bottom_strip',
    name: 'Bottom Overlay',
    nameId: 'Overlay Bawah',
    layout: 'bottom_strip',
    supportsRange: true,
  },
  {
    id: 'mc_minimal_overlay',
    name: 'Minimal White',
    nameId: 'Minimalis Putih',
    layout: 'minimal_overlay',
    supportsRange: true,
  },
];

export interface RenderCanvasOptions {
  aspectRatio: ImageAspectRatio;
  startIndex: number;
  maxPlayers: number;
  photoDataUrl?: string | null;
  isId?: boolean;
}

function roundRectPath(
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
  let truncated = text;
  while (truncated.length > 1 && ctx.measureText(`${truncated}…`).width > maxWidth) {
    truncated = truncated.slice(0, -1);
  }
  return `${truncated}…`;
}

function drawMedalBadge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  rank: number
) {
  const palette =
    rank === 1
      ? { fill: '#F5C542', stroke: '#B9820B', text: '#3B2300' }
      : rank === 2
      ? { fill: '#DCE2EB', stroke: '#8E99A8', text: '#1E293B' }
      : { fill: '#DDA169', stroke: '#9B5A23', text: '#3B1E08' };

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = palette.fill;
  ctx.fill();
  ctx.lineWidth = Math.max(2, radius * 0.14);
  ctx.strokeStyle = palette.stroke;
  ctx.stroke();

  ctx.fillStyle = palette.text;
  ctx.font = `800 ${Math.round(radius * 1.15)}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(rank), cx, cy + 1);
  ctx.restore();
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

async function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawLogoBadge(
  ctx: CanvasRenderingContext2D,
  logoImg: HTMLImageElement | null,
  x: number,
  y: number,
  badgeR: number,
  alignRight: boolean
) {
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 2;

  const text = 'MC PADEL';
  ctx.font = `800 ${Math.round(badgeR * 0.92)}px system-ui, -apple-system, sans-serif`;
  const textW = ctx.measureText(text).width;

  const pillPadX = Math.round(badgeR * 0.65);
  const gap = Math.round(badgeR * 0.48);
  const pillW = badgeR * 2 + gap + textW + pillPadX * 1.4;
  const pillH = badgeR * 2 + 12;
  const pillX = alignRight ? x - pillW : x;
  const pillY = y - pillH / 2;

  roundRectPath(ctx, pillX, pillY, pillW, pillH, pillH / 2);
  ctx.fillStyle = 'rgba(26, 11, 14, 0.72)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(216, 184, 126, 0.65)';
  ctx.stroke();

  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  const circleCx = pillX + 6 + badgeR;
  const circleCy = y;

  if (logoImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(circleCx, circleCy, badgeR, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(logoImg, circleCx - badgeR, circleCy - badgeR, badgeR * 2, badgeR * 2);
    ctx.restore();
  } else {
    ctx.beginPath();
    ctx.arc(circleCx, circleCy, badgeR, 0, Math.PI * 2);
    ctx.fillStyle = '#6B1D26';
    ctx.fill();
  }

  ctx.beginPath();
  ctx.arc(circleCx, circleCy, badgeR, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#D8B87E';
  ctx.stroke();

  ctx.fillStyle = '#F7F2E7';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, circleCx + badgeR + gap, circleCy + 1);
  ctx.restore();
}

export async function renderLeaderboardCanvas(
  canvas: HTMLCanvasElement,
  tournament: Tournament,
  leaderboard: LeaderboardEntry[],
  template: ImageTemplateDef,
  options: RenderCanvasOptions
): Promise<void> {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const spec =
    IMAGE_ASPECT_RATIOS.find((r) => r.id === options.aspectRatio) || IMAGE_ASPECT_RATIOS[0];
  const W = spec.width;
  const H = spec.height;
  canvas.width = W;
  canvas.height = H;

  const isId = Boolean(options.isId);
  const isLandscape = W > H;
  const isSquare = W === H;

  // Always start fully transparent so exported PNG layers cleanly over IG photos
  ctx.clearRect(0, 0, W, H);

  // Optional preview/merged background photo only when explicitly uploaded
  if (options.photoDataUrl) {
    const bgImg = await loadImage(options.photoDataUrl);
    if (bgImg) {
      ctx.save();
      const scale = Math.max(W / bgImg.width, H / bgImg.height);
      const drawW = bgImg.width * scale;
      const drawH = bgImg.height * scale;
      ctx.drawImage(bgImg, (W - drawW) / 2, (H - drawH) / 2, drawW, drawH);
      ctx.fillStyle = 'rgba(15, 8, 10, 0.28)';
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }

  const logoImg = await loadImage('/logo.jpeg');

  const padX = isLandscape ? 56 : 48;
  const contentW = W - padX * 2;
  const dateStr = new Date(tournament.date).toLocaleDateString(isId ? 'id-ID' : 'en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const formatName = getFormatDef(tournament.format).name;
  const subtitle = `${formatName} · ${dateStr}`;

  // Podium layout (Top 3 circular avatars overlay)
  if (template.layout === 'podium') {
    const badgeR = isLandscape ? 18 : 22;
    drawLogoBadge(ctx, logoImg, W - padX, isLandscape ? 46 : 58, badgeR, true);

    const podiumAnchorBottom = H - (isLandscape ? 54 : isSquare ? 88 : 130);
    const titleSize = isLandscape ? 42 : 48;
    const subSize = isLandscape ? 21 : 24;

    // Anchor header right above podium so upper area stays clean for user photo
    const centerH = isLandscape ? 210 : isSquare ? 260 : 300;
    const sideH = Math.round(centerH * 0.72);
    const titleY = podiumAnchorBottom - centerH - (isLandscape ? 145 : 175);

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 2;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 ${titleSize}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(truncateText(ctx, tournament.name, contentW), W / 2, Math.max(105, titleY));

    ctx.fillStyle = 'rgba(247, 242, 231, 0.9)';
    ctx.font = `600 ${subSize}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(subtitle, W / 2, Math.max(105, titleY) + (isLandscape ? 32 : 38));
    ctx.restore();

    const top3 = leaderboard.slice(0, 3);
    const colSpread = isLandscape ? 320 : 278;
    const slots = [
      {
        idx: 1,
        cx: W / 2 - colSpread,
        h: sideH,
        ring: '#CBD5E1',
        cardBg: 'rgba(20, 12, 14, 0.76)',
        avatarR: isLandscape ? 42 : 48,
      },
      {
        idx: 0,
        cx: W / 2,
        h: centerH,
        ring: '#F5C542',
        cardBg: 'rgba(107, 29, 38, 0.88)',
        avatarR: isLandscape ? 54 : 62,
      },
      {
        idx: 2,
        cx: W / 2 + colSpread,
        h: Math.round(sideH * 0.88),
        ring: '#DDA169',
        cardBg: 'rgba(20, 12, 14, 0.76)',
        avatarR: isLandscape ? 40 : 45,
      },
    ];

    for (const slot of slots) {
      const player = top3[slot.idx];
      if (!player) continue;

      const cardW = isLandscape ? 270 : 244;
      const cardTop = podiumAnchorBottom - slot.h;
      const avatarCy = cardTop - 6;

      // Pedestal card
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.38)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 6;
      roundRectPath(ctx, slot.cx - cardW / 2, cardTop, cardW, slot.h, 24);
      ctx.fillStyle = slot.cardBg;
      ctx.fill();
      ctx.lineWidth = slot.idx === 0 ? 2.5 : 1.5;
      ctx.strokeStyle = slot.ring;
      ctx.stroke();
      ctx.restore();

      // Avatar circle
      ctx.save();
      ctx.beginPath();
      ctx.arc(slot.cx, avatarCy, slot.avatarR, 0, Math.PI * 2);
      ctx.fillStyle = slot.idx === 0 ? '#2A1215' : '#1A1114';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = slot.ring;
      ctx.stroke();

      ctx.fillStyle = '#F7F2E7';
      ctx.font = `800 ${Math.round(slot.avatarR * 0.72)}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(getInitials(player.name), slot.cx, avatarCy + 1);
      ctx.restore();

      // Medal overlapping bottom of avatar
      drawMedalBadge(ctx, slot.cx, avatarCy + slot.avatarR - 4, isLandscape ? 15 : 17, slot.idx + 1);

      // Name, W-L-T, Points
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      const nameY = avatarCy + slot.avatarR + (isLandscape ? 38 : 44);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 ${isLandscape ? 23 : 25}px system-ui, -apple-system, sans-serif`;
      ctx.fillText(truncateText(ctx, player.name, cardW - 24), slot.cx, nameY);

      ctx.fillStyle = 'rgba(247, 242, 231, 0.8)';
      ctx.font = `600 ${isLandscape ? 17 : 19}px system-ui, -apple-system, sans-serif`;
      const wltText = isId
        ? `${player.wins}M-${player.losses}K-${player.ties}S`
        : `${player.wins}W-${player.losses}L-${player.ties}T`;
      ctx.fillText(wltText, slot.cx, nameY + (isLandscape ? 28 : 32));

      ctx.fillStyle = '#F5C542';
      ctx.font = `800 ${isLandscape ? 26 : 30}px system-ui, -apple-system, sans-serif`;
      ctx.fillText(`${player.totalPoints} ${isId ? 'poin' : 'pts'}`, slot.cx, nameY + (isLandscape ? 62 : 70));
      ctx.restore();
    }
    return;
  }

  // List-based overlay templates
  const safeStart = Math.max(0, Math.min(options.startIndex, Math.max(0, leaderboard.length - 1)));
  const safeCount = Math.max(1, options.maxPlayers);
  const visibleRows = leaderboard.slice(safeStart, safeStart + safeCount);
  const hasComp = visibleRows.some((r) => (r.compensationPoints || 0) > 0);

  const isBottomOverlay = template.layout === 'bottom_strip';
  const isMinimal = template.layout === 'minimal_overlay';

  // Theme colors per layout
  const palette =
    template.layout === 'dark_glass'
      ? {
          rowBg: 'rgba(18, 11, 13, 0.82)',
          rowBorder: 'rgba(216, 184, 126, 0.28)',
          rowText: '#FFFFFF',
          mutedText: 'rgba(247, 242, 231, 0.78)',
          pointsText: '#D8B87E',
          headerText: '#FFFFFF',
          colHeaderText: 'rgba(247, 242, 231, 0.88)',
        }
      : template.layout === 'burgundy_glass'
      ? {
          rowBg: 'rgba(107, 29, 38, 0.88)',
          rowBorder: 'rgba(216, 184, 126, 0.4)',
          rowText: '#F7F2E7',
          mutedText: 'rgba(247, 242, 231, 0.82)',
          pointsText: '#F5C542',
          headerText: '#FFFFFF',
          colHeaderText: '#F7F2E7',
        }
      : template.layout === 'minimal_overlay'
      ? {
          rowBg: 'transparent',
          rowBorder: 'rgba(216, 184, 126, 0.45)',
          rowText: '#FFFFFF',
          mutedText: 'rgba(247, 242, 231, 0.86)',
          pointsText: '#F5C542',
          headerText: '#FFFFFF',
          colHeaderText: 'rgba(247, 242, 231, 0.88)',
        }
      : {
          // light_pills and bottom_strip
          rowBg: 'rgba(255, 255, 255, 0.95)',
          rowBorder: 'rgba(107, 29, 38, 0.12)',
          rowText: '#1D1113',
          mutedText: '#5C4448',
          pointsText: '#6B1D26',
          headerText: '#FFFFFF',
          colHeaderText: 'rgba(255, 255, 255, 0.9)',
        };

  // Place MC Padel Logo badge cleanly
  const badgeR = isLandscape ? 16 : 20;
  drawLogoBadge(ctx, logoImg, W - padX, isLandscape ? 42 : 54, badgeR, true);

  // Header position (shifted down on bottom_strip so top stays open for IG photos)
  const titleFontSize = isLandscape ? 36 : 42;
  const subFontSize = isLandscape ? 19 : 22;
  const maxHeaderW = contentW - (isLandscape ? 230 : 210);

  let titleY = isLandscape ? 54 : 68;
  const rowGap = isLandscape ? 8 : 11;
  const bottomMargin = isLandscape ? 32 : 44;

  if (isBottomOverlay) {
    // Anchor bottom overlay cleanly to the lower portion
    const idealRowH = isLandscape ? 58 : 70;
    const estRows = Math.max(1, visibleRows.length);
    const estTableH = estRows * idealRowH + Math.max(0, estRows - 1) * rowGap;
    const minTitleY = isLandscape ? 54 : Math.round(H * 0.34);
    const maxTitleY = H - bottomMargin - estTableH - 108;
    titleY = Math.max(minTitleY, Math.min(maxTitleY, H - estTableH - 150));
  }

  // Draw title & subtitle left-aligned so it never overlaps the top-right logo badge
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 2;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = palette.headerText;
  ctx.font = `800 ${titleFontSize}px system-ui, -apple-system, sans-serif`;
  ctx.fillText(truncateText(ctx, tournament.name, maxHeaderW), padX, titleY);

  ctx.fillStyle = 'rgba(247, 242, 231, 0.9)';
  ctx.font = `600 ${subFontSize}px system-ui, -apple-system, sans-serif`;
  ctx.fillText(subtitle, padX, titleY + (isLandscape ? 30 : 34));
  ctx.restore();

  const colHeaderY = titleY + (isLandscape ? 66 : 74);
  const tableTop = colHeaderY + (isLandscape ? 18 : 22);
  const availH = Math.max(120, H - tableTop - bottomMargin);
  const n = Math.max(1, visibleRows.length);
  const maxAllowedRowH = isLandscape ? 68 : 82;
  const rowH = Math.min(
    maxAllowedRowH,
    Math.max(36, Math.floor((availH - rowGap * Math.max(0, n - 1)) / n))
  );

  // Column x positions (right-aligned stats, left-aligned rank + player)
  const colRankX = padX + Math.round(rowH * 0.56);
  const colNameX = padX + Math.round(rowH * 1.12);
  const colPointsX = W - padX - 24;
  const colCompX = colPointsX - (isLandscape ? 105 : 100);
  const colDiffX = hasComp ? colCompX - (isLandscape ? 88 : 84) : colPointsX - (isLandscape ? 108 : 104);
  const colWltX = colDiffX - (isLandscape ? 102 : 96);
  const nameMaxW = Math.max(120, colWltX - colNameX - 75);

  // Column header labels
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 1;
  ctx.fillStyle = palette.colHeaderText;
  ctx.font = `700 ${isLandscape ? 15 : 17}px system-ui, -apple-system, sans-serif`;
  ctx.textBaseline = 'alphabetic';

  ctx.textAlign = 'center';
  ctx.fillText('#', colRankX, colHeaderY);
  ctx.textAlign = 'left';
  ctx.fillText(isId ? 'Pemain' : 'Player', colNameX, colHeaderY);
  ctx.textAlign = 'right';
  ctx.fillText(isId ? 'M-K-S' : 'W-L-T', colWltX, colHeaderY);
  ctx.fillText(isId ? 'Sel' : 'Diff', colDiffX, colHeaderY);
  if (hasComp) {
    ctx.fillText('+M', colCompX, colHeaderY);
  }
  ctx.fillText('P', colPointsX, colHeaderY);
  ctx.restore();

  // Dynamic font sizes scaled to rowH
  const mainFontPx = Math.max(17, Math.min(26, Math.round(rowH * 0.37)));
  const statFontPx = Math.max(15, Math.min(23, Math.round(rowH * 0.33)));
  const ptsFontPx = Math.max(18, Math.min(28, Math.round(rowH * 0.4)));
  const medalR = Math.max(12, Math.min(18, Math.round(rowH * 0.25)));

  visibleRows.forEach((entry, i) => {
    const ry = tableTop + i * (rowH + rowGap);
    const cy = ry + rowH / 2;

    if (!isMinimal) {
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.24)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 3;
      roundRectPath(ctx, padX, ry, contentW, rowH, Math.min(18, Math.round(rowH * 0.32)));
      ctx.fillStyle = palette.rowBg;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.lineWidth = entry.rank <= 3 ? 1.8 : 1;
      ctx.strokeStyle = entry.rank === 1 ? '#D8B87E' : palette.rowBorder;
      ctx.stroke();
      ctx.restore();
    } else {
      // Hairline divider for minimal overlay
      ctx.save();
      ctx.strokeStyle = palette.rowBorder;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padX, ry + rowH + rowGap / 2);
      ctx.lineTo(W - padX, ry + rowH + rowGap / 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    if (isMinimal) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 1;
    }

    // Rank / Medal
    if (entry.rank <= 3) {
      drawMedalBadge(ctx, colRankX, cy, medalR, entry.rank);
    } else {
      ctx.fillStyle = palette.mutedText;
      ctx.font = `700 ${mainFontPx}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(entry.rank), colRankX, cy + 1);
    }

    // Player Name
    ctx.fillStyle = palette.rowText;
    ctx.font = `700 ${mainFontPx}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(truncateText(ctx, entry.name, nameMaxW), colNameX, cy + 1);

    // W-L-T
    ctx.fillStyle = palette.mutedText;
    ctx.font = `600 ${statFontPx}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'right';
    ctx.fillText(`${entry.wins}-${entry.losses}-${entry.ties}`, colWltX, cy + 1);

    // Diff
    const diffStr = entry.diff > 0 ? `+${entry.diff}` : String(entry.diff);
    ctx.fillStyle = palette.rowText;
    ctx.font = `600 ${statFontPx}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(diffStr, colDiffX, cy + 1);

    // +M Compensation Points (when applicable)
    if (hasComp) {
      ctx.fillStyle = palette.mutedText;
      ctx.fillText(
        entry.compensationPoints > 0 ? `+${entry.compensationPoints}` : '0',
        colCompX,
        cy + 1
      );
    }

    // Total Points (P)
    ctx.fillStyle = palette.pointsText;
    ctx.font = `800 ${ptsFontPx}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(String(entry.totalPoints), colPointsX, cy + 1);

    ctx.restore();
  });
}

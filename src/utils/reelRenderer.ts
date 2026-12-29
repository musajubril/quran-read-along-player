import {
  getArabicFont,
  type ArabicFontId,
} from '../data/arabicFonts';
import {
  getReelTheme,
  type ReelAspectRatio,
  type ReelTheme,
  type ReelThemeId,
} from '../data/reelThemes';
import { toArabicIndicDigits } from '../services/quranApi';
import type { QuranAyah } from '../types/quran';

export interface ReelAyahSegment {
  ayah: QuranAyah;
  startSec: number;
  endSec: number;
}

export interface ReelRenderOptions {
  surahName: string;
  startAyah: number;
  endAyah: number;
  reciterName: string;
  themeId: ReelThemeId;
  arabicFont: ArabicFontId;
  aspectRatio: ReelAspectRatio;
  showTranslation: boolean;
  showTransliteration: boolean;
  showReciterCredit: boolean;
  customImage: HTMLImageElement | null;
  scrimOpacity: number; // 0 to 0.85
}

/** Deterministic pseudo-random helper so procedural particles stay smooth across frames */
function hash01(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** Wraps text cleanly by word boundaries to fit maxWidth */
function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 8
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  width: number,
  height: number
) {
  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const canvasRatio = width / height;
  let drawW = width;
  let drawH = height;
  let dx = 0;
  let dy = 0;

  if (imgRatio > canvasRatio) {
    drawH = height;
    drawW = height * imgRatio;
    dx = (width - drawW) / 2;
  } else {
    drawW = width;
    drawH = width / imgRatio;
    dy = (height - drawH) / 2;
  }
  ctx.drawImage(img, dx, dy, drawW, drawH);
}

function drawWatercolorClouds(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  theme: ReelTheme,
  timeSec: number
) {
  // Subtle mottled watercolor blobs matching the reference video's organic texture
  ctx.save();
  for (let i = 0; i < 8; i++) {
    const cx = width * (0.1 + 0.8 * hash01(i * 3.1)) + Math.sin(timeSec * 0.25 + i) * 14;
    const cy = height * (0.1 + 0.8 * hash01(i * 7.3)) + Math.cos(timeSec * 0.2 + i) * 12;
    const r = Math.min(width, height) * (0.28 + 0.22 * hash01(i * 5.7));
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    const tint =
      theme.id === 'warm-parchment'
        ? 'rgba(194, 143, 58, 0.065)'
        : i % 2 === 0
          ? 'rgba(255, 255, 255, 0.055)'
          : 'rgba(0, 0, 0, 0.09)';
    grad.addColorStop(0, tint);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawOrnamentalDivider(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  span: number,
  color: string
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.5;

  // Left & right delicate lines
  ctx.beginPath();
  ctx.moveTo(cx - span / 2, y);
  ctx.lineTo(cx - 14, y);
  ctx.moveTo(cx + 14, y);
  ctx.lineTo(cx + span / 2, y);
  ctx.stroke();

  // Center diamond ornament
  ctx.beginPath();
  ctx.moveTo(cx, y - 6);
  ctx.lineTo(cx + 7, y);
  ctx.lineTo(cx, y + 6);
  ctx.lineTo(cx - 7, y);
  ctx.closePath();
  ctx.fill();

  // Side dots
  for (const offset of [-span / 2 - 4, -span / 4, span / 4, span / 2 + 4]) {
    ctx.beginPath();
    ctx.arc(cx + offset, y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawRainAndUmbrellaArtwork(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeSec: number
) {
  ctx.save();

  // Soft diagonal falling rain streaks
  ctx.strokeStyle = 'rgba(225, 240, 255, 0.22)';
  ctx.lineWidth = 1.3;
  for (let i = 0; i < 42; i++) {
    const startX = hash01(i * 11.3) * (width + 120) - 60;
    const speed = 260 + hash01(i * 4.7) * 180;
    const len = 18 + hash01(i * 2.9) * 18;
    const y = ((hash01(i * 9.1) * height + timeSec * speed) % (height + 80)) - 40;
    const x = startX - y * 0.12;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - len * 0.12, y + len);
    ctx.stroke();
  }

  // Minimalist peaceful umbrella + ground ripple at bottom center
  const baseY = height * 0.875;
  const cx = width * 0.5;
  const scale = Math.min(width, height) / 720;

  // Soft moonlit ground puddle line
  const puddleGrad = ctx.createLinearGradient(cx - 110 * scale, baseY, cx + 110 * scale, baseY);
  puddleGrad.addColorStop(0, 'rgba(240,248,255,0)');
  puddleGrad.addColorStop(0.5, 'rgba(240,248,255,0.75)');
  puddleGrad.addColorStop(1, 'rgba(240,248,255,0)');
  ctx.fillStyle = puddleGrad;
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 4 * scale, 100 * scale, 3 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Umbrella canopy
  const canopyY = baseY - 68 * scale;
  const canopyR = 42 * scale;
  ctx.fillStyle = 'rgba(246, 250, 255, 0.94)';
  ctx.beginPath();
  ctx.arc(cx, canopyY, canopyR, Math.PI, 0, false);
  ctx.closePath();
  ctx.fill();

  // Umbrella stem
  ctx.strokeStyle = 'rgba(246, 250, 255, 0.9)';
  ctx.lineWidth = 2.6 * scale;
  ctx.beginPath();
  ctx.moveTo(cx, canopyY - canopyR - 6 * scale);
  ctx.lineTo(cx, baseY - 14 * scale);
  ctx.stroke();

  // Cute serene silhouette under the umbrella
  ctx.fillStyle = 'rgba(246, 250, 255, 0.92)';
  ctx.beginPath();
  ctx.arc(cx, baseY - 40 * scale, 13 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx, baseY - 18 * scale, 15 * scale, 17 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawGoldenMotesArtwork(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeSec: number,
  accent: string
) {
  ctx.save();
  // Gently drifting warm golden dust motes
  for (let i = 0; i < 32; i++) {
    const x =
      hash01(i * 6.3) * width + Math.sin(timeSec * 0.7 + i * 2) * 18;
    const speed = 18 + hash01(i * 8.1) * 28;
    const y =
      height - ((hash01(i * 3.9) * height + timeSec * speed) % (height + 40));
    const r = 1.4 + hash01(i * 5.2) * 2.8;
    const pulse = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(timeSec * 2.2 + i));
    ctx.globalAlpha = pulse;
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle corner frame lines
  ctx.globalAlpha = 0.28;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.5;
  const pad = 28;
  ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);
  ctx.restore();
}

function drawDesertDunesArtwork(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeSec: number,
  accent: string
) {
  ctx.save();

  // Twinkling twilight stars
  for (let i = 0; i < 36; i++) {
    const x = hash01(i * 13.7) * width;
    const y = hash01(i * 5.9) * height * 0.45;
    const r = 0.9 + hash01(i * 3.1) * 1.8;
    ctx.globalAlpha = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(timeSec * 1.8 + i * 1.7));
    ctx.fillStyle = '#fff8e7';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crescent moon (top-right subtle glow)
  ctx.globalAlpha = 0.85;
  const mx = width * 0.83;
  const my = height * 0.14;
  const mr = Math.min(width, height) * 0.032;
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#282346';
  ctx.beginPath();
  ctx.arc(mx + mr * 0.42, my - mr * 0.2, mr * 0.88, 0, Math.PI * 2);
  ctx.fill();

  // Layered rolling desert dunes at bottom
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = '#251520';
  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, height * 0.86);
  ctx.quadraticCurveTo(width * 0.3, height * 0.78, width * 0.65, height * 0.86);
  ctx.quadraticCurveTo(width * 0.85, height * 0.9, width, height * 0.83);
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();

  ctx.globalAlpha = 0.55;
  ctx.fillStyle = '#1b0f18';
  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, height * 0.91);
  ctx.quadraticCurveTo(width * 0.45, height * 0.83, width, height * 0.92);
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawMosqueStarsArtwork(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeSec: number,
  accent: string
) {
  ctx.save();

  // Starfield
  for (let i = 0; i < 48; i++) {
    const x = hash01(i * 17.3) * width;
    const y = hash01(i * 7.1) * height * 0.75;
    const r = 0.8 + hash01(i * 4.3) * 1.9;
    ctx.globalAlpha = 0.2 + 0.7 * (0.5 + 0.5 * Math.sin(timeSec * 2.1 + i));
    ctx.fillStyle = '#eef4ff';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Serene minimalist mosque dome + minarets silhouette at bottom
  const baseY = height * 0.91;
  const cx = width * 0.5;
  const s = Math.min(width, height) / 720;

  ctx.globalAlpha = 0.78;
  ctx.fillStyle = '#091120';
  ctx.fillRect(0, baseY, width, height - baseY);

  // Main central dome
  ctx.beginPath();
  ctx.arc(cx, baseY, 68 * s, Math.PI, 0, false);
  ctx.closePath();
  ctx.fill();

  // Spire & tiny crescent
  ctx.fillRect(cx - 2 * s, baseY - 88 * s, 4 * s, 24 * s);
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.arc(cx, baseY - 92 * s, 5 * s, 0, Math.PI * 2);
  ctx.fill();

  // Side minarets
  ctx.fillStyle = '#091120';
  ctx.globalAlpha = 0.78;
  for (const offset of [-108 * s, 108 * s]) {
    ctx.fillRect(cx + offset - 7 * s, baseY - 98 * s, 14 * s, 98 * s);
    ctx.beginPath();
    ctx.moveTo(cx + offset - 9 * s, baseY - 98 * s);
    ctx.lineTo(cx + offset, baseY - 122 * s);
    ctx.lineTo(cx + offset + 9 * s, baseY - 98 * s);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function drawParchmentBorderArtwork(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  accent: string
) {
  ctx.save();
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.32;
  ctx.lineWidth = 2;
  ctx.strokeRect(26, 26, width - 52, height - 52);
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.22;
  ctx.strokeRect(36, 36, width - 72, height - 72);
  ctx.restore();
}

/**
 * Renders a single frame of the Quran Social Media Reel at `timeSec`.
 */
export function renderReelFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  segments: ReelAyahSegment[],
  totalDurationSec: number,
  timeSec: number,
  options: ReelRenderOptions
): void {
  const theme = getReelTheme(options.themeId);

  // 1. Background fill or custom uploaded image
  if (options.themeId === 'custom-image' && options.customImage) {
    drawCoverImage(ctx, options.customImage, width, height);
    ctx.fillStyle = `rgba(10, 18, 28, ${Math.min(0.88, Math.max(0, options.scrimOpacity))})`;
    ctx.fillRect(0, 0, width, height);
  } else {
    const grad = ctx.createLinearGradient(0, 0, width * 0.25, height);
    grad.addColorStop(0, theme.bgStops[0]);
    grad.addColorStop(0.55, theme.bgStops[1]);
    grad.addColorStop(1, theme.bgStops[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    drawWatercolorClouds(ctx, width, height, theme, timeSec);
  }

  // 2. Theme procedural artwork
  switch (theme.artwork) {
    case 'umbrella-rain':
      drawRainAndUmbrellaArtwork(ctx, width, height, timeSec);
      break;
    case 'lantern-motes':
      drawGoldenMotesArtwork(ctx, width, height, timeSec, theme.accentColor);
      break;
    case 'desert-dunes':
      drawDesertDunesArtwork(ctx, width, height, timeSec, theme.accentColor);
      break;
    case 'mosque-stars':
      drawMosqueStarsArtwork(ctx, width, height, timeSec, theme.accentColor);
      break;
    case 'parchment-ornament':
      drawParchmentBorderArtwork(ctx, width, height, theme.accentColor);
      break;
    default:
      break;
  }

  // 3. Top Header: Surah & Verse Range + Ornamental Divider
  const isPortrait = height > width;
  const headerY = isPortrait ? height * 0.13 : height * 0.12;
  const verseRangeLabel =
    options.startAyah === options.endAyah
      ? `Verse ${options.startAyah}`
      : `Verse ${options.startAyah}–${options.endAyah}`;
  const headerText = `Surah ${options.surahName}  |  ${verseRangeLabel}`;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = theme.textPrimary;
  ctx.font = `600 ${Math.round(Math.min(width, height) * 0.036)}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillText(headerText, width / 2, headerY);

  drawOrnamentalDivider(
    ctx,
    width / 2,
    headerY + Math.round(height * 0.038),
    Math.min(width * 0.62, 420),
    theme.dividerColor
  );
  ctx.restore();

  // 4. Locate Active Ayah Segment & Compute Smooth Fade Alpha
  let activeSeg = segments[0];
  for (const seg of segments) {
    if (timeSec >= seg.startSec && timeSec <= seg.endSec) {
      activeSeg = seg;
      break;
    }
    if (timeSec > seg.endSec) {
      activeSeg = seg;
    }
  }

  if (activeSeg) {
    const segDur = Math.max(0.5, activeSeg.endSec - activeSeg.startSec);
    const elapsed = Math.max(0, timeSec - activeSeg.startSec);
    const remaining = Math.max(0, activeSeg.endSec - timeSec);
    const fadeIn = Math.min(1, elapsed / Math.min(0.45, segDur * 0.2));
    const fadeOut = Math.min(1, remaining / Math.min(0.35, segDur * 0.18));
    const alpha = Math.max(0.02, Math.min(1, fadeIn * fadeOut));
    const slideOffsetY = (1 - fadeIn) * 10;

    const maxTextWidth = width * 0.84;
    const baseUnit = Math.min(width, height);

    // Dynamically scale Arabic font size slightly smaller for longer verses like Ayatul Kursi
    const arabicCharLen = activeSeg.ayah.arabicText.length;
    const arabicScale =
      arabicCharLen > 240 ? 0.045 : arabicCharLen > 140 ? 0.054 : 0.066;
    const arabicFontSize = Math.round(baseUnit * arabicScale);
    const arabicLineHeight = Math.round(arabicFontSize * 1.72);

    const translitFontSize = Math.round(baseUnit * (arabicCharLen > 220 ? 0.025 : 0.029));
    const translitLineHeight = Math.round(translitFontSize * 1.48);

    const transFontSize = Math.round(baseUnit * (arabicCharLen > 220 ? 0.029 : 0.035));
    const transLineHeight = Math.round(transFontSize * 1.52);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Measure wrapped blocks first so the whole verse group centers vertically with perfection
    const arabicFontFamily = getArabicFont(options.arabicFont).canvasFamily;
    const arabicWithNum = `${activeSeg.ayah.arabicText} ﴿${toArabicIndicDigits(
      activeSeg.ayah.numberInSurah
    )}﴾`;
    ctx.font = `500 ${arabicFontSize}px ${arabicFontFamily}`;
    const arabicLines = wrapLines(ctx, arabicWithNum, maxTextWidth, 7);

    let translitLines: string[] = [];
    if (options.showTransliteration && activeSeg.ayah.transliterationText) {
      ctx.font = `italic 500 ${translitFontSize}px "Segoe UI", system-ui, sans-serif`;
      translitLines = wrapLines(ctx, activeSeg.ayah.transliterationText, maxTextWidth, 5);
    }

    let transLines: string[] = [];
    if (options.showTranslation && activeSeg.ayah.translationText) {
      ctx.font = `500 ${transFontSize}px "Segoe UI", system-ui, sans-serif`;
      transLines = wrapLines(ctx, activeSeg.ayah.translationText, maxTextWidth, 6);
    }

    const gap1 = translitLines.length > 0 ? 18 : 0;
    const gap2 = transLines.length > 0 ? (translitLines.length > 0 ? 14 : 22) : 0;
    const totalBlockH =
      arabicLines.length * arabicLineHeight +
      gap1 +
      translitLines.length * translitLineHeight +
      gap2 +
      transLines.length * transLineHeight;

    const focalCenterY = isPortrait ? height * 0.47 : height * 0.51;
    let cursorY = focalCenterY - totalBlockH / 2 + slideOffsetY;

    // Draw Arabic lines (RTL)
    ctx.direction = 'rtl';
    ctx.fillStyle = theme.textPrimary;
    ctx.font = `500 ${arabicFontSize}px ${arabicFontFamily}`;
    if (theme.id !== 'warm-parchment') {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
      ctx.shadowBlur = 10;
    }
    for (const line of arabicLines) {
      cursorY += arabicLineHeight / 2;
      ctx.fillText(line, width / 2, cursorY);
      cursorY += arabicLineHeight / 2;
    }

    // Draw Transliteration
    ctx.direction = 'ltr';
    ctx.shadowBlur = 0;
    if (translitLines.length > 0) {
      cursorY += gap1;
      ctx.fillStyle = theme.accentColor;
      ctx.font = `italic 500 ${translitFontSize}px "Segoe UI", system-ui, sans-serif`;
      for (const line of translitLines) {
        cursorY += translitLineHeight / 2;
        ctx.fillText(line, width / 2, cursorY);
        cursorY += translitLineHeight / 2;
      }
    }

    // Draw Translation
    if (transLines.length > 0) {
      cursorY += gap2;
      ctx.fillStyle = theme.textSecondary;
      ctx.font = `500 ${transFontSize}px "Segoe UI", system-ui, sans-serif`;
      for (const line of transLines) {
        cursorY += transLineHeight / 2;
        ctx.fillText(line, width / 2, cursorY);
        cursorY += transLineHeight / 2;
      }
    }

    ctx.restore();
  }

  // 5. Optional subtle Reciter Credit + Hairline Progress Bar at Bottom
  ctx.save();
  if (options.showReciterCredit) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = theme.dividerColor;
    ctx.font = `500 ${Math.round(Math.min(width, height) * 0.024)}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillText(`Recitation · ${options.reciterName}`, width / 2, height * 0.945);
  }

  if (totalDurationSec > 0) {
    const progressRatio = Math.min(1, Math.max(0, timeSec / totalDurationSec));
    const barW = width * 0.34;
    const barX = (width - barW) / 2;
    const barY = height * 0.972;
    ctx.fillStyle = theme.dividerColor;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(barX, barY, barW, 3);
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = theme.accentColor;
    ctx.fillRect(barX, barY, barW * progressRatio, 3);
  }
  ctx.restore();
}

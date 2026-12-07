import { normalizeHex, pickReadableTextColor } from './scannability';
import type {
  DotStyle,
  EyeStyle,
  GradientAngle,
  QrMatrixResult,
  QrStyleConfig,
} from './types';

const MODULE_UNIT = 10;
const LOGO_DATA_URL_REGEX =
  /^data:image\/(png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/;

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function isValidLogoDataUrl(dataUrl: string): boolean {
  return LOGO_DATA_URL_REGEX.test(dataUrl);
}

export function parseSvgViewBox(
  svgString: string,
): { width: number; height: number } | null {
  const match = svgString.match(
    /viewBox="\s*0\s+0\s+([0-9]+(?:\.[0-9]+)?)\s+([0-9]+(?:\.[0-9]+)?)\s*"/,
  );
  if (!match) return null;
  const width = Number(match[1]);
  const height = Number(match[2]);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return null;
  }
  return { width, height };
}

function getGradientCoords(
  angle: GradientAngle,
  x0: number,
  y0: number,
  span: number,
): [number, number, number, number] {
  switch (angle) {
    case 0:
      return [x0, y0, x0 + span, y0];
    case 45:
      return [x0, y0 + span, x0 + span, y0];
    case 90:
      return [x0, y0, x0, y0 + span];
    case 135:
      return [x0, y0, x0 + span, y0 + span];
  }
}

function renderFinderEyes(
  qrX: number,
  qrY: number,
  offset: number,
  matrixSize: number,
  eyeStyle: EyeStyle,
  fgFill: string,
): string[] {
  const origins: Array<[number, number]> = [
    [qrX + offset, qrY + offset],
    [qrX + offset + (matrixSize - 7) * MODULE_UNIT, qrY + offset],
    [qrX + offset, qrY + offset + (matrixSize - 7) * MODULE_UNIT],
  ];

  const out: string[] = [];
  for (const [ex, ey] of origins) {
    if (eyeStyle === 'square') {
      out.push(
        `<path d="M${ex} ${ey}h70v70h-70zM${ex + 10} ${ey + 10}v50h50v-50z" fill="${fgFill}" fill-rule="evenodd"/>`,
      );
      out.push(
        `<rect x="${ex + 20}" y="${ey + 20}" width="30" height="30" fill="${fgFill}"/>`,
      );
    } else if (eyeStyle === 'rounded') {
      out.push(
        `<path d="M${ex + 16} ${ey}h38a16 16 0 0 1 16 16v38a16 16 0 0 1-16 16h-38a16 16 0 0 1-16-16v-38a16 16 0 0 1 16-16zM${ex + 18} ${ey + 10}a8 8 0 0 0-8 8v34a8 8 0 0 0 8 8h34a8 8 0 0 0 8-8v-34a8 8 0 0 0-8-8z" fill="${fgFill}" fill-rule="evenodd"/>`,
      );
      out.push(
        `<rect x="${ex + 20}" y="${ey + 20}" width="30" height="30" rx="7" fill="${fgFill}"/>`,
      );
    } else {
      out.push(
        `<circle cx="${ex + 35}" cy="${ey + 35}" r="30" fill="none" stroke="${fgFill}" stroke-width="10"/>`,
      );
      out.push(
        `<circle cx="${ex + 35}" cy="${ey + 35}" r="15" fill="${fgFill}"/>`,
      );
    }
  }
  return out;
}

function renderDataModule(
  x: number,
  y: number,
  dotStyle: DotStyle,
  fgFill: string,
): string {
  switch (dotStyle) {
    case 'square':
      return `<rect x="${(x - 0.03).toFixed(2)}" y="${(y - 0.03).toFixed(2)}" width="10.06" height="10.06" fill="${fgFill}"/>`;
    case 'rounded':
      return `<rect x="${x + 0.4}" y="${y + 0.4}" width="9.2" height="9.2" rx="2.6" fill="${fgFill}"/>`;
    case 'dots':
      return `<circle cx="${x + 5}" cy="${y + 5}" r="4.3" fill="${fgFill}"/>`;
    case 'diamond':
      return `<polygon points="${x + 5},${y + 0.4} ${x + 9.6},${y + 5} ${x + 5},${y + 9.6} ${x + 0.4},${y + 5}" fill="${fgFill}"/>`;
  }
}

function renderFrameChrome(params: {
  style: QrStyleConfig;
  qrSize: number;
  totalW: number;
  totalH: number;
  frameColor: string;
}): string[] {
  const { style, qrSize, totalW, totalH, frameColor } = params;
  const caption = style.frame.text.trim().slice(0, 32);
  const textFill = pickReadableTextColor(frameColor);
  const baseFont = qrSize * 0.068;
  const scaledFont =
    caption.length > 18 ? baseFont * (18 / caption.length) : baseFont;
  const maxCaptionWidth =
    style.frame.type === 'bottom-pill'
      ? Math.round(qrSize * 0.86) - 28
      : totalW - 32;
  const widthBoundFont = Math.floor(
    maxCaptionWidth / Math.max(1, caption.length * 0.72),
  );
  const fontSize = Math.max(8, Math.min(Math.round(scaledFont), widthBoundFont));
  const fontFamily =
    'system-ui, -apple-system, BlinkMacSystemFont, &quot;Segoe UI&quot;, sans-serif';

  const parts: string[] = [];

  if (style.frame.type === 'bottom-bar') {
    const barHeight = totalH - qrSize;
    parts.push(
      `<rect x="0" y="${qrSize}" width="${totalW}" height="${barHeight}" fill="${frameColor}"/>`,
    );
    if (caption) {
      parts.push(
        `<text x="${totalW / 2}" y="${qrSize + barHeight / 2}" dominant-baseline="central" text-anchor="middle" font-family="${fontFamily}" font-weight="600" font-size="${fontSize}" fill="${textFill}">${escapeXml(caption)}</text>`,
      );
    }
  } else if (style.frame.type === 'bottom-pill') {
    const extraHeight = totalH - qrSize;
    const pillHeight = Math.round(extraHeight * 0.68);
    const estTextW = Math.round(caption.length * fontSize * 0.64 + 36);
    const pillWidth = Math.min(
      Math.round(qrSize * 0.86),
      Math.max(Math.round(qrSize * 0.54), estTextW),
    );
    const px = Math.round((totalW - pillWidth) / 2);
    const py = qrSize + Math.round((extraHeight - pillHeight) / 2) - 4;
    parts.push(
      `<rect x="${px}" y="${py}" width="${pillWidth}" height="${pillHeight}" rx="${Math.round(pillHeight / 2)}" fill="${frameColor}"/>`,
    );
    if (caption) {
      parts.push(
        `<text x="${totalW / 2}" y="${py + pillHeight / 2}" dominant-baseline="central" text-anchor="middle" font-family="${fontFamily}" font-weight="600" font-size="${fontSize}" fill="${textFill}">${escapeXml(caption)}</text>`,
      );
    }
  } else if (style.frame.type === 'card-frame') {
    const footerY = qrSize + 40;
    const footerHeight = totalH - footerY;
    parts.push(
      `<g clip-path="url(#ss-card-clip)"><rect x="0" y="${footerY}" width="${totalW}" height="${footerHeight}" fill="${frameColor}"/></g>`,
    );
    parts.push(
      `<rect x="1" y="1" width="${totalW - 2}" height="${totalH - 2}" rx="23" fill="none" stroke="${frameColor}" stroke-width="2"/>`,
    );
    if (caption) {
      parts.push(
        `<text x="${totalW / 2}" y="${footerY + footerHeight / 2}" dominant-baseline="central" text-anchor="middle" font-family="${fontFamily}" font-weight="600" font-size="${fontSize}" fill="${textFill}">${escapeXml(caption)}</text>`,
      );
    }
  }

  return parts;
}

/**
 * Renders a self-contained SVG string from the QR matrix and style settings.
 * This single pure function drives live preview, SVG export, and Canvas PNG rasterization.
 */
export function renderQrSvg(
  matrix: QrMatrixResult,
  style: QrStyleConfig,
): string {
  const quietZone = Math.min(8, Math.max(0, Math.round(style.quietZone)));
  const offset = quietZone * MODULE_UNIT;
  const qrModules = matrix.size + quietZone * 2;
  const qrSize = qrModules * MODULE_UNIT;

  const fg = normalizeHex(style.fgColor);
  const fgEnd = normalizeHex(style.fgColorEnd);
  const bg = normalizeHex(style.bgColor);
  const frameColor = normalizeHex(style.frame.color || fg);
  const fgFill = style.fgGradientEnabled ? 'url(#ss-fg-grad)' : fg;

  let totalW = qrSize;
  let totalH = qrSize;
  let qrX = 0;
  let qrY = 0;

  if (style.frame.type === 'bottom-bar') {
    const barHeight = Math.max(54, Math.round(qrSize * 0.16));
    totalH = qrSize + barHeight;
  } else if (style.frame.type === 'bottom-pill') {
    const extraHeight = Math.max(58, Math.round(qrSize * 0.18));
    totalH = qrSize + extraHeight;
  } else if (style.frame.type === 'card-frame') {
    const pad = 20;
    const footerHeight = Math.max(56, Math.round(qrSize * 0.16));
    totalW = qrSize + pad * 2;
    totalH = qrSize + pad * 2 + footerHeight;
    qrX = pad;
    qrY = pad;
  }

  const defs: string[] = [];
  if (style.fgGradientEnabled) {
    const [x1, y1, x2, y2] = getGradientCoords(
      style.fgGradientAngle,
      qrX + offset,
      qrY + offset,
      matrix.size * MODULE_UNIT,
    );
    defs.push(
      `<linearGradient id="ss-fg-grad" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">` +
        `<stop offset="0%" stop-color="${fg}"/>` +
        `<stop offset="100%" stop-color="${fgEnd}"/>` +
        `</linearGradient>`,
    );
  }

  if (style.frame.type === 'card-frame') {
    defs.push(
      `<clipPath id="ss-card-clip"><rect x="0" y="0" width="${totalW}" height="${totalH}" rx="24"/></clipPath>`,
    );
  }

  const parts: string[] = [];
  if (!style.transparentBg) {
    if (style.frame.type === 'card-frame') {
      parts.push(
        `<rect x="0" y="0" width="${totalW}" height="${totalH}" rx="24" fill="${bg}"/>`,
      );
    } else {
      parts.push(
        `<rect x="0" y="0" width="${totalW}" height="${totalH}" fill="${bg}"/>`,
      );
    }
  }

  parts.push(
    ...renderFinderEyes(
      qrX,
      qrY,
      offset,
      matrix.size,
      style.eyeStyle,
      fgFill,
    ),
  );

  for (let r = 0; r < matrix.size; r++) {
    for (let c = 0; c < matrix.size; c++) {
      if (
        !matrix.modules[r][c] ||
        matrix.isFinder[r][c] ||
        matrix.isLogoClearZone[r][c]
      ) {
        continue;
      }
      const x = qrX + offset + c * MODULE_UNIT;
      const y = qrY + offset + r * MODULE_UNIT;
      parts.push(renderDataModule(x, y, style.dotStyle, fgFill));
    }
  }

  if (
    style.logo &&
    matrix.clearZoneBounds &&
    isValidLogoDataUrl(style.logo.dataUrl)
  ) {
    const clearPx = matrix.clearZoneBounds.clearModules * MODULE_UNIT;
    const cx = qrX + offset + matrix.clearZoneBounds.start * MODULE_UNIT;
    const cy = qrY + offset + matrix.clearZoneBounds.start * MODULE_UNIT;
    const inset = Math.round(clearPx * 0.14);
    const imgSize = clearPx - inset * 2;
    const imgX = cx + inset;
    const imgY = cy + inset;
    const badgeFill = style.transparentBg ? '#FFFFFF' : bg;

    if (style.logo.showBadge) {
      parts.push(
        `<rect x="${cx}" y="${cy}" width="${clearPx}" height="${clearPx}" rx="${Math.round(clearPx * 0.22)}" fill="${badgeFill}"/>`,
      );
    }
    defs.push(
      `<clipPath id="ss-logo-clip"><rect x="${imgX}" y="${imgY}" width="${imgSize}" height="${imgSize}" rx="${Math.round(imgSize * 0.16)}"/></clipPath>`,
    );
    parts.push(
      `<image href="${style.logo.dataUrl}" x="${imgX}" y="${imgY}" width="${imgSize}" height="${imgSize}" preserveAspectRatio="xMidYMid meet" clip-path="url(#ss-logo-clip)"/>`,
    );
  }

  parts.push(
    ...renderFrameChrome({ style, qrSize, totalW, totalH, frameColor }),
  );

  const defsBlock = defs.length > 0 ? `<defs>${defs.join('')}</defs>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${totalH}">${defsBlock}${parts.join('')}</svg>`;
}

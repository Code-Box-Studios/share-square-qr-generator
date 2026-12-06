import type {
  ErrorCorrectionLevel,
  ScannabilityIssue,
  ScannabilityResult,
  ScannabilityStatus,
  QrStyleConfig,
} from './types';

export function normalizeHex(hex: string): string {
  const trimmed = hex.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    return (
      '#' +
      trimmed
        .slice(1)
        .split('')
        .map((ch) => ch + ch)
        .join('')
        .toUpperCase()
    );
  }
  return '#09090B';
}

function channelLuminance(channel255: number): number {
  const srgb = channel255 / 255;
  return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

export function getRelativeLuminance(hex: string): number {
  const norm = normalizeHex(hex);
  const r = parseInt(norm.slice(1, 3), 16);
  const g = parseInt(norm.slice(3, 5), 16);
  const b = parseInt(norm.slice(5, 7), 16);
  return (
    0.2126 * channelLuminance(r) +
    0.7152 * channelLuminance(g) +
    0.0722 * channelLuminance(b)
  );
}

/**
 * Computes WCAG 2.1 contrast ratio between two hex colors (1.0 to 21.0).
 */
export function getContrastRatio(hexA: string, hexB: string): number {
  const l1 = getRelativeLuminance(hexA);
  const l2 = getRelativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Selects high-contrast caption foreground (#FFFFFF or #09090B) against bgHex.
 */
export function pickReadableTextColor(bgHex: string): '#FFFFFF' | '#09090B' {
  return getContrastRatio('#FFFFFF', bgHex) >=
    getContrastRatio('#09090B', bgHex)
    ? '#FFFFFF'
    : '#09090B';
}

/**
 * Evaluates contrast, polarity, quiet zone, transparency, and high-density
 * logo risk for a styled QR configuration.
 */
export function analyzeScannability(params: {
  style: QrStyleConfig;
  version: number;
  effectiveEc: ErrorCorrectionLevel;
  payloadError?: string;
}): ScannabilityResult {
  const { style, version, effectiveEc, payloadError } = params;
  const issues: ScannabilityIssue[] = [];

  const fgStart = normalizeHex(style.fgColor);
  const fgEnd = style.fgGradientEnabled
    ? normalizeHex(style.fgColorEnd)
    : fgStart;
  const bg = normalizeHex(style.bgColor);

  const ratioStart = getContrastRatio(fgStart, bg);
  const ratioEnd = getContrastRatio(fgEnd, bg);
  const contrastRatio = style.transparentBg
    ? 21
    : Math.min(ratioStart, ratioEnd);

  const bgLum = getRelativeLuminance(bg);
  const invertedPolarity =
    !style.transparentBg &&
    (getRelativeLuminance(fgStart) > bgLum ||
      getRelativeLuminance(fgEnd) > bgLum);

  if (payloadError) {
    issues.push({
      code: 'PAYLOAD_ERROR',
      severity: 'error',
      message: payloadError,
    });
  }

  if (style.quietZone < 2) {
    issues.push({
      code: 'QUIET_ZONE_TOO_SMALL',
      severity: 'error',
      message: `Quiet zone is ${style.quietZone} modules; minimum 2 modules required.`,
    });
  } else if (style.quietZone < 4) {
    issues.push({
      code: 'QUIET_ZONE_TIGHT',
      severity: 'warning',
      message: `Quiet zone is ${style.quietZone} modules (ISO-18004 recommends 4 or more).`,
    });
  }

  if (!style.transparentBg && contrastRatio < 3.0) {
    issues.push({
      code: 'CONTRAST_TOO_LOW',
      severity: 'error',
      message: `Contrast ${contrastRatio.toFixed(1)}:1 is below 3.0:1 minimum (both gradient stops checked).`,
    });
  } else if (!style.transparentBg && contrastRatio < 4.5) {
    issues.push({
      code: 'CONTRAST_BORDERLINE',
      severity: 'warning',
      message: `Contrast ${contrastRatio.toFixed(1)}:1 is usable; 4.5:1+ scans faster in low light.`,
    });
  }

  if (invertedPolarity) {
    issues.push({
      code: 'INVERTED_POLARITY',
      severity: 'warning',
      message:
        'Light foreground on dark background may fail on older camera scanners.',
    });
  }

  if (style.transparentBg) {
    issues.push({
      code: 'TRANSPARENT_BG',
      severity: 'warning',
      message:
        'Transparent background enabled — verify high contrast against final placement surface.',
    });
  }

  if (style.logo !== null && version >= 15) {
    issues.push({
      code: 'DENSE_LOGO_QR',
      severity: 'warning',
      message: `Dense matrix (version ${version}) with center logo; print or export at larger dimensions.`,
    });
  }

  let status: ScannabilityStatus = 'good';
  if (issues.some((i) => i.severity === 'error')) {
    status = 'error';
  } else if (issues.length > 0) {
    status = 'warning';
  }

  return {
    status,
    contrastRatio,
    invertedPolarity,
    effectiveEc,
    issues,
  };
}

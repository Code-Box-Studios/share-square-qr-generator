import QRCode from 'qrcode';
import type {
  ErrorCorrectionLevel,
  MatrixBuildResult,
  QrLogoConfig,
} from './types';

export const EC_MAX_BYTES: Record<ErrorCorrectionLevel, number> = {
  L: 2953,
  M: 2331,
  Q: 1663,
  H: 1273,
};

const utf8Encoder = new TextEncoder();

export function isFinderPatternCell(
  row: number,
  col: number,
  size: number,
): boolean {
  const topLeft = row < 7 && col < 7;
  const topRight = row < 7 && col >= size - 7;
  const bottomLeft = row >= size - 7 && col < 7;
  return topLeft || topRight || bottomLeft;
}

export function computeLogoClearBounds(
  size: number,
  scale: number,
): { start: number; end: number; clearModules: number } {
  const clampedScale = Math.min(0.3, Math.max(0.15, scale));
  const rawModules = Math.ceil(size * clampedScale);
  const clearModules = rawModules % 2 === 0 ? rawModules + 1 : rawModules;
  const start = Math.floor((size - clearModules) / 2);
  const end = start + clearModules - 1;
  return { start, end, clearModules };
}

/**
 * Generates an ISO-18004 QR matrix using `qrcode`, forces EC level `H` when
 * a center logo is active, and computes a symmetric odd-module center clear box.
 */
export function buildQrMatrix(
  payload: string,
  ecLevel: ErrorCorrectionLevel,
  logo: QrLogoConfig | null,
): MatrixBuildResult {
  const effectiveEc: ErrorCorrectionLevel = logo ? 'H' : ecLevel;
  const byteLength = utf8Encoder.encode(payload).length;
  const maxBytes = EC_MAX_BYTES[effectiveEc];

  if (byteLength > maxBytes) {
    return {
      ok: false,
      code: 'PAYLOAD_TOO_LONG',
      byteLength,
      maxBytes,
      effectiveEc,
      message: `Content (${byteLength} bytes) exceeds EC ${effectiveEc} capacity (${maxBytes} bytes).`,
    };
  }

  let rawQr: ReturnType<typeof QRCode.create>;
  try {
    rawQr = QRCode.create(payload, { errorCorrectionLevel: effectiveEc });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to encode payload.';
    const isCapacity = /too big|amount of data|overflow/i.test(msg);
    return {
      ok: false,
      code: isCapacity ? 'PAYLOAD_TOO_LONG' : 'MATRIX_ERROR',
      byteLength,
      maxBytes,
      effectiveEc,
      message: isCapacity
        ? `Content (${byteLength} bytes) exceeds EC ${effectiveEc} capacity (${maxBytes} bytes).`
        : msg,
    };
  }

  const size = rawQr.modules.size;
  const data = rawQr.modules.data;
  const clearZoneBounds = logo
    ? computeLogoClearBounds(size, logo.scale)
    : null;

  const modules: boolean[][] = [];
  const isFinder: boolean[][] = [];
  const isLogoClearZone: boolean[][] = [];

  for (let r = 0; r < size; r++) {
    const modRow: boolean[] = [];
    const finderRow: boolean[] = [];
    const clearRow: boolean[] = [];

    for (let c = 0; c < size; c++) {
      const dark = Boolean(data[r * size + c]);
      const finder = isFinderPatternCell(r, c, size);
      const inClearBounds =
        clearZoneBounds !== null &&
        r >= clearZoneBounds.start &&
        r <= clearZoneBounds.end &&
        c >= clearZoneBounds.start &&
        c <= clearZoneBounds.end;

      modRow.push(dark);
      finderRow.push(finder);
      clearRow.push(!finder && inClearBounds);
    }

    modules.push(modRow);
    isFinder.push(finderRow);
    isLogoClearZone.push(clearRow);
  }

  return {
    ok: true,
    size,
    version: rawQr.version,
    effectiveEc,
    byteLength,
    modules,
    isFinder,
    isLogoClearZone,
    clearZoneBounds,
  };
}

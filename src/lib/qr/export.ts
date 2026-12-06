import { parseSvgViewBox } from './render-svg';
import type {
  ClipboardCopyResult,
  ExportResolution,
  QrContentType,
} from './types';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function buildExportFilename(
  type: QrContentType,
  ext: 'svg' | 'png',
  now: Date = new Date(),
): string {
  const yyyy = now.getFullYear();
  const mm = pad2(now.getMonth() + 1);
  const dd = pad2(now.getDate());
  const hh = pad2(now.getHours());
  const mi = pad2(now.getMinutes());
  const ss = pad2(now.getSeconds());
  return `share-square-${type}-${yyyy}${mm}${dd}-${hh}${mi}${ss}.${ext}`;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function downloadSvg(svgString: string, filename: string): void {
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  triggerBlobDownload(blob, filename);
}

function withExplicitDimensions(
  svgString: string,
  width: number,
  height: number,
): string {
  return svgString.replace(
    /^<svg\b/,
    `<svg width="${width}" height="${height}"`,
  );
}

/**
 * Rasterizes the rendered SVG onto an offscreen canvas while preserving the
 * exact aspect ratio of its SVG viewBox (important for framed QR layouts).
 */
export async function svgToPngBlob(
  svgString: string,
  targetWidth: ExportResolution,
): Promise<Blob> {
  const box = parseSvgViewBox(svgString);
  if (!box) {
    throw new Error('SVG is missing a valid viewBox attribute.');
  }

  const targetHeight = Math.round(targetWidth * (box.height / box.width));
  const sizedSvg = withExplicitDimensions(svgString, targetWidth, targetHeight);
  const svgBlob = new Blob([sizedSvg], {
    type: 'image/svg+xml;charset=utf-8',
  });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () =>
        reject(new Error('Failed to decode SVG for PNG export.'));
      image.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is unavailable.');
    }
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((blob) => resolve(blob), 'image/png'),
    );
    if (!pngBlob) {
      throw new Error('Failed to encode PNG image blob.');
    }
    return pngBlob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function downloadPng(
  svgString: string,
  targetWidth: ExportResolution,
  filename: string,
): Promise<void> {
  const blob = await svgToPngBlob(svgString, targetWidth);
  triggerBlobDownload(blob, filename);
}

export async function copyPngToClipboard(
  svgString: string,
  targetWidth: ExportResolution = 1024,
): Promise<ClipboardCopyResult> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.clipboard ||
    typeof navigator.clipboard.write !== 'function' ||
    typeof ClipboardItem === 'undefined'
  ) {
    return { ok: false, reason: 'unsupported' };
  }

  try {
    const blob = await svgToPngBlob(svgString, targetWidth);
    const item = new ClipboardItem({ 'image/png': blob });
    await navigator.clipboard.write([item]);
    return { ok: true };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'NotAllowedError') {
      return { ok: false, reason: 'denied' };
    }
    return { ok: false, reason: 'error' };
  }
}

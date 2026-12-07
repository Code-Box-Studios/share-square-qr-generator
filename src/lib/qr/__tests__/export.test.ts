import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildExportFilename,
  copyPngToClipboard,
  downloadSvg,
  svgToPngBlob,
} from '../export';

describe('export pipeline', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('builds deterministic timestamped export filenames', () => {
    const dt = new Date(2026, 11, 6, 6, 30, 5);
    expect(buildExportFilename('wifi', 'png', dt)).toBe(
      'share-square-wifi-20261206-063005.png',
    );
    expect(buildExportFilename('vcard', 'svg', dt)).toBe(
      'share-square-vcard-20261206-063005.svg',
    );
  });

  it('preserves SVG viewBox aspect ratio during PNG canvas rasterization (Review Focus #3)', async () => {
    const createObjectURL = vi.fn(() => 'blob:mock-svg');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL,
      revokeObjectURL,
    });

    class MockImage {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_value: string) {
        queueMicrotask(() => {
          this.onload?.();
        });
      }
    }
    vi.stubGlobal('Image', MockImage);

    const drawImage = vi.fn();
    const getContext = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue({ drawImage } as unknown as CanvasRenderingContext2D);
    const toBlob = vi
      .spyOn(HTMLCanvasElement.prototype, 'toBlob')
      .mockImplementation(function (this: HTMLCanvasElement, callback) {
        expect(this.width).toBe(1024);
        expect(this.height).toBe(Math.round(1024 * (389 / 330)));
        callback(new Blob(['png-bytes'], { type: 'image/png' }));
      });

    const framedSvg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 330 389"><rect width="330" height="389"/></svg>';
    const blob = await svgToPngBlob(framedSvg, 1024);

    expect(blob.type).toBe('image/png');
    expect(getContext).toHaveBeenCalledWith('2d');
    expect(drawImage).toHaveBeenCalledTimes(1);
    expect(toBlob).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-svg');
  });

  it('maps missing clipboard support and permission denial cleanly', async () => {
    vi.stubGlobal('ClipboardItem', undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: undefined,
    });
    const unsupported = await copyPngToClipboard(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"></svg>',
    );
    expect(unsupported).toEqual({ ok: false, reason: 'unsupported' });

    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: vi.fn(() => 'blob:mock-svg'),
      revokeObjectURL: vi.fn(),
    });
    class MockImage {
      onload: (() => void) | null = null;
      set src(_v: string) {
        queueMicrotask(() => this.onload?.());
      }
    }
    vi.stubGlobal('Image', MockImage);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb) =>
      cb(new Blob(['png'], { type: 'image/png' })),
    );

    vi.stubGlobal(
      'ClipboardItem',
      class MockClipboardItem {
        constructor(_items: Record<string, Blob>) {}
      },
    );
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        write: vi
          .fn()
          .mockRejectedValue(
            new DOMException('Clipboard permission denied', 'NotAllowedError'),
          ),
      },
    });

    const denied = await copyPngToClipboard(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"></svg>',
    );
    expect(denied).toEqual({ ok: false, reason: 'denied' });
  });

  it('defers URL.revokeObjectURL after triggering SVG download', () => {
    vi.useFakeTimers();
    const createObjectURL = vi.fn(() => 'blob:mock-dl');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL,
      revokeObjectURL,
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    downloadSvg('<svg xmlns="http://www.w3.org/2000/svg"></svg>', 'test.svg');

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1000);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-dl');
    vi.useRealTimers();
  });
});

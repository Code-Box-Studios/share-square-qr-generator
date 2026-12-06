import { describe, expect, it } from 'vitest';
import {
  buildQrMatrix,
  computeLogoClearBounds,
  EC_MAX_BYTES,
  isFinderPatternCell,
} from '../matrix';

describe('matrix engine', () => {
  it('builds a valid odd-sized matrix with requested EC when no logo is attached', () => {
    const res = buildQrMatrix('https://example.com', 'M', null);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.effectiveEc).toBe('M');
    expect(res.size % 2).toBe(1);
    expect(res.size).toBe(21 + 4 * (res.version - 1));
    expect(res.clearZoneBounds).toBeNull();
    expect(res.isFinder[0][0]).toBe(true);
    expect(res.isFinder[0][res.size - 1]).toBe(true);
    expect(res.isFinder[res.size - 1][0]).toBe(true);
    expect(res.isFinder[res.size - 1][res.size - 1]).toBe(false);
  });

  it('forces error correction level to H when logo is attached', () => {
    const res = buildQrMatrix('https://example.com', 'L', {
      dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
      scale: 0.22,
      showBadge: true,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.effectiveEc).toBe('H');
    expect(res.clearZoneBounds).not.toBeNull();
    if (!res.clearZoneBounds) return;
    expect(res.clearZoneBounds.clearModules % 2).toBe(1);
    const center = (res.size - 1) / 2;
    expect(res.isLogoClearZone[center][center]).toBe(true);
  });

  it('clamps logo scale and keeps finder patterns intact', () => {
    const small = computeLogoClearBounds(21, 0.05);
    const large = computeLogoClearBounds(21, 0.9);
    expect(small.clearModules % 2).toBe(1);
    expect(large.clearModules % 2).toBe(1);
    expect(small.clearModules).toBeGreaterThanOrEqual(3);
    expect(large.clearModules).toBeLessThanOrEqual(7);

    const mat = buildQrMatrix('hi', 'L', {
      dataUrl: 'data:image/png;base64,AA==',
      scale: 0.3,
      showBadge: true,
    });
    expect(mat.ok).toBe(true);
    if (!mat.ok) return;
    for (let r = 0; r < mat.size; r++) {
      for (let c = 0; c < mat.size; c++) {
        if (isFinderPatternCell(r, c, mat.size)) {
          expect(mat.isLogoClearZone[r][c]).toBe(false);
        }
      }
    }
  });

  it('returns PAYLOAD_TOO_LONG when logo locks EC to H and payload exceeds 1273 bytes (Review Focus #2)', () => {
    const payload = 'a'.repeat(1400);
    const withoutLogo = buildQrMatrix(payload, 'M', null);
    expect(withoutLogo.ok).toBe(true);

    const withLogo = buildQrMatrix(payload, 'M', {
      dataUrl: 'data:image/png;base64,AA==',
      scale: 0.22,
      showBadge: true,
    });
    expect(withLogo).toMatchObject({
      ok: false,
      code: 'PAYLOAD_TOO_LONG',
      effectiveEc: 'H',
      maxBytes: EC_MAX_BYTES.H,
      byteLength: 1400,
    });
  });
});

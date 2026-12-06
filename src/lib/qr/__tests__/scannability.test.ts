import { describe, expect, it } from 'vitest';
import { applyPresetToStyle, createDefaultStyle, QR_PRESETS } from '../presets';
import {
  analyzeScannability,
  getContrastRatio,
  pickReadableTextColor,
} from '../scannability';
import type { QrStyleConfig } from '../types';

function makeStyle(overrides: Partial<QrStyleConfig> = {}): QrStyleConfig {
  return {
    ...createDefaultStyle(),
    ...overrides,
  };
}

describe('scannability and presets', () => {
  it('computes WCAG 2.1 contrast ratios and selects readable frame text color', () => {
    expect(getContrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 4);
    expect(getContrastRatio('#fff', '#000')).toBeCloseTo(21, 4);
    expect(pickReadableTextColor('#0F172A')).toBe('#FFFFFF');
    expect(pickReadableTextColor('#FFFBEB')).toBe('#09090B');
  });

  it('evaluates worst gradient stop for contrast (Review Focus #5)', () => {
    const res = analyzeScannability({
      style: makeStyle({
        fgColor: '#09090B',
        fgGradientEnabled: true,
        fgColorEnd: '#E4E4E7',
        bgColor: '#FFFFFF',
      }),
      version: 2,
      effectiveEc: 'M',
    });

    expect(res.status).toBe('error');
    expect(res.contrastRatio).toBeLessThan(3);
    expect(res.issues.some((i) => i.severity === 'error')).toBe(true);
  });

  it('flags warnings for inverted polarity, transparent bg, tight quiet zone, and dense logo', () => {
    const inverted = analyzeScannability({
      style: makeStyle({ fgColor: '#F8FAFC', bgColor: '#0F172A', fgGradientEnabled: false }),
      version: 2,
      effectiveEc: 'M',
    });
    expect(inverted.status).toBe('warning');
    expect(inverted.invertedPolarity).toBe(true);

    const transparent = analyzeScannability({
      style: makeStyle({ transparentBg: true }),
      version: 2,
      effectiveEc: 'M',
    });
    expect(transparent.status).toBe('warning');

    const tightQz = analyzeScannability({
      style: makeStyle({ quietZone: 2 }),
      version: 2,
      effectiveEc: 'M',
    });
    expect(tightQz.status).toBe('warning');

    const denseLogo = analyzeScannability({
      style: makeStyle({
        logo: { dataUrl: 'data:image/png;base64,AA==', scale: 0.22, showBadge: true },
      }),
      version: 15,
      effectiveEc: 'H',
    });
    expect(denseLogo.status).toBe('warning');
  });

  it('flags error when quiet zone < 2, contrast < 3, or payloadError present', () => {
    expect(
      analyzeScannability({
        style: makeStyle({ quietZone: 1 }),
        version: 2,
        effectiveEc: 'M',
      }).status,
    ).toBe('error');

    expect(
      analyzeScannability({
        style: makeStyle(),
        version: 2,
        effectiveEc: 'M',
        payloadError: 'Invalid URL',
      }).status,
    ).toBe('error');
  });

  it('applies presets while preserving uploaded logo and user-customized captions', () => {
    expect(QR_PRESETS).toHaveLength(6);
    const logo = {
      dataUrl: 'data:image/png;base64,AA==',
      scale: 0.25,
      showBadge: true,
    };

    const withDefaultCaption = makeStyle({
      logo,
      ecLevel: 'Q',
      frame: { type: 'bottom-pill', text: 'Scan me', color: '#4F46E5' },
    });
    const forest = QR_PRESETS.find((p) => p.id === 'forest-print')!;
    const afterForest = applyPresetToStyle(withDefaultCaption, forest);
    expect(afterForest.logo).toEqual(logo);
    expect(afterForest.ecLevel).toBe('Q');
    expect(afterForest.frame.text).toBe('Connect');
    expect(afterForest.frame.color).toBe('#065F46');

    const withCustomCaption = makeStyle({
      logo,
      frame: { type: 'bottom-pill', text: 'Menu Table 4', color: '#4F46E5' },
    });
    const classic = QR_PRESETS.find((p) => p.id === 'classic-ink')!;
    const afterClassic = applyPresetToStyle(withCustomCaption, classic);
    expect(afterClassic.frame.type).toBe('none');
    expect(afterClassic.frame.text).toBe('Menu Table 4');

    const afterMinimal = applyPresetToStyle(
      afterClassic,
      QR_PRESETS.find((p) => p.id === 'soft-minimal')!,
    );
    expect(afterMinimal.frame.type).toBe('card-frame');
    expect(afterMinimal.frame.text).toBe('Menu Table 4');
  });
});

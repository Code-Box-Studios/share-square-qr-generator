import { describe, expect, it } from 'vitest';
import { buildQrMatrix } from '../matrix';
import { createDefaultStyle } from '../presets';
import {
  escapeXml,
  isValidLogoDataUrl,
  parseSvgViewBox,
  renderQrSvg,
} from '../render-svg';
import type { DotStyle, EyeStyle, QrStyleConfig } from '../types';

function styleWith(overrides: Partial<QrStyleConfig> = {}): QrStyleConfig {
  return { ...createDefaultStyle(), ...overrides };
}

describe('renderQrSvg', () => {
  it('renders valid SVG and viewBox across all dot and eye styles', () => {
    const matrix = buildQrMatrix('https://example.com', 'M', null);
    expect(matrix.ok).toBe(true);
    if (!matrix.ok) return;

    const dots: DotStyle[] = ['square', 'rounded', 'dots', 'diamond'];
    const eyes: EyeStyle[] = ['square', 'rounded', 'circle'];

    for (const dotStyle of dots) {
      for (const eyeStyle of eyes) {
        const svg = renderQrSvg(
          matrix,
          styleWith({
            dotStyle,
            eyeStyle,
            frame: { type: 'none', text: '', color: '#09090B' },
          }),
        );
        expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
        const vb = parseSvgViewBox(svg);
        const expected = (matrix.size + 8) * 10;
        expect(vb).toEqual({ width: expected, height: expected });
      }
    }
  });

  it('emits linearGradient with gradientUnits="userSpaceOnUse" when enabled', () => {
    const matrix = buildQrMatrix('https://example.com', 'M', null);
    expect(matrix.ok).toBe(true);
    if (!matrix.ok) return;

    const svg = renderQrSvg(
      matrix,
      styleWith({
        fgGradientEnabled: true,
        fgColor: '#4F46E5',
        fgColorEnd: '#7C3AED',
        fgGradientAngle: 45,
      }),
    );
    expect(svg).toContain(
      '<linearGradient id="ss-fg-grad" gradientUnits="userSpaceOnUse"',
    );
    expect(svg).toContain('url(#ss-fg-grad)');
  });

  it('omits QR backdrop when transparentBg is true while keeping frameColor on frame bars/pills/footers', () => {
    const matrix = buildQrMatrix('https://example.com', 'M', null);
    expect(matrix.ok).toBe(true);
    if (!matrix.ok) return;

    const noFrameSvg = renderQrSvg(
      matrix,
      styleWith({
        transparentBg: true,
        bgColor: '#FF00AA',
        frame: { type: 'none', text: '', color: '#1E293B' },
      }),
    );
    expect(noFrameSvg).not.toContain('fill="#FF00AA"');

    for (const frameType of [
      'bottom-bar',
      'bottom-pill',
      'card-frame',
    ] as const) {
      const framedSvg = renderQrSvg(
        matrix,
        styleWith({
          transparentBg: true,
          bgColor: '#FF00AA',
          frame: { type: frameType, text: 'Scan', color: '#1E293B' },
        }),
      );
      expect(framedSvg).not.toContain('fill="#FF00AA"');
      expect(framedSvg).toContain('fill="#1E293B"');
    }
  });

  it('XML-escapes captions, scales 32-char captions, and omits empty <text> nodes (Review Focus #3)', () => {
    expect(escapeXml(`<script>&"'`)).toBe('&lt;script&gt;&amp;&quot;&apos;');

    const matrix = buildQrMatrix('https://example.com', 'M', null);
    expect(matrix.ok).toBe(true);
    if (!matrix.ok) return;

    const xssSvg = renderQrSvg(
      matrix,
      styleWith({
        frame: {
          type: 'bottom-pill',
          text: `<script>alert("x")</script> & 'ok'`,
          color: '#4F46E5',
        },
      }),
    );
    expect(xssSvg).not.toContain('<script>');
    expect(xssSvg).toContain('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');

    const longCaption = 'A'.repeat(40);
    const longSvg = renderQrSvg(
      matrix,
      styleWith({
        frame: { type: 'bottom-bar', text: longCaption, color: '#065F46' },
      }),
    );
    expect(longSvg).toContain('>' + 'A'.repeat(32) + '</text>');
    const shortSvg = renderQrSvg(
      matrix,
      styleWith({
        frame: { type: 'bottom-bar', text: 'Hi', color: '#065F46' },
      }),
    );
    const longFont = Number(longSvg.match(/font-size="(\d+)"/)?.[1]);
    const shortFont = Number(shortSvg.match(/font-size="(\d+)"/)?.[1]);
    expect(longFont).toBeLessThan(shortFont);

    const pillWideSvg = renderQrSvg(
      matrix,
      styleWith({
        frame: { type: 'bottom-pill', text: 'W'.repeat(32), color: '#4F46E5' },
      }),
    );
    const pillWideFont = Number(pillWideSvg.match(/font-size="(\d+)"/)?.[1]);
    expect(pillWideFont).toBeLessThanOrEqual(11);

    const blankCaptionSvg = renderQrSvg(
      matrix,
      styleWith({
        frame: { type: 'card-frame', text: '   ', color: '#1E293B' },
      }),
    );
    expect(blankCaptionSvg).toContain('fill="#1E293B"');
    expect(blankCaptionSvg).not.toContain('<text');
  });

  it('strictly validates logo data URLs and embeds valid base64 logos cleanly (Review Focus #4)', () => {
    expect(isValidLogoDataUrl('javascript:alert(1)')).toBe(false);
    expect(isValidLogoDataUrl('https://evil.com/logo.png')).toBe(false);
    expect(isValidLogoDataUrl('data:image/png;base64,iVBORw0KGgo=')).toBe(true);
    expect(isValidLogoDataUrl('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=')).toBe(
      true,
    );

    const badLogo = {
      dataUrl: 'javascript:alert(1)',
      scale: 0.22,
      showBadge: true,
    };
    const badMatrix = buildQrMatrix('https://example.com', 'M', badLogo);
    expect(badMatrix.ok).toBe(true);
    if (!badMatrix.ok) return;
    const badSvg = renderQrSvg(badMatrix, styleWith({ logo: badLogo }));
    expect(badSvg).not.toContain('<image');
    expect(badSvg).not.toContain('javascript:');

    const goodLogo = {
      dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
      scale: 0.22,
      showBadge: true,
    };
    const goodMatrix = buildQrMatrix('https://example.com', 'M', goodLogo);
    expect(goodMatrix.ok).toBe(true);
    if (!goodMatrix.ok) return;
    const goodSvg = renderQrSvg(goodMatrix, styleWith({ logo: goodLogo }));
    expect(goodSvg).toContain('<clipPath id="ss-logo-clip">');
    expect(goodSvg).toContain('<image href="data:image/png;base64,iVBORw0KGgo="');
  });
});

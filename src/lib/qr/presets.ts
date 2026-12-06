import type { QrPreset, QrStyleConfig } from './types';

export const QR_PRESETS: readonly QrPreset[] = [
  {
    id: 'classic-ink',
    name: 'Classic Ink',
    subtitle: 'Sharp · No frame',
    style: {
      fgColor: '#09090B',
      fgGradientEnabled: false,
      fgColorEnd: '#09090B',
      fgGradientAngle: 135,
      bgColor: '#FFFFFF',
      transparentBg: false,
      dotStyle: 'square',
      eyeStyle: 'square',
      quietZone: 4,
      frame: { type: 'none', text: '', color: '#09090B' },
    },
  },
  {
    id: 'share-square',
    name: 'Share Square',
    subtitle: 'Indigo · Pill',
    style: {
      fgColor: '#4F46E5',
      fgGradientEnabled: true,
      fgColorEnd: '#7C3AED',
      fgGradientAngle: 135,
      bgColor: '#FFFFFF',
      transparentBg: false,
      dotStyle: 'rounded',
      eyeStyle: 'rounded',
      quietZone: 4,
      frame: { type: 'bottom-pill', text: 'Scan me', color: '#4F46E5' },
    },
  },
  {
    id: 'soft-minimal',
    name: 'Soft Minimal',
    subtitle: 'Dots · Card',
    style: {
      fgColor: '#1E293B',
      fgGradientEnabled: false,
      fgColorEnd: '#1E293B',
      fgGradientAngle: 135,
      bgColor: '#F8FAFC',
      transparentBg: false,
      dotStyle: 'dots',
      eyeStyle: 'circle',
      quietZone: 4,
      frame: { type: 'card-frame', text: 'Scan to open', color: '#1E293B' },
    },
  },
  {
    id: 'forest-print',
    name: 'Forest Print',
    subtitle: 'Rounded · Bar',
    style: {
      fgColor: '#065F46',
      fgGradientEnabled: false,
      fgColorEnd: '#065F46',
      fgGradientAngle: 135,
      bgColor: '#FFFFFF',
      transparentBg: false,
      dotStyle: 'rounded',
      eyeStyle: 'rounded',
      quietZone: 4,
      frame: { type: 'bottom-bar', text: 'Connect', color: '#065F46' },
    },
  },
  {
    id: 'midnight-dark',
    name: 'Midnight Dark',
    subtitle: 'Dark card',
    style: {
      fgColor: '#F8FAFC',
      fgGradientEnabled: false,
      fgColorEnd: '#F8FAFC',
      fgGradientAngle: 135,
      bgColor: '#0F172A',
      transparentBg: false,
      dotStyle: 'rounded',
      eyeStyle: 'rounded',
      quietZone: 4,
      frame: { type: 'card-frame', text: 'Share Square', color: '#1E293B' },
    },
  },
  {
    id: 'warm-editorial',
    name: 'Warm Editorial',
    subtitle: 'Diamond · Pill',
    style: {
      fgColor: '#292524',
      fgGradientEnabled: false,
      fgColorEnd: '#292524',
      fgGradientAngle: 135,
      bgColor: '#FFFBEB',
      transparentBg: false,
      dotStyle: 'diamond',
      eyeStyle: 'rounded',
      quietZone: 4,
      frame: { type: 'bottom-pill', text: 'Learn more', color: '#292524' },
    },
  },
];

export const DEFAULT_PRESET_ID = 'share-square';

const DEFAULT_CAPTIONS = new Set(
  QR_PRESETS.map((preset) => preset.style.frame.text).filter(Boolean),
);

export function createDefaultStyle(): QrStyleConfig {
  const defaultPreset =
    QR_PRESETS.find((p) => p.id === DEFAULT_PRESET_ID) ?? QR_PRESETS[0];
  return {
    ...defaultPreset.style,
    frame: { ...defaultPreset.style.frame },
    ecLevel: 'M',
    logo: null,
  };
}

/**
 * Applies a curated preset while preserving the user's uploaded logo,
 * error correction selection, and any user-customized caption text.
 */
export function applyPresetToStyle(
  current: QrStyleConfig,
  preset: QrPreset,
): QrStyleConfig {
  const currentText = current.frame.text.trim();
  const isUneditedCaption =
    currentText === '' || DEFAULT_CAPTIONS.has(currentText);
  const nextText = isUneditedCaption
    ? preset.style.frame.text
    : current.frame.text;

  return {
    ...preset.style,
    ecLevel: current.ecLevel,
    logo: current.logo ? { ...current.logo } : null,
    frame: {
      type: preset.style.frame.type,
      color: preset.style.frame.color,
      text: nextText,
    },
  };
}

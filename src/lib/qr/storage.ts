import type { HistoryItem, QrContentInput, QrStyleConfig } from './types';

export const HISTORY_STORAGE_KEY = 'share-square:history:v1';
export const MAX_HISTORY_ITEMS = 12;
export const MAX_STORED_LOGO_CHARS = 150_000;

const VALID_DOT_STYLES = new Set(['square', 'rounded', 'dots', 'diamond']);
const VALID_EYE_STYLES = new Set(['square', 'rounded', 'circle']);
const VALID_FRAME_STYLES = new Set([
  'none',
  'bottom-pill',
  'bottom-bar',
  'card-frame',
]);
const VALID_EC_LEVELS = new Set(['L', 'M', 'Q', 'H']);
const VALID_ANGLES = new Set([0, 45, 90, 135]);
const VALID_WIFI_ENC = new Set(['WPA', 'WEP', 'nopass']);
const VALID_PHONE_MODE = new Set(['call', 'sms']);

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function isString(val: unknown): val is string {
  return typeof val === 'string';
}

function isValidContent(raw: unknown): raw is QrContentInput {
  if (!isPlainObject(raw) || !isString(raw.type)) return false;
  switch (raw.type) {
    case 'url':
      return isString(raw.url);
    case 'text':
      return isString(raw.text);
    case 'wifi':
      return (
        isString(raw.ssid) &&
        isString(raw.password) &&
        isString(raw.encryption) &&
        VALID_WIFI_ENC.has(raw.encryption) &&
        typeof raw.hidden === 'boolean'
      );
    case 'email':
      return isString(raw.to) && isString(raw.subject) && isString(raw.body);
    case 'phone':
      return (
        isString(raw.mode) &&
        VALID_PHONE_MODE.has(raw.mode) &&
        isString(raw.phone) &&
        isString(raw.message)
      );
    case 'vcard':
      return (
        isString(raw.firstName) &&
        isString(raw.lastName) &&
        isString(raw.organization) &&
        isString(raw.title) &&
        isString(raw.phone) &&
        isString(raw.email) &&
        isString(raw.website) &&
        isString(raw.note)
      );
    default:
      return false;
  }
}

function isValidStyle(raw: unknown): raw is QrStyleConfig {
  if (!isPlainObject(raw)) return false;
  if (
    !isString(raw.fgColor) ||
    typeof raw.fgGradientEnabled !== 'boolean' ||
    !isString(raw.fgColorEnd) ||
    typeof raw.fgGradientAngle !== 'number' ||
    !VALID_ANGLES.has(raw.fgGradientAngle) ||
    !isString(raw.bgColor) ||
    typeof raw.transparentBg !== 'boolean' ||
    !isString(raw.dotStyle) ||
    !VALID_DOT_STYLES.has(raw.dotStyle) ||
    !isString(raw.eyeStyle) ||
    !VALID_EYE_STYLES.has(raw.eyeStyle) ||
    typeof raw.quietZone !== 'number' ||
    !Number.isFinite(raw.quietZone) ||
    !isString(raw.ecLevel) ||
    !VALID_EC_LEVELS.has(raw.ecLevel)
  ) {
    return false;
  }

  if (!isPlainObject(raw.frame)) return false;
  if (
    !isString(raw.frame.type) ||
    !VALID_FRAME_STYLES.has(raw.frame.type) ||
    !isString(raw.frame.text) ||
    !isString(raw.frame.color)
  ) {
    return false;
  }

  if (raw.logo !== null) {
    if (!isPlainObject(raw.logo)) return false;
    if (
      !isString(raw.logo.dataUrl) ||
      typeof raw.logo.scale !== 'number' ||
      !Number.isFinite(raw.logo.scale) ||
      typeof raw.logo.showBadge !== 'boolean'
    ) {
      return false;
    }
  }

  return true;
}

function isValidHistoryItem(raw: unknown): raw is HistoryItem {
  if (!isPlainObject(raw)) return false;
  if (
    !isString(raw.id) ||
    !isString(raw.createdAt) ||
    !isString(raw.label)
  ) {
    return false;
  }
  return isValidContent(raw.content) && isValidStyle(raw.style);
}

function writeHistoryWithPruning(items: HistoryItem[]): HistoryItem[] {
  if (typeof window === 'undefined') return items;

  let candidate = items.slice(0, MAX_HISTORY_ITEMS);
  while (candidate.length > 0) {
    try {
      window.localStorage.setItem(
        HISTORY_STORAGE_KEY,
        JSON.stringify(candidate),
      );
      return candidate;
    } catch {
      // Drop the oldest item and retry if storage quota is exceeded.
      candidate = candidate.slice(0, candidate.length - 1);
    }
  }

  // Never wipe pre-existing history if the newest single item alone fails quota.
  return loadHistory();
}

/**
 * Reads local QR history safely, discarding malformed or corrupted items.
 */
export function loadHistory(): HistoryItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidHistoryItem).slice(0, MAX_HISTORY_ITEMS);
  } catch {
    return [];
  }
}

function createHistoryId(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }
  return `ss-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function sanitizeStyleForStorage(style: QrStyleConfig): {
  storedStyle: QrStyleConfig;
  logoOmitted: boolean;
} {
  if (style.logo && style.logo.dataUrl.length > MAX_STORED_LOGO_CHARS) {
    return {
      storedStyle: {
        ...style,
        frame: { ...style.frame },
        logo: null,
      },
      logoOmitted: true,
    };
  }
  return {
    storedStyle: {
      ...style,
      frame: { ...style.frame },
      logo: style.logo ? { ...style.logo } : null,
    },
    logoOmitted: false,
  };
}

function cloneContent(content: QrContentInput): QrContentInput {
  return JSON.parse(JSON.stringify(content)) as QrContentInput;
}

/**
 * Saves a newly exported/copied configuration to localStorage history,
 * stripping oversized logos (>150KB), deduplicating consecutive identical
 * entries, and pruning older items if localStorage quota is hit.
 */
export function saveHistoryItem(
  item: Omit<HistoryItem, 'id' | 'createdAt'>,
): HistoryItem[] {
  const existing = loadHistory();
  const { storedStyle, logoOmitted } = sanitizeStyleForStorage(item.style);
  const storedContent = cloneContent(item.content);
  const now = new Date().toISOString();

  const signature = JSON.stringify({
    content: storedContent,
    style: storedStyle,
  });

  if (existing.length > 0) {
    const topSig = JSON.stringify({
      content: existing[0].content,
      style: existing[0].style,
    });
    if (topSig === signature) {
      const updatedTop: HistoryItem = {
        ...existing[0],
        label: item.label,
        createdAt: now,
        ...(logoOmitted ? { logoOmitted: true } : {}),
      };
      return writeHistoryWithPruning([updatedTop, ...existing.slice(1)]);
    }
  }

  const nextItem: HistoryItem = {
    id: createHistoryId(),
    createdAt: now,
    label: item.label,
    content: storedContent,
    style: storedStyle,
    ...(logoOmitted ? { logoOmitted: true } : {}),
  };

  return writeHistoryWithPruning([nextItem, ...existing]);
}

export function deleteHistoryItem(id: string): HistoryItem[] {
  const next = loadHistory().filter((entry) => entry.id !== id);
  if (typeof window === 'undefined') return next;
  try {
    window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    return writeHistoryWithPruning(next);
  }
  return next;
}

export function clearHistory(): HistoryItem[] {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(HISTORY_STORAGE_KEY);
    } catch {
      // Ignore storage failures.
    }
  }
  return [];
}

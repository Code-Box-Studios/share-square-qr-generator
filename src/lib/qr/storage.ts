import type { HistoryItem, QrContentInput, QrStyleConfig } from './types';

export const HISTORY_STORAGE_KEY = 'share-square:history:v1';
export const MAX_HISTORY_ITEMS = 12;
export const MAX_STORED_LOGO_CHARS = 150_000;

const VALID_CONTENT_TYPES = new Set([
  'url',
  'text',
  'wifi',
  'email',
  'phone',
  'vcard',
]);

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function isValidHistoryItem(raw: unknown): raw is HistoryItem {
  if (!isPlainObject(raw)) return false;
  if (
    typeof raw.id !== 'string' ||
    typeof raw.createdAt !== 'string' ||
    typeof raw.label !== 'string'
  ) {
    return false;
  }
  if (
    !isPlainObject(raw.content) ||
    typeof raw.content.type !== 'string' ||
    !VALID_CONTENT_TYPES.has(raw.content.type)
  ) {
    return false;
  }
  if (
    !isPlainObject(raw.style) ||
    typeof raw.style.dotStyle !== 'string' ||
    typeof raw.style.eyeStyle !== 'string' ||
    !isPlainObject(raw.style.frame)
  ) {
    return false;
  }
  return true;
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
      // Drop the oldest item and retry once if storage quota is exceeded.
      candidate = candidate.slice(0, candidate.length - 1);
    }
  }

  try {
    window.localStorage.setItem(HISTORY_STORAGE_KEY, '[]');
  } catch {
    // Ignore unrecoverable storage failure.
  }
  return [];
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

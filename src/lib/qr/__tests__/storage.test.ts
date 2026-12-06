import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDefaultStyle } from '../presets';
import {
  clearHistory,
  deleteHistoryItem,
  HISTORY_STORAGE_KEY,
  loadHistory,
  saveHistoryItem,
} from '../storage';
import type { QrContentInput } from '../types';

function makeUrl(url: string): QrContentInput {
  return { type: 'url', url };
}

describe('local history storage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('discards corrupted JSON and malformed entries safely', () => {
    localStorage.setItem(HISTORY_STORAGE_KEY, '{not-valid-json');
    expect(loadHistory()).toEqual([]);

    localStorage.setItem(
      HISTORY_STORAGE_KEY,
      JSON.stringify([
        { broken: true },
        {
          id: 'ok-1',
          createdAt: '2026-12-06T00:00:00.000Z',
          label: 'https://example.com',
          content: makeUrl('https://example.com'),
          style: createDefaultStyle(),
        },
      ]),
    );
    const items = loadHistory();
    expect(items).toHaveLength(1);
    expect(items[0].id).toBe('ok-1');
  });

  it('caps history at 12 items and deduplicates consecutive identical entries', () => {
    const style = createDefaultStyle();
    saveHistoryItem({
      label: 'Site 1',
      content: makeUrl('https://one.example'),
      style,
    });
    saveHistoryItem({
      label: 'Site 1',
      content: makeUrl('https://one.example'),
      style,
    });
    expect(loadHistory()).toHaveLength(1);

    for (let i = 2; i <= 15; i++) {
      saveHistoryItem({
        label: `Site ${i}`,
        content: makeUrl(`https://site-${i}.example`),
        style,
      });
    }
    const items = loadHistory();
    expect(items).toHaveLength(12);
    expect(items[0].label).toBe('Site 15');

    const afterDelete = deleteHistoryItem(items[0].id);
    expect(afterDelete).toHaveLength(11);
    expect(clearHistory()).toEqual([]);
  });

  it('strips logos larger than 150KB and prunes oldest items on QuotaExceededError (Review Focus #4)', () => {
    const hugeLogo = `data:image/png;base64,${'A'.repeat(160_000)}`;
    const styleWithHugeLogo = {
      ...createDefaultStyle(),
      logo: { dataUrl: hugeLogo, scale: 0.22, showBadge: true },
    };

    const saved = saveHistoryItem({
      label: 'Branded',
      content: makeUrl('https://brand.example'),
      style: styleWithHugeLogo,
    });
    expect(saved[0].logoOmitted).toBe(true);
    expect(saved[0].style.logo).toBeNull();

    // Seed 3 items, then simulate QuotaExceededError on first write
    const baseStyle = createDefaultStyle();
    saveHistoryItem({
      label: 'Older 1',
      content: makeUrl('https://a.example'),
      style: baseStyle,
    });
    saveHistoryItem({
      label: 'Older 2',
      content: makeUrl('https://b.example'),
      style: baseStyle,
    });

    const originalSetItem = Storage.prototype.setItem;
    let attempts = 0;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
      this: Storage,
      key: string,
      value: string,
    ) {
      attempts++;
      if (attempts === 1) {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      }
      return originalSetItem.call(this, key, value);
    });

    const afterQuota = saveHistoryItem({
      label: 'Newest',
      content: makeUrl('https://c.example'),
      style: baseStyle,
    });
    expect(attempts).toBe(2);
    expect(afterQuota[0].label).toBe('Newest');
    expect(afterQuota.length).toBeLessThan(4);
  });
});

import { describe, expect, it } from 'vitest';
import { INTERRUPTED_MESSAGE, TabMemory, TAB_MEMORY_LIMIT, type TabSnapshot } from '../../src/core/tab-memory';
import type { ScanResult } from '../../src/shared/types';

const snapshot = (url: string, status: TabSnapshot['a11y']['status'] = 'completed'): TabSnapshot => ({
  url,
  result: { pageUrl: url } as ScanResult,
  a11y: { status, findings: [] },
  lastScanned: 'Nov 1, 2026, 5:24 PM',
});

describe('TabMemory', () => {
  it('returns what was saved for the same tab and page', () => {
    const memory = new TabMemory();
    const saved = snapshot('https://a.test/page');
    memory.save(1, saved);
    expect(memory.recall(1, 'https://a.test/page')).toBe(saved);
  });

  it('returns nothing for another tab, or when the tab is on a different page', () => {
    const memory = new TabMemory();
    memory.save(1, snapshot('https://a.test/page'));
    expect(memory.recall(2, 'https://a.test/page')).toBeUndefined();
    expect(memory.recall(1, 'https://a.test/other')).toBeUndefined();
    expect(memory.recall(1, 'https://a.test/page?x=1')).toBeUndefined();
  });

  it('treats a change of the #fragment alone as the same page', () => {
    const memory = new TabMemory();
    memory.save(1, snapshot('https://a.test/page#top'));
    expect(memory.recall(1, 'https://a.test/page#footer')).toBeDefined();
  });

  it('forgets a tab on request', () => {
    const memory = new TabMemory();
    memory.save(1, snapshot('https://a.test/'));
    memory.forget(1);
    expect(memory.recall(1, 'https://a.test/')).toBeUndefined();
    expect(() => memory.forget(99)).not.toThrow();
  });

  it('keeps one snapshot per tab: saving again replaces it', () => {
    const memory = new TabMemory();
    memory.save(1, snapshot('https://a.test/', 'completed'));
    const newer = snapshot('https://a.test/', 'failed');
    memory.save(1, newer);
    expect(memory.size).toBe(1);
    expect(memory.recall(1, 'https://a.test/')).toBe(newer);
  });

  it('drops the least recently used tab beyond the limit', () => {
    expect(TAB_MEMORY_LIMIT).toBe(10);
    const memory = new TabMemory();
    for (let id = 1; id <= TAB_MEMORY_LIMIT; id += 1) memory.save(id, snapshot(`https://a.test/${id}`));
    memory.recall(1, 'https://a.test/1'); // tab 1 was used, so tab 2 is now the oldest
    memory.save(11, snapshot('https://a.test/11'));
    expect(memory.size).toBe(TAB_MEMORY_LIMIT);
    expect(memory.recall(2, 'https://a.test/2')).toBeUndefined();
    expect(memory.recall(1, 'https://a.test/1')).toBeDefined();
    expect(memory.recall(11, 'https://a.test/11')).toBeDefined();
  });

  it('comes back as interrupted when the accessibility pass had not finished', () => {
    const memory = new TabMemory();
    for (const [id, status] of [[1, 'scanning'], [2, 'idle']] as const) {
      memory.save(id, snapshot(`https://a.test/${id}`, status));
      const recalled = memory.recall(id, `https://a.test/${id}`);
      expect(recalled?.a11y).toEqual({ status: 'failed', findings: [], error: INTERRUPTED_MESSAGE });
      expect(recalled?.result).toBeDefined(); // the page checks are kept
    }
  });

  it('keeps a finished accessibility pass as it was', () => {
    const memory = new TabMemory();
    memory.save(1, { ...snapshot('https://a.test/'), a11y: { status: 'failed', findings: [], error: 'boom' } });
    expect(memory.recall(1, 'https://a.test/')?.a11y.error).toBe('boom');
  });
});

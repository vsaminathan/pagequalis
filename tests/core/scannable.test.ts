import { describe, expect, it } from 'vitest';
import { isScannable } from '../../src/shared/scannable';

describe('isScannable', () => {
  it.each([
    ['https://www.example.com/', true],
    ['http://localhost:4503/content/site/en.html', true],
    ['chrome://extensions', false],
    ['chrome-extension://abc/page.html', false],
    ['file:///tmp/a.html', false],
    ['about:blank', false],
    ['https://chromewebstore.google.com/detail/x', false],
    ['not a url', false],
  ])('%s -> %s', (url, expected) => {
    expect(isScannable(url)).toBe(expected);
  });
});

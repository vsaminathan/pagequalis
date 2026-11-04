import { describe, expect, it } from 'vitest';
import { brokenRule } from '../../src/rules/images/broken';
import { notLoadedRule } from '../../src/rules/images/not-loaded';
import { loadFixture } from '../helpers';

describe('images/broken', () => {
  it('passes when every image loaded', async () => {
    expect(await brokenRule.run(loadFixture('good-page.html'))).toEqual([]);
  });
  it('does not call an <img> broken when its address comes from <source srcset> or its own srcset', async () => {
    expect(await brokenRule.run(loadFixture('img-picture.html'))).toEqual([]);
  });
  it('flags a failed image and an empty src; skips hidden, data URI and SVG images', async () => {
    const findings = await brokenRule.run(loadFixture('img-broken.html'));
    expect(findings).toHaveLength(3);
    expect(findings[0]).toMatchObject({ ruleId: 'images/broken', category: 'images', severity: 'error' });
    expect(findings[0]?.message).toBe('An image (/gone.jpg) failed to load.');
    expect(findings[1]?.message).toContain('empty src');
    expect(findings[2]?.message).toBe('An image (/gone-pic.webp) failed to load.'); // a <picture> image that really failed
    expect(findings.every((f) => f.selector?.includes('img'))).toBe(true);
  });
});

describe('images/not-loaded', () => {
  it('passes when every image loaded', async () => {
    expect(await notLoadedRule.run(loadFixture('good-page.html'))).toEqual([]);
  });
  it('flags unfinished images and lazy sources never swapped in; skips hidden ones', async () => {
    const findings = await notLoadedRule.run(loadFixture('img-not-loaded.html'));
    expect(findings.map((f) => f.message)).toEqual([
      'An image (/slow.jpg) had not loaded when the page was scanned.',
      'An image (/lazy.jpg) had not loaded when the page was scanned.',
      'An image (/lazy2.jpg) had not loaded when the page was scanned.',
      'An image (/lazy-pic.webp) had not loaded when the page was scanned.',
    ]);
    expect(findings[0]).toMatchObject({ ruleId: 'images/not-loaded', severity: 'review' });
  });
  it('does not report <picture> images that loaded from a <source>', async () => {
    expect(await notLoadedRule.run(loadFixture('img-picture.html'))).toEqual([]);
  });
  it('does not report failed images (that is images/broken)', async () => {
    expect(await notLoadedRule.run(loadFixture('img-broken.html'))).toEqual([]);
  });
});

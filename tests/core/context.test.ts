import { describe, expect, it } from 'vitest';
import { detectPageContext } from '../../src/core/context';
import { loadFixture } from '../helpers';

describe('detectPageContext', () => {
  it('finds no AEM markers on a plain page', () => {
    const { doc, url } = loadFixture('good-page.html');
    const ctx = detectPageContext(doc, url);
    expect(ctx.aemConfidence).toBe('none');
    expect(ctx.signals).toEqual([]);
    expect(ctx.crossOriginIframeCount).toBe(0);
  });

  it('flags a page with Core Components markup as likely AEM', () => {
    const { doc, url } = loadFixture('aem-core-components.html');
    const ctx = detectPageContext(doc, url);
    expect(ctx.aemConfidence).toBe('likely');
    expect(ctx.signals.length).toBeGreaterThanOrEqual(4);
  });

  it('counts only cross-origin http(s) iframes', () => {
    const { doc, url } = loadFixture('aem-core-components.html');
    expect(detectPageContext(doc, url).crossOriginIframeCount).toBe(1);
  });

  it('treats wcmmode=disabled as an AEM signal', () => {
    const { doc } = loadFixture('good-page.html');
    const ctx = detectPageContext(doc, 'https://author.example.com/content/site/en.html?wcmmode=disabled');
    expect(ctx.aemConfidence).toBe('possible');
  });

  it('does not throw on an invalid URL', () => {
    const { doc } = loadFixture('good-page.html');
    expect(() => detectPageContext(doc, 'not a url')).not.toThrow();
  });
});

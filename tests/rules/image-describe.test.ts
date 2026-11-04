import { describe, expect, it } from 'vitest';
import { describeImage } from '../../src/rules/images/describe';
import { altMissingRule } from '../../src/rules/images/alt-missing';
import { loadFixture } from '../helpers';

const img = (html: string): Element => {
  document.body.innerHTML = html;
  return document.querySelector('img')!;
};

describe('describeImage', () => {
  it('shows src', () => {
    expect(describeImage(img('<img src="/a.png">'))).toBe('/a.png');
  });

  it('finds the address in a <source srcset> of the surrounding <picture>', () => {
    const el = img('<picture><source srcset="/hero-640.webp 1x, /hero-1280.webp 2x" type="image/webp"><img></picture>');
    expect(describeImage(el)).toBe('/hero-640.webp');
  });

  it('finds the address in the img srcset, or a lazy-loading attribute', () => {
    expect(describeImage(img('<img srcset="/s-1.jpg 480w, /s-2.jpg 800w">'))).toBe('/s-1.jpg');
    expect(describeImage(img('<img src="data:image/gif;base64,R0lG" data-src="/lazy.jpg">'))).toBe('/lazy.jpg');
    expect(describeImage(img('<picture><source data-srcset="/l.webp 1x"><img></picture>'))).toBe('/l.webp');
  });

  it('prefers the address the browser chose over the declared ones', () => {
    const el = img('<img src="/a.png">') as HTMLImageElement;
    Object.defineProperty(el, 'currentSrc', { value: 'https://x.test/chosen.png' });
    expect(describeImage(el)).toBe('https://x.test/chosen.png');
  });

  it('names an inline data image instead of printing it, and says plainly when there is no src', () => {
    expect(describeImage(img('<img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">'))).toBe('an inline data image');
    expect(describeImage(img('<img>'))).toBe('no src attribute');
    expect(describeImage(img('<img src="  ">'))).toBe('no src attribute');
  });
});

describe('images/alt-missing message uses the same description', () => {
  it('shows the <source> address for an image that gets its picture from a <picture>', async () => {
    const ctx = loadFixture('good-page.html');
    ctx.doc.body.innerHTML = '<picture><source srcset="/hero.webp 1x"><img></picture>';
    const [f] = await altMissingRule.run(ctx);
    expect(f?.message).toBe('An image (/hero.webp) has no alt attribute.');
  });
});

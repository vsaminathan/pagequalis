import { shorten } from '../dom-utils';

const attr = (el: Element, name: string): string => (el.getAttribute(name) ?? '').trim();

/** The first address in a srcset ("a.jpg 1x, b.jpg 2x" gives "a.jpg"), or '' when there is none. */
function firstSrcsetUrl(srcset: string): string {
  return srcset.split(',')[0]?.trim().split(/\s+/)[0] ?? '';
}

/**
 * Short description of an image's address for use in messages. The address can come from the browser's own choice
 * (currentSrc), `src`, a lazy-loading attribute, `srcset`, or a <source> in a surrounding <picture>; the first one
 * found is shown. Inline data addresses are named, not printed.
 */
export function describeImage(img: Element): string {
  const src = attr(img, 'src');
  const chosen = (img as HTMLImageElement).currentSrc ?? '';
  const sources = Array.from(img.closest('picture')?.querySelectorAll('source') ?? []);
  const candidates = [
    chosen,
    src,
    attr(img, 'data-src'),
    firstSrcsetUrl(attr(img, 'srcset')),
    firstSrcsetUrl(attr(img, 'data-srcset')),
    ...sources.map((s) => firstSrcsetUrl(attr(s, 'srcset')) || firstSrcsetUrl(attr(s, 'data-srcset'))),
  ];
  const shown = candidates.find((c) => c !== '' && !c.startsWith('data:'));
  if (shown) return shorten(shown);
  return src.startsWith('data:') ? 'an inline data image' : 'no src attribute';
}

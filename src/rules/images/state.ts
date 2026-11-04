import { isHiddenElement } from '../dom-utils';

/** Attributes lazy-loading scripts use to hold the real image URL until the image scrolls into view. */
const LAZY_ATTRIBUTES = ['data-src', 'data-srcset', 'data-lazy-src', 'data-lazy', 'data-original'];

/**
 * What the page shows for one <img> once it has had the chance to load.
 * - skip: not rendered, a data URI, or an SVG the browser could not size: nothing reliable to say.
 * - no-src: no image address at all.
 * - failed: the browser finished loading it but there are no pixels.
 * - not-loaded: still unloaded (never scrolled into view, or a lazy-load script never swapped the real URL in).
 */
export type ImageState = 'ok' | 'skip' | 'no-src' | 'failed' | 'not-loaded';

export function classifyImage(img: HTMLImageElement): ImageState {
  if (isHiddenElement(img)) return 'skip';
  const src = (img.getAttribute('src') ?? '').trim();
  // An <img> in a <picture> may have no src or srcset of its own: the browser takes the address from a <source>.
  const sources = Array.from(img.closest('picture')?.querySelectorAll('source') ?? []);
  const has = (el: Element, name: string) => (el.getAttribute(name) ?? '').trim() !== '';
  const hasSrcset = has(img, 'srcset') || sources.some((s) => has(s, 'srcset'));
  const hasLazyAttribute =
    LAZY_ATTRIBUTES.some((name) => has(img, name)) ||
    sources.some((s) => LAZY_ATTRIBUTES.some((name) => has(s, name)) && !has(s, 'srcset'));

  if (hasLazyAttribute && (src === '' || src.startsWith('data:'))) return 'not-loaded';
  if (src.startsWith('data:')) return 'skip';
  if (src === '' && !hasSrcset) return 'no-src';
  if (!img.complete) return 'not-loaded';
  if (img.naturalWidth === 0 && !isSvg(img, src)) return 'failed';
  return 'ok';
}

/** SVGs without width/height attributes can report no intrinsic size even though they rendered. */
function isSvg(img: HTMLImageElement, src: string): boolean {
  const url = (img.currentSrc || src).split(/[?#]/)[0] ?? '';
  return /\.svg$/i.test(url);
}

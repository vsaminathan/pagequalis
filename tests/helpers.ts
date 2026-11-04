import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DEFAULT_CONFIG } from '../src/shared/config';
import type { ResourceInfo, RuleContext } from '../src/shared/types';

/**
 * jsdom never loads images, so fixtures describe the outcome a browser would report with
 * data-test-load="failed" (finished, no pixels) or "pending" (never finished). Anything else counts as loaded.
 */
function stubImageLoading(doc: Document): void {
  for (const img of Array.from(doc.querySelectorAll('img'))) {
    const state = img.getAttribute('data-test-load');
    Object.defineProperty(img, 'complete', { value: state !== 'pending' });
    Object.defineProperty(img, 'naturalWidth', { value: state === 'failed' || state === 'pending' ? 0 : 100 });
  }
}

/** Same for <video>/<audio>: data-test-load="failed" gives the element a MediaError, as a browser would after a 404. */
function stubMediaLoading(doc: Document): void {
  for (const media of Array.from(doc.querySelectorAll('video, audio'))) {
    const failed = media.getAttribute('data-test-load') === 'failed';
    Object.defineProperty(media, 'error', { value: failed ? { code: 4 } : null });
    Object.defineProperty(media, 'networkState', { value: failed ? 3 : 1 });
  }
}

/** Fixtures list the requests a browser would report in a JSON script element with id test-resources. */
function readTestResources(doc: Document): ResourceInfo[] {
  const json = doc.getElementById('test-resources')?.textContent;
  return json ? (JSON.parse(json) as ResourceInfo[]) : [];
}

export function loadFixture(name: string, url = 'https://www.example.com/en/page.html'): RuleContext {
  const html = readFileSync(join(__dirname, 'fixtures', name), 'utf8');
  const doc = new DOMParser().parseFromString(html, 'text/html');
  stubImageLoading(doc);
  stubMediaLoading(doc);
  return { doc, url, config: DEFAULT_CONFIG, resources: readTestResources(doc),
    pageStatus: Number(doc.documentElement.getAttribute('data-test-status') ?? 0), // fixtures set it on <html>
  };
}

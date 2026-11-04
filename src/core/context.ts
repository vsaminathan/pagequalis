import type { PageContext } from '../shared/types';

/**
 * Heuristic AEM detection. Published AEM pages (dispatcher/CDN) expose few reliable markers,
 * so this is a hint only and never gates scanning.
 */
export function detectPageContext(doc: Document, url: string): PageContext {
  const signals: string[] = [];

  if (doc.querySelector('[src*="/etc.clientlibs/"], [href*="/etc.clientlibs/"]')) {
    signals.push('Client libraries served from /etc.clientlibs/');
  }
  if (doc.querySelector('[class^="cmp-"], [class*=" cmp-"]')) {
    signals.push('Core Component CSS classes (cmp-*)');
  }
  if (doc.querySelector('[data-cmp-is]')) {
    signals.push('Core Component data attributes (data-cmp-*)');
  }
  if (doc.querySelector('[class*="aem-Grid"]')) {
    signals.push('AEM layout grid classes (aem-Grid)');
  }
  if (doc.querySelector('[src*="/content/dam/"], [srcset*="/content/dam/"], [data-src*="/content/dam/"]')) {
    signals.push('Asset URLs under /content/dam/');
  }
  if (safeParam(url, 'wcmmode') === 'disabled') {
    signals.push('URL has wcmmode=disabled (author "View as Published")');
  }

  return {
    aemConfidence: signals.length === 0 ? 'none' : signals.length === 1 ? 'possible' : 'likely',
    signals,
    crossOriginIframeCount: countCrossOriginIframes(doc, url),
  };
}

function safeParam(url: string, name: string): string | null {
  try {
    return new URL(url).searchParams.get(name);
  } catch {
    return null;
  }
}

function countCrossOriginIframes(doc: Document, url: string): number {
  let pageOrigin: string;
  try {
    pageOrigin = new URL(url).origin;
  } catch {
    return 0;
  }
  let count = 0;
  for (const frame of Array.from(doc.querySelectorAll('iframe[src]'))) {
    try {
      const target = new URL(frame.getAttribute('src') ?? '', url);
      const isWeb = target.protocol === 'http:' || target.protocol === 'https:';
      if (isWeb && target.origin !== pageOrigin) count += 1;
    } catch {
      // Unparseable src: ignore here; a later rule can report it.
    }
  }
  return count;
}

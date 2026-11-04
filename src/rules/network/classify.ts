import type { ResourceInfo } from '../../shared/types';

export type RequestKind = 'css' | 'js' | 'font' | 'other';

/** Stylesheets and scripts, found by how they were requested or by their file extension. */
export function requestKind(r: ResourceInfo): RequestKind {
  const path = r.url.split(/[?#]/)[0] ?? '';
  if (r.initiatorType === 'script' || /\.m?js$/i.test(path)) return 'js';
  if ((r.initiatorType === 'link' || r.initiatorType === 'css') && /\.css$/i.test(path)) return 'css';
  if (/\.(woff2?|ttf|otf|eot)$/i.test(path)) return 'font';
  return 'other';
}

/**
 * Requests the browser reports as failed with an HTTP error status. Status 0 is deliberately not included:
 * it also means "hidden cross-origin response", so it cannot be told from a failure. Images are left to
 * images/broken. Each URL is reported once.
 */
export function failedRequests(resources: ResourceInfo[]): ResourceInfo[] {
  const seen = new Set<string>();
  return resources.filter((r) => {
    if (r.status < 400 || ['img', 'image'].includes(r.initiatorType) || seen.has(r.url)) return false;
    seen.add(r.url);
    return true;
  });
}

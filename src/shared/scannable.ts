/**
 * Only plain web pages can be scanned. This is the one place to add an allowlist later.
 * Chrome itself also blocks extensions on chrome:// pages and the Web Store.
 */
export function isScannable(url: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
  if (parsed.hostname === 'chromewebstore.google.com') return false;
  if (parsed.hostname === 'chrome.google.com' && parsed.pathname.startsWith('/webstore')) return false;
  return true;
}

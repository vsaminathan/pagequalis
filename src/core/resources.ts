import type { ResourceInfo, UnverifiedHost } from '../shared/types';

/** Chrome's default Resource Timing buffer size; when it is full, later requests are not recorded. */
export const RESOURCE_BUFFER_LIMIT = 250;

/** The parts of a PerformanceResourceTiming entry the checks use (also what tests provide). */
export type ResourceEntryLike = Pick<
  PerformanceResourceTiming,
  'name' | 'initiatorType' | 'responseStatus' | 'transferSize'
>;

export interface ResourceSummary {
  resources: ResourceInfo[];
  /**
   * Requests whose status the browser hides: cross-origin responses without CORS headers, and requests that
   * never got a response (DNS failure, blocked) both report status 0, so success and failure cannot be told apart.
   */
  unverified: number;
  /** The same requests grouped by host. */
  unverifiedHosts: UnverifiedHost[];
  /** The browser's request buffer is full, so some requests may be missing. */
  bufferFull: boolean;
}

/** Turns the page's Resource Timing entries (kept since navigation start) into plain data for the rules. */
export function summarizeResources(entries: readonly ResourceEntryLike[]): ResourceSummary {
  const resources = entries.map((e) => ({
    url: e.name,
    initiatorType: e.initiatorType,
    status: e.responseStatus,
    transferSize: e.transferSize,
  }));
  const unverified = resources.filter((r) => r.status === 0 && isCheckedType(r.initiatorType));
  return {
    resources,
    unverified: unverified.length,
    unverifiedHosts: groupByHost(unverified),
    bufferFull: entries.length >= RESOURCE_BUFFER_LIMIT,
  };
}

/** HTTP status of the page's own document from its Navigation Timing entry, or 0 when it is not reported. */
export function navigationStatus(entries: readonly Pick<PerformanceNavigationTiming, 'responseStatus'>[]): number {
  return entries[0]?.responseStatus ?? 0;
}

/** Images are checked separately (images/broken) and beacons are fire-and-forget, so they are not counted as unverified. */
function isCheckedType(initiatorType: string): boolean {
  return !['img', 'image', 'beacon'].includes(initiatorType);
}

function hostOf(url: string): string {
  try {
    return new URL(url).host || 'unknown host';
  } catch {
    return 'unknown host';
  }
}

/** Host only, so no path, query string or token is carried to the panel. Most requests first, then by name. */
function groupByHost(resources: readonly ResourceInfo[]): UnverifiedHost[] {
  const hosts = new Map<string, UnverifiedHost>();
  for (const r of resources) {
    const host = hostOf(r.url);
    const entry = hosts.get(host) ?? { host, count: 0, kinds: [] };
    entry.count += 1;
    if (!entry.kinds.includes(r.initiatorType)) entry.kinds.push(r.initiatorType);
    hosts.set(host, entry);
  }
  return [...hosts.values()].sort((a, b) => b.count - a.count || a.host.localeCompare(b.host));
}

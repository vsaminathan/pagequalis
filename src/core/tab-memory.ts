import type { A11yStatus, Finding, ScanResult } from '../shared/types';

/** The accessibility pass as the panel holds it. */
export interface A11yState {
  status: A11yStatus;
  findings: Finding[];
  error?: string;
}

/** Everything the panel needs to draw a tab's results again. */
export interface TabSnapshot {
  /** The page the scan was taken from. A different URL means these results no longer describe the tab. */
  url: string;
  result: ScanResult;
  a11y: A11yState;
  /** Formatted time of the scan, shown as "Last scanned". */
  lastScanned: string;
}

/** Tabs remembered per side panel (each browser window has its own panel). The least recently used one is dropped. */
export const TAB_MEMORY_LIMIT = 10;

/**
 * Shown when the user left the tab before the accessibility pass finished. The pass is not resumed on return
 * because scans are user-triggered; reusing the failed state means it can never read as "no issues".
 */
export const INTERRUPTED_MESSAGE = 'Interrupted when you left the tab. Click Rescan to run the accessibility checks again.';

const withoutHash = (url: string): string => url.split('#')[0] ?? url;

/**
 * Last results per tab, so returning to a tab shows them again. Lives in the panel's memory only: nothing is
 * stored on disk or sent anywhere, and it is gone when the panel closes.
 */
export class TabMemory {
  /** Map keeps insertion order, so the first key is always the least recently used tab. */
  private readonly snapshots = new Map<number, TabSnapshot>();

  constructor(private readonly limit = TAB_MEMORY_LIMIT) {}

  get size(): number {
    return this.snapshots.size;
  }

  save(tabId: number, snapshot: TabSnapshot): void {
    this.snapshots.delete(tabId);
    this.snapshots.set(tabId, snapshot);
    while (this.snapshots.size > this.limit) {
      const oldest = this.snapshots.keys().next().value;
      if (oldest === undefined) break;
      this.snapshots.delete(oldest);
    }
  }

  /**
   * The tab's results, only if they were taken from this same page (a hash change alone does not count as a new
   * page). An accessibility pass that never finished comes back as interrupted.
   */
  recall(tabId: number, url: string): TabSnapshot | undefined {
    const snapshot = this.snapshots.get(tabId);
    if (!snapshot || withoutHash(snapshot.url) !== withoutHash(url)) return undefined;
    this.save(tabId, snapshot); // using it makes it the most recent
    const finished = snapshot.a11y.status === 'completed' || snapshot.a11y.status === 'failed';
    return finished
      ? snapshot
      : { ...snapshot, a11y: { status: 'failed', findings: [], error: INTERRUPTED_MESSAGE } };
  }

  forget(tabId: number): void {
    this.snapshots.delete(tabId);
  }
}

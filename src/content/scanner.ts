// Injected into the page on demand (user clicks "Scan"). Runs in the extension's isolated world,
// reads the DOM, and returns a result to the side panel. It sends nothing anywhere else.
import { countBySeverity } from '../core/aggregate';
import { detectPageContext } from '../core/context';
import { runRules } from '../core/runner';
import { navigationStatus, summarizeResources } from '../core/resources';
import { collectSeoInfo } from '../core/seo';
import { ALL_RULES } from '../rules';
import { DEFAULT_CONFIG } from '../shared/config';
import type { ScanResult } from '../shared/types';

/** How long images already on screen may take to finish loading before they are reported as not loaded. */
const IMAGE_WAIT_MS = 600;
const POLL_MS = 50;

function inViewport(el: Element): boolean {
  const rect = el.getBoundingClientRect();
  return rect.bottom > 0 && rect.top < window.innerHeight;
}

async function waitForVisibleImages(): Promise<void> {
  const until = performance.now() + IMAGE_WAIT_MS;
  while (
    Array.from(document.images).some((img) => !img.complete && inViewport(img)) &&
    performance.now() < until
  ) {
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
}

async function scan(): Promise<ScanResult> {
  const started = performance.now();
  await waitForVisibleImages();
  const url = location.href;
  const context = detectPageContext(document, url);
  // Resource Timing keeps every request since navigation start, so page-load requests are included.
  const requests = summarizeResources(
    // Missing in non-browser test environments.
    (performance.getEntriesByType?.('resource') ?? []) as PerformanceResourceTiming[],
  );
  const { findings, ruleErrors } = await runRules(ALL_RULES, {
    doc: document,
    url,
    config: DEFAULT_CONFIG,
    resources: requests.resources,
    pageStatus: navigationStatus(
      (performance.getEntriesByType?.('navigation') ?? []) as PerformanceNavigationTiming[],
    ),
  });
  return {
    pageUrl: url,
    pageTitle: document.title,
    context,
    seo: collectSeoInfo(document),
    unverifiedRequests: requests.unverified,
    unverifiedHosts: requests.unverifiedHosts,
    requestsIncomplete: requests.bufferFull,
    findings,
    counts: countBySeverity(findings),
    ruleErrors,
    durationMs: Math.round(performance.now() - started),
  };
}

globalThis.__pagequalis = { scan };

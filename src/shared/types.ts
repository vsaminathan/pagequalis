/**
 * error  = objectively detectable failure (e.g. no <title>).
 * warning = likely a problem, but depends on intent.
 * review = needs a human decision; automation cannot tell.
 */
export type Severity = 'error' | 'warning' | 'review';

export type AxeImpact = 'critical' | 'serious' | 'moderate' | 'minor';

export type Category =
  | 'metadata'
  | 'images'
  | 'links'
  | 'network'
  | 'headings'
  | 'components'
  | 'accessibility';

/** A single potential issue. Everything here must be structured-clone serializable. */
export interface Finding {
  /** Stable, namespaced rule ID, e.g. "meta/title-missing". Never rename once released. */
  ruleId: string;
  category: Category;
  severity: Severity;
  title: string;
  /** What was found, in plain language. */
  message: string;
  /** How to fix it, in generic terms. No product-specific (e.g. AEM) advice: it takes space and may be wrong. */
  recommendation: string;
  /** Optional CSS selector for the affected element (used by "Locate element" later). */
  selector?: string;
  /** WCAG success criterion and level, e.g. "WCAG 1.4.3 (AA)". Only set by the accessibility engine. */
  wcag?: string;
  /** The engine's impact rating for a confirmed violation, used only to order rules within a tier. */
  impact?: AxeImpact;
  /** Link to the engine's explanation of the rule. Only set by the accessibility engine. */
  helpUrl?: string;
}

/**
 * The accessibility pass runs after the main scan and streams its findings in.
 * `failed` must never be shown as "no issues found".
 */
export type A11yStatus = 'idle' | 'scanning' | 'completed' | 'failed';

export interface A11yResult {
  status: 'completed' | 'failed';
  findings: Finding[];
  /** Why the pass failed, for the panel to show. Absent when it completed. */
  error?: string;
}

export interface PageQualisConfig {
  headings: {
    /** Team rule: report pages that have no <h1>. */
    requirePrimaryHeading: boolean;
  };
  aem: {
    /**
     * UNVALIDATED ASSUMPTION: selectors for known AEM component roots.
     * Core Components v2 usually render `.cmp-*` classes; custom components vary.
     * Add your own custom component selectors here.
     */
    componentSelectors: string[];
    /**
     * UNVALIDATED ASSUMPTION: structural wrappers produced by editable templates.
     * Empty ones are usually normal, so they are excluded from "empty component" findings.
     */
    layoutContainerSelectors: string[];
  };
}

export interface RuleContext {
  doc: Document;
  /** The page URL (location.href). */
  url: string;
  config: PageQualisConfig;
  /** Requests the page made since navigation start (from Resource Timing). Rules only read it. */
  resources: ResourceInfo[];
  /** HTTP status of the page's own document (Navigation Timing); 0 when the browser does not report it. */
  pageStatus: number;
}

/** One request the page made. status 0 means the browser hid it or it never got a response. */
export interface ResourceInfo {
  url: string;
  /** Resource Timing initiatorType: link, script, fetch, xmlhttprequest, css, img, ... */
  initiatorType: string;
  status: number;
  transferSize: number;
}

/** Requests the browser hid the status of, grouped by host (never the full URL: no paths or query strings). */
export interface UnverifiedHost {
  host: string;
  count: number;
  /** Distinct Resource Timing initiator types, e.g. "script", "css". */
  kinds: string[];
}

/** One rule per module. Rules must not mutate the page. */
export interface Rule {
  id: string;
  category: Category;
  run(ctx: RuleContext): Finding[] | Promise<Finding[]>;
}

export type AemConfidence = 'none' | 'possible' | 'likely';

export interface PageContext {
  aemConfidence: AemConfidence;
  /** Human-readable reasons behind aemConfidence. Heuristic only. */
  signals: string[];
  /** Cross-origin iframes cannot be scanned from the top frame. */
  crossOriginIframeCount: number;
}

export interface RuleError {
  ruleId: string;
  message: string;
}

/** One row of the SEO table. `value` is null when the item is missing or empty. */
export interface SeoRow {
  /** Table section this row belongs to: "Basic", "Search" or "Social (Open Graph)". */
  group: string;
  label: string;
  value: string | null;
  /** Severity of the rule that reports this item when it is missing; undefined if no rule covers it. */
  missingSeverity?: Severity;
  /**
   * Shown instead of "Missing" when an absent value is normal, not a defect (meta robots: search engines then
   * default to indexing the page). Such a row is informational: it never counts as missing and never opens its group.
   */
  notSetText?: string;
}

export interface ScanResult {
  pageUrl: string;
  pageTitle: string;
  context: PageContext;
  seo: SeoRow[];
  /** Requests whose status the browser hides (cross-origin without CORS, or no response): cannot be verified. */
  unverifiedRequests: number;
  /** The same requests grouped by host, most requests first. Counts add up to unverifiedRequests. */
  unverifiedHosts: UnverifiedHost[];
  /** The browser request buffer was full, so some requests may be missing from the checks. */
  requestsIncomplete: boolean;
  findings: Finding[];
  counts: Record<Severity, number>;
  ruleErrors: RuleError[];
  durationMs: number;
}

export const CATEGORY_LABELS: Record<Category, string> = {
  metadata: 'Metadata',
  images: 'Images',
  links: 'Links',
  network: 'Network',
  headings: 'Headings',
  components: 'Components',
  accessibility: 'Accessibility',
};

export const SEVERITY_LABELS: Record<Severity, string> = {
  error: 'Error',
  warning: 'Warning',
  review: 'Review',
};

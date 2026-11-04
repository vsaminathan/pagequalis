import { groupByRule, SEVERITIES, sortFindings, type FindingGroup } from './aggregate';
import type { AxeImpact, Category, Finding, Severity, UnverifiedHost } from '../shared/types';

/** Page validation: PageQualis's own checks, shown as category sections. The accessibility engine is separate. */
export interface PageSectionDef {
  id: string;
  title: string;
  categories: Category[];
}

export const PAGE_SECTIONS: PageSectionDef[] = [
  { id: 'seo', title: 'SEO & Metadata', categories: ['metadata'] },
  { id: 'content', title: 'Content structure', categories: ['headings', 'links', 'components'] },
  { id: 'images', title: 'Images', categories: ['images'] },
  { id: 'network', title: 'Network requests', categories: ['network'] },
];

/**
 * PageQualis rules that are shown in the Accessibility card because they are accessibility problems, although the
 * rule itself (ID, category, severity) is unchanged. axe's own image-alt is switched off, so this is the only one.
 */
export const ACCESSIBILITY_RULE_IDS: ReadonlySet<string> = new Set(['images/alt-missing']);

export const isAccessibilityFinding = (f: Finding): boolean =>
  f.category === 'accessibility' || ACCESSIBILITY_RULE_IDS.has(f.ruleId);
export const isPageFinding = (f: Finding): boolean => !isAccessibilityFinding(f);

/**
 * What a category could not check: sentences, plus an optional short list of what was involved.
 * `partial` is true only when the check itself is incomplete (so a clean result cannot be trusted as "passed").
 * Requests whose status the browser hides are a standing limit of every real page (third-party scripts, analytics),
 * so they are explained but do not make a clean row "partly checked".
 */
export interface SectionNote {
  lines: string[];
  items: string[];
  partial: boolean;
}

/** At most this many hosts are listed; the rest are summarised so the row stays short. */
export const HOSTS_SHOWN = 8;

/** "fonts.gstatic.com · 5 requests (css)", capped with a final "and N more host(s)" line. */
export function describeHosts(hosts: readonly UnverifiedHost[], max = HOSTS_SHOWN): string[] {
  const shown = hosts.slice(0, max).map((h) => `${h.host} · ${h.count} ${h.count === 1 ? 'request' : 'requests'} (${h.kinds.join(', ')})`);
  const more = hosts.length - max;
  return more > 0 ? [...shown, `and ${more} more ${more === 1 ? 'host' : 'hosts'}`] : shown;
}

/**
 * Limits of a check that apply to one category only, so that category never reads as verified clean ("Passed")
 * when part of it could not be checked. Keyed by PAGE_SECTIONS id. Page-wide limits (cross-origin iframes) are not
 * here: they stay in the line under the header.
 */
export function sectionNotes(scan: {
  requestsIncomplete: boolean;
  unverifiedRequests: number;
  unverifiedHosts: UnverifiedHost[];
}): Record<string, SectionNote> {
  const lines = [
    scan.requestsIncomplete
      ? 'The browser stopped recording requests (limit reached), so the request checks may be incomplete.'
      : '',
    scan.unverifiedRequests > 0
      ? `${scan.unverifiedRequests} request(s) could not be checked from the page: the browser does not share the status of most third-party requests with scripts. The Network tab in DevTools does show them.`
      : '',
  ].filter(Boolean);
  return lines.length > 0
    ? { network: { lines, items: describeHosts(scan.unverifiedHosts), partial: scan.requestsIncomplete } }
    : {};
}

export interface PageSection {
  id: string;
  title: string;
  groups: FindingGroup[];
  /** Individual findings, matching how the cards count. */
  count: number;
  /** Worst severity present, or undefined when the section is clean. */
  worstSeverity?: Severity;
}

const SEVERITY_RANK: Record<Severity, number> = { error: 0, warning: 1, review: 2 };

/** All sections, in fixed order, including clean ones so a pass is visible. Accessibility findings are ignored. */
export function groupPageFindings(findings: Finding[]): PageSection[] {
  const page = sortFindings(findings.filter(isPageFinding));
  return PAGE_SECTIONS.map((def) => {
    const own = page.filter((f) => def.categories.includes(f.category));
    const worst = own.reduce<Severity | undefined>(
      (acc, f) => (acc === undefined || SEVERITY_RANK[f.severity] < SEVERITY_RANK[acc] ? f.severity : acc),
      undefined,
    );
    return { id: def.id, title: def.title, groups: groupByRule(own), count: own.length, worstSeverity: worst };
  });
}

export const TIER_LABELS: Record<Severity, string> = {
  error: 'Critical / Serious',
  warning: 'Moderate / Minor',
  review: 'Needs manual review',
};

export interface A11yTier {
  severity: Severity;
  label: string;
  /** One group per axe rule. */
  groups: FindingGroup[];
  elementCount: number;
}

const IMPACT_RANK: Record<AxeImpact, number> = { critical: 0, serious: 1, moderate: 2, minor: 3 };

/**
 * Order of rules in the Accessibility card: PageQualis's own accessibility checks first (missing image alt text),
 * then by tier, then the engine's impact (critical before serious, moderate before minor), then most elements.
 */
function compareGroups(a: FindingGroup, b: FindingGroup): number {
  const pinned = (g: FindingGroup) => (ACCESSIBILITY_RULE_IDS.has(g.ruleId) ? 0 : 1);
  const impact = (g: FindingGroup) => IMPACT_RANK[g.findings[0]?.impact ?? 'minor'] ?? 4;
  return (
    pinned(a) - pinned(b) ||
    SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] ||
    impact(a) - impact(b) ||
    b.findings.length - a.findings.length ||
    a.ruleId.localeCompare(b.ruleId)
  );
}

/** Accessibility findings in three tiers (the severity the mapper already assigned), grouped by rule. Empty tiers omitted. */
export function groupAccessibility(findings: Finding[]): A11yTier[] {
  const a11y = sortFindings(findings.filter(isAccessibilityFinding));
  return SEVERITIES.map((severity) => {
    const own = a11y.filter((f) => f.severity === severity);
    return { severity, label: TIER_LABELS[severity], groups: groupByRule(own).sort(compareGroups), elementCount: own.length };
  }).filter((t) => t.groups.length > 0);
}

/** Confirmed violations: rules in the Critical/Serious and Moderate/Minor tiers. Needs-review items are not violations. */
export const violationCount = (tiers: A11yTier[]): number =>
  tiers.filter((t) => t.severity !== 'review').reduce((sum, t) => sum + t.groups.length, 0);

export const reviewCount = (tiers: A11yTier[]): number =>
  tiers.filter((t) => t.severity === 'review').reduce((sum, t) => sum + t.groups.length, 0);

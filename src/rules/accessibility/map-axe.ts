// Maps axe-core results into PageQualis findings. Pure: no DOM, no axe import, so it is unit-testable
// against recorded axe output. The engine itself is injected separately (see src/content/axe-runner.ts).
import type { AxeImpact, Finding, Severity } from '../../shared/types';
import { SHADOW_SEPARATOR } from '../../shared/selector';
import { shorten } from '../dom-utils';

/** Every finding from the engine is namespaced this way, e.g. a11y/color-contrast. Never rename a released ID. */
export const A11Y_PREFIX = 'a11y/';

/** WCAG 2.0, 2.1 and 2.2, levels A and AA: the usual compliance target. Best-practice rules are left out. */
export const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** axe rules switched off because a PageQualis rule already reports the same thing. */
export const SUPERSEDED_AXE_RULES: Record<string, string> = {
  'image-alt': 'images/alt-missing',
  'empty-heading': 'headings/empty',
  'heading-order': 'headings/skipped-level',
  'page-has-heading-one': 'headings/primary-missing',
  'document-title': 'meta/title-missing',
  'html-has-lang': 'meta/lang-missing',
};

/** Options for axe.run(). Kept here so the dedup list and the rule set are tested in one place. */
export function axeRunOptions(): Record<string, unknown> {
  const rules: Record<string, { enabled: boolean }> = {};
  for (const id of Object.keys(SUPERSEDED_AXE_RULES)) rules[id] = { enabled: false };
  return {
    runOnly: { type: 'tag', values: WCAG_TAGS },
    iframes: false, // only the top frame is injected, and cross-origin frames cannot be read anyway
    resultTypes: ['violations', 'incomplete'], // skips node collection for passes/inapplicable
    rules,
  };
}

/** axe impact for a confirmed violation. Anything unrecognised is treated as a warning rather than dropped. */
const VIOLATION_SEVERITY: Record<string, Severity> = {
  critical: 'error',
  serious: 'error',
  moderate: 'warning',
  minor: 'warning',
};

const LEVEL_BY_TAG: Record<string, string> = {
  wcag2a: 'A',
  wcag2aa: 'AA',
  wcag21a: 'A',
  wcag21aa: 'AA',
  wcag22a: 'A',
  wcag22aa: 'AA',
};

/** wcag111 -> 1.1.1, wcag1410 -> 1.4.10. Principle and guideline are one digit each; the rest is the criterion. */
const CRITERION_TAG = /^wcag(\d)(\d)(\d+)$/;

const MAX_TITLE = 90;
const MAX_MESSAGE = 240;
/** tests/rules/recommendations.test.ts requires more than 20 and fewer than 220 characters. */
const MIN_RECOMMENDATION = 21;
const MAX_RECOMMENDATION = 219;
const GENERIC_RECOMMENDATION = 'Review this element against the referenced accessibility requirement.';

/** The shapes this module reads. Deliberately loose: the engine is injected at runtime, not imported. */
export interface AxeNodeLike {
  target?: unknown;
  html?: string;
  failureSummary?: string;
}

export interface AxeCheckResultLike {
  id: string;
  impact?: string | null;
  tags?: string[];
  description?: string;
  help?: string;
  helpUrl?: string;
  nodes?: AxeNodeLike[];
}

export interface AxeRunLike {
  violations?: AxeCheckResultLike[];
  incomplete?: AxeCheckResultLike[];
}

/**
 * Violations become errors or warnings by impact; everything axe could not decide (`incomplete`) becomes a
 * review item and is never presented as a confirmed violation.
 */
export function mapAxeResults(results: AxeRunLike): Finding[] {
  return [
    ...(results.violations ?? []).flatMap((r) => mapResult(r, severityOf(r), false)),
    ...(results.incomplete ?? []).flatMap((r) => mapResult(r, 'review', true)),
  ];
}

function severityOf(result: AxeCheckResultLike): Severity {
  return VIOLATION_SEVERITY[result.impact ?? ''] ?? 'warning';
}

const IMPACTS: readonly AxeImpact[] = ['critical', 'serious', 'moderate', 'minor'];

/** The engine's rating for a confirmed violation; undefined for anything unrecognised and for review items. */
function impactOf(result: AxeCheckResultLike): AxeImpact | undefined {
  return IMPACTS.find((i) => i === result.impact);
}

/** One finding per affected element, so each row can point at its own element. */
function mapResult(result: AxeCheckResultLike, severity: Severity, needsReview: boolean): Finding[] {
  const impact = needsReview ? undefined : impactOf(result);
  const base = {
    ruleId: `${A11Y_PREFIX}${result.id}`,
    category: 'accessibility' as const,
    severity,
    title: titleOf(result, needsReview),
    recommendation: recommendationOf(result),
    ...(impact ? { impact } : {}),
    ...optional('wcag', wcagReference(result.tags ?? [])),
    ...optional('helpUrl', result.helpUrl),
  };
  const nodes = result.nodes?.length ? result.nodes : [{}];
  return nodes.map((node) => ({
    ...base,
    message: messageOf(node, needsReview),
    ...optional('selector', selectorOf(node.target)),
  }));
}

/** Leaves the key out entirely when there is no value, so findings stay comparable in tests. */
function optional<K extends string>(key: K, value: string | undefined): Record<K, string> | Record<string, never> {
  return value ? ({ [key]: value } as Record<K, string>) : {};
}

function titleOf(result: AxeCheckResultLike, needsReview: boolean): string {
  const help = condense(result.help ?? '') || result.id;
  return shorten(needsReview ? `${help} (needs a manual check)` : help, MAX_TITLE);
}

/**
 * What axe found on this element: the element itself, then why it was reported. axe's "Fix any of the
 * following:" preamble is dropped because the generic fix is shown separately as the recommendation.
 */
function messageOf(node: AxeNodeLike, needsReview: boolean): string {
  const element = condense(node.html ?? '');
  const reason = condense(node.failureSummary ?? '').replace(/^Fix (any|all) of the following:\s*/i, '');
  const parts = [element && `Element: ${element}`, reason].filter(Boolean);
  if (parts.length === 0) {
    return needsReview ? 'This element needs a manual check.' : 'This element did not pass the check.';
  }
  return shorten(parts.join(' - '), MAX_MESSAGE);
}

/** axe's rule description is already a generic "Ensure ..." instruction, which is what a recommendation is. */
function recommendationOf(result: AxeCheckResultLike): string {
  const description = condense(result.description ?? '');
  const help = condense(result.help ?? '');
  for (const candidate of [description, [description, help].filter(Boolean).join('. '), help]) {
    if (candidate.length >= MIN_RECOMMENDATION) return shorten(candidate, MAX_RECOMMENDATION);
  }
  return GENERIC_RECOMMENDATION;
}

/**
 * The selector for an element in the top page: either one CSS selector, or (for an open shadow root) the chain of
 * selectors joined with SHADOW_SEPARATOR, which axe reports as one nested array, e.g. [["#host","inner","input"]].
 * A target with several entries is a path through frames, which cannot be resolved from the top page, so it gets none.
 */
function selectorOf(target: unknown): string | undefined {
  if (!Array.isArray(target) || target.length !== 1) return undefined;
  const entry: unknown = target[0];
  if (typeof entry === 'string') return entry;
  const chain = Array.isArray(entry) && entry.length > 0 && entry.every((p) => typeof p === 'string' && p !== '');
  return chain ? (entry as string[]).join(SHADOW_SEPARATOR) : undefined;
}

/** "WCAG 1.1.1 (A)" from axe's tags, or just the level when no success criterion is tagged. */
export function wcagReference(tags: string[]): string | undefined {
  const criteria = tags
    .map((tag) => CRITERION_TAG.exec(tag))
    .filter((match): match is RegExpExecArray => match !== null)
    .map((match) => `${match[1]}.${match[2]}.${match[3]}`);
  const level = tags.map((tag) => LEVEL_BY_TAG[tag]).find(Boolean);
  if (criteria.length === 0) return level ? `WCAG ${level}` : undefined;
  return `WCAG ${criteria.join(', ')}${level ? ` (${level})` : ''}`;
}

function condense(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

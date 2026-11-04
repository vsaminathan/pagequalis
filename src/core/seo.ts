import { metaPropertyContent } from '../rules/dom-utils';
import type { SeoRow, Severity } from '../shared/types';

const MAX_VALUE_LENGTH = 300;

const BASIC = 'Basic';
const SEARCH = 'Search';
const SOCIAL = 'Social (Open Graph)';

function clean(value: string | null | undefined): string | null {
  const text = (value ?? '').replace(/\s+/g, ' ').trim();
  if (!text) return null;
  return text.length > MAX_VALUE_LENGTH ? `${text.slice(0, MAX_VALUE_LENGTH - 3)}...` : text;
}

function ogRow(doc: Document, property: string, missingSeverity: Severity): SeoRow {
  return { group: SOCIAL, label: property, value: clean(metaPropertyContent(doc, property)), missingSeverity };
}

/**
 * Reads the current SEO-related values from the page. Read-only; `null` means missing or empty.
 * `missingSeverity` mirrors the severity of the rule that reports the item (kept in sync by tests);
 * rows without a rule (robots) leave it undefined. Rows are ordered by group.
 */
export function collectSeoInfo(doc: Document): SeoRow[] {
  const canonical = Array.from(doc.querySelectorAll('link[rel]')).find((l) =>
    (l.getAttribute('rel') ?? '').toLowerCase().split(/\s+/).includes('canonical'),
  );
  const h1s = Array.from(doc.querySelectorAll('h1, [role="heading"][aria-level="1"]'));

  return [
    { group: BASIC, label: 'Title', value: clean(doc.title), missingSeverity: 'error' },
    { group: BASIC, label: 'Language', value: clean(doc.documentElement?.getAttribute('lang')), missingSeverity: 'error' },
    {
      group: BASIC,
      label: h1s.length > 1 ? `Primary heading (h1, ${h1s.length} found)` : 'Primary heading (h1)',
      value: clean(h1s[0]?.textContent),
      missingSeverity: 'warning',
    },
    {
      group: SEARCH,
      label: 'Meta description',
      value: clean(doc.querySelector('meta[name="description" i]')?.getAttribute('content')),
      missingSeverity: 'warning',
    },
    {
      group: SEARCH,
      label: 'Meta robots',
      value: clean(doc.querySelector('meta[name="robots" i]')?.getAttribute('content')),
      notSetText: 'Not set (default: indexed)',
    },
    { group: SEARCH, label: 'Canonical URL', value: clean(canonical?.getAttribute('href')), missingSeverity: 'warning' },
    ogRow(doc, 'og:title', 'warning'),
    ogRow(doc, 'og:description', 'warning'),
    ogRow(doc, 'og:image', 'warning'),
    ogRow(doc, 'og:url', 'review'),
    ogRow(doc, 'og:type', 'review'),
  ];
}

export interface SeoGroup {
  title: string;
  rows: SeoRow[];
  /** Rows with no value that are shown as "Missing", including those no rule covers. Rows with `notSetText` are not counted. */
  hasMissing: boolean;
}

/**
 * The SEO section starts open when any value is missing, so a "Missing" row is never hidden inside a closed section.
 * Groups with a missing value start open themselves (see renderSeoGroup); a complete table starts collapsed.
 */
export function shouldOpenSeoSection(groups: readonly SeoGroup[]): boolean {
  return groups.some((g) => g.hasMissing);
}

/** Splits rows into their groups, in order of first appearance. */
export function groupSeoRows(rows: SeoRow[]): SeoGroup[] {
  const groups = new Map<string, SeoRow[]>();
  for (const row of rows) groups.set(row.group, [...(groups.get(row.group) ?? []), row]);

  return [...groups].map(([title, groupRows]) => ({
    title,
    rows: groupRows,
    hasMissing: groupRows.some((r) => r.value === null && !r.notSetText),
  }));
}

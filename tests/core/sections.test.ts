import { describe, expect, it } from 'vitest';
import {
  groupAccessibility,
  groupPageFindings,
  isAccessibilityFinding,
  isPageFinding,
  reviewCount,
  violationCount,
  PAGE_SECTIONS,
  describeHosts,
  HOSTS_SHOWN,
  sectionNotes,
} from '../../src/core/sections';
import type { Category, Finding } from '../../src/shared/types';

const make = (ruleId: string, category: Category, severity: Finding['severity'], message = 'm'): Finding => ({
  ruleId,
  category,
  severity,
  title: `title ${ruleId}`,
  message,
  recommendation: `fix ${ruleId}`,
});

describe('PAGE_SECTIONS', () => {
  it('maps every category except accessibility exactly once, so none can silently disappear', () => {
    const all: Category[] = ['metadata', 'images', 'links', 'network', 'headings', 'components', 'accessibility'];
    const mapped = PAGE_SECTIONS.flatMap((s) => s.categories);
    expect(mapped.sort()).toEqual(all.filter((c) => c !== 'accessibility').sort());
  });
});

describe('groupPageFindings', () => {
  it('always returns the four sections in order, clean ones included', () => {
    const sections = groupPageFindings([]);
    expect(sections.map((s) => s.title)).toEqual(['SEO & Metadata', 'Content structure', 'Images', 'Network requests']);
    expect(sections.every((s) => s.count === 0 && s.worstSeverity === undefined)).toBe(true);
  });

  it('places findings by category, counts them individually and reports the worst severity', () => {
    const sections = groupPageFindings([
      make('meta/a', 'metadata', 'warning'),
      make('img/a', 'images', 'review'),
      make('img/a', 'images', 'review'),
      make('img/b', 'images', 'error'),
      make('head/a', 'headings', 'warning'),
    ]);
    const by = Object.fromEntries(sections.map((s) => [s.id, s]));
    expect(by.seo).toMatchObject({ count: 1, worstSeverity: 'warning' });
    expect(by.images).toMatchObject({ count: 3, worstSeverity: 'error' });
    expect(by.images!.groups.map((g) => g.ruleId)).toEqual(['img/b', 'img/a']); // worst first
    expect(by.network).toMatchObject({ count: 0 });
    expect(by.content).toMatchObject({ count: 1, worstSeverity: 'warning' });
  });

  it('ignores accessibility-engine findings', () => {
    const sections = groupPageFindings([make('a11y/label', 'accessibility', 'error')]);
    expect(sections.every((s) => s.count === 0)).toBe(true);
    expect(isPageFinding(make('a11y/label', 'accessibility', 'error'))).toBe(false);
  });
});

describe('groupAccessibility', () => {
  const findings = [
    make('a11y/contrast', 'accessibility', 'error'),
    make('a11y/contrast', 'accessibility', 'error'),
    make('a11y/label', 'accessibility', 'error'),
    make('a11y/target-size', 'accessibility', 'warning'),
    make('a11y/contrast-bg', 'accessibility', 'review'),
    make('images/broken', 'images', 'error'),
  ];

  it('builds Critical/Serious, Moderate/Minor and Needs manual review tiers grouped by rule', () => {
    const tiers = groupAccessibility(findings);
    expect(tiers.map((t) => [t.label, t.groups.length, t.elementCount])).toEqual([
      ['Critical / Serious', 2, 3],
      ['Moderate / Minor', 1, 1],
      ['Needs manual review', 1, 1],
    ]);
  });

  it('omits empty tiers and ignores page findings', () => {
    expect(groupAccessibility([make('x', 'images', 'error')])).toEqual([]);
    expect(groupAccessibility([make('a11y/x', 'accessibility', 'review')]).map((t) => t.severity)).toEqual(['review']);
  });
});

describe('order of rules in the Accessibility tiers', () => {
  const v = (ruleId: string, severity: Finding['severity'], impact?: Finding['impact'], times = 1): Finding[] =>
    Array.from({ length: times }, () => ({ ...make(ruleId, 'accessibility', severity), ...(impact ? { impact } : {}) }));

  it('puts missing image alt text first, then impact within the tier, then most elements', () => {
    const tiers = groupAccessibility([
      ...v('a11y/serious-many', 'error', 'serious', 9),
      ...v('a11y/critical-few', 'error', 'critical', 1),
      ...v('a11y/serious-few', 'error', 'serious', 2),
      { ...make('images/alt-missing', 'images', 'error') },
      ...v('a11y/minor', 'warning', 'minor', 5),
      ...v('a11y/moderate', 'warning', 'moderate', 1),
    ]);
    expect(tiers[0]?.groups.map((g) => g.ruleId)).toEqual([
      'images/alt-missing',
      'a11y/critical-few',
      'a11y/serious-many',
      'a11y/serious-few',
    ]);
    expect(tiers[1]?.groups.map((g) => g.ruleId)).toEqual(['a11y/moderate', 'a11y/minor']);
  });
});

describe('violationCount / reviewCount', () => {
  it('counts rules, with needs-review kept out of violations', () => {
    const tiers = groupAccessibility([
      make('a11y/a', 'accessibility', 'error'),
      make('a11y/a', 'accessibility', 'error'),
      make('a11y/b', 'accessibility', 'error'),
      make('a11y/c', 'accessibility', 'warning'),
      make('a11y/d', 'accessibility', 'review'),
      make('a11y/e', 'accessibility', 'review'),
    ]);
    expect(violationCount(tiers)).toBe(3);
    expect(reviewCount(tiers)).toBe(2);
  });

  it('is zero when there are no findings', () => {
    expect(violationCount([])).toBe(0);
    expect(reviewCount([])).toBe(0);
  });
});

describe('missing image alt text is an accessibility finding', () => {
  const alt = make('images/alt-missing', 'images', 'error');

  it('is routed to Accessibility, not Page validation', () => {
    expect(isAccessibilityFinding(alt)).toBe(true);
    expect(isPageFinding(alt)).toBe(false);
    expect(groupPageFindings([alt]).every((s) => s.count === 0)).toBe(true);
    expect(groupAccessibility([alt]).map((t) => [t.label, t.groups[0]?.ruleId])).toEqual([
      ['Critical / Serious', 'images/alt-missing'],
    ]);
  });

  it('leaves broken and not-loaded images under Page validation > Images', () => {
    const findings = [make('images/broken', 'images', 'error'), make('images/not-loaded', 'images', 'review')];
    expect(findings.every(isPageFinding)).toBe(true);
    const images = groupPageFindings(findings).find((s) => s.id === 'images');
    expect(images?.groups.map((g) => g.ruleId)).toEqual(['images/broken', 'images/not-loaded']);
  });
});

describe('sectionNotes', () => {
  const none = { requestsIncomplete: false, unverifiedRequests: 0, unverifiedHosts: [] };
  const hosts = [
    { host: 'fonts.gstatic.com', count: 2, kinds: ['css'] },
    { host: 'cdn.test', count: 1, kinds: ['script', 'link'] },
  ];

  it('has no notes when every request could be checked', () => {
    expect(sectionNotes(none)).toEqual({});
  });

  it('attaches request caveats, and the hosts involved, to the Network requests section only', () => {
    const notes = sectionNotes({ requestsIncomplete: true, unverifiedRequests: 3, unverifiedHosts: hosts });
    expect(Object.keys(notes)).toEqual(['network']);
    expect(PAGE_SECTIONS.some((s) => s.id === 'network')).toBe(true);
    expect(notes.network?.lines).toHaveLength(2);
    expect(notes.network?.lines.join(' ')).toContain('3 request(s) could not be checked from the page');
    expect(notes.network?.lines.join(' ')).toContain('Network tab in DevTools does show them');
    expect(notes.network?.lines.join(' ')).toContain('may be incomplete');
    expect(notes.network?.items).toEqual([
      'fonts.gstatic.com · 2 requests (css)',
      'cdn.test · 1 request (script, link)',
    ]);
  });

  it('hidden third-party statuses are explained but do not make the row partial; a full buffer does', () => {
    expect(sectionNotes({ ...none, unverifiedRequests: 4, unverifiedHosts: hosts }).network?.partial).toBe(false);
    expect(sectionNotes({ requestsIncomplete: true, unverifiedRequests: 4, unverifiedHosts: hosts }).network?.partial).toBe(true);
  });

  it('reports only the caveat that applies, with no host list when none were hidden', () => {
    expect(sectionNotes({ ...none, unverifiedRequests: 1, unverifiedHosts: hosts }).network?.lines).toHaveLength(1);
    expect(sectionNotes({ ...none, requestsIncomplete: true }).network).toEqual({
      lines: [expect.stringContaining('may be incomplete')],
      items: [],
      partial: true,
    });
  });
});

describe('describeHosts', () => {
  const many = Array.from({ length: HOSTS_SHOWN + 3 }, (_, i) => ({ host: `h${i}.test`, count: 1, kinds: ['script'] }));

  it('caps the list and summarises the rest', () => {
    const lines = describeHosts(many);
    expect(lines).toHaveLength(HOSTS_SHOWN + 1);
    expect(lines.at(-1)).toBe('and 3 more hosts');
    expect(describeHosts(many.slice(0, HOSTS_SHOWN + 1)).at(-1)).toBe('and 1 more host');
  });

  it('lists everything when it fits', () => {
    expect(describeHosts(many.slice(0, 2))).toHaveLength(2);
    expect(describeHosts([])).toEqual([]);
  });
});

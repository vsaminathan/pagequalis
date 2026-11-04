import { describe, expect, it } from 'vitest';
import { runRules } from '../../src/core/runner';
import { collectSeoInfo, groupSeoRows, shouldOpenSeoSection } from '../../src/core/seo';
import { ALL_RULES } from '../../src/rules';
import { loadFixture } from '../helpers';

const row = (rows: ReturnType<typeof collectSeoInfo>, label: string) =>
  rows.find((r) => r.label.startsWith(label))?.value;

describe('collectSeoInfo', () => {
  it('returns the current values from a complete page', () => {
    const rows = collectSeoInfo(loadFixture('good-page.html').doc);
    expect(rows.map((r) => [r.group, r.label])).toEqual([
      ['Basic', 'Title'],
      ['Basic', 'Language'],
      ['Basic', 'Primary heading (h1)'],
      ['Search', 'Meta description'],
      ['Search', 'Meta robots'],
      ['Search', 'Canonical URL'],
      ['Social (Open Graph)', 'og:title'],
      ['Social (Open Graph)', 'og:description'],
      ['Social (Open Graph)', 'og:image'],
      ['Social (Open Graph)', 'og:url'],
      ['Social (Open Graph)', 'og:type'],
    ]);
    expect(row(rows, 'Title')).toBe('Home | Example');
    expect(row(rows, 'Meta description')).toBe('A short summary of the example home page.');
    expect(rows.some((r) => r.label === 'Meta keywords')).toBe(false); // search engines ignore it: not shown
    expect(row(rows, 'Canonical URL')).toBe('https://www.example.com/en/page.html');
    expect(row(rows, 'Language')).toBe('en');
    expect(row(rows, 'Primary heading')).toBe('Welcome');
  });

  it.each([
    ['no-title.html', 'Title'],
    ['empty-title.html', 'Title'],
    ['no-description.html', 'Meta description'],
    ['no-canonical.html', 'Canonical URL'],
    ['no-lang.html', 'Language'],
    ['no-h1.html', 'Primary heading'],
  ])('reports null for the missing item in %s', (fixture, label) => {
    expect(row(collectSeoInfo(loadFixture(fixture).doc), label)).toBeNull();
  });

  it('shows Open Graph values when present', () => {
    const rows = collectSeoInfo(loadFixture('good-page.html').doc);
    expect(row(rows, 'og:title')).toBe('T');
    expect(row(rows, 'og:description')).toBe('Test page.');
    expect(row(rows, 'og:image')).toBe('https://www.example.com/a.jpg');
    expect(row(rows, 'og:url')).toBe('https://www.example.com/en/page.html');
    expect(row(rows, 'og:type')).toBe('website');
  });

  it('shows missing Open Graph rows as null (no-og.html lacks title, description and image)', () => {
    const rows = collectSeoInfo(loadFixture('no-og.html').doc);
    const missing = rows.filter((r) => r.label.startsWith('og:') && r.value === null).map((r) => r.label);
    expect(missing).toEqual(['og:title', 'og:description', 'og:image']);
  });

  it('gives each rule-backed row the severity of its rule, and rows without a rule none', () => {
    const bySeverity = Object.fromEntries(
      collectSeoInfo(loadFixture('good-page.html').doc).map((r) => [r.label, r.missingSeverity]),
    );
    expect(bySeverity).toMatchObject({
      Title: 'error',
      Language: 'error',
      'Meta description': 'warning',
      'Canonical URL': 'warning',
      'og:title': 'warning',
      'og:description': 'warning',
      'og:image': 'warning',
      'og:url': 'review',
      'og:type': 'review',
    });
    expect(bySeverity['Meta robots']).toBeUndefined();
  });

  // Keeps the table colours in sync with the rules: the row's severity must equal what the rule reports.
  it.each([
    ['no-title.html', 'Title'],
    ['no-description.html', 'Meta description'],
    ['no-canonical.html', 'Canonical URL'],
    ['no-lang.html', 'Language'],
    ['no-h1.html', 'Primary heading'],
    ['no-og.html', 'og:title'],
    ['no-og.html', 'og:description'],
    ['no-og.html', 'og:image'],
    ['no-og-url.html', 'og:url'],
    ['no-og-type.html', 'og:type'],
  ])('%s: row "%s" has the same severity as the rule finding', async (fixture, label) => {
    const ctx = loadFixture(fixture);
    const { findings } = await runRules(ALL_RULES, ctx);
    const target = collectSeoInfo(ctx.doc).find((r) => r.label.startsWith(label));
    expect(target?.value).toBeNull();
    expect(findings).toHaveLength(1);
    expect(target?.missingSeverity).toBe(findings[0]?.severity);
  });

  it('shows the meta robots value when present and null when absent', () => {
    const ctx = loadFixture('good-page.html');
    expect(row(collectSeoInfo(ctx.doc), 'Meta robots')).toBeNull();
    const robots = ctx.doc.createElement('meta');
    robots.setAttribute('name', 'Robots');
    robots.setAttribute('content', ' noindex,  nofollow ');
    ctx.doc.head.append(robots);
    expect(row(collectSeoInfo(ctx.doc), 'Meta robots')).toBe('noindex, nofollow');
  });

  it('only the named item is missing in an issue fixture', () => {
    const rows = collectSeoInfo(loadFixture('no-lang.html').doc);
    // Meta robots is optional (no rule checks it), so it is null on every fixture.
    const missing = rows.filter((r) => r.value === null && r.label !== 'Meta robots');
    expect(missing.map((r) => r.label)).toEqual(['Language']);
  });

  it('shows the h1 count and first h1 when there are several', () => {
    const rows = collectSeoInfo(loadFixture('multiple-h1.html').doc);
    expect(rows.find((r) => r.label.startsWith('Primary heading'))).toMatchObject({
      group: 'Basic',
      label: 'Primary heading (h1, 2 found)',
      value: 'One',
    });
  });

  it('collapses whitespace and truncates very long values', () => {
    const ctx = loadFixture('good-page.html');
    ctx.doc.title = `  Spaced\n   out ${'x'.repeat(400)}`;
    const title = row(collectSeoInfo(ctx.doc), 'Title') ?? '';
    expect(title.startsWith('Spaced out x')).toBe(true);
    expect(title.length).toBe(300);
    expect(title.endsWith('...')).toBe(true);
  });
});

describe('groupSeoRows', () => {
  it('splits a complete page into Basic, Search and Social (Open Graph)', () => {
    const groups = groupSeoRows(collectSeoInfo(loadFixture('good-page.html').doc));
    expect(groups.map((g) => [g.title, g.rows.length])).toEqual([
      ['Basic', 3],
      ['Search', 3],
      ['Social (Open Graph)', 5],
    ]);
    // Meta robots is absent on the fixture, but that is normal (notSetText), so nothing counts as missing.
    expect(groups.map((g) => g.hasMissing)).toEqual([false, false, false]);
  });

  it('marks a group as having a missing value when a rule-backed row is empty', () => {
    const groups = groupSeoRows(collectSeoInfo(loadFixture('no-og.html').doc));
    expect(groups.find((g) => g.title === 'Social (Open Graph)')?.hasMissing).toBe(true);
    expect(groupSeoRows(collectSeoInfo(loadFixture('no-title.html').doc))[0]).toMatchObject({
      title: 'Basic',
      hasMissing: true,
    });
  });

  it('marks the group as having a missing value even when no rule covers the row', () => {
    const [group] = groupSeoRows([{ group: 'G', label: 'x', value: null }]);
    expect(group?.hasMissing).toBe(true);
  });

  it('does not count a row whose absence is normal (meta robots: "Not set")', () => {
    const rows = collectSeoInfo(loadFixture('good-page.html').doc);
    const robots = rows.find((r) => r.label === 'Meta robots');
    expect(robots).toMatchObject({ value: null, notSetText: 'Not set (default: indexed)' });
    expect(groupSeoRows([{ group: 'G', label: 'robots', value: null, notSetText: 'Not set' }])[0]?.hasMissing).toBe(false);
  });

  it('returns nothing for no rows', () => {
    expect(groupSeoRows([])).toEqual([]);
  });
});

describe('shouldOpenSeoSection', () => {
  const groupsOf = (name: string) => groupSeoRows(collectSeoInfo(loadFixture(name).doc));

  it('opens when any value is missing', () => {
    expect(shouldOpenSeoSection(groupsOf('no-og.html'))).toBe(true);
    expect(shouldOpenSeoSection(groupsOf('no-title.html'))).toBe(true);
  });

  it('stays collapsed when only meta robots is absent, since that is normal', () => {
    expect(shouldOpenSeoSection(groupsOf('good-page.html'))).toBe(false);
  });

  it('stays collapsed when nothing is missing, and when there is no table', () => {
    const complete = [{ title: 'G', rows: [{ group: 'G', label: 'a', value: 'x' }], hasMissing: false }];
    expect(shouldOpenSeoSection(complete)).toBe(false);
    expect(shouldOpenSeoSection([])).toBe(false);
  });
});

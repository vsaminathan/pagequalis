import { describe, expect, it } from 'vitest';
import { canonicalMissingRule } from '../../src/rules/metadata/canonical-missing';
import { descriptionMissingRule } from '../../src/rules/metadata/description-missing';
import { ogMissingRule } from '../../src/rules/metadata/og-missing';
import { ogTypeMissingRule } from '../../src/rules/metadata/og-type-missing';
import { ogUrlMissingRule } from '../../src/rules/metadata/og-url-missing';
import { langMissingRule } from '../../src/rules/metadata/lang-missing';
import { loadFixture } from '../helpers';

describe('meta/description-missing', () => {
  it('passes on a page with a description', async () => {
    expect(await descriptionMissingRule.run(loadFixture('good-page.html'))).toEqual([]);
  });
  it('warns when the description is absent', async () => {
    const [f, ...rest] = await descriptionMissingRule.run(loadFixture('no-description.html'));
    expect(rest).toHaveLength(0);
    expect(f).toMatchObject({ ruleId: 'meta/description-missing', category: 'metadata', severity: 'warning' });
    expect(f?.message).toMatch(/no meta description/);
    expect(f?.recommendation.length).toBeGreaterThan(20);
  });
  it('warns when the description content is whitespace', async () => {
    const ctx = loadFixture('good-page.html');
    ctx.doc.querySelector('meta[name="description"]')?.setAttribute('content', '  ');
    const [f] = await descriptionMissingRule.run(ctx);
    expect(f?.message).toMatch(/content is empty/);
  });
});

describe('meta/canonical-missing', () => {
  it('passes on a page with a canonical link', async () => {
    expect(await canonicalMissingRule.run(loadFixture('good-page.html'))).toEqual([]);
  });
  it('warns when the canonical link is absent', async () => {
    const [f, ...rest] = await canonicalMissingRule.run(loadFixture('no-canonical.html'));
    expect(rest).toHaveLength(0);
    expect(f).toMatchObject({ ruleId: 'meta/canonical-missing', category: 'metadata', severity: 'warning' });
    expect(f?.recommendation.length).toBeGreaterThan(20);
  });
});

describe('meta/og-missing', () => {
  it('passes on a page with all Open Graph tags', async () => {
    expect(await ogMissingRule.run(loadFixture('good-page.html'))).toEqual([]);
  });
  it('warns when og:title, og:description and og:image are missing', async () => {
    const [f, ...rest] = await ogMissingRule.run(loadFixture('no-og.html'));
    expect(rest).toHaveLength(0);
    expect(f).toMatchObject({ ruleId: 'meta/og-missing', category: 'metadata', severity: 'warning' });
    expect(f?.message).toBe('Missing or empty Open Graph tags: og:title, og:description, og:image.');
    expect(f?.recommendation.length).toBeGreaterThan(20);
  });
  it('lists exactly the missing tags when only some are present', async () => {
    const ctx = loadFixture('good-page.html');
    ctx.doc.querySelector('meta[property="og:image"]')?.remove();
    const [f] = await ogMissingRule.run(ctx);
    expect(f?.message).toBe('Missing or empty Open Graph tags: og:image.');
  });
  it('does not report og:url or og:type (each has its own review rule)', async () => {
    const ctx = loadFixture('good-page.html');
    ctx.doc.querySelector('meta[property="og:url"]')?.remove();
    ctx.doc.querySelector('meta[property="og:type"]')?.remove();
    expect(await ogMissingRule.run(ctx)).toEqual([]);
  });
  it('treats a tag with empty content as missing', async () => {
    const ctx = loadFixture('good-page.html');
    ctx.doc.querySelector('meta[property="og:title"]')?.setAttribute('content', ' ');
    const [f] = await ogMissingRule.run(ctx);
    expect(f?.message).toContain('og:title');
  });
});

describe('meta/og-url-missing', () => {
  it('passes on a page with og:url', async () => {
    expect(await ogUrlMissingRule.run(loadFixture('good-page.html'))).toEqual([]);
  });
  it('flags a missing og:url for review', async () => {
    const [f, ...rest] = await ogUrlMissingRule.run(loadFixture('no-og-url.html'));
    expect(rest).toHaveLength(0);
    expect(f).toMatchObject({ ruleId: 'meta/og-url-missing', category: 'metadata', severity: 'review' });
    expect(f?.recommendation.length).toBeGreaterThan(20);
  });
  it('flags an empty og:url', async () => {
    const ctx = loadFixture('good-page.html');
    ctx.doc.querySelector('meta[property="og:url"]')?.setAttribute('content', ' ');
    expect(await ogUrlMissingRule.run(ctx)).toHaveLength(1);
  });
});

describe('meta/og-type-missing', () => {
  it('passes on a page with og:type', async () => {
    expect(await ogTypeMissingRule.run(loadFixture('good-page.html'))).toEqual([]);
  });
  it('flags a missing og:type for review', async () => {
    const [f, ...rest] = await ogTypeMissingRule.run(loadFixture('no-og-type.html'));
    expect(rest).toHaveLength(0);
    expect(f).toMatchObject({ ruleId: 'meta/og-type-missing', category: 'metadata', severity: 'review' });
    expect(f?.recommendation.length).toBeGreaterThan(20);
  });
  it('flags an empty og:type', async () => {
    const ctx = loadFixture('good-page.html');
    ctx.doc.querySelector('meta[property="og:type"]')?.setAttribute('content', ' ');
    expect(await ogTypeMissingRule.run(ctx)).toHaveLength(1);
  });
});

describe('meta/lang-missing', () => {
  it('passes on a page with lang', async () => {
    expect(await langMissingRule.run(loadFixture('good-page.html'))).toEqual([]);
  });
  it('reports an error when lang is absent', async () => {
    const [f, ...rest] = await langMissingRule.run(loadFixture('no-lang.html'));
    expect(rest).toHaveLength(0);
    expect(f).toMatchObject({ ruleId: 'meta/lang-missing', category: 'metadata', severity: 'error' });
    expect(f?.recommendation.length).toBeGreaterThan(20);
  });
  it('reports an error when lang is blank', async () => {
    const ctx = loadFixture('good-page.html');
    ctx.doc.documentElement.setAttribute('lang', ' ');
    const [f] = await langMissingRule.run(ctx);
    expect(f?.message).toMatch(/empty lang/);
  });
});

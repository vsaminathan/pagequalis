import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  axeRunOptions,
  mapAxeResults,
  SUPERSEDED_AXE_RULES,
  wcagReference,
  type AxeRunLike,
} from '../../src/rules/accessibility/map-axe';
import { ALL_RULES } from '../../src/rules';
import type { Finding } from '../../src/shared/types';

const results = JSON.parse(
  readFileSync(join(__dirname, '..', 'fixtures', 'axe-results.json'), 'utf8'),
) as AxeRunLike;

const findings = mapAxeResults(results);
const byRule = (id: string): Finding[] => findings.filter((f) => f.ruleId === `a11y/${id}`);

describe('axeRunOptions', () => {
  it('runs WCAG A and AA only and disables every rule PageQualis already covers', () => {
    const options = axeRunOptions();
    expect(options.runOnly).toEqual({
      type: 'tag',
      values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
    });
    expect(options.iframes).toBe(false);
    expect(options.resultTypes).toEqual(['violations', 'incomplete']);
    expect(options.rules).toEqual({
      'image-alt': { enabled: false },
      'empty-heading': { enabled: false },
      'heading-order': { enabled: false },
      'page-has-heading-one': { enabled: false },
      'document-title': { enabled: false },
      'html-has-lang': { enabled: false },
    });
  });

  it('names a real PageQualis rule for every axe rule it switches off', () => {
    const ourIds = new Set(ALL_RULES.map((rule) => rule.id));
    for (const [axeId, ourId] of Object.entries(SUPERSEDED_AXE_RULES)) {
      expect(ourIds, `${axeId} claims to be covered by ${ourId}`).toContain(ourId);
    }
  });
});

describe('mapAxeResults', () => {
  it('namespaces every finding and puts it in the accessibility category', () => {
    expect(findings.length).toBeGreaterThan(0);
    expect(findings.every((f) => f.ruleId.startsWith('a11y/'))).toBe(true);
    expect(findings.every((f) => f.category === 'accessibility')).toBe(true);
  });

  it('maps impact to severity: critical and serious are errors, moderate and minor are warnings', () => {
    expect(byRule('label')[0]?.severity).toBe('error'); // critical
    expect(byRule('link-name')[0]?.severity).toBe('error'); // serious
    expect(byRule('form-field-multiple-labels')[0]?.severity).toBe('warning'); // moderate
    expect(byRule('target-size')[0]?.severity).toBe('warning'); // minor
  });

  it('treats an unrecognised impact as a warning rather than dropping the finding', () => {
    expect(byRule('bypass')[0]?.severity).toBe('warning');
  });

  it('never reports an incomplete check as a confirmed violation', () => {
    const contrast = byRule('color-contrast');
    expect(contrast).toHaveLength(1);
    expect(contrast[0]?.severity).toBe('review');
    expect(contrast[0]?.title).toBe('Elements must meet minimum color contrast ratio thresholds (needs a manual check)');
    // The engine rates it "serious", which must not leak through as an error.
    expect(findings.filter((f) => f.severity === 'error').map((f) => f.ruleId)).not.toContain('a11y/color-contrast');
  });

  it('produces one finding per affected element', () => {
    expect(byRule('link-name')).toHaveLength(2);
    expect(byRule('link-name').map((f) => f.selector)).toEqual(['a[href="#"]', '#footer > a:nth-of-type(2)']);
  });

  it('describes the element and why it was reported, without axe’s "Fix any of the following" preamble', () => {
    const message = byRule('label')[0]?.message ?? '';
    expect(message).toContain('Element: <input type="text">');
    expect(message).toContain('Element does not have an implicit (wrapped) <label>');
    expect(message).not.toMatch(/Fix (any|all) of the following/);
    expect(message).not.toContain('\n');
  });

  it('falls back to a plain message when axe reports no nodes', () => {
    const finding = byRule('bypass')[0];
    expect(finding?.message).toBe('This element did not pass the check.');
    expect(finding?.selector).toBeUndefined();
  });

  it('sets a selector the page can resolve: a plain one, or a shadow-root chain; none for a frame path', () => {
    const frame = byRule('frame-title');
    expect(frame).toHaveLength(2);
    expect(frame[0]?.selector).toBeUndefined(); // ["#promo", "button"] is a path through a frame
    expect(frame[1]?.selector).toBe('my-widget >>> button.inner'); // [["my-widget", "button.inner"]] is a shadow-DOM chain
  });

  it('carries the WCAG criterion and the help link', () => {
    expect(byRule('label')[0]?.wcag).toBe('WCAG 4.1.2 (A)');
    expect(byRule('link-name')[0]?.wcag).toBe('WCAG 2.4.4, 4.1.2 (A)');
    expect(byRule('color-contrast')[0]?.wcag).toBe('WCAG 1.4.3 (AA)');
    expect(byRule('label')[0]?.helpUrl).toContain('dequeuniversity.com');
  });

  it('keeps every recommendation inside the length limits the panel relies on', () => {
    for (const f of findings) {
      expect(f.recommendation.length, f.ruleId).toBeGreaterThan(20);
      expect(f.recommendation.length, f.ruleId).toBeLessThan(220);
      expect(f.recommendation, f.ruleId).not.toMatch(/\bAEM\b/i);
    }
  });

  it('pads a recommendation that would otherwise be too short to be useful', () => {
    // "Short" is the whole description for this rule, so the help text is folded in.
    expect(byRule('bypass')[0]?.recommendation).toBe('Short. Page must have means to bypass repeated blocks');
  });

  it('returns nothing for an empty or absent result set', () => {
    expect(mapAxeResults({})).toEqual([]);
    expect(mapAxeResults({ violations: [], incomplete: [] })).toEqual([]);
  });
});

describe('wcagReference', () => {
  it('reads the criterion as principle, guideline, then the rest', () => {
    expect(wcagReference(['wcag2a', 'wcag111'])).toBe('WCAG 1.1.1 (A)');
    expect(wcagReference(['wcag22aa', 'wcag1410'])).toBe('WCAG 1.4.10 (AA)'); // not 14.10
  });
  it('falls back to the level alone, or nothing at all', () => {
    expect(wcagReference(['cat.forms', 'wcag21aa'])).toBe('WCAG AA');
    expect(wcagReference(['cat.forms', 'best-practice'])).toBeUndefined();
    expect(wcagReference([])).toBeUndefined();
  });
});

describe('impact', () => {
  const run = (impact: string | null, bucket: 'violations' | 'incomplete') =>
    mapAxeResults({ [bucket]: [{ id: 'x', impact, nodes: [{}] }] });

  it('is carried on confirmed violations only, and only when axe gave a known value', () => {
    expect(run('critical', 'violations')[0]?.impact).toBe('critical');
    expect(run('minor', 'violations')[0]?.impact).toBe('minor');
    expect(run('weird', 'violations')[0]).not.toHaveProperty('impact');
    expect(run(null, 'violations')[0]).not.toHaveProperty('impact');
    expect(run('serious', 'incomplete')[0]).not.toHaveProperty('impact');
  });
});

describe('selectors for shadow DOM and frames', () => {
  const selectorFor = (target: unknown) =>
    mapAxeResults({ violations: [{ id: 'x', impact: 'serious', nodes: [{ target }] }] })[0]?.selector;

  it('joins an open shadow-root chain (the real axe shape) with the separator', () => {
    expect(selectorFor([['#outer', 'inner-box', 'input']])).toBe('#outer >>> inner-box >>> input');
    expect(selectorFor([['#outer', 'textarea']])).toBe('#outer >>> textarea');
  });

  it('keeps a plain selector, and gives none for frames or malformed targets', () => {
    expect(selectorFor(['main > img'])).toBe('main > img');
    expect(selectorFor(['iframe', '#el'])).toBeUndefined();
    expect(selectorFor([['#outer', 7]])).toBeUndefined();
    expect(selectorFor([[]])).toBeUndefined();
    expect(selectorFor([['#outer', '']])).toBeUndefined();
    expect(selectorFor(undefined)).toBeUndefined();
  });
});

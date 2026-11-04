import { describe, expect, it } from 'vitest';
import { emptyHeadingRule } from '../../src/rules/headings/empty';
import { multiplePrimaryRule } from '../../src/rules/headings/multiple-primary';
import { primaryMissingRule } from '../../src/rules/headings/primary-missing';
import { skippedLevelRule } from '../../src/rules/headings/skipped-level';
import { loadFixture } from '../helpers';

describe('headings/empty', () => {
  it('passes on a page with no empty headings', async () => {
    expect(await emptyHeadingRule.run(loadFixture('good-page.html'))).toEqual([]);
  });
  it('counts the position per heading type, not across all headings on the page', async () => {
    const findings = await emptyHeadingRule.run(loadFixture('empty-heading.html'));
    // Fixture: 1 h1, 3 h2 (the first is empty), 1 role="heading" element (empty). 5 headings in total.
    expect(findings.map((f) => f.message)).toEqual([
      'The 1st h2 element on the page contains no text.',
      'The 1st element with role="heading" on the page contains no text.',
    ]);
    expect(findings.some((f) => /\bof \d+/.test(f.message))).toBe(false);
  });
  it('numbers each empty heading within its own type on a larger page', async () => {
    const ctx = loadFixture('good-page.html');
    ctx.doc.body.insertAdjacentHTML('beforeend', '<h3>One</h3><h3>Two</h3><h3></h3><h4>x</h4><h3></h3>');
    const messages = (await emptyHeadingRule.run(ctx)).map((f) => f.message);
    // good-page already has 1 h3 ("Detail"), so the empty ones are the 4th and 5th h3.
    expect(messages).toEqual([
      'The 4th h3 element on the page contains no text.',
      'The 5th h3 element on the page contains no text.',
    ]);
  });
  it('uses correct ordinal suffixes, including 11th to 13th and 21st to 23rd', async () => {
    const ctx = loadFixture('good-page.html');
    ctx.doc.body.insertAdjacentHTML('beforeend', '<h5></h5>'.repeat(23));
    const messages = (await emptyHeadingRule.run(ctx)).map((f) => f.message);
    const words = (n: number) => messages[n - 1]?.match(/^The (\S+) h5/)?.[1];
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23].map(words)).toEqual([
      '1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd',
    ]);
  });
  it('flags only truly empty headings (not those named by img alt or aria-label)', async () => {
    const findings = await emptyHeadingRule.run(loadFixture('empty-heading.html'));
    expect(findings).toHaveLength(2);
    expect(findings[0]).toMatchObject({ ruleId: 'headings/empty', category: 'headings', severity: 'error' });
    expect(findings[0]?.selector).toContain('h2');
    expect(findings[0]?.message).not.toBe(findings[1]?.message);
    expect(findings[0]?.recommendation.length).toBeGreaterThan(20);
  });
});

describe('headings/skipped-level', () => {
  it('passes on sequential headings', async () => {
    expect(await skippedLevelRule.run(loadFixture('good-page.html'))).toEqual([]);
  });
  it('flags downward skips only; first heading and upward jumps are fine', async () => {
    const findings = await skippedLevelRule.run(loadFixture('skipped-heading.html'));
    expect(findings.map((f) => f.message)).toEqual([
      'This h5 ("skipped from 3 to 5") comes right after an h3.',
      'This h4 ("skipped from 2 to 4") comes right after an h2.',
    ]);
    expect(findings[0]).toMatchObject({ ruleId: 'headings/skipped-level', category: 'headings', severity: 'warning' });
  });
});

describe('headings/skipped-level message wording', () => {
  const run = async (html: string) => {
    const ctx = loadFixture('good-page.html');
    ctx.doc.body.innerHTML = html;
    return (await skippedLevelRule.run(ctx)).map((f) => f.message);
  };

  it('shows the heading text and the level it follows', async () => {
    expect(await run('<h2>Intro</h2><h6>Contact us</h6>')).toEqual([
      'This h6 ("Contact us") comes right after an h2.',
    ]);
  });
  it('does not list the skipped levels, however many were skipped', async () => {
    for (const html of ['<h2>a</h2><h4>b</h4>', '<h2>a</h2><h5>b</h5>', '<h2>a</h2><h6>b</h6>']) {
      expect((await run(html)).join(' ')).not.toMatch(/skipped|so h\d/);
    }
  });
  it('tells repeated skips apart by their text', async () => {
    const messages = await run('<h2>a</h2><h6>First</h6><h2>c</h2><h6>Second</h6>');
    expect(messages).toHaveLength(2);
    expect(new Set(messages).size).toBe(2);
    expect(messages[1]).toContain('("Second")');
  });
  it('treats role="heading" with aria-level as that level and does not mention aria-level', async () => {
    expect(await run('<h2>a</h2><div role="heading" aria-level="4">Menu</div>')).toEqual([
      'This h4 ("Menu") comes right after an h2.',
    ]);
  });
  it('says the heading contains no text, by position among h-levels, when it has no text', async () => {
    expect(await run('<h2>a</h2><h4></h4>')).toEqual(['The 1st h4 element on the page contains no text.']);
    expect(await run('<h2>a</h2><h4>x</h4><h2>b</h2><h4></h4>')).toEqual([
      'This h4 ("x") comes right after an h2.',
      'The 2nd h4 element on the page contains no text.',
    ]);
  });
  it('shortens very long heading text and collapses whitespace', async () => {
    const [message] = await run(`<h2>a</h2><h4>  ${'word '.repeat(40)}</h4>`);
    expect(message).toMatch(/^This h4 \("word word .*\.\.\."\) comes right after/);
    expect(message?.length).toBeLessThan(140);
    expect(message).not.toMatch(/\s{2,}/);
  });
});

describe('headings without text use the same wording in both rules', () => {
  it('empty-heading and skipped-level both say "The Nth hX element on the page contains no text."', async () => {
    const ctx = loadFixture('good-page.html');
    ctx.doc.body.innerHTML = '<h2>a</h2><h4></h4>';
    const [empty] = await emptyHeadingRule.run(ctx);
    const [skipped] = await skippedLevelRule.run(ctx);
    expect(empty?.message).toBe('The 1st h4 element on the page contains no text.');
    expect(skipped?.message).toBe(empty?.message);
  });
});

describe('headings/multiple-primary', () => {
  it('passes with a single h1', async () => {
    expect(await multiplePrimaryRule.run(loadFixture('good-page.html'))).toEqual([]);
  });
  it('passes with no h1 (that is headings/primary-missing)', async () => {
    expect(await multiplePrimaryRule.run(loadFixture('no-h1.html'))).toEqual([]);
  });
  it('reports one review finding per h1, each with its own selector', async () => {
    const findings = await multiplePrimaryRule.run(loadFixture('multiple-h1.html'));
    expect(findings).toHaveLength(2);
    for (const f of findings) {
      expect(f).toMatchObject({ ruleId: 'headings/multiple-primary', category: 'headings', severity: 'review' });
      expect(f.recommendation.length).toBeGreaterThan(20);
    }
    expect(findings.map((f) => f.message)).toEqual(['h1 1 of 2: "One"', 'h1 2 of 2: "Two"']);
    expect(findings[0]?.selector).toBeTruthy();
    expect(findings[1]?.selector).toBeTruthy();
    expect(findings[0]?.selector).not.toBe(findings[1]?.selector);
  });
  it('numbers every h1 and shows an empty one as (empty)', async () => {
    const ctx = loadFixture('multiple-h1.html');
    ctx.doc.body.append(ctx.doc.createElement('h1'));
    const findings = await multiplePrimaryRule.run(ctx);
    expect(findings.map((f) => f.message)).toEqual(['h1 1 of 3: "One"', 'h1 2 of 3: "Two"', 'h1 3 of 3: (empty)']);
  });
  it('shortens long headings and collapses whitespace', async () => {
    const ctx = loadFixture('multiple-h1.html');
    ctx.doc.body.innerHTML = `<h1>  Spaced\n   out  </h1><h1>${'x'.repeat(80)}</h1>`;
    const [first, second] = await multiplePrimaryRule.run(ctx);
    expect(first?.message).toBe('h1 1 of 2: "Spaced out"');
    expect(second?.message).toBe('h1 2 of 2: "' + 'x'.repeat(57) + '..."');
  });
  it('includes a role="heading" aria-level="1" element too', async () => {
    const ctx = loadFixture('multiple-h1.html');
    ctx.doc.body.innerHTML = '<h1>Real</h1><div role="heading" aria-level="1">Faux</div>';
    expect((await multiplePrimaryRule.run(ctx)).map((f) => f.message)).toEqual(['h1 1 of 2: "Real"', 'h1 2 of 2: "Faux"']);
  });
  it('is not switched off by requirePrimaryHeading', async () => {
    const ctx = loadFixture('multiple-h1.html');
    ctx.config = { ...ctx.config, headings: { requirePrimaryHeading: false } };
    expect(await multiplePrimaryRule.run(ctx)).toHaveLength(2);
  });
});

describe('headings/primary-missing', () => {
  it('passes when an h1 exists', async () => {
    expect(await primaryMissingRule.run(loadFixture('good-page.html'))).toEqual([]);
  });
  it('warns when there is no h1', async () => {
    const [f, ...rest] = await primaryMissingRule.run(loadFixture('no-h1.html'));
    expect(rest).toHaveLength(0);
    expect(f).toMatchObject({ ruleId: 'headings/primary-missing', category: 'headings', severity: 'warning' });
    expect(f?.recommendation.length).toBeGreaterThan(20);
  });
  it('does not flag multiple h1 elements (that is headings/multiple-primary)', async () => {
    expect(await primaryMissingRule.run(loadFixture('multiple-h1.html'))).toEqual([]);
  });
  it('is silent when requirePrimaryHeading is off', async () => {
    const ctx = loadFixture('no-h1.html');
    ctx.config = { ...ctx.config, headings: { requirePrimaryHeading: false } };
    expect(await primaryMissingRule.run(ctx)).toEqual([]);
  });
});

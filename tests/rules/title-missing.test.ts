import { describe, expect, it } from 'vitest';
import { titleMissingRule } from '../../src/rules/metadata/title-missing';
import { loadFixture } from '../helpers';

describe('meta/title-missing', () => {
  it('reports nothing when the page has a title', async () => {
    expect(await titleMissingRule.run(loadFixture('good-page.html'))).toEqual([]);
  });

  it('reports an error when there is no <title> element', async () => {
    const [finding, ...rest] = await titleMissingRule.run(loadFixture('no-title.html'));
    expect(rest).toHaveLength(0);
    expect(finding).toMatchObject({
      ruleId: 'meta/title-missing',
      category: 'metadata',
      severity: 'error',
    });
    expect(finding?.message).toMatch(/no <title> element/);
  });

  it('reports an error when <title> is whitespace only', async () => {
    const [finding] = await titleMissingRule.run(loadFixture('empty-title.html'));
    expect(finding?.severity).toBe('error');
    expect(finding?.message).toMatch(/contains no text/);
  });

  it('always includes a recommendation', async () => {
    const [finding] = await titleMissingRule.run(loadFixture('no-title.html'));
    expect(finding?.recommendation.length).toBeGreaterThan(20);
  });
});

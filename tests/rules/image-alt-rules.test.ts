import { describe, expect, it } from 'vitest';
import { altMissingRule } from '../../src/rules/images/alt-missing';
import { loadFixture } from '../helpers';

describe('images/alt-missing', () => {
  it('passes when every image has alt', async () => {
    expect(await altMissingRule.run(loadFixture('good-page.html'))).toEqual([]);
  });
  it('flags only images with no alt attribute (not decorative, hidden or labelled ones)', async () => {
    const [f, ...rest] = await altMissingRule.run(loadFixture('img-no-alt.html'));
    expect(rest).toHaveLength(0);
    expect(f).toMatchObject({ ruleId: 'images/alt-missing', category: 'images', severity: 'error' });
    expect(f?.message).toContain('an inline data image');
    expect(f?.selector).toContain('img');
    expect(f?.recommendation.length).toBeGreaterThan(20);
  });
  it('treats alt="" as decorative, even as the only content of a link or button', async () => {
    expect(await altMissingRule.run(loadFixture('img-decorative-alt.html'))).toEqual([]);
  });
});

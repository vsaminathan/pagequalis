import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { runRules } from '../../src/core/runner';
import { ALL_RULES } from '../../src/rules';
import { loadFixture } from '../helpers';

const fixtures = readdirSync(join(__dirname, '..', 'fixtures')).filter((f) => f.endsWith('.html'));

// Recommendations stay short and generic: the side panel is height-constrained and product-specific
// hints (e.g. AEM field names) can be wrong for a given site.
describe('finding recommendations', () => {
  it('are non-trivial, generic (no AEM-specific advice) and one or two sentences', async () => {
    const seen = new Map<string, string>();
    for (const fixture of fixtures) {
      const { findings } = await runRules(ALL_RULES, loadFixture(fixture));
      for (const f of findings) seen.set(f.ruleId, f.recommendation);
    }
    expect(seen.size).toBeGreaterThanOrEqual(12); // every rule fires on at least one fixture
    for (const [ruleId, text] of seen) {
      expect(text.length, ruleId).toBeGreaterThan(20);
      expect(text, ruleId).not.toMatch(/\bAEM\b|Page Properties/i);
      expect(text.length, ruleId).toBeLessThan(220);
    }
  });
});

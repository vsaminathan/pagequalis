import { describe, expect, it } from 'vitest';
import { countBySeverity } from '../../src/core/aggregate';
import { runRules } from '../../src/core/runner';
import type { Finding, Rule } from '../../src/shared/types';
import { loadFixture } from '../helpers';

const make = (ruleId: string, severity: Finding['severity']): Finding => ({
  ruleId,
  category: 'metadata',
  severity,
  title: ruleId,
  message: 'm',
  recommendation: 'r',
});

describe('runRules', () => {
  it('sorts by severity and counts correctly', async () => {
    const rules: Rule[] = [
      { id: 'a', category: 'metadata', run: () => [make('a', 'review')] },
      { id: 'b', category: 'metadata', run: async () => [make('b', 'error'), make('c', 'warning')] },
    ];
    const { findings, ruleErrors } = await runRules(rules, loadFixture('good-page.html'));
    expect(findings.map((f) => f.severity)).toEqual(['error', 'warning', 'review']);
    expect(ruleErrors).toEqual([]);
    expect(countBySeverity(findings)).toEqual({ error: 1, warning: 1, review: 1 });
  });

  it('isolates a throwing rule and still runs the others', async () => {
    const rules: Rule[] = [
      { id: 'boom', category: 'metadata', run: () => { throw new Error('kaput'); } },
      { id: 'ok', category: 'metadata', run: () => [make('ok', 'warning')] },
    ];
    const { findings, ruleErrors } = await runRules(rules, loadFixture('good-page.html'));
    expect(findings).toHaveLength(1);
    expect(ruleErrors).toEqual([{ ruleId: 'boom', message: 'kaput' }]);
  });
});

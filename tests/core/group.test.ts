import { describe, expect, it } from 'vitest';
import { groupByRule } from '../../src/core/aggregate';
import { runRules } from '../../src/core/runner';
import { ALL_RULES } from '../../src/rules';
import type { Finding } from '../../src/shared/types';
import { loadFixture } from '../helpers';

const make = (ruleId: string, message: string, severity: Finding['severity'] = 'warning'): Finding => ({
  ruleId,
  category: 'headings',
  severity,
  title: `title ${ruleId}`,
  message,
  recommendation: `fix ${ruleId}`,
});

describe('groupByRule', () => {
  it('returns nothing for no findings', () => {
    expect(groupByRule([])).toEqual([]);
  });

  it('keeps a lone finding as a group of one', () => {
    const [group, ...rest] = groupByRule([make('a', 'm1')]);
    expect(rest).toHaveLength(0);
    expect(group?.findings).toHaveLength(1);
  });

  it('groups findings of the same rule and keeps first-appearance order', () => {
    const groups = groupByRule([make('a', '1'), make('b', '2'), make('a', '3'), make('a', '4')]);
    expect(groups.map((g) => [g.ruleId, g.findings.map((f) => f.message)])).toEqual([
      ['a', ['1', '3', '4']],
      ['b', ['2']],
    ]);
  });

  it('carries the shared title, severity and recommendation', () => {
    const [group] = groupByRule([make('a', '1', 'error'), make('a', '2', 'error')]);
    expect(group).toMatchObject({ ruleId: 'a', severity: 'error', title: 'title a', recommendation: 'fix a' });
  });

  it('groups the real findings of a page with several empty headings', async () => {
    const { findings } = await runRules(ALL_RULES, loadFixture('empty-heading.html'));
    const groups = groupByRule(findings);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.ruleId).toBe('headings/empty');
    expect(groups[0]?.findings).toHaveLength(2);
  });
});

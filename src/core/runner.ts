import type { Finding, Rule, RuleContext, RuleError } from '../shared/types';
import { sortFindings } from './aggregate';

/** Runs every rule; one failing rule never stops the others. */
export async function runRules(
  rules: Rule[],
  ctx: RuleContext,
): Promise<{ findings: Finding[]; ruleErrors: RuleError[] }> {
  const findings: Finding[] = [];
  const ruleErrors: RuleError[] = [];
  for (const rule of rules) {
    try {
      findings.push(...(await rule.run(ctx)));
    } catch (error) {
      ruleErrors.push({
        ruleId: rule.id,
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }
  return { findings: sortFindings(findings), ruleErrors };
}

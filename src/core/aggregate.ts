import type { Finding, Severity } from '../shared/types';

export function countBySeverity(findings: Finding[]): Record<Severity, number> {
  const counts: Record<Severity, number> = { error: 0, warning: 0, review: 0 };
  for (const f of findings) counts[f.severity] += 1;
  return counts;
}

/** All findings from one rule. Title, severity and recommendation are shared by every finding of a rule. */
export interface FindingGroup {
  ruleId: string;
  severity: Severity;
  title: string;
  recommendation: string;
  findings: Finding[];
}

/** Groups findings by rule ID, keeping the order in which each rule first appears. */
export function groupByRule(findings: Finding[]): FindingGroup[] {
  const groups = new Map<string, FindingGroup>();
  for (const f of findings) {
    const group = groups.get(f.ruleId);
    if (group) {
      group.findings.push(f);
    } else {
      groups.set(f.ruleId, {
        ruleId: f.ruleId,
        severity: f.severity,
        title: f.title,
        recommendation: f.recommendation,
        findings: [f],
      });
    }
  }
  return [...groups.values()];
}

export const SEVERITIES: Severity[] = ['error', 'warning', 'review'];

const SEVERITY_ORDER: Record<Severity, number> = { error: 0, warning: 1, review: 2 };

/** Errors first, then warnings, then review; ties broken by category and rule ID for stable output. */
export function sortFindings(findings: Finding[]): Finding[] {
  return [...findings].sort(
    (a, b) =>
      SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] ||
      a.category.localeCompare(b.category) ||
      a.ruleId.localeCompare(b.ruleId),
  );
}

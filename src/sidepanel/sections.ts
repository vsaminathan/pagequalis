import type { Severity } from '../shared/types';

/**
 * Opens every finding row of `severity` under `root`, plus the collapsibles around them, and returns the first one
 * (null when there is none). Used by the cards: Page validation is grouped by category, so a card cannot open one
 * section; it opens the rows of its severity wherever they are.
 */
export function openFindingsOfSeverity(root: ParentNode, severity: Severity): HTMLDetailsElement | null {
  const rows = root.querySelectorAll<HTMLDetailsElement>(`details.finding[data-severity="${severity}"]`);
  for (const row of rows) {
    row.open = true;
    for (let parent = row.parentElement?.closest('details'); parent; parent = parent.parentElement?.closest('details')) {
      parent.open = true;
    }
  }
  return rows[0] ?? null;
}

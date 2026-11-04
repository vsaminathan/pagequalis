import type { Finding, Rule } from '../../shared/types';
import { cssPath, hasAccessibleText, ordinal } from '../dom-utils';

const ROLE_KEY = 'role="heading"';

/** Groups headings by kind (h1..h6, or role="heading") so positions are counted per kind, not across all headings. */
function kindOf(h: Element): string {
  return h.getAttribute('role') === 'heading' ? ROLE_KEY : h.tagName.toLowerCase();
}

export const emptyHeadingRule: Rule = {
  id: 'headings/empty',
  category: 'headings',
  run({ doc }) {
    const findings: Finding[] = [];
    const seen = new Map<string, number>();
    for (const h of Array.from(doc.querySelectorAll('h1, h2, h3, h4, h5, h6, [role="heading"]'))) {
      const kind = kindOf(h);
      const position = (seen.get(kind) ?? 0) + 1;
      seen.set(kind, position);
      if (hasAccessibleText(h)) continue;

      // Same wording as the skipped-level rule uses for a heading without text.
      const noun = kind === ROLE_KEY ? `element with ${ROLE_KEY}` : `${kind} element`;
      findings.push({
        ruleId: 'headings/empty',
        category: 'headings',
        severity: 'error',
        title: 'Heading is empty',
        message: `The ${ordinal(position)} ${noun} on the page contains no text.`,
        recommendation:
          'Add heading text or remove the element. Empty headings confuse screen reader navigation.',
        selector: cssPath(h),
      });
    }
    return findings;
  },
};

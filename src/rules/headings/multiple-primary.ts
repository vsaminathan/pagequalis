import type { Rule } from '../../shared/types';
import { cssPath, shorten } from '../dom-utils';

const MAX_TEXT = 60;

/** The heading's text in quotes, shortened; "(empty)" when it has none, so each h1 can be told apart. */
function quoted(h1: Element): string {
  const text = (h1.textContent ?? '').replace(/\s+/g, ' ').trim();
  return text ? `"${shorten(text, MAX_TEXT)}"` : '(empty)';
}

/**
 * One h1 per page is best practice; several can be valid with clear structure, so this is review only.
 * Every h1 gets its own finding so each one can be shown on the page.
 */
export const multiplePrimaryRule: Rule = {
  id: 'headings/multiple-primary',
  category: 'headings',
  run({ doc }) {
    const h1s = Array.from(doc.querySelectorAll('h1, [role="heading"][aria-level="1"]'));
    if (h1s.length < 2) return [];
    return h1s.map((h1, index) => ({
      ruleId: 'headings/multiple-primary',
      category: 'headings' as const,
      severity: 'review' as const,
      title: 'Page has more than one primary heading (h1)',
      message: `h1 ${index + 1} of ${h1s.length}: ${quoted(h1)}`,
      recommendation:
        'Check that each h1 is intentional and the structure is clear to screen reader users; ' +
        'otherwise use a single h1 for the page topic and h2 for the rest.',
      selector: cssPath(h1),
    }));
  },
};

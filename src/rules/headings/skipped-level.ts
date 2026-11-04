import type { Finding, Rule } from '../../shared/types';
import { cssPath, ordinal } from '../dom-utils';

const MAX_TEXT_LENGTH = 60;

interface Heading {
  el: Element;
  level: number;
}

/** h1-h6, or role="heading" with a valid aria-level (treated as that level, as assistive technology does). */
function headingOf(el: Element): Heading | null {
  const tag = el.tagName.toLowerCase();
  if (/^h[1-6]$/.test(tag)) return { el, level: Number(tag[1]) };
  const level = Number(el.getAttribute('aria-level'));
  return Number.isInteger(level) && level >= 1 && level <= 6 ? { el, level } : null;
}

/** The heading's own text, shortened, so the reader can tell which heading is meant. Null when it has none. */
function snippet(el: Element): string | null {
  const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
  if (!text) return null;
  return text.length > MAX_TEXT_LENGTH ? `${text.slice(0, MAX_TEXT_LENGTH - 3)}...` : text;
}

export const skippedLevelRule: Rule = {
  id: 'headings/skipped-level',
  category: 'headings',
  run({ doc }) {
    const findings: Finding[] = [];
    const seenPerLevel = new Map<number, number>();
    let previous: Heading | null = null;
    for (const el of Array.from(doc.querySelectorAll('h1, h2, h3, h4, h5, h6, [role="heading"]'))) {
      const heading = headingOf(el);
      if (!heading) continue;
      const position = (seenPerLevel.get(heading.level) ?? 0) + 1;
      seenPerLevel.set(heading.level, position);
      if (previous && heading.level > previous.level + 1) {
        const text = snippet(el);
        findings.push({
          ruleId: 'headings/skipped-level',
          category: 'headings',
          severity: 'warning',
          title: 'Heading level is skipped',
          message: text
            ? `This h${heading.level} ("${text}") comes right after an h${previous.level}.`
            : `The ${ordinal(position)} h${heading.level} element on the page contains no text.`,
          recommendation:
            'Use heading levels in order without gaps (h2 then h3, not h2 then h4). ' +
            'Choose levels by document structure, not by visual size.',
          selector: cssPath(el),
        });
      }
      previous = heading;
    }
    return findings;
  },
};

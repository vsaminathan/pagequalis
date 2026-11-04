import type { Rule } from '../../shared/types';

/** Team rule, configurable via config.headings.requirePrimaryHeading. Multiple H1s are intentionally not flagged. */
export const primaryMissingRule: Rule = {
  id: 'headings/primary-missing',
  category: 'headings',
  run({ doc, config }) {
    if (!config.headings.requirePrimaryHeading) return [];
    if (doc.querySelector('h1, [role="heading"][aria-level="1"]')) return [];
    return [
      {
        ruleId: 'headings/primary-missing',
        category: 'headings',
        severity: 'warning',
        title: 'Page has no primary heading (h1)',
        message: 'No <h1> element was found on the page.',
        recommendation:
          'Add an h1 that describes the page, near the top of the main content.',
      },
    ];
  },
};

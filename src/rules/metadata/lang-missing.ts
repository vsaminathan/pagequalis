import type { Rule } from '../../shared/types';

export const langMissingRule: Rule = {
  id: 'meta/lang-missing',
  category: 'metadata',
  run({ doc }) {
    const root = doc.documentElement;
    if ((root?.getAttribute('lang') ?? '').trim().length > 0) return [];
    return [
      {
        ruleId: 'meta/lang-missing',
        category: 'metadata',
        severity: 'error',
        title: 'Page language is not declared',
        message: root?.hasAttribute('lang')
          ? 'The <html> element has an empty lang attribute.'
          : 'The <html> element has no lang attribute.',
        recommendation:
          'Set the page language (for example lang="en") so screen readers choose the right pronunciation.',
      },
    ];
  },
};

import type { Rule } from '../../shared/types';

export const descriptionMissingRule: Rule = {
  id: 'meta/description-missing',
  category: 'metadata',
  run({ doc }) {
    const meta = doc.querySelector('meta[name="description" i]');
    if ((meta?.getAttribute('content') ?? '').trim().length > 0) return [];
    return [
      {
        ruleId: 'meta/description-missing',
        category: 'metadata',
        severity: 'warning',
        title: 'Meta description is missing or empty',
        message: meta
          ? 'The meta description tag exists but its content is empty.'
          : 'The page has no meta description tag.',
        recommendation:
          'Add a concise summary of the page (about 150 characters) that search results can show.',
      },
    ];
  },
};

import type { Finding, Rule } from '../../shared/types';

export const titleMissingRule: Rule = {
  id: 'meta/title-missing',
  category: 'metadata',
  run({ doc }) {
    const titleElement = doc.querySelector('title');
    const text = (doc.title ?? '').trim();
    if (text.length > 0) return [];

    const finding: Finding = {
      ruleId: 'meta/title-missing',
      category: 'metadata',
      severity: 'error',
      title: 'Page title is missing or empty',
      message: titleElement
        ? 'The <title> element exists but contains no text.'
        : 'The page has no <title> element.',
      recommendation:
        'Set a unique, descriptive title in the <title> element.',
    };
    return [finding];
  },
};

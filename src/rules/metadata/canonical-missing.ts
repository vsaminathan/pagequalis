import type { Rule } from '../../shared/types';

export const canonicalMissingRule: Rule = {
  id: 'meta/canonical-missing',
  category: 'metadata',
  run({ doc }) {
    const links = Array.from(doc.querySelectorAll('link[rel]')).filter((l) =>
      (l.getAttribute('rel') ?? '').toLowerCase().split(/\s+/).includes('canonical'),
    );
    if (links.some((l) => (l.getAttribute('href') ?? '').trim().length > 0)) return [];
    return [
      {
        ruleId: 'meta/canonical-missing',
        category: 'metadata',
        severity: 'warning',
        title: 'Canonical link is missing',
        message:
          links.length > 0
            ? 'A canonical link exists but has no href.'
            : 'The page has no <link rel="canonical"> element.',
        recommendation:
          'Add a canonical URL so search engines know the preferred address of this page.',
      },
    ];
  },
};

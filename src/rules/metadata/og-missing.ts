import type { Rule } from '../../shared/types';
import { metaPropertyContent } from '../dom-utils';

/** Tags that make a shared link show a proper preview. og:url is checked separately (review only). */
export const REQUIRED_OG_PROPERTIES = ['og:title', 'og:description', 'og:image'];

export const ogMissingRule: Rule = {
  id: 'meta/og-missing',
  category: 'metadata',
  run({ doc }) {
    const missing = REQUIRED_OG_PROPERTIES.filter(
      (p) => (metaPropertyContent(doc, p) ?? '').trim().length === 0,
    );
    if (missing.length === 0) return [];
    return [
      {
        ruleId: 'meta/og-missing',
        category: 'metadata',
        severity: 'warning',
        title: 'Open Graph tags are missing',
        message: `Missing or empty Open Graph tags: ${missing.join(', ')}.`,
        recommendation:
          'Add the missing <meta property="og:..."> tags so links to this page show a proper title, description and ' +
          'image when shared on social platforms and chat tools.',
      },
    ];
  },
};

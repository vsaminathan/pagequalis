import type { Rule } from '../../shared/types';
import { metaPropertyContent } from '../dom-utils';

/** Review only: platforms fall back to the page address, but the canonical share URL may need to differ. */
export const ogUrlMissingRule: Rule = {
  id: 'meta/og-url-missing',
  category: 'metadata',
  run({ doc }) {
    if ((metaPropertyContent(doc, 'og:url') ?? '').trim().length > 0) return [];
    return [
      {
        ruleId: 'meta/og-url-missing',
        category: 'metadata',
        severity: 'review',
        title: 'Open Graph URL (og:url) is missing',
        message: 'The page has no og:url tag, or it is empty.',
        recommendation:
          'Decide whether this page needs an explicit og:url. It should usually match the canonical URL so shares ' +
          'and likes are counted against one address.',
      },
    ];
  },
};

import type { Rule } from '../../shared/types';
import { metaPropertyContent } from '../dom-utils';

/** Review only: platforms treat a missing og:type as "website", which is often fine; articles, profiles etc. need it. */
export const ogTypeMissingRule: Rule = {
  id: 'meta/og-type-missing',
  category: 'metadata',
  run({ doc }) {
    if ((metaPropertyContent(doc, 'og:type') ?? '').trim().length > 0) return [];
    return [
      {
        ruleId: 'meta/og-type-missing',
        category: 'metadata',
        severity: 'review',
        title: 'Open Graph type (og:type) is missing',
        message: 'The page has no og:type tag, or it is empty.',
        recommendation:
          'Decide whether this page needs an explicit og:type (for example website or article). Platforms default to ' +
          '"website" when it is absent, which may be fine for general pages.',
      },
    ];
  },
};

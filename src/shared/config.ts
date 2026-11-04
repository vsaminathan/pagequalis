import type { PageQualisConfig } from './types';

export const PRODUCT_NAME = 'PageQualis';

export const DEFAULT_CONFIG: PageQualisConfig = {
  headings: { requirePrimaryHeading: true },
  aem: {
    // Add custom component selectors for your own site here.
    componentSelectors: ['[class^="cmp-"]', '[class*=" cmp-"]', '[data-cmp-is]'],
    layoutContainerSelectors: [
      '.aem-Grid',
      '.aem-GridColumn',
      '.responsivegrid',
      '.container',
      '[class*="aem-Grid"]',
    ],
  },
};

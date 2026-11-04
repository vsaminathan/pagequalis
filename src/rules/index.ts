import type { Rule } from '../shared/types';
import { emptyHeadingRule } from './headings/empty';
import { multiplePrimaryRule } from './headings/multiple-primary';
import { primaryMissingRule } from './headings/primary-missing';
import { skippedLevelRule } from './headings/skipped-level';
import { altMissingRule } from './images/alt-missing';
import { brokenRule } from './images/broken';
import { notLoadedRule } from './images/not-loaded';
import { canonicalMissingRule } from './metadata/canonical-missing';
import { descriptionMissingRule } from './metadata/description-missing';
import { langMissingRule } from './metadata/lang-missing';
import { ogMissingRule } from './metadata/og-missing';
import { ogTypeMissingRule } from './metadata/og-type-missing';
import { ogUrlMissingRule } from './metadata/og-url-missing';
import { titleMissingRule } from './metadata/title-missing';
import { assetFailedRule } from './network/asset-failed';
import { pageFailedRule } from './network/page-failed';
import { requestFailedRule } from './network/request-failed';

/** Register new rules here. One rule per module. */
export const ALL_RULES: Rule[] = [
  titleMissingRule,
  descriptionMissingRule,
  canonicalMissingRule,
  ogMissingRule,
  ogUrlMissingRule,
  ogTypeMissingRule,
  langMissingRule,
  emptyHeadingRule,
  skippedLevelRule,
  primaryMissingRule,
  multiplePrimaryRule,
  altMissingRule,
  brokenRule,
  notLoadedRule,
  assetFailedRule,
  requestFailedRule,
  pageFailedRule,
];

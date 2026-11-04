import { describe, expect, it } from 'vitest';
import { runRules } from '../../src/core/runner';
import { ALL_RULES } from '../../src/rules';
import { loadFixture } from '../helpers';

// Each issue fixture must trigger exactly its own rule (and no other), so a rule test
// can never pass because of an unrelated problem on the page.
const EXPECTED: Record<string, string[]> = {
  'good-page.html': [],
  'multiple-h1.html': ['headings/multiple-primary'],
  'no-title.html': ['meta/title-missing'],
  'empty-title.html': ['meta/title-missing'],
  'no-description.html': ['meta/description-missing'],
  'no-canonical.html': ['meta/canonical-missing'],
  'no-og.html': ['meta/og-missing'],
  'no-og-url.html': ['meta/og-url-missing'],
  'no-og-type.html': ['meta/og-type-missing'],
  'no-lang.html': ['meta/lang-missing'],
  'empty-heading.html': ['headings/empty'],
  'skipped-heading.html': ['headings/skipped-level'],
  'no-h1.html': ['headings/primary-missing'],
  'img-no-alt.html': ['images/alt-missing'],
  'img-broken.html': ['images/broken'],
  'img-not-loaded.html': ['images/not-loaded'],
  'net-failed-assets.html': ['network/asset-failed'],
  'net-failed-requests.html': ['network/request-failed'],
  'net-failed-media.html': ['network/request-failed'],
  'net-page-failed.html': ['network/page-failed'],
  'img-picture.html': [], // <picture><source srcset> with no src on the <img> is fine
  'img-decorative-alt.html': [], // alt="" is treated as decorative, even inside a link or button
};

describe('issue fixtures trigger only their own rule', () => {
  for (const [fixture, expectedIds] of Object.entries(EXPECTED)) {
    it(fixture, async () => {
      const { findings, ruleErrors } = await runRules(ALL_RULES, loadFixture(fixture));
      expect(ruleErrors).toEqual([]);
      expect([...new Set(findings.map((f) => f.ruleId))]).toEqual(expectedIds);
    });
  }
});

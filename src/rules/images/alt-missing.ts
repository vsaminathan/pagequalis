import type { Finding, Rule } from '../../shared/types';
import { cssPath, hasAriaName } from '../dom-utils';
import { describeImage } from './describe';

export const altMissingRule: Rule = {
  id: 'images/alt-missing',
  category: 'images',
  run({ doc }) {
    const findings: Finding[] = [];
    for (const img of Array.from(doc.querySelectorAll('img:not([alt])'))) {
      if (img.getAttribute('aria-hidden') === 'true') continue;
      if (['presentation', 'none'].includes((img.getAttribute('role') ?? '').toLowerCase())) continue;
      if (hasAriaName(img)) continue;
      findings.push({
        ruleId: 'images/alt-missing',
        category: 'images',
        severity: 'error',
        title: 'Image has no alt attribute',
        message: `An image (${describeImage(img)}) has no alt attribute.`,
        recommendation:
          'Add alt text describing the image, or alt="" if it is purely decorative.',
        selector: cssPath(img),
      });
    }
    return findings;
  },
};

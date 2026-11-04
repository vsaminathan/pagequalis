import type { Finding, Rule } from '../../shared/types';
import { cssPath } from '../dom-utils';
import { describeImage } from './describe';
import { classifyImage } from './state';

export const notLoadedRule: Rule = {
  id: 'images/not-loaded',
  category: 'images',
  run({ doc }) {
    const findings: Finding[] = [];
    for (const img of Array.from(doc.querySelectorAll('img'))) {
      if (classifyImage(img) !== 'not-loaded') continue;
      findings.push({
        ruleId: 'images/not-loaded',
        category: 'images',
        severity: 'review',
        title: 'Image had not loaded',
        message: `An image (${describeImage(img)}) had not loaded when the page was scanned.`,
        recommendation:
          'Scroll down the page so the image loads, then click Rescan. If it still does not load, check its address or that the correct image source is applied on scroll.',
        selector: cssPath(img),
      });
    }
    return findings;
  },
};

import type { Finding, Rule } from '../../shared/types';
import { cssPath } from '../dom-utils';
import { describeImage } from './describe';
import { classifyImage } from './state';

export const brokenRule: Rule = {
  id: 'images/broken',
  category: 'images',
  run({ doc }) {
    const findings: Finding[] = [];
    for (const img of Array.from(doc.querySelectorAll('img'))) {
      const state = classifyImage(img);
      if (state !== 'failed' && state !== 'no-src') continue;
      findings.push({
        ruleId: 'images/broken',
        category: 'images',
        severity: 'error',
        title: 'Image failed to load',
        message:
          state === 'no-src'
            ? 'An image has an empty src, so there is nothing to load.'
            : `An image (${describeImage(img)}) failed to load.`,
        recommendation:
          'Check that the image address is correct and the file is available, or remove the image.',
        selector: cssPath(img),
      });
    }
    return findings;
  },
};

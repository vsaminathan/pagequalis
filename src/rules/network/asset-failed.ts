import type { Finding, Rule } from '../../shared/types';
import { shorten } from '../dom-utils';
import { failedRequests, requestKind } from './classify';

export const assetFailedRule: Rule = {
  id: 'network/asset-failed',
  category: 'network',
  run({ resources }) {
    const findings: Finding[] = [];
    for (const r of failedRequests(resources)) {
      const kind = requestKind(r);
      if (kind !== 'css' && kind !== 'js') continue; // fonts and other requests: network/request-failed
      findings.push({
        ruleId: 'network/asset-failed',
        category: 'network',
        severity: 'error',
        title: 'CSS or JavaScript file failed to load',
        message: `The ${kind === 'css' ? 'stylesheet' : 'script'} ${shorten(r.url)} failed to load (HTTP ${r.status}).`,
        recommendation:
          'Check that the file address is correct and the file is published and reachable, or remove the reference.',
      });
    }
    return findings;
  },
};

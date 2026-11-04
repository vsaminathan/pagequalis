import type { Finding, ResourceInfo, Rule } from '../../shared/types';
import { shorten } from '../dom-utils';
import { failedRequests, requestKind, type RequestKind } from './classify';
import { failedMediaUrls } from './media';

const RECOMMENDATION =
  'Check that the address is correct and the server responds successfully, or remove the request.';

function failureMessage(kind: RequestKind, r: ResourceInfo): string {
  const failed = `failed to load (HTTP ${r.status}).`;
  if (kind === 'font') return `The font file ${shorten(r.url)} ${failed}`;
  if (r.initiatorType === 'iframe') return `The iframe ${shorten(r.url)} ${failed}`;
  return `A ${r.initiatorType || 'resource'} request to ${shorten(r.url)} failed (HTTP ${r.status}).`;
}

export const requestFailedRule: Rule = {
  id: 'network/request-failed',
  category: 'network',
  run({ doc, resources }) {
    const findings: Finding[] = [];
    const reported = new Set<string>();
    const add = (url: string, message: string): void => {
      reported.add(url);
      findings.push({
        ruleId: 'network/request-failed',
        category: 'network',
        severity: 'warning',
        title: 'Request failed',
        message,
        recommendation: RECOMMENDATION,
      });
    };

    for (const r of failedRequests(resources)) {
      const kind = requestKind(r);
      if (kind === 'css' || kind === 'js') continue; // network/asset-failed
      add(r.url, failureMessage(kind, r));
    }

    // Media requests report no HTTP status; use the element's own failure state instead.
    const failedMedia = failedMediaUrls(doc);
    for (const r of resources) {
      if (!['video', 'audio'].includes(r.initiatorType) || reported.has(r.url) || !failedMedia.has(r.url)) continue;
      add(r.url, `A ${r.initiatorType} request to ${shorten(r.url)} failed to load.`);
    }
    return findings;
  },
};

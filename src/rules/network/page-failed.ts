import type { Rule } from '../../shared/types';

export const pageFailedRule: Rule = {
  id: 'network/page-failed',
  category: 'network',
  run({ pageStatus }) {
    if (pageStatus < 400) return []; // 0 means the browser did not report a status
    return [
      {
        ruleId: 'network/page-failed',
        category: 'network',
        severity: 'error',
        title: 'Page returned an error status',
        message: `This page was served with HTTP status ${pageStatus}.`,
        recommendation:
          'Check that the page exists and is published at this address, or that the server error is resolved.',
      },
    ];
  },
};

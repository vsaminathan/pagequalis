import { describe, expect, it } from 'vitest';
import { navigationStatus, summarizeResources, RESOURCE_BUFFER_LIMIT } from '../../src/core/resources';
import { pageFailedRule } from '../../src/rules/network/page-failed';
import { assetFailedRule } from '../../src/rules/network/asset-failed';
import { requestFailedRule } from '../../src/rules/network/request-failed';
import { loadFixture } from '../helpers';

describe('network/asset-failed', () => {
  it('passes when no request failed', async () => {
    expect(await assetFailedRule.run(loadFixture('good-page.html'))).toEqual([]);
  });
  it('flags failed CSS and JS once per file; ignores images, other types and hidden (status 0) responses', async () => {
    const findings = await assetFailedRule.run(loadFixture('net-failed-assets.html'));
    expect(findings.map((f) => f.message)).toEqual([
      'The stylesheet https://www.example.com/missing.css?v=3 failed to load (HTTP 404).',
      'The script https://www.example.com/broken.js failed to load (HTTP 500).',
    ]);
    expect(findings[0]).toMatchObject({ ruleId: 'network/asset-failed', category: 'network', severity: 'error' });
  });
});

describe('network/request-failed', () => {
  it('passes when no request failed', async () => {
    expect(await requestFailedRule.run(loadFixture('good-page.html'))).toEqual([]);
  });
  it('flags failed fetch, XHR and other requests as warnings, not CSS/JS', async () => {
    const findings = await requestFailedRule.run(loadFixture('net-failed-requests.html'));
    expect(findings.map((f) => f.message)).toEqual([
      'A fetch request to https://www.example.com/api/missing failed (HTTP 404).',
      'A xmlhttprequest request to https://www.example.com/api/boom failed (HTTP 500).',
      'The font file https://www.example.com/fonts/a.woff2 failed to load (HTTP 404).',
      'The iframe https://www.example.com/widgets/missing.html failed to load (HTTP 404).',
    ]);
    expect(findings.every((f) => f.severity === 'warning')).toBe(true);
  });
  it('flags a failed video even though the browser reports status 0; ignores media that loaded or never started', async () => {
    const findings = await requestFailedRule.run(loadFixture('net-failed-media.html'));
    expect(findings.map((f) => f.message)).toEqual([
      'A video request to https://www.example.com/undefined failed to load.',
    ]);
  });
  it('does not report CSS/JS failures (that is network/asset-failed)', async () => {
    expect(await requestFailedRule.run(loadFixture('net-failed-assets.html'))).toEqual([]);
  });
});

describe('network/page-failed', () => {
  it('passes when the page loaded or the browser reports no status', async () => {
    expect(await pageFailedRule.run(loadFixture('good-page.html'))).toEqual([]);
    expect(await pageFailedRule.run({ ...loadFixture('good-page.html'), pageStatus: 200 })).toEqual([]);
  });
  it('flags a page served with an error status', async () => {
    const findings = await pageFailedRule.run(loadFixture('net-page-failed.html'));
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ ruleId: 'network/page-failed', severity: 'error' });
    expect(findings[0]?.message).toBe('This page was served with HTTP status 404.');
  });
});

describe('navigationStatus', () => {
  it('reads the first navigation entry, or 0 when there is none', () => {
    expect(navigationStatus([{ responseStatus: 404 }])).toBe(404);
    expect(navigationStatus([])).toBe(0);
  });
});

describe('summarizeResources', () => {
  const entry = (name: string, initiatorType: string, responseStatus: number) => ({
    name,
    initiatorType,
    responseStatus,
    transferSize: responseStatus === 0 ? 0 : 300,
  });

  it('counts hidden-status requests, except images and beacons', () => {
    const s = summarizeResources([
      entry('https://a.test/x.js', 'script', 200),
      entry('https://cdn.test/y.js', 'script', 0),
      entry('https://cdn.test/z.css', 'link', 0),
      entry('https://cdn.test/p.png', 'img', 0),
      entry('https://cdn.test/b', 'beacon', 0),
    ]);
    expect(s.unverified).toBe(2);
    expect(s.bufferFull).toBe(false);
    expect(s.resources[0]).toEqual({
      url: 'https://a.test/x.js',
      initiatorType: 'script',
      status: 200,
      transferSize: 300,
    });
  });
  it('groups hidden-status requests by host only, most first, with their types and no path or query', () => {
    const s = summarizeResources([
      entry('https://cdn.test/a.js?token=secret', 'script', 0),
      entry('https://cdn.test/b.css', 'link', 0),
      entry('https://cdn.test/c.js', 'script', 0),
      entry('https://fonts.test/f.woff2', 'css', 0),
      entry('https://same.test/ok.js', 'script', 200),
      entry('not a url', 'fetch', 0),
    ]);
    expect(s.unverifiedHosts).toEqual([
      { host: 'cdn.test', count: 3, kinds: ['script', 'link'] },
      { host: 'fonts.test', count: 1, kinds: ['css'] },
      { host: 'unknown host', count: 1, kinds: ['fetch'] },
    ]);
    expect(s.unverifiedHosts.reduce((n, h) => n + h.count, 0)).toBe(s.unverified);
    expect(JSON.stringify(s.unverifiedHosts)).not.toContain('secret');
  });
  it('reports a full buffer', () => {
    const many = Array.from({ length: RESOURCE_BUFFER_LIMIT }, (_, i) => entry(`https://a.test/${i}.js`, 'script', 200));
    expect(summarizeResources(many).bufferFull).toBe(true);
  });
});

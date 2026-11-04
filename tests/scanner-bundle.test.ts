// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildSync } from 'esbuild';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import type { ScanResult } from '../src/shared/types';

// Bundles the real injected script and runs it inside a jsdom page, mirroring what
// chrome.scripting.executeScript does (minus Chrome itself).
describe('injected scanner bundle', () => {
  it('registers __pagequalis.scan and returns a serializable result', async () => {
    const { outputFiles } = buildSync({
      entryPoints: ['src/content/scanner.ts'],
      bundle: true,
      format: 'iife',
      write: false,
      target: 'chrome116',
    });
    const code = outputFiles[0]?.text ?? '';

    const html = readFileSync(join(__dirname, 'fixtures', 'no-title.html'), 'utf8');
    const dom = new JSDOM(html, { url: 'https://www.example.com/en.html', runScripts: 'outside-only' });
    dom.window.eval(code);

    const api = (dom.window as unknown as { __pagequalis?: { scan(): Promise<ScanResult> } }).__pagequalis;
    expect(api).toBeDefined();
    const result = await api!.scan();

    expect(result.pageUrl).toBe('https://www.example.com/en.html');
    expect(result.counts).toEqual({ error: 1, warning: 0, review: 0 });
    expect(result.seo.find((r) => r.label === 'Title')?.value).toBeNull();
    expect(result.seo.find((r) => r.label === 'Language')?.value).toBe('en');
    expect(result.findings.map((f) => f.ruleId)).toEqual(['meta/title-missing']);
    // chrome.scripting requires results to survive structured cloning.
    expect(() => structuredClone(JSON.parse(JSON.stringify(result)))).not.toThrow();
  });
});

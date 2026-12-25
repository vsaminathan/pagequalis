import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { patchAxe } from '../scripts/axe-patch.mjs';

// The Web Store flagged core-js's legacy Object.create fallback inside axe.js as obfuscated code.
const original = readFileSync('node_modules/axe-core/axe.js', 'utf8');

describe('patchAxe', () => {
  it('removes the flagged legacy fallback and nothing else of substance', () => {
    const patched = patchAxe(original);
    for (const flagged of ['ActiveXObject', "'java' + SCRIPT", 'scriptTag', 'NullProtoObject']) {
      expect(original).toContain(flagged);
      expect(patched).not.toContain(flagged);
    }
    expect(patched).toContain('module.exports = Object.create;');
    expect(patched).toContain('axe v4.14.0'); // licence header intact
    expect(patched.length).toBeGreaterThan(original.length - 3000);
  });

  it('produces valid JavaScript', () => {
    expect(() => new Function(patchAxe(original))).not.toThrow();
  });

  it('refuses to patch a file that does not contain the expected block', () => {
    expect(() => patchAxe('var nothing = 1;')).toThrow(/not found exactly once/);
  });
});

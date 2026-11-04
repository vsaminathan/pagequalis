import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const manifest = JSON.parse(readFileSync('public/manifest.json', 'utf8'));

// Guards the "minimal permissions" requirement: adding a permission must be a deliberate, reviewed change.
describe('manifest.json', () => {
  it('uses Manifest V3', () => {
    expect(manifest.manifest_version).toBe(3);
  });

  it('requests only activeTab, scripting and sidePanel', () => {
    expect([...manifest.permissions].sort()).toEqual(['activeTab', 'scripting', 'sidePanel']);
  });

  it('requests no host access and loads no remote code', () => {
    expect(manifest.host_permissions).toBeUndefined();
    expect(manifest.optional_host_permissions).toBeUndefined();
    expect(manifest.content_scripts).toBeUndefined();
    expect(manifest.content_security_policy).toBeUndefined();
  });

  it('description fits the 132 character store limit', () => {
    expect(manifest.description.length).toBeLessThanOrEqual(132);
  });
});

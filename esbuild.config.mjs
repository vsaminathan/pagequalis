// Bundles the extension entry points and copies static files from public/ to dist/.
// Output is intentionally NOT minified so Chrome Web Store reviewers (and you) can read it.
import { build, context } from 'esbuild';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { patchAxe } from './scripts/axe-patch.mjs';

const watch = process.argv.includes('--watch');

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist', { recursive: true });
cpSync('public', 'dist', { recursive: true });

// axe-core ships as a separate file rather than bundled: it keeps our own output small and readable (MPL-2.0, so
// its licence ships too). It is the published readable build with ONE change: the legacy Object.create fallback the
// Web Store flagged as obfuscated is cut out (scripts/axe-patch.mjs; the build fails if that block is not found).
// Only the readable, unminified axe.js is used (the Web Store rejected the minified build); the 1.2 MB of locales is not.
mkdirSync('dist/vendor', { recursive: true });
writeFileSync('dist/vendor/axe.js', patchAxe(readFileSync('node_modules/axe-core/axe.js', 'utf8')));
cpSync('node_modules/axe-core/LICENSE', 'dist/vendor/axe-core-LICENSE.txt');

/** @type {import('esbuild').BuildOptions} */
const options = {
  entryPoints: {
    sidepanel: 'src/sidepanel/sidepanel.ts', // side panel UI
    'service-worker': 'src/background/service-worker.ts', // opens the side panel
    scanner: 'src/content/scanner.ts', // injected into the page on demand
    'axe-runner': 'src/content/axe-runner.ts', // injected after vendor/axe.js, once the scan has rendered
  },
  bundle: true,
  format: 'iife',
  target: 'chrome116',
  outdir: 'dist',
  sourcemap: watch ? 'inline' : false,
  minify: false,
  logLevel: 'info',
};

if (watch) {
  const ctx = await context(options);
  await ctx.watch();
  console.log('Watching src/. Static files in public/ are copied once; re-run build after changing them.');
} else {
  await build(options);
}

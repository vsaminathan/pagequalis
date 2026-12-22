# Web Store review: notes on vendor/axe.min.js

Flag: "obfuscated code in package", pointing at `vendor/axe.min.js`.

## Facts
- `vendor/axe.min.js` is axe-core 4.14.0 by Deque Systems (MPL-2.0), the official minified build from the npm
  package `axe-core`. Source: https://github.com/dequelabs/axe-core. The original licence header is intact.
- It is copied byte-for-byte at build time (`esbuild.config.mjs`), with its licence at `vendor/axe-core-LICENSE.txt`.
- It is minified, not obfuscated: no string encoding, no control-flow flattening, no eval-based unpacking.
- All PageQualis code is unminified (`minify: false`).
- The file is packaged locally and injected from disk. Nothing remote is loaded.
- The package contents did not change between the live version and the flagged draft (only the developer URL changed).

## Hash evidence (SHA-256)
- `dist/vendor/axe.min.js` and `node_modules/axe-core/axe.min.js`:
  `20c09fe157a8a34a30e241aaa1fcdade657734f08ab379ecfbeb7d45cc46e878` (identical).
- This equals the value published by axe-core in `sri-history.json` for 4.14.0
  (`sha256-IMCf4Veoo0ow4kGqofza3mV3NPCKs3ns++t9RcxG6Hg=`, same hash in base64).

## Outcome: appeal denied, fallback done in 1.0.1
Support rejected the appeal and asked for human-readable code. 1.0.1 ships `vendor/axe.js` (unminified, byte-identical
to `node_modules/axe-core/axe.js`) and no `axe.min.js`; `tests/manifest.test.ts` guards this. Original plan:
Ship the readable `node_modules/axe-core/axe.js` (same version, unminified) as `vendor/axe.js`.
Touch points: `esbuild.config.mjs`, `src/sidepanel/sidepanel.ts` (injection path), and the docs that name
`axe.min.js`. Bump the version, add a test that `axe.min.js` is absent, run `npm run check` and a manual scan.

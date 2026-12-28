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

## Second rejection (1.0.1): readable axe.js still flagged
Snippet: `return LT + SCRIPT + GT + content + LT + '/' + SCRIPT + GT;` and `var JS = 'java' + SCRIPT + ':';`.
Both are core-js's legacy Object.create fallback (IE8 and older: ActiveXObject, javascript: iframe), unreachable in Chrome.
1.0.2 cuts that block from the shipped copy with `scripts/axe-patch.mjs` (build fails if the block is not found exactly
once; `tests/axe-patch.test.ts` covers it). The file is therefore no longer byte-identical to the npm package, and the
hash evidence above applies to the original only. Everything else in axe.js is as published.

## Appeal of 1.0.1 denied: submit 1.0.2
Item gpahefndhokeelfobmkiidfpokfbkbae. Policy: "Code Readability Requirements". Corrective action: remove the obfuscated
code from vendor/axe.js (samples: the same two core-js lines). We submit 1.0.2 with the block removed by
`scripts/axe-patch.mjs`. `release/pagequalis-1.0.2.zip`: `vendor/axe.js` SHA-256
`14d8660ebfcc40315a5f6aadfcbb5eb812e6994f0229d1e75c1c1d9820c9fe04`; it differs from the npm axe-core 4.14.0 `axe.js`
only by the removed legacy Object.create fallback (replaced by `module.exports = Object.create;`).
Do not describe it as byte-identical to the vendor file.

## Outcome: 1.0.2 approved and published
The Web Store approved 1.0.2 (reported 2026-12-28). The `new Function(...)` and `Function('return this')()` sites that
remain in `vendor/axe.js` (core-js, doT, axe configure) were not flagged; they are unreachable in our flow (we only call
`axe.run`; a jsdom run recorded zero dynamic Function calls). If a later version is flagged for them, the planned patch is:
`Function('return this')()` -> `globalThis`, and a throwing stub for the unused doT/configure/core-js-arity sites.
When upgrading axe-core, review `scripts/axe-patch.mjs` against the new file; the build fails if the block moved.

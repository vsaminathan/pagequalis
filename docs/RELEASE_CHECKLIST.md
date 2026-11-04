# Release checklist (run before every upload to the Chrome Web Store)

Automated checks cannot drive Chrome, so this list is the proof that the extension works in a real browser.
Tick each item on the exact build you will upload (`npm run package`, then load `dist/` unpacked).

## 1. Build and package
- [ ] `npm run check` passes (typecheck, tests, build).
- [ ] `npm run package` creates `release/pagequalis-<version>.zip`; `manifest.json` is at the zip root.
- [ ] `version` is higher than the last upload, in both `public/manifest.json` and `package.json`.
- [ ] Permissions are still only `activeTab`, `scripting`, `sidePanel` (`tests/manifest.test.ts` enforces it).
- [ ] `dist/vendor/axe.min.js` is byte-identical to `node_modules/axe-core/axe.min.js` and its licence is shipped.

## 2. Things never confirmed in Chrome (confirm these first)
- [ ] **Failed accessibility pass.** Force a failure (for example block the engine file) and check the card says
      "Accessibility scan could not be completed", the pill reads "Scan incomplete", and it never reads as "no issues".
- [ ] **Copy button.** Click the copy icon on a finding: the selector reaches the clipboard with no extra permission, and
      the icon shows the check mark. On a shadow-DOM finding it copies the console expression.
- [ ] **Shadow DOM highlight.** Click a finding inside an open shadow root: the element is outlined.
- [ ] **Pictures.** A page with `<picture><source srcset>` images and no `src` on the `<img>` reports no false
      "Image failed to load" errors.
- [ ] **Per-tab memory.** Scan tab A, work in tab B, return to A: results are back. Reload A: they are gone.
- [ ] **Two windows.** A scan or tab switch in window 2 does not change window 1's panel.
- [ ] **Page status rule** (`network/page-failed`) on a page that returns a 404 or 500.

## 3. Core flows (use `npm run serve`, then http://localhost:8000/tests/fixtures/...)
- [ ] `good-page.html`: 0 / 0 / 0, every Page validation category "Passed".
- [ ] `a11y-demo.html`: accessibility findings stream in after the page checks; missing alt text sits first in the
      Critical / Serious tier; strip buttons open and scroll to their tier.
- [ ] `multiple-h1.html`: one row per H1; each is clickable.
- [ ] A page with images below the fold: the "scroll and Rescan" hint appears and Rescan picks them up.
- [ ] Click a finding: the outline appears, stays about 8 seconds, and goes when the page is clicked.
- [ ] A hidden element: the toast at the bottom explains it cannot be highlighted.
- [ ] `chrome://extensions` and the Web Store page: scan refused with a clear message.
- [ ] A page where the icon was not clicked on that tab: the "no access" message appears.

## 4. Panel quality
- [ ] Light and dark mode both readable; no text clipped at the narrowest panel width.
- [ ] Keyboard only: Tab reaches every button and row, focus ring always visible, Enter/Space open rows.
- [ ] Screen reader pass (NVDA or VoiceOver) over the header, a category row and one accessibility rule.
- [ ] A clean page fits on one screen; a page with many findings stays compact and scrollable.
- [ ] No errors in the side panel's DevTools console during all of the above.

## 5. Store submission (see docs/PUBLISHING.md and docs/STORE_LISTING.md)
- [ ] Placeholder icons replaced (16, 48, 128).
- [ ] 3 to 5 screenshots at 1280x800, taken on a public demo page.
- [ ] Privacy policy has a real date and contact, and is hosted at a public URL.
- [ ] Support contact entered; trademark and Web Store name search for "PageQualis" done.
- [ ] Listing text matches what the build does today; "not a certification" wording kept.
- [ ] Privacy tab filled in: single purpose, permission justifications, remote code = No, data collected = None.
- [ ] Organisation sign-off (IP, branding, security review) obtained if publishing on behalf of an organisation.

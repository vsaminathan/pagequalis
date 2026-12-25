# PageQualis: project notes for Claude Code

Chrome extension (Manifest V3, TypeScript) that scans the current page for content-quality and
accessibility issues. Works on any public page.
Findings are *potential issues*, never an accessibility certification.

## Commands
- `npm run check`   typecheck + tests + build (run before saying anything is done)
- `npm test`        Vitest + jsdom against HTML fixtures in tests/fixtures/
- `npm run build`   bundles to dist/ (load dist/ unpacked in chrome://extensions)
- `npm run package` builds and zips dist/ into release/ for the Chrome Web Store

## Architecture rules
- One rule per module in src/rules/<category>/, registered in src/rules/index.ts.
- Rules are pure: `(RuleContext) => Finding[]`. They never mutate the page and never make network calls
  (the opt-in link checker, not scheduled yet, would be the only exception and needs its own safety review).
- Shared `Finding` type and stable rule IDs (e.g. `meta/title-missing`) live in src/shared/types.ts. Never rename a released rule ID. Retired IDs, not to be reused: `meta/keywords-missing` (meta keywords are ignored by search engines, so the rule and the SEO table row were removed).
- Separate: page context (src/core/context.ts), rule runner, aggregation, side panel UI, AEM selectors (src/shared/config.ts).
- AEM selectors are configurable defaults, not facts. Mark new AEM assumptions as unvalidated.
- Severity: error = objectively detectable; warning = likely problem; review = needs human judgment.
- Every new rule needs fixture tests (a passing page and a failing page at minimum).
- Each issue fixture must trigger only its own rule: add the new tag/element to the other fixtures, and list the
  fixture in tests/rules/fixture-isolation.test.ts.
- `Finding.recommendation` is short (under ~220 chars) and generic: no AEM or other product-specific hints
  (tests/rules/recommendations.test.ts enforces this).

## Side panel: keep it compact
The panel is narrow and more validations will be added in later increments, so its height must not grow with each one.
- Findings render as collapsed one-line rows (badge, title, count); detail and fix show only when expanded.
- Page validation (src/core/sections.ts, `PAGE_SECTIONS`) is one section: heading, the Errors/Warnings/To review cards
  (page findings only, never axe), then four category bars in this order (SEO & Metadata, Content structure, Images, Network requests).
  A category starts open only if it holds an error; a clean one is a "Passed" row. Cards open the rows of their severity.
  Every non-accessibility Category must be mapped to a section (a test enforces it).
  A clean category is "Passed" only if nothing in it was left unchecked. Category-specific limits (`sectionNotes`) make it a
  collapsible row that explains why: "Partly checked" when the check itself is incomplete (request buffer full), and
  "Passed" (still explained inside) when only third-party requests had a hidden status (a normal limit of any page, so not alarming). Both list the hosts involved (host only, max 8, never full URLs). Page-wide
  limits (cross-origin iframes) stay in the line under the header.
- Accessibility counts: heading pill "N violations" (rules in Critical/Serious + Moderate/Minor; Needs manual review is
  never a violation; "N to review" when that is all there is); strip buttons and tier bars show "N rules" (units always
  written out); only each rule row shows "N elements". The strip cells are buttons that open and scroll to their tier.
- images/alt-missing is shown in the Accessibility card, not Page validation (ACCESSIBILITY_RULE_IDS in
  src/core/sections.ts; presentation only, the rule is unchanged). images/broken and images/not-loaded stay under Images.
- Rule order in the card (`compareGroups`, src/core/sections.ts): missing image alt text first, then tier, then axe `impact`
  (critical, serious, moderate, minor; `Finding.impact` is set by map-axe for violations only), then most elements.
- Accessibility is its own collapsible card: status pill, three-button strip (rules), then tiers
  Critical/Serious, Moderate/Minor, Needs manual review grouped by rule. Running/failed is never shown as "no issues".
- An affected element with a selector has a 24x24 copy-icon button (tooltip "Copy selector") beside its highlight button (src/sidepanel/copy.ts).
  It writes to the clipboard only on a click, uses no extra permission (`navigator.clipboard.writeText`; unverified in
  Chrome), and shows a message if the browser refuses.
- Elements inside an open shadow root get a chain selector ("#host >>> inner >>> input", `SHADOW_SEPARATOR` in
  src/shared/selector.ts) that highlight.ts follows root by root; its copy button copies a console expression instead.
  Closed shadow roots and frames cannot be reached: those engine findings show "Cannot be shown on the page".
- Results are remembered per tab (src/core/tab-memory.ts, up to 10 tabs per panel, in the panel's memory only: no storage
  permission, gone when the panel closes). Returning to a tab redraws its results if the page is unchanged; navigation,
  reload, tab close or replace forgets them. An accessibility pass cut short comes back as "interrupted" (never re-run
  automatically: scans are user-triggered). Tab events and the icon-click scan message (which carries `windowId`) from other windows are ignored, so each window's panel only reacts to its own window.
- Reuse the shared `.bar` / `.count-pill` patterns for anything collapsible; do not add new always-open blocks.
- Panel order: sticky header (title, Rescan, one-line URL, "Last scanned" with the scan-state pill), Page validation
  (cards + categories), Accessibility, then the collapsible SEO information section (starts open when any value is missing, collapsed when the table is complete (meta robots shows "Not set (default: indexed)", is informational and never counts as missing); its
  round + / − button (expand all / collapse all) on the right of the bar opens every group at once). Top-level sections are `.panel`s (bordered, tinted title band, `--tone`).
  The header is sticky, so scroll targets rely on `scroll-padding-top` from `--head-h` (set by a ResizeObserver).
  Keep the header short; scan messages (errors, hints) go in the `#status` line below it, scan state in the pill, and feedback for a click (show on page, copy) in the bottom toast, which stays visible while scrolled.
- New SEO table items go into an existing section (Basic, Search, Social) or a new one that starts collapsed when
  complete. Missing values take the severity colour of the rule that reports them; keep that in sync via tests.
- A clean page should fit on one screen. Check the effect with many findings, not just one.

## Security constraints (do not weaken without asking)
- Manifest permissions stay `activeTab`, `scripting`, `sidePanel`. tests/manifest.test.ts enforces this.
- No host_permissions, no persistent content scripts, no remote code, no analytics, no data leaves the browser.
  axe-core is packaged in the extension and injected from disk, so it is not remote code.
- Scans are user-triggered (toolbar icon click or Rescan). Never modify, save or publish page/AEM content.
- The only page change allowed is the temporary highlight overlay (src/content/highlight.ts), added when the user clicks
  a finding and removed on the next click on a finding, a click anywhere on the page, rescan, tab change or timeout (8 s). A successful highlight shows no message. It never edits the page's own elements.
- Scans never scroll or load anything. Lazy images below the fold are not forced to load: the panel asks the user to
  scroll through the page and Rescan (shown whenever images/not-loaded findings exist). Images already on screen get a short wait to finish loading.
- Render page-derived text with textContent only, never innerHTML.
- `chrome.sidePanel.open()` must be the first call in the action click handler (user gesture rule).

## Conventions
- Do not claim code is tested unless it was actually run. State what was and was not verified.
- Keep it simple: no frameworks for the side panel, no new dependencies without a reason.
- Never reproduce vendor trademarks in a way that implies official affiliation or endorsement. The product is independent and unaffiliated with any other company.

## Network checks
- network/asset-failed (error: CSS/JS) and network/request-failed (warning: fonts, fetch/XHR, other) read the page's Resource
  Timing buffer (everything since navigation start). Only HTTP status >= 400 is flagged. Status 0 (cross-origin without CORS,
  or no response such as DNS failure) cannot be told from success, so it is only counted in a panel note. Verified in Chrome
  with a spike page; fonts were not part of the spike. Top frame only; the 250-entry buffer limit is reported as incomplete.

## Accessibility (axe-core)
- The engine is axe-core (MPL-2.0), copied to `dist/vendor/axe.js` with its licence by esbuild.config.mjs. It is the unminified build (the minified one was
  rejected by the Web Store as obfuscated) with ONE block cut out by scripts/axe-patch.mjs: core-js's legacy Object.create
  fallback (IE8 and older), which the store flagged. The build fails if that block is not found exactly once; never call
  the shipped file "unmodified" or "byte-identical". It is never bundled into our own code and never fetched remotely.
- It runs as a **second phase**, after the scan has rendered: the panel injects the engine (only if the page does not
  already have it) and `axe-runner.js`, then merges the findings and recalculates the counts. This is the one
  documented exception to "one rule per module in ALL_RULES" - the pass is asynchronous and cannot be a `Rule`.
- Keeping axe out of `ALL_RULES` is also what keeps the exact-match tests (scanner-bundle, fixture-isolation) valid.
  Nothing imports axe; `axe-runner.ts` uses `globalThis.axe` only when it is there.
- Only WCAG 2.0/2.1/2.2 level A and AA run. Rules that duplicate our own are disabled in `SUPERSEDED_AXE_RULES`
  (src/rules/accessibility/map-axe.ts); a test asserts each one names a rule that really exists.
- Mapping lives in `map-axe.ts` and is pure, so it is tested against recorded axe output in tests/fixtures/axe-results.json.
  critical/serious -> error, moderate/minor -> warning, everything in `incomplete` -> review. An incomplete result is
  never presented as a confirmed violation, and a failed pass is never presented as "no issues found".
- Findings are shown in the Accessibility card, never in the Page validation cards or counts. Tiers reuse the mapped
  severity (error, warning, review).
- A pass whose `scanToken` has moved on (new scan, tab change, navigation) is discarded rather than rendered.

## Roadmap (increments)
0 skeleton (done) -> 1 metadata/heading/image-alt rules (done) -> 2 locate/highlight (clicking a finding outlines its
element), image-load (images/broken, images/not-loaded; lazy-aware via a 'scroll and Rescan' hint, no scrolling by the
tool) and network checks (failed CSS/JS, requests, media, page status) (done)
-> 3 bundled axe-core adapter (done) + component rules -> 4 grouping -> 5 Playwright tests + docs.
Out of scope for increment 2, not scheduled: the opt-in HEAD-only link checker with deny-list. It needs a decision on
cross-origin permission (reading another site's status needs host permission, which the constraints forbid) and its own
safety review before any code.

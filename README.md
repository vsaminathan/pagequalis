# PageQualis

PageQualis is a Chrome extension (Manifest V3, TypeScript) that scans the currently viewed web page for common content-quality, SEO, accessibility, and resource-loading issues.

It works on public web pages and presents findings in a side panel, helping you identify potential issues and navigate directly to the affected elements.

Automated findings indicate **potential issues and do not constitute an accessibility certification.** PageQualis is an independent project. Select a finding to scroll to and outline the corresponding page element, or use its copy icon to copy the element's CSS selector.

## The side panel

**How it works:** Click the PageQualis toolbar icon to open the side panel. PageQualis injects its scanner into the active tab, runs the checks, and displays the findings in the panel.

- **Header** (stays on screen while you scroll): title, **Rescan**, the page address, "Last scanned", and a scan-state pill.
- **Page validation**: Errors / Warnings / To review cards (page checks only), then four categories: SEO & Metadata,
  Content structure, Images, Network requests. A category is open when it holds an error. A clean one reads "Passed";
  Network requests reads "Passed" (with an explanation inside) when only third-party requests had a status the browser hides
  from scripts (explained, with the hosts listed), and "Partly checked" when the browser stopped recording requests.
- **Accessibility**: one card with the number of violations, a strip of rule counts (Critical / Serious, Moderate /
  Minor, Needs manual review), and the rules grouped by tier. Missing image alt text is reported here.
- **SEO information**: a table of the page's current values. It opens when a value is missing; the +/- button
  expands or collapses all its groups.
- Results are retained temporarily for up to 10 tabs in the side panel's memory. Switching tabs preserves their results, while reloading, navigating away, or closing a tab clears them.


## Checks performed
| Area | Rules |
|------|-------|
| Metadata | title, description, canonical, Open Graph (title/url/type), language |
| Headings | missing or multiple H1, skipped levels, empty headings |
| Images | broken (failed or empty src), not loaded; missing alt is shown under Accessibility |
| Network | failed CSS/JS files (error), failed fonts, fetch/XHR, iframes, video/audio (warning), page served with an error status (error) |
| Accessibility | Automated axe-core checks against applicable WCAG 2.0, 2.1, and 2.2 Level A and AA criteria.|

Accessibility checks run automatically straight after the other checks, using a bundled copy of
[axe-core](https://github.com/dequelabs/axe-core) (MPL-2.0). The first results appear immediately and the
accessibility findings appear in the **Accessibility** card when the engine finishes. They never change the Page
validation cards. axe-core keeps its own licence: the full text is in `node_modules/axe-core/LICENSE` and is copied
next to the engine as `dist/vendor/axe-core-LICENSE.txt`.

## Limitations and scope
- **Lazy images** below the fold are not forced to load. The panel asks you to scroll through the page and **Rescan**.
- **Network checks** read the page's own request history (everything since the page started loading), up to the
  browser's 250-request buffer. Only HTTP status 400 and above is flagged. Cross-origin responses without CORS headers
  and requests that never got a response report status 0, which cannot be told from success, so they are only counted in
  a note. Video and audio failures show "failed to load" without a status, because Chrome does not expose one.
  Requests inside iframes are not covered.
- **Accessibility results** are automated checks only, never a certification. Checks that axe-core cannot automatically determine are listed under "To review" and are not counted as violations. If the accessibility engine fails, the panel reports the failure rather than presenting an empty results list.
  Checks that PageQualis already performs (image alt text, heading structure, page title, document language) are
  switched off in the engine so findings are not reported twice.
- Scrollable containers inside the page and cross-origin iframes are not scanned.
- Not currently supported: Link checking and AEM-specific component rules are outside the scope of the current release.

## Privacy and security
- Permissions: `activeTab`, `scripting`, `sidePanel`. No `host_permissions`, no always-on content scripts.
  A unit test (`tests/manifest.test.ts`) fails if a permission is added by accident.
- The scanner is injected only when you click the toolbar icon (or **Rescan**), and only into that tab.
- Page content is processed locally and is never transmitted by PageQualis. The extension makes no network requests of its own; it only reads the page's existing request history. It does not use extension storage, cookies, or remotely hosted executable code.
- PageQualis does not modify page content. It temporarily outlines an element when you select a finding; it never scrolls or loads
  anything by itself.
- The side panel renders page-derived text with `textContent` only (never `innerHTML`).
- The extension never edits, saves or publishes page or AEM content.

## Project layout
```text
public/                 manifest.json, side panel HTML/CSS, icons (copied to dist/ as-is)
src/shared/             Finding/Rule types, default config, isScannable()
src/core/               context detection, rule runner, severity aggregation, panel sections, SEO table, request history, per-tab memory
src/rules/<category>/   one rule per file; register in src/rules/index.ts
src/content/            scanner.ts, highlight.ts and axe-runner.ts, injected into the page on demand
dist/vendor/            axe.js (unminified) from node_modules at build time, with its licence. One block (a legacy-IE polyfill the Web Store flagged) is cut out by scripts/axe-patch.mjs
src/sidepanel/          side panel UI (plain TypeScript, no framework)
src/background/         service worker: opens the side panel on toolbar click
tests/                  Vitest + jsdom, HTML fixtures in tests/fixtures/
```

## Development
```bash
git clone https://github.com/vsaminathan/pagequalis.git
cd pagequalis
npm install
npm run check      # typecheck + tests + build
npm run watch      # rebuild TS on change (re-run build after editing public/)
```
Requires Node 20+ and Chrome 116+.

## Load it in Chrome
1. `npm run build`
2. Open `chrome://extensions`, turn on **Developer mode**.
3. **Load unpacked** and select the `dist/` folder.
4. Pin PageQualis from the puzzle-piece menu so the icon is visible.
5. After rebuilding, return to `chrome://extensions` and click the reload icon on the PageQualis extension card to load the updated version.

## Manual checklist
Serve the fixtures over Http. (Chrome extensions cannot scan `file://` pages here):
```bash
npm run serve                   # serves the project root on http://localhost:8000
```
Open each fixture page in Chrome and click the **PageQualis** toolbar icon. The side panel opens and scans the page automatically. Clicking the icon again re-scans.

| Page | Expected |
|------|----------|
| http://localhost:8000/tests/fixtures/good-page.html | 0 / 0 / 0, every Page validation category "Passed" |
| http://localhost:8000/tests/fixtures/no-title.html | 1 error: "Page title is missing or empty", message says no `<title>` element |
| http://localhost:8000/tests/fixtures/empty-title.html | 1 error, message says the element contains no text |
| http://localhost:8000/tests/fixtures/aem-core-components.html | a note about 1 cross-origin iframe that cannot be scanned |
| http://localhost:8000/tests/fixtures/img-no-alt.html | a missing-alt error in the Accessibility card; click it and the image is outlined on the page |
| `chrome://extensions` | scan refused with a "cannot be scanned" message |

Also check: reloading a page clears its results and shows a prompt to click the icon; switching to another tab and back
shows the first tab's results again; the **Rescan** button in the header appears after a scan; keyboard Tab reaches the
buttons with a visible focus ring; the panel is readable in dark mode.

**If the panel says it has no access to a tab:** click the toolbar icon on that tab.
`activeTab` access is temporary and is generally retained until the tab is closed or navigates to a different origin. This is the first thing to confirm
works as designed on your Chrome version.

## Development & AI Assistance

PageQualis was independently conceived, designed, and developed by me.

Claude Code was used as an AI-assisted development tool to help with implementation, debugging, and iterative refinement.

Product vision, feature definition, design decisions, and overall development direction were driven by me.

## License
Copyright (c) 2026 vsaminathan. All rights reserved.

PageQualis is free to use but is proprietary software. Its source code may not be copied, modified, or redistributed without prior written permission.

See [LICENSE](LICENSE) for the full terms. 

The bundled axe-core engine is a separate work distributed under the Mozilla Public License 2.0 (MPL-2.0). It is not covered by the PageQualis license. Its license text is included at dist/vendor/axe-core-LICENSE.txt.

# Chrome Web Store listing copy (draft: edit before submitting)

**Name:** PageQualis  (name not yet checked: search the Web Store and trademark registers before launch)

**Short description (max 132 chars; same as manifest):**
Scan the current page for metadata, image, link, heading and accessibility issues. Runs locally; sends no data.

**Category:** Developer Tools (or Accessibility)

**Detailed description (draft):**
PageQualis helps content authors, QA teams and developers review a page before and after publishing. Click the
toolbar icon to scan the current tab. You get a clear list of potential issues, each with an explanation and a
recommended fix. Click a finding to outline the element on the page, or copy its selector.

What it checks
- Page validation: metadata and SEO tags (title, description, canonical, Open Graph, language), heading structure,
  broken or unloaded images, and failed CSS, JavaScript, font and media requests.
- Accessibility: WCAG 2.0, 2.1 and 2.2 level A and AA checks powered by the open-source axe-core engine, plus missing
  image alt text. Results are grouped by rule, with the affected elements listed under each.
- A table of the page's current SEO values.

How it works
- Everything runs in your browser. No data is collected or sent anywhere.
- It scans only the tab you choose, only when you click the toolbar icon or Rescan.
- Results are remembered per tab while the panel is open, so you can switch tabs and come back.
- The only change it makes to a page is a temporary outline around the element you ask to see.

Automated checks find potential issues. They are not an accessibility certification, and some items need a person to
decide. PageQualis is an independent project.

**Single purpose:** Review the currently open web page for common content-quality and accessibility issues.

## Permission justifications (paste into the dashboard's Privacy tab)
- **activeTab:** Lets PageQualis read the structure of the page the user is viewing, only after the user clicks the toolbar icon.
- **scripting:** Injects PageQualis's own bundled scanner and its bundled copy of the axe-core accessibility engine into the active tab when the user starts a scan.
- **sidePanel:** Displays scan results in Chrome's side panel.
- No host permissions are requested, and no content scripts run until the user starts a scan.

## Data and code declarations
- Remote code: **No.** All code is bundled in the package, including axe-core (`vendor/axe.min.js`). Nothing is
  fetched or evaluated at runtime.
- Third-party open-source code: axe-core, Mozilla Public License 2.0, shipped unmodified with its
  licence at `vendor/axe-core-LICENSE.txt`.
- Data collected: **None.** Do not tick any data-collection category; certify the three data-use statements.
- Privacy policy URL: host docs/PRIVACY.md somewhere public (GitHub Pages, Google Sites) and paste the link.

## Assets to prepare
- 128x128 icon: replace the current placeholder in public/icons (the file shown in the store). Keep 16 and 48 matching.
- 3 to 5 screenshots, 1280x800 (or 640x400): (1) the full panel on a page with findings, (2) the Accessibility card
  expanded, (3) a finding highlighted on the page, (4) the SEO information table open, (5) dark mode. Use a public
  demo page, never a private or internal one.
- Optional small promo tile 440x280.
- Support contact (email or issue tracker URL) and a public privacy policy URL (see docs/PUBLISHING.md).

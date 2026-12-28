# Chrome Web Store listing copy (draft: edit before submitting)

**Name:** PageQualis - Webpage Quality Companion

**Short description (max 132 chars; same as manifest):**
Scan webpages for SEO, image, and accessibility issues. Highlight problem elements and fix them faster. Runs locally; sends no data.

**Category:** Developer Tools

**Detailed description:**
PageQualis helps content authors, developers, and QA teams review web pages before and after publishing. Click the toolbar icon to scan the current tab. PageQualis presents a clear list of potential issues, each with an explanation and a recommended fix. Select a finding to highlight the affected element on the page or copy its CSS selector for further investigation.

**What it checks**
Page quality and SEO 
  - Metadata and SEO tags, including title, description, canonical URL, Open Graph, and document language.
  - Heading structure and hierarchy.
  - Broken or failed image loads.
  - Failed CSS, JavaScript, font, and media resource requests.
  - A table showing the page's current SEO values.

**Accessibility** 
  - WCAG 2.0, 2.1, and 2.2 Level A and AA accessibility checks powered by the open-source axe-core engine.
  - Missing image alternative text (alt text).
  - Results grouped by accessibility rule, with affected page elements listed under each finding.

**How it works**
  - **Runs locally**: All scanning and analysis happen in your browser. No page data is collected or sent to an external service.
  - **User initiated**: PageQualis scans only the tab you choose, and only when you click the toolbar icon or select Rescan.
  - **Per-tab results**: Results are remembered per tab while the side panel is open, allowing you to switch tabs and return to previous results.
  - **Minimal page interaction**: The only visible page change is a temporary outline around an element you choose to inspect.

Automated checks find potential issues. They are not an accessibility certification, and some items need a person to
decide. 

PageQualis is an independent project.

**Single purpose:** Review the currently open web page for common content-quality and accessibility issues.

## Permission justifications (paste into the dashboard's Privacy tab)
- **activeTab:** Lets PageQualis access the structure and content of the currently viewed page after the user explicitly clicks the extension's toolbar icon.
- **scripting:** Injects PageQualis's bundled scanner and its bundled copy of the axe-core accessibility engine into the active tab when the user initiates a scan.
- **sidePanel:** Displays scan results, explanations, affected elements, and recommended fixes in Chrome's side panel.
- **Host permissions** PageQualis does not request persistent host permissions. It uses the temporary access granted through activeTab when the user initiates a scan.
- No content scripts are registered to run automatically on visited pages.

## Data and code declarations
- Remote code: **No.**
  - All JavaScript is bundled with the extension.
  - axe-core is included locally at vendor/axe.js.
  - No JavaScript is downloaded from external servers.
  - No remotely hosted code is evaluated at runtime.
  fetched or evaluated at runtime.
- Third-party open-source code: axe-core, Mozilla Public License 2.0, shipped as the unminified npm build with one legacy
  polyfill block removed (see docs/APPEAL_NOTES.md), with its licence at `vendor/axe-core-LICENSE.txt`.
- Data collected: **None.** Do not tick any data-collection category; certify the three data-use statements.
- Privacy policy URL: host docs/PRIVACY.md somewhere public (GitHub Pages, Google Sites) and paste the link.

## Assets to prepare
- 128x128 icon: replace the current placeholder in public/icons (the file shown in the store). Keep 16 and 48 matching.
- 3 to 5 screenshots, 1280x800 (or 640x400): (1) the full panel on a page with findings, (2) the Accessibility card
  expanded, (3) a finding highlighted on the page, (4) the SEO information table open, (5) dark mode. Use a public
  demo page, never a private or internal one.
- Optional small promo tile 440x280.
- Support contact (email or issue tracker URL) and a public privacy policy URL (see docs/PUBLISHING.md).

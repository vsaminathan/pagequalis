import { countBySeverity, type FindingGroup } from '../core/aggregate';
import {
  groupAccessibility,
  groupPageFindings,
  isAccessibilityFinding,
  isPageFinding,
  sectionNotes,
  type SectionNote,
  reviewCount,
  violationCount,
  type A11yTier,
  TIER_LABELS,
  type PageSection,
} from '../core/sections';
import { groupSeoRows, shouldOpenSeoSection, type SeoGroup } from '../core/seo';
import { clearHighlight, highlightElement, HIGHLIGHT_MESSAGES } from '../content/highlight';
import { SCAN_REQUESTED } from '../shared/messages';
import { isScannable } from '../shared/scannable';
import { TabMemory, type TabSnapshot } from '../core/tab-memory';
import { createCopyButton } from './copy';
import { externalLinkIcon, plusMinusIcon } from './icons';
import { openFindingsOfSeverity } from './sections';
import {
  CATEGORY_LABELS,
  SEVERITY_LABELS,
  type A11yResult,
  type A11yStatus,
  type Finding,
  type ScanResult,
  type SeoRow,
  type Severity,
} from '../shared/types';

const SEVERITY_KEYS: Severity[] = ['error', 'warning', 'review'];

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id}`);
  return el as T;
};

const scanBtn = $<HTMLButtonElement>('scan-btn');
const progressEl = $<HTMLProgressElement>('progress'); // indeterminate: a scan is short, so no percentage
const statusEl = $('status');
const toastEl = $('toast');
const headEl = $('app-head');
const scanMetaEl = $('scan-meta');
const lastScannedEl = $('last-scanned');
const scanPillEl = $('scan-pill');
const urlEl = $('page-url');
const pageEl = $('page-validation');
const categoriesEl = $('page-categories');
const a11yEl = $<HTMLDetailsElement>('accessibility');
const a11yBadgeEl = $('a11y-badge');
const a11yBodyEl = $('a11y-body');
const contextEl = $('context');
const resultsEl = $('results');
const seoEl = $<HTMLDetailsElement>('seo');
const seoGroupsEl = $('seo-groups');
const seoToggleEl = $<HTMLButtonElement>('seo-toggle');

let scanning = false;
/** Tab where a highlight may currently be drawn, so it can be cleared on rescan or tab change. */
let highlightedTabId: number | undefined;
const HIGHLIGHT_AUTO_CLEAR_MS = 8000;

/** The rendered scan, kept so the accessibility pass can be merged into it when it finishes. */
let currentResult: ScanResult | undefined;
let a11y: { status: A11yStatus; findings: Finding[]; error?: string } = { status: 'idle', findings: [] };
/**
 * Bumped by every new scan and by anything that drops the results. A pass that finishes after its token has
 * moved on belongs to a page the user has left, so it is discarded instead of overwriting newer results.
 */
let scanToken = 0;
/** The tab and page the results on screen belong to, so they can be remembered under that tab. */
let scannedTab: { id: number; url: string } | undefined;
/** Last results of up to 10 tabs, so returning to a tab shows them again. In memory only. */
const tabMemory = new TabMemory();
/** This panel's window. Tab events from other windows are not about this panel. */
let panelWindowId: number | undefined;
const windowKnown = chrome.windows.getCurrent().then((w) => void (panelWindowId = w.id)).catch(() => undefined);
const isOtherWindow = (windowId: number | undefined): boolean =>
  panelWindowId !== undefined && windowId !== undefined && windowId !== panelWindowId;

/** Remembers what is on screen under its tab. Called after the page checks and again when the accessibility pass ends. */
function rememberTab(): void {
  if (!scannedTab || !currentResult) return;
  tabMemory.save(scannedTab.id, { url: scannedTab.url, result: currentResult, a11y, lastScanned });
}

async function getActiveTab(): Promise<chrome.tabs.Tab | undefined> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

const TOAST_MS = 4000;
let toastTimer: ReturnType<typeof setTimeout> | undefined;

/** Short feedback for something the user just did (show on page, copy). Pinned to the bottom, so it is always visible. */
function showToast(message: string, isError = false): void {
  clearTimeout(toastTimer);
  toastEl.textContent = message;
  toastEl.classList.toggle('is-error', isError);
  toastEl.hidden = false;
  toastTimer = setTimeout(() => (toastEl.hidden = true), TOAST_MS);
}

/** One-off message under the header (errors, hints). Empty hides it. The scan state is the pill, see setScanState. */
function setStatus(message: string, isError = false): void {
  statusEl.textContent = message;
  statusEl.classList.toggle('is-error', isError);
  statusEl.hidden = message === '';
}

type ScanState = 'none' | 'scanning' | 'complete' | 'incomplete' | 'failed';
const SCAN_PILLS: Record<Exclude<ScanState, 'none'>, { text: string; tone: string }> = {
  scanning: { text: 'Scanning…', tone: 'run' },
  complete: { text: '✓ Scan complete', tone: 'ok' },
  incomplete: { text: '✕ Scan incomplete', tone: 'error' },
  failed: { text: '✕ Scan failed', tone: 'error' },
};
let lastScanned = '';

/** The pill to the right of "Last scanned": same look as the "Passed" rows. Text is page-independent. */
function setScanState(state: ScanState, title = ''): void {
  if (state === 'none') {
    scanPillEl.hidden = true;
  } else {
    const { text, tone } = SCAN_PILLS[state];
    scanPillEl.textContent = text;
    scanPillEl.dataset.tone = tone;
    scanPillEl.title = title;
    scanPillEl.hidden = false;
  }
  lastScannedEl.textContent = lastScanned ? `Last scanned: ${lastScanned}` : '';
  scanMetaEl.hidden = state === 'none' && !lastScanned;
}

function clearResults(): void {
  scanToken += 1; // invalidates an accessibility pass still running for the page being cleared
  currentResult = undefined;
  scannedTab = undefined;
  a11y = { status: 'idle', findings: [] };
  void removeHighlight();
  pageEl.hidden = true;
  a11yEl.hidden = true;
  contextEl.hidden = true;
  seoEl.hidden = true;
  seoGroupsEl.replaceChildren();
  categoriesEl.replaceChildren();
  a11yBadgeEl.replaceChildren();
  a11yBodyEl.replaceChildren();
  scanBtn.hidden = true;
  lastScanned = '';
  setScanState('none');
}

/** Shows the active tab's URL. Chrome only reveals it after the user clicked the toolbar icon on that tab. */
async function showTabUrl(): Promise<chrome.tabs.Tab | undefined> {
  const tab = await getActiveTab();
  urlEl.textContent = tab?.url ?? '';
  urlEl.title = tab?.url ?? '';
  return tab;
}

/**
 * The active tab changed, or its page did. When the user comes back to a tab (`restore`), its last results are drawn
 * again if they still describe the same page; after a navigation or reload they are gone and a new scan is needed.
 */
async function onTabChanged(restore: boolean): Promise<void> {
  clearResults();
  const tab = await showTabUrl();
  const url = tab?.url;
  const remembered = restore && tab?.id !== undefined && url ? tabMemory.recall(tab.id, url) : undefined;
  if (remembered && tab?.id !== undefined && url) {
    restoreSnapshot(tab.id, url, remembered);
  } else if (url && !isScannable(url)) {
    setStatus('This page type cannot be scanned. Open a regular http(s) web page.', true);
  } else {
    setStatus('Click the PageQualis icon in the toolbar to scan this page.');
  }
}

/** Draws a remembered tab again. Nothing is rescanned: the "Last scanned" time says how old the results are. */
function restoreSnapshot(tabId: number, url: string, snapshot: TabSnapshot): void {
  currentResult = snapshot.result;
  a11y = snapshot.a11y;
  lastScanned = snapshot.lastScanned;
  scannedTab = { id: tabId, url };
  setStatus('');
  render(snapshot.result, { keepOpenState: false });
  window.scrollTo({ top: 0, behavior: 'instant' });
  scanBtn.hidden = false;
  showScanStatus();
}

async function scan(): Promise<void> {
  if (scanning) return; // icon click can trigger both the on-load scan and a message
  scanning = true;
  const token = ++scanToken; // discards an accessibility pass still running for the previous scan
  a11y = { status: 'idle', findings: [] }; // never merge the previous scan's findings into this one
  let tabId: number | undefined;
  try {
    tabId = await runScan(token);
  } finally {
    scanning = false;
  }
  // Phase two: the page checks are on screen already, so the engine runs without holding them up.
  if (tabId !== undefined && currentResult && scanToken === token) await runA11yPass(token, tabId);
}

/** Runs the page checks and renders them. Returns the scanned tab when it produced a result. */
async function runScan(token: number): Promise<number | undefined> {
  const tab = await getActiveTab();
  if (tab?.id === undefined) {
    setStatus('No active tab found.', true);
    return undefined;
  }
  if (tab.url && !isScannable(tab.url)) {
    setStatus('This page type cannot be scanned. Open a regular http(s) web page.', true);
    return undefined;
  }
  let scannedTabId: number | undefined;

  scanBtn.disabled = true;
  setStatus('');
  setScanState('scanning');
  progressEl.hidden = false;
  try {
    // 1) Inject the scanner (defines globalThis.__pagequalis in the extension's isolated world).
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['scanner.js'] });
    // 2) Run it and receive the result. Nothing leaves the browser.
    const [injection] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => globalThis.__pagequalis?.scan(),
    });
    const result = injection?.result as ScanResult | undefined;
    if (!result) throw new Error('The scanner returned no result.');
    if (isStale(token)) {
      // The user switched tabs while this scan ran. Keep the result for that tab instead of drawing it on another one.
      const now = new Date().toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
      if (tab.url) tabMemory.save(tab.id, { url: tab.url, result, a11y: { status: 'idle', findings: [] }, lastScanned: now });
      return undefined;
    }
    currentResult = result;
    scannedTabId = tab.id;
    scannedTab = tab.url ? { id: tab.id, url: tab.url } : undefined;
    render(result, { keepOpenState: false });
    window.scrollTo({ top: 0, behavior: 'instant' }); // Rescan is at the bottom; show the new counts and findings
    lastScanned = new Date().toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
    showScanStatus(); // the pass has not started yet: shows "Scanning…" until it completes
    rememberTab();
  } catch (error) {
    clearResults();
    const message = error instanceof Error ? error.message : String(error);
    const needsGrant = /cannot access|permission|activeTab/i.test(message);
    setStatus(
      needsGrant
        ? 'PageQualis does not have access to this tab yet. Click the PageQualis icon in the toolbar on this page to scan it.'
        : `Scan failed: ${message}`,
      true,
    );
    if (!needsGrant) setScanState('failed');
  } finally {
    progressEl.hidden = true;
    scanBtn.disabled = false;
    scanBtn.hidden = pageEl.hidden;
    await showTabUrl().catch(() => undefined);
  }
  return scannedTabId;
}

/** True once this pass belongs to a scan the user has moved on from. */
const isStale = (token: number): boolean => scanToken !== token;

/**
 * Loads the engine into the page if it is not already there, runs it, and merges the findings.
 * The engine stays in the isolated world until the page navigates, so Rescan reuses it.
 */
async function runA11yPass(token: number, tabId: number): Promise<void> {
  a11y = { status: 'scanning', findings: [] };
  showScanStatus();
  renderAccessibility({ keepOpenState: false });
  try {
    const [probe] = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => ({ engine: typeof globalThis.axe !== 'undefined', runner: !!globalThis.__pagequalisA11y }),
    });
    const loaded = probe?.result ?? { engine: false, runner: false };
    const files = [...(loaded.engine ? [] : ['vendor/axe.min.js']), ...(loaded.runner ? [] : ['axe-runner.js'])];
    if (files.length > 0) await chrome.scripting.executeScript({ target: { tabId }, files });

    const [injection] = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => globalThis.__pagequalisA11y?.run(),
    });
    if (isStale(token)) return;
    const result = injection?.result as A11yResult | undefined;
    a11y = result ?? { status: 'failed', findings: [], error: 'The engine returned no result.' };
  } catch (error) {
    if (isStale(token)) return;
    a11y = {
      status: 'failed',
      findings: [],
      error: error instanceof Error ? error.message : String(error),
    };
  }
  if (isStale(token) || !currentResult) return;
  renderAccessibility({ keepOpenState: true }); // Page validation does not depend on it; scroll position is kept
  showScanStatus();
  rememberTab();
}

/** The scan pill covers both phases: "Scanning…" until the accessibility pass ends, then complete or incomplete. */
function showScanStatus(): void {
  const took = currentResult ? `Page checks took ${currentResult.durationMs} ms.` : '';
  progressEl.hidden = a11y.status !== 'scanning' && a11y.status !== 'idle';
  if (a11y.status === 'completed') setScanState('complete', took);
  else if (a11y.status === 'failed') setScanState('incomplete', `${took} The accessibility scan could not be completed.`.trim());
  else setScanState('scanning');
}

/**
 * Draws Page validation: PageQualis's own checks only, by category. The accessibility engine has its own section
 * (renderAccessibility), so the cards here never include it. Counts are recalculated, never incremented.
 */
function render(result: ScanResult, { keepOpenState }: { keepOpenState: boolean }): void {
  const openState = keepOpenState ? snapshotOpenState() : new Map<string, boolean>();
  const findings = result.findings.filter(isPageFinding);
  const counts = countBySeverity(findings);

  pageEl.hidden = false;
  for (const severity of SEVERITY_KEYS) {
    $(`count-${severity}`).textContent = String(counts[severity]);
    $<HTMLButtonElement>(`card-${severity}`).disabled = counts[severity] === 0; // nothing to open at 0
  }

  // Only scan limitations are shown here; the AEM-detection hint is intentionally not displayed.
  const iframes = result.context.crossOriginIframeCount;
  const notLoaded = result.findings.filter((f) => f.ruleId === 'images/not-loaded').length;
  const limits = [
    iframes > 0 ? `${iframes} cross-origin iframe(s) cannot be scanned.` : '',
    notLoaded > 0
      ? `${notLoaded} image(s) had not loaded. Scroll through the page so they load, then click Rescan to check again.`
      : '',
  ].filter(Boolean);
  contextEl.textContent = limits.join(' ');
  contextEl.hidden = limits.length === 0;

  const seoGroups = groupSeoRows(result.seo);
  seoGroupsEl.replaceChildren(...seoGroups.map(renderSeoGroup));
  if (!keepOpenState) seoEl.open = shouldOpenSeoSection(seoGroups);
  syncSeoToggle();
  seoEl.hidden = false;

  const notes = sectionNotes(result);
  const nodes: Node[] = groupPageFindings(findings).map((section) =>
    renderPageSection(section, openState, notes[section.id]),
  );
  for (const e of result.ruleErrors) {
    nodes.push(el('p', 'empty', `Rule ${e.ruleId} failed to run: ${e.message}`));
  }
  categoriesEl.replaceChildren(...nodes);
  renderAccessibility({ keepOpenState });
}

/**
 * One Page validation category. Clean is a plain "Passed" row, unless part of the check could not run (`notes`):
 * then it is a collapsible "Partly checked" row that explains why, because "Passed" would overclaim. With findings it
 * is a collapsible bar that starts open only when it holds an error, so the panel stays short.
 */
function renderPageSection(section: PageSection, openState: Map<string, boolean>, note?: SectionNote): HTMLElement {
  if (section.count === 0 && !note) {
    const row = el('div', 'category-row', '');
    row.append(el('span', 'bar-title', section.title), passedPill());
    return row;
  }
  const details = document.createElement('details');
  details.className = 'category';
  details.dataset.key = `category:${section.id}`;
  details.open = openState.get(details.dataset.key) ?? section.worstSeverity === 'error';

  const summary = document.createElement('summary');
  summary.className = 'bar category-bar';
  summary.append(el('span', 'bar-title', section.title));
  if (section.count === 0) {
    // Only an incomplete check is "partly checked"; hidden third-party statuses are a normal limit of any page.
    const partial = note?.partial ?? false;
    const pill = el('span', 'status-pill', partial ? 'ⓘ Partly checked' : '✓ Passed');
    pill.dataset.tone = partial ? 'note' : 'ok';
    summary.append(pill);
  } else {
    summary.append(countPill(section.count, 'findings', section.worstSeverity));
  }

  const lead = note?.partial ? 'No failures were found in what could be checked.' : 'No failed requests were found.';
  const noteLines = section.count === 0 ? [lead, ...(note?.lines ?? [])] : (note?.lines ?? []);
  details.append(summary, el('p', 'category-note', noteLines.join(' ')));
  if (note && note.items.length > 0) {
    const list = document.createElement('ul');
    list.className = 'category-hosts';
    list.setAttribute('aria-label', 'Hosts whose requests could not be checked');
    for (const item of note.items) list.append(el('li', '', item));
    details.append(list);
  }
  details.append(...section.groups.map((g) => renderFindingEntry(g, openState)));
  return details;
}

/** Text and a symbol, so the meaning does not depend on colour alone. */
function passedPill(text = '✓ Passed'): HTMLElement {
  const pill = el('span', 'status-pill', text);
  pill.dataset.tone = 'ok';
  return pill;
}

/** Which collapsibles the user has open, keyed so they can be restored after a re-draw. */
function snapshotOpenState(): Map<string, boolean> {
  const state = new Map<string, boolean>();
  for (const details of resultsEl.querySelectorAll<HTMLDetailsElement>('details[data-key]')) {
    state.set(details.dataset.key!, details.open);
  }
  return state;
}

/**
 * The accessibility card: its own state (running, failed, done) and findings in three tiers grouped by rule.
 * A pass that is running or failed is never drawn as "no issues".
 */
function renderAccessibility({ keepOpenState }: { keepOpenState: boolean }): void {
  if (a11y.status === 'idle') {
    a11yEl.hidden = true; // this scan's pass has not started yet; never show the previous scan's findings
    return;
  }
  const openState = keepOpenState ? snapshotOpenState() : new Map<string, boolean>();
  // The engine's findings plus PageQualis's own accessibility rules (see ACCESSIBILITY_RULE_IDS).
  const ownA11y = (currentResult?.findings ?? []).filter(isAccessibilityFinding);
  const tiers = groupAccessibility([...ownA11y, ...a11y.findings]);
  const body: Node[] = [];
  let open = true; // running and failed stay open so the message is seen

  a11yBadgeEl.replaceChildren();
  if (a11y.status === 'scanning') {
    a11yBadgeEl.append(Object.assign(el('span', 'status-pill', 'Running…'), { title: 'Accessibility checks are running' }));
    body.push(el('p', 'a11y-note', 'Running accessibility checks…'));
  } else if (a11y.status === 'failed') {
    const pill = el('span', 'status-pill', '✕ Not completed');
    pill.dataset.tone = 'error';
    a11yBadgeEl.append(pill);
    body.push(el('p', 'a11y-note is-error', `Accessibility scan could not be completed${a11y.error ? `: ${a11y.error}` : '.'}`));
    body.push(...tierDetail(tiers, openState)); // our own checks still ran, so they are still shown
  } else if (tiers.length === 0) {
    a11yBadgeEl.append(passedPill('✓ None detected'));
    body.push(
      el('p', 'a11y-note', 'No violations detected by the automated checks. This is not an accessibility certification.'),
    );
    open = false;
  } else {
    a11yBadgeEl.append(headingPill(tiers));
    body.push(...tierDetail(tiers, openState));
    open = tiers.some((t) => t.severity === 'error');
  }

  a11yBodyEl.replaceChildren(...body);
  a11yEl.dataset.key = 'accessibility';
  a11yEl.open = openState.get('accessibility') ?? open;
  a11yEl.hidden = false;
}

/** Strip, note and tiers: everything below the status line. Empty when there is nothing to show. */
function tierDetail(tiers: A11yTier[], openState: Map<string, boolean>): Node[] {
  if (tiers.length === 0) return [];
  const nodes: Node[] = [renderStrip(tiers), el('p', 'a11y-note', 'Automated analysis only. Manual review is recommended.')];
  for (const tier of tiers) nodes.push(renderTier(tier, openState));
  nodes.push(el('p', 'a11y-note', 'Heading structure and page language are reported under Page validation.'));
  return nodes;
}

/** "7 violations" (confirmed rules only), or "5 to review" when that is all there is. Colour follows the worst tier. */
function headingPill(tiers: A11yTier[]): HTMLElement {
  const violations = violationCount(tiers);
  if (violations > 0) {
    const worst: Severity = tiers.some((t) => t.severity === 'error') ? 'error' : 'warning';
    return unitPill(violations, violations === 1 ? 'violation' : 'violations', worst);
  }
  return unitPill(reviewCount(tiers), 'to review', 'review');
}

/** Three buttons, one per tier, like the Page validation cards: rules per tier. Each opens and shows its tier. */
function renderStrip(tiers: A11yTier[]): HTMLElement {
  const strip = el('div', 'a11y-strip', '');
  for (const severity of SEVERITY_KEYS) {
    const rules = tiers.find((t) => t.severity === severity)?.groups.length ?? 0;
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'a11y-cell';
    cell.dataset.severity = severity;
    cell.disabled = rules === 0; // nothing to open at 0
    const count = el('span', 'count', String(rules));
    count.append(el('span', 'unit', rules === 1 ? ' rule' : ' rules'));
    cell.append(count, el('span', 'cell-label', TIER_LABELS[severity]));
    cell.addEventListener('click', () => revealTier(severity));
    strip.append(cell);
  }
  return strip;
}

/** Opens the card and the tier (its rule rows stay as they are) and scrolls to it. */
function revealTier(severity: Severity): void {
  const tier = [...a11yBodyEl.querySelectorAll<HTMLDetailsElement>('details.tier')].find(
    (d) => d.dataset.key === `a11y-tier:${severity}`,
  );
  if (!tier) return;
  a11yEl.open = true;
  tier.open = true;
  tier.scrollIntoView({ block: 'start', behavior: 'smooth' });
}

/** One tier. Critical / Serious starts open; the others collapsed to keep the card short. */
function renderTier(tier: A11yTier, openState: Map<string, boolean>): HTMLElement {
  const details = document.createElement('details');
  details.className = 'tier';
  details.dataset.key = `a11y-tier:${tier.severity}`;
  details.open = openState.get(details.dataset.key) ?? tier.severity === 'error';

  const summary = document.createElement('summary');
  summary.className = 'bar tier-bar';
  summary.append(el('span', 'bar-title', tier.label), unitPill(tier.groups.length, tier.groups.length === 1 ? 'rule' : 'rules', tier.severity));

  details.append(summary, ...tier.groups.map((g) => renderFindingEntry(g, openState, false)));
  return details;
}

/** Pill whose unit is visible ("4 rules"), so a bare number is never left to be interpreted. */
function unitPill(count: number, unit: string, severity: Severity): HTMLElement {
  const pill = el('span', 'count-pill unit-pill', `${count} ${unit}`);
  pill.dataset.severity = severity;
  return pill;
}

/** Number in a pill, with hidden text so the meaning does not depend on colour. Severity colours it; none is neutral. */
function countPill(count: number, hiddenText: string, severity?: Severity): HTMLElement {
  const pill = el('span', 'count-pill', String(count));
  pill.append(el('span', 'sr-only', ` ${hiddenText}`));
  if (severity) pill.dataset.severity = severity;
  return pill;
}

/**
 * One rule's findings as a single collapsed line (badge, title, count when several).
 * Expanding shows what was found, then the generic fix and the rule ID.
 */
function renderFindingEntry(group: FindingGroup, openState: Map<string, boolean>, showBadge = true): HTMLElement {
  const details = document.createElement('details');
  details.className = 'finding';
  details.dataset.severity = group.severity;
  details.dataset.key = `rule:${group.severity}:${group.ruleId}`;
  details.open = openState.get(details.dataset.key) ?? false;

  const summary = document.createElement('summary');
  summary.className = 'bar finding-bar';
  // Accessibility tiers already say the severity, so their rows skip the badge.
  if (showBadge) summary.append(el('span', 'badge', SEVERITY_LABELS[group.severity]));
  summary.append(el('span', 'bar-title', group.title));
  if (group.findings.length > 1) summary.append(countPill(group.findings.length, 'found'));

  const body = document.createElement('div');
  body.className = 'finding-body';
  if (group.findings.length === 1) {
    const p = document.createElement('p');
    p.append(findingText(group.findings[0]!));
    body.append(p);
  } else {
    const list = document.createElement('ul');
    list.className = 'group-items';
    for (const f of group.findings) {
      const li = document.createElement('li');
      li.append(findingText(f));
      list.append(li);
    }
    body.append(list);
  }
  const fix = el('p', 'fix', '');
  fix.append(el('strong', '', 'Recommendation: '), document.createTextNode(group.recommendation));
  body.append(fix);
  const reference = referenceLine(group.findings[0]!);
  if (reference) body.append(reference);
  body.append(ruleLine(group.findings[0]!));

  details.append(summary, body);
  return details;
}

/**
 * The finding's message. When it points at a page element, the line is a button that shows it on the page, with a
 * separate button beside it that copies the element's selector.
 */
function findingText(f: Finding): HTMLElement | Text {
  const selector = f.selector;
  if (!selector) {
    // Engine findings always concern an element. With no selector it sits where we cannot reach it: say so.
    if (f.category !== 'accessibility') return document.createTextNode(f.message);
    const wrap = el('span', '', f.message);
    wrap.append(el('span', 'locate-hint', ' Cannot be shown on the page (inside a frame or a closed shadow root).'));
    return wrap;
  }
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'locate';
  button.append(el('span', 'locate-text', f.message));
  button.addEventListener('click', () => void showOnPage(selector));
  const row = document.createElement('div');
  row.className = 'locate-row';
  row.append(button, createCopyButton(selector, { onFail: () => showToast('Could not copy the selector to the clipboard.', true) }));
  return row;
}

async function showOnPage(selector: string): Promise<void> {
  const tab = await getActiveTab();
  if (tab?.id === undefined) return;
  try {
    const [injection] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: highlightElement,
      args: [selector, HIGHLIGHT_AUTO_CLEAR_MS],
    });
    const outcome = injection?.result;
    if (outcome === 'ok') {
      highlightedTabId = tab.id; // the outline itself is the feedback: no message for the common case
    } else {
      showToast(HIGHLIGHT_MESSAGES[outcome ?? 'not-found'], true);
    }
  } catch {
    showToast('Cannot reach the page. Click the PageQualis icon on that tab and rescan.', true);
  }
}

/** Best effort: the tab may have navigated or closed, in which case there is nothing to remove. */
async function removeHighlight(): Promise<void> {
  const tabId = highlightedTabId;
  highlightedTabId = undefined;
  if (tabId === undefined) return;
  try {
    await chrome.scripting.executeScript({ target: { tabId }, func: clearHighlight });
  } catch {
    /* ignore */
  }
}

/** One SEO section. Open when something is missing so problems are never hidden; collapsed when complete. */
function renderSeoGroup(group: SeoGroup): HTMLElement {
  const details = document.createElement('details');
  details.className = 'seo-group';
  details.open = group.hasMissing;

  const summary = document.createElement('summary');
  summary.className = 'bar seo-group-bar'; // the chevron is drawn in CSS from the open state
  summary.append(el('span', 'bar-title', group.title));

  const headRow = document.createElement('tr');
  for (const text of ['Item', 'Current value']) {
    const th = el('th', '', text);
    th.setAttribute('scope', 'col');
    headRow.append(th);
  }
  const thead = document.createElement('thead');
  thead.className = 'sr-only'; // the visible column headings are shown once, above the groups
  thead.append(headRow);
  const tbody = document.createElement('tbody');
  tbody.append(...group.rows.map(renderSeoRow));
  const table = document.createElement('table');
  table.className = 'seo-table';
  const colgroup = document.createElement('colgroup');
  colgroup.append(document.createElement('col'), document.createElement('col')); // widths come from CSS
  table.append(colgroup, thead, tbody);

  details.append(summary, table);
  return details;
}

function renderSeoRow(row: SeoRow): HTMLElement {
  const tr = document.createElement('tr');
  const th = el('th', '', row.label);
  th.setAttribute('scope', 'row');
  const unset = row.value === null && row.notSetText !== undefined; // normal, not a defect: plain text, not "Missing"
  const td = el('td', row.value === null && !unset ? 'is-missing' : unset ? 'is-unset' : '', row.value ?? row.notSetText ?? 'Missing');
  // Missing items take the colour of the severity of the rule that reports them (none: neutral).
  if (row.value === null && row.missingSeverity) td.dataset.severity = row.missingSeverity;
  tr.append(th, td);
  return tr;
}

/**
 * WCAG criterion and the engine's explanation, when the finding carries them. The link is only rendered for an
 * https URL; it comes from the bundled engine's own metadata, never from the page.
 */
function referenceLine(f: Finding): HTMLElement | undefined {
  if (!f.wcag && !f.helpUrl) return undefined;
  const line = el('p', 'reference', f.wcag ?? '');
  if (f.helpUrl?.startsWith('https://')) {
    const link = el('a', '', 'Why this matters');
    link.setAttribute('href', f.helpUrl);
    link.setAttribute('target', '_blank');
    link.setAttribute('rel', 'noopener noreferrer');
    // The arrow shows it leaves the panel; the hidden text says the same to a screen reader.
    link.append(externalLinkIcon(), el('span', 'sr-only', ' (opens in a new tab)'));
    if (f.wcag) line.append(document.createTextNode(' · '));
    line.append(link);
  }
  return line;
}

/** Category and rule ID, so the category is still visible now that sections are by severity. */
function ruleLine(f: Finding): HTMLElement {
  return el('p', 'rule', `${CATEGORY_LABELS[f.category]} · ${f.ruleId}`);
}

/** Builds an element using textContent only. Page-derived strings are never parsed as HTML. */
function el(tag: string, className: string, text: string): HTMLElement {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.textContent = text;
  return node;
}

scanBtn.addEventListener('click', () => void scan());

/** "+" (expand all) until every SEO group is open, then "−" (collapse all). The name is in the label, not the glyph. */
function syncSeoToggle(): void {
  const groups = [...seoGroupsEl.querySelectorAll<HTMLDetailsElement>('details')];
  const allOpen = groups.length > 0 && groups.every((g) => g.open);
  seoToggleEl.replaceChildren(plusMinusIcon(!allOpen));
  seoToggleEl.setAttribute('aria-label', allOpen ? 'Collapse all SEO groups' : 'Expand all SEO groups');
  seoToggleEl.title = allOpen ? 'Collapse all' : 'Expand all';
}
seoToggleEl.addEventListener('click', (event) => {
  // The button sits inside the <summary>: without this the click would also collapse the whole section.
  event.preventDefault();
  event.stopPropagation();
  const groups = [...seoGroupsEl.querySelectorAll<HTMLDetailsElement>('details')];
  const open = !groups.every((g) => g.open);
  for (const g of groups) g.open = open;
  if (open) seoEl.open = true;
  syncSeoToggle();
});
// "toggle" does not bubble, so listen while it travels down. Keeps the label right when a group is opened by hand.
seoGroupsEl.addEventListener('toggle', syncSeoToggle, true);
// Scroll targets must stop below the sticky header, whose height changes with its content.
new ResizeObserver(() => document.documentElement.style.setProperty('--head-h', `${headEl.offsetHeight}px`)).observe(headEl);
for (const severity of SEVERITY_KEYS) {
  $(`card-${severity}`).addEventListener('click', () => {
    // 'start', not 'nearest': a tall expanded row that is partly visible already would not scroll at all.
    openFindingsOfSeverity(categoriesEl, severity)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  });
}
chrome.runtime.onMessage.addListener((message: { type?: string; windowId?: number }) => {
  if (message?.type !== SCAN_REQUESTED) return;
  // The message reaches every window's panel; only the one in the clicked window scans.
  void windowKnown.then(() => {
    if (!isOtherWindow(message.windowId)) void scan();
  });
});
chrome.tabs.onActivated.addListener((info) => {
  if (!isOtherWindow(info.windowId)) void onTabChanged(true);
});
chrome.tabs.onUpdated.addListener((tabId, change, tab) => {
  if (change.status !== 'loading' && !change.url) return;
  tabMemory.forget(tabId); // a navigation or reload: the remembered results describe a page that is gone
  if (tab.active && !isOtherWindow(tab.windowId)) void onTabChanged(false);
});
chrome.tabs.onRemoved.addListener((tabId) => tabMemory.forget(tabId));
chrome.tabs.onReplaced.addListener((_added, removed) => tabMemory.forget(removed));
// Opened by a toolbar click: scan immediately. If access was not granted, scan() explains what to do.
void scan();

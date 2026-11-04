// Injected into the page on demand when the user clicks a finding. These two functions are serialized by
// chrome.scripting.executeScript, so each must be fully self-contained: no imports, no outer variables.
// The only page change is one temporary overlay <div>; the highlighted element itself is never modified.

export type HighlightOutcome = 'ok' | 'invalid-selector' | 'not-found' | 'not-visible';

/** Scrolls the element into view and draws an outline around it. Replaces any earlier highlight. */
export function highlightElement(selector: string, autoClearMs: number): HighlightOutcome {
  const id = 'pagequalis-highlight';
  document.getElementById(id)?.remove();

  // A finding inside an open shadow root is a chain of selectors, one per root. Keep this literal equal to
  // SHADOW_SEPARATOR in src/shared/selector.ts (this function is serialized, so it cannot import it).
  const parts = selector.split(' >>> ');
  let target: Element | null = null;
  try {
    let scope: ParentNode | null = document;
    for (const part of parts) {
      target = scope ? scope.querySelector(part) : null;
      if (!target) return 'not-found';
      scope = target.shadowRoot; // null for a closed root, so a deeper part cannot be reached
    }
  } catch {
    return 'invalid-selector';
  }
  if (!target) return 'not-found';

  target.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
  const rect = target.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return 'not-visible';

  const overlay = document.createElement('div');
  overlay.id = id;
  overlay.setAttribute('aria-hidden', 'true');
  const pad = 4;
  overlay.style.cssText = [
    'position:absolute',
    `left:${rect.left + window.scrollX - pad}px`,
    `top:${rect.top + window.scrollY - pad}px`,
    `width:${rect.width + pad * 2}px`,
    `height:${rect.height + pad * 2}px`,
    'box-sizing:border-box',
    'border:3px solid #d0021b',
    'box-shadow:0 0 0 2px #fff', // thin white ring keeps the border visible on dark pages
    'border-radius:4px',
    'pointer-events:none',
    'z-index:2147483647',
  ].join(';');
  document.documentElement.append(overlay);
  // The outline stays for a preset time, and goes as soon as the user clicks on the page. It also must not stay
  // behind if the panel is closed first. The listener only watches: it never stops or changes the click.
  const hide = () => {
    overlay.remove();
    document.removeEventListener('pointerdown', hide, true);
  };
  document.addEventListener('pointerdown', hide, { capture: true, passive: true });
  window.setTimeout(hide, autoClearMs);
  return 'ok';
}

/** Removes the highlight, if any. */
export function clearHighlight(): void {
  document.getElementById('pagequalis-highlight')?.remove();
}

export const HIGHLIGHT_MESSAGES: Record<Exclude<HighlightOutcome, 'ok'>, string> = {
  'invalid-selector': 'Cannot locate this item on the page.',
  'not-found': 'Element not found. The page may have changed; rescan.',
  'not-visible': 'This element is hidden on the page, so it cannot be highlighted.',
};

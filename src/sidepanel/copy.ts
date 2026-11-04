import { copyTextFor, isShadowSelector } from '../shared/selector';
import { icon } from './icons';

type ClipboardLike = Pick<Clipboard, 'writeText'>;

/** Writes text to the clipboard. False when there is no clipboard or the browser refuses (no user gesture, no focus). */
export async function copyText(
  text: string,
  clipboard: ClipboardLike | undefined = globalThis.navigator?.clipboard,
): Promise<boolean> {
  if (!clipboard) return false;
  try {
    await clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

const COPIED_RESET_MS = 1500;
const copyIcon = () =>
  icon([
    ['rect', { x: '9', y: '9', width: '13', height: '13', rx: '2' }],
    ['path', { d: 'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1' }],
  ]);
const checkIcon = () => icon([['polyline', { points: '20 6 9 17 4 12' }]]);

/**
 * An icon button that copies one affected element's selector. The selector goes to the clipboard only when the user
 * clicks; it is also in the tooltip so the user can see what will be copied. It is never inserted as markup.
 * The button is 24x24 CSS px, the minimum target size.
 */
export function createCopyButton(
  selector: string,
  { clipboard, onFail, resetMs = COPIED_RESET_MS }: { clipboard?: ClipboardLike; onFail?: () => void; resetMs?: number } = {},
): HTMLButtonElement {
  const shadow = isShadowSelector(selector);
  const text = copyTextFor(selector);
  const idleLabel = shadow
    ? 'Copy a console expression that finds this element inside its shadow root'
    : 'Copy CSS selector for this element';
  const show = (copied: boolean) => {
    button.replaceChildren(copied ? checkIcon() : copyIcon());
    button.dataset.copied = String(copied);
    button.setAttribute('aria-label', copied ? 'Selector copied' : idleLabel);
    button.title = copied ? 'Selector copied' : shadow ? `Copy console expression (shadow DOM): ${text}` : `Copy selector: ${selector}`;
  };

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'copy-selector';
  show(false);
  button.addEventListener('click', () => {
    void copyText(text, clipboard ?? globalThis.navigator?.clipboard).then((ok) => {
      if (!ok) return onFail?.();
      show(true);
      setTimeout(() => show(false), resetMs);
    });
  });
  return button;
}

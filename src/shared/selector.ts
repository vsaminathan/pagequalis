/**
 * An element inside an open shadow root cannot be reached with one CSS selector, so a finding keeps the chain
 * instead: one selector per root, joined with this separator ("#host >>> inner-host >>> input").
 * src/content/highlight.ts is injected into the page and must be self-contained, so it repeats this literal;
 * tests/core/locate.test.ts asserts the two stay equal.
 */
export const SHADOW_SEPARATOR = ' >>> ';

export const isShadowSelector = (selector: string): boolean => selector.includes(SHADOW_SEPARATOR);

/**
 * The text to put on the clipboard. A plain selector is copied as is. A shadow chain is not valid CSS, so it is copied
 * as a browser-console expression that finds the element, which is what someone debugging it can actually paste.
 */
export function copyTextFor(selector: string): string {
  if (!isShadowSelector(selector)) return selector;
  const [first, ...rest] = selector.split(SHADOW_SEPARATOR);
  return [`document.querySelector(${JSON.stringify(first)})`, ...rest.map((part) => `.shadowRoot.querySelector(${JSON.stringify(part)})`)].join('');
}

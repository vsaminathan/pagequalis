/** Small read-only DOM helpers shared by rules. Nothing here mutates the page. */

/** Best-effort CSS selector for an element, for the optional Finding.selector field. */
export function cssPath(el: Element): string {
  const parts: string[] = [];
  let node: Element | null = el;
  while (node && node.nodeType === 1 && node.tagName.toLowerCase() !== 'html') {
    const current: Element = node;
    const tag = current.tagName.toLowerCase();
    if (current.id && /^[A-Za-z][\w-]*$/.test(current.id)) {
      parts.unshift(`${tag}#${current.id}`);
      break;
    }
    const parent: Element | null = current.parentElement;
    if (!parent) {
      parts.unshift(tag);
      break;
    }
    const sameTag = Array.from(parent.children).filter((c) => c.tagName === current.tagName);
    parts.unshift(sameTag.length > 1 ? `${tag}:nth-of-type(${sameTag.indexOf(current) + 1})` : tag);
    node = parent;
  }
  return parts.join(' > ');
}

/** True if the element or an ancestor is not rendered (hidden attribute, display:none) or the element is invisible. */
export function isHiddenElement(el: Element): boolean {
  const view = el.ownerDocument.defaultView;
  for (let node: Element | null = el; node; node = node.parentElement) {
    if (node.hasAttribute('hidden')) return true;
    const style = view?.getComputedStyle(node) ?? (node as HTMLElement).style;
    if (style.display === 'none') return true;
    if (node === el && style.visibility === 'hidden') return true;
  }
  return false;
}

/** Content of the first <meta property="..."> (e.g. Open Graph) matching `property`, case-insensitively. */
export function metaPropertyContent(doc: Document, property: string): string | null {
  const meta = Array.from(doc.querySelectorAll('meta[property]')).find(
    (m) => (m.getAttribute('property') ?? '').trim().toLowerCase() === property,
  );
  return meta?.getAttribute('content') ?? null;
}

/** 1st, 2nd, 3rd, 4th ... 11th, 12th, 13th ... 21st. */
export function ordinal(n: number): string {
  const suffixes = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${suffixes[(v - 20) % 10] ?? suffixes[v] ?? suffixes[0]}`;
}

/** Truncates long attribute values (URLs) for use in finding messages. */
export function shorten(value: string, max = 80): string {
  return value.length > max ? `${value.slice(0, max - 3)}...` : value;
}

/** True if the element has a non-empty aria-label, or an aria-labelledby that points at text. */
export function hasAriaName(el: Element): boolean {
  if ((el.getAttribute('aria-label') ?? '').trim()) return true;
  const ids = (el.getAttribute('aria-labelledby') ?? '').split(/\s+/).filter(Boolean);
  return ids.some((id) => (el.ownerDocument.getElementById(id)?.textContent ?? '').trim().length > 0);
}

/**
 * True if the element exposes any text a user could read: its own text, an aria name,
 * or a descendant image with non-empty alt text.
 */
export function hasAccessibleText(el: Element): boolean {
  if ((el.textContent ?? '').trim()) return true;
  if (hasAriaName(el)) return true;
  return Array.from(el.querySelectorAll('img[alt], [role="img"]')).some(
    (c) => (c.getAttribute('alt') ?? '').trim() !== '' || hasAriaName(c),
  );
}

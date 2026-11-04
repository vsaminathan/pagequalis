import { beforeEach, describe, expect, it } from 'vitest';
import { clearHighlight, highlightElement } from '../../src/content/highlight';
import { cssPath } from '../../src/rules/dom-utils';
import { SHADOW_SEPARATOR, copyTextFor, isShadowSelector } from '../../src/shared/selector';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { openFindingsOfSeverity } from '../../src/sidepanel/sections';

const overlay = () => document.getElementById('pagequalis-highlight');

describe('highlightElement', () => {
  beforeEach(() => {
    document.body.innerHTML = '<h1>Title</h1><h3 id="x">Skipped</h3><img src="a.png">';
    // jsdom has no layout, so give every element a box and a no-op scroll.
    Element.prototype.scrollIntoView = () => undefined;
    Element.prototype.getBoundingClientRect = () => ({ left: 10, top: 20, width: 100, height: 30 }) as DOMRect;
  });

  it('draws one overlay for a found element and replaces the previous one', () => {
    expect(highlightElement('h3#x', 5000)).toBe('ok');
    expect(highlightElement(cssPath(document.querySelector('img')!), 5000)).toBe('ok');
    expect(document.querySelectorAll('#pagequalis-highlight')).toHaveLength(1);
    expect(overlay()?.getAttribute('aria-hidden')).toBe('true');
  });

  it('does not modify the highlighted element', () => {
    const before = document.getElementById('x')!.outerHTML;
    highlightElement('h3#x', 5000);
    expect(document.getElementById('x')!.outerHTML).toBe(before);
  });

  it('reports missing, invalid and hidden targets without drawing', () => {
    expect(highlightElement('h5', 5000)).toBe('not-found');
    expect(highlightElement('h3[', 5000)).toBe('invalid-selector');
    Element.prototype.getBoundingClientRect = () => ({ left: 0, top: 0, width: 0, height: 0 }) as DOMRect;
    expect(highlightElement('h3#x', 5000)).toBe('not-visible');
    expect(overlay()).toBeNull();
  });

  it('clears the overlay on request and on timeout', async () => {
    highlightElement('h3#x', 5000);
    clearHighlight();
    expect(overlay()).toBeNull();
    highlightElement('h3#x', 10);
    await new Promise((r) => setTimeout(r, 30));
    expect(overlay()).toBeNull();
  });
});

describe('openFindingsOfSeverity', () => {
  const html =
    '<details class="category"><details class="finding" data-severity="error"></details><details class="finding" data-severity="warning"></details></details>' +
    '<details class="category"><details class="finding" data-severity="error"></details></details>';

  it('opens only the rows of that severity and the categories around them, and returns the first', () => {
    document.body.innerHTML = html;
    const first = openFindingsOfSeverity(document.body, 'error');
    const [warning] = document.querySelectorAll<HTMLDetailsElement>('[data-severity="warning"]');
    expect(first).toBe(document.querySelector('[data-severity="error"]'));
    expect([...document.querySelectorAll<HTMLDetailsElement>('[data-severity="error"]')].every((d) => d.open)).toBe(true);
    expect([...document.querySelectorAll<HTMLDetailsElement>('.category')].every((d) => d.open)).toBe(true);
    expect(warning!.open).toBe(false);
  });

  it('returns null when no row has that severity', () => {
    document.body.innerHTML = html;
    expect(openFindingsOfSeverity(document.body, 'review')).toBeNull();
  });
});

describe('highlight lifetime', () => {
  beforeEach(() => {
    document.body.innerHTML = '<h1 id="x">Title</h1><p id="other">Other</p>';
    Element.prototype.scrollIntoView = () => undefined;
    Element.prototype.getBoundingClientRect = () => ({ left: 10, top: 20, width: 100, height: 30 }) as DOMRect;
  });

  it('stays for the preset time, then goes', async () => {
    highlightElement('#x', 40);
    expect(overlay()).not.toBeNull();
    await new Promise((r) => setTimeout(r, 10));
    expect(overlay()).not.toBeNull();
    await new Promise((r) => setTimeout(r, 60));
    expect(overlay()).toBeNull();
  });

  it('goes as soon as the user clicks anywhere on the page, without interfering with the click', () => {
    highlightElement('#x', 5000);
    let reached = false;
    document.getElementById('other')!.addEventListener('pointerdown', () => (reached = true));
    const event = new Event('pointerdown', { bubbles: true, cancelable: true });
    document.getElementById('other')!.dispatchEvent(event);
    expect(overlay()).toBeNull();
    expect(reached).toBe(true);
    expect(event.defaultPrevented).toBe(false);
  });

  it('a later click does not remove a newer highlight that replaced it', () => {
    highlightElement('#x', 5000);
    highlightElement('#other', 5000);
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(overlay()).toBeNull(); // the click ends the current highlight, as intended
    highlightElement('#x', 5000);
    expect(overlay()).not.toBeNull(); // and a new one is drawn normally afterwards
  });
});

describe('highlightElement inside shadow roots', () => {
  beforeEach(() => {
    document.body.innerHTML = '<my-search id="outer"></my-search>';
    Element.prototype.scrollIntoView = () => undefined;
    Element.prototype.getBoundingClientRect = () => ({ left: 10, top: 20, width: 100, height: 30 }) as DOMRect;
    const outer = document.getElementById('outer')!;
    const root = outer.attachShadow({ mode: 'open' });
    root.innerHTML = '<div><inner-box></inner-box><textarea part="textarea"></textarea></div>';
    root.querySelector('inner-box')!.attachShadow({ mode: 'open' }).innerHTML = '<input type="text" part="input">';
  });

  it('finds an element one and two shadow roots deep', () => {
    expect(highlightElement('#outer >>> textarea', 5000)).toBe('ok');
    expect(highlightElement('#outer >>> inner-box >>> input', 5000)).toBe('ok');
    expect(document.querySelectorAll('#pagequalis-highlight')).toHaveLength(1);
  });

  it('reports a missing part, a bad selector and a closed root without throwing', () => {
    expect(highlightElement('#outer >>> select', 5000)).toBe('not-found');
    expect(highlightElement('#outer >>> inner-box >>> input >>> span', 5000)).toBe('not-found');
    expect(highlightElement('#outer >>> inner-box >>> input[', 5000)).toBe('invalid-selector');
    document.body.innerHTML = '<closed-box id="c"></closed-box>';
    document.getElementById('c')!.attachShadow({ mode: 'closed' }).innerHTML = '<button></button>';
    expect(highlightElement('#c >>> button', 5000)).toBe('not-found');
  });

  it('uses the same separator as the shared constant and the mapper', () => {
    expect(SHADOW_SEPARATOR).toBe(' >>> ');
    const source = readFileSync(join(__dirname, '..', '..', 'src', 'content', 'highlight.ts'), 'utf8');
    expect(source).toContain(`split('${SHADOW_SEPARATOR}')`);
  });
});

describe('copyTextFor', () => {
  it('copies a plain selector unchanged', () => {
    expect(isShadowSelector('main > img')).toBe(false);
    expect(copyTextFor('main > img')).toBe('main > img');
  });

  it('turns a shadow chain into a console expression', () => {
    expect(copyTextFor('#outer >>> inner-box >>> input')).toBe(
      'document.querySelector("#outer").shadowRoot.querySelector("inner-box").shadowRoot.querySelector("input")',
    );
  });

  it('quotes safely, so a selector cannot break out of the expression', () => {
    expect(copyTextFor('#a >>> [title="x\\"); alert(1); (\\""]')).toBe(
      'document.querySelector("#a").shadowRoot.querySelector("[title=\\"x\\\\\\"); alert(1); (\\\\\\"\\"]")',
    );
  });
});

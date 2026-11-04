import { describe, expect, it, vi } from 'vitest';
import { copyText, createCopyButton } from '../../src/sidepanel/copy';

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('copyText', () => {
  it('writes the text and reports success', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    expect(await copyText('h1 > a', { writeText })).toBe(true);
    expect(writeText).toHaveBeenCalledWith('h1 > a');
  });

  it('reports failure when the browser refuses, or when there is no clipboard', async () => {
    expect(await copyText('x', { writeText: vi.fn().mockRejectedValue(new Error('denied')) })).toBe(false);
    expect(await copyText('x', undefined)).toBe(false);
  });
});

describe('createCopyButton', () => {
  const selector = 'main > img:nth-of-type(2)';

  it('is an icon-only button with an accessible name and the selector in its tooltip', () => {
    const button = createCopyButton(selector);
    expect(button.textContent).toBe('');
    expect(button.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(button.getAttribute('aria-label')).toBe('Copy CSS selector for this element');
    expect(button.title).toBe(`Copy selector: ${selector}`);
    expect(button.dataset.copied).toBe('false');
  });

  it('copies the selector on click, shows a check briefly, then restores the copy icon', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const button = createCopyButton(selector, { clipboard: { writeText }, resetMs: 5 });
    const copyIconHtml = button.innerHTML;
    button.click();
    await flush();
    expect(writeText).toHaveBeenCalledWith(selector);
    expect(button.dataset.copied).toBe('true');
    expect(button.querySelector('polyline')).not.toBeNull();
    expect(button.getAttribute('aria-label')).toBe('Selector copied');
    await new Promise((r) => setTimeout(r, 20));
    expect(button.dataset.copied).toBe('false');
    expect(button.innerHTML).toBe(copyIconHtml);
  });

  it('calls onFail and keeps the copy icon when copying is refused', async () => {
    const onFail = vi.fn();
    const button = createCopyButton(selector, {
      clipboard: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
      onFail,
    });
    button.click();
    await flush();
    expect(onFail).toHaveBeenCalledOnce();
    expect(button.dataset.copied).toBe('false');
  });

  it('copies a console expression for a shadow-root chain, and says so', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const button = createCopyButton('#outer >>> input', { clipboard: { writeText } });
    expect(button.getAttribute('aria-label')).toContain('shadow root');
    button.click();
    await flush();
    expect(writeText).toHaveBeenCalledWith('document.querySelector("#outer").shadowRoot.querySelector("input")');
  });

  it('treats a hostile selector as text only', () => {
    const button = createCopyButton('"><img src=x onerror=alert(1)>');
    expect(button.querySelector('img')).toBeNull();
    expect(button.title).toContain('<img');
  });
});

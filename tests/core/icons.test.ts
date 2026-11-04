import { describe, expect, it } from 'vitest';
import { externalLinkIcon, plusMinusIcon } from '../../src/sidepanel/icons';

describe('icons', () => {
  it('draws decorative SVGs that no screen reader announces', () => {
    for (const svg of [externalLinkIcon(), plusMinusIcon(true), plusMinusIcon(false)]) {
      expect(svg.getAttribute('aria-hidden')).toBe('true');
      expect(svg.getAttribute('focusable')).toBe('false');
      expect(svg.namespaceURI).toBe('http://www.w3.org/2000/svg');
    }
  });

  it('the external link icon is a box with an arrow', () => {
    const svg = externalLinkIcon();
    expect([...svg.children].map((c) => c.tagName)).toEqual(['path', 'polyline', 'line']);
    expect(svg.getAttribute('width')).toBe('12');
  });

  it('plus has two strokes in one path and minus has one', () => {
    expect(plusMinusIcon(true).querySelector('path')?.getAttribute('d')).toContain('M12 5v14');
    expect(plusMinusIcon(false).querySelector('path')?.getAttribute('d')).not.toContain('v14');
  });
});

const SVG_NS = 'http://www.w3.org/2000/svg';

/** One shape of an icon: an SVG tag and its attributes. */
export type IconShape = [tag: string, attributes: Record<string, string>];

/**
 * Small stroke icon built with DOM calls (no markup parsing). Decorative: the button around it carries the
 * accessible name. Drawn on a 24x24 grid so glyphs sit exactly centred, which text characters do not.
 */
export function icon(shapes: IconShape[], size = 14, strokeWidth = 2): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  for (const [name, value] of Object.entries({
    viewBox: '0 0 24 24',
    width: String(size),
    height: String(size),
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': String(strokeWidth),
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
    focusable: 'false',
  })) {
    svg.setAttribute(name, value);
  }
  for (const [tag, attrs] of shapes) {
    const shape = document.createElementNS(SVG_NS, tag);
    for (const [name, value] of Object.entries(attrs)) shape.setAttribute(name, value);
    svg.append(shape);
  }
  return svg;
}

/** "+" when `plus`, otherwise "−". */
export const plusMinusIcon = (plus: boolean): SVGSVGElement =>
  icon(plus ? [['path', { d: 'M5 12h14M12 5v14' }]] : [['path', { d: 'M5 12h14' }]], 14, 3);

/** The usual "opens in a new window" arrow: a box with an arrow leaving its top right corner. */
export const externalLinkIcon = (): SVGSVGElement =>
  icon(
    [
      ['path', { d: 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6' }],
      ['polyline', { points: '15 3 21 3 21 9' }],
      ['line', { x1: '10', y1: '14', x2: '21', y2: '3' }],
    ],
    12,
  );

/** A reel on paper: two cheeks in whatever they are done over in, and copper between them. */
import { createSvg } from '../dom.js';

let made = 0;
export function printReel({ id, ink: [light, middle, dark] }) {
  const svg = createSvg('svg', { viewBox: '-20 -13 40 26', class: 'ov-reel-print', 'aria-hidden': 'true' });
  const name = `reel-${++made}`;
  const defs = createSvg('defs', {}, svg);
  const paint = createSvg('linearGradient', { id: name, x1: 0, y1: 0, x2: 0.5, y2: 1 }, defs);
  for (const [at, colour] of [
    [0, light],
    [0.45, middle],
    [1, dark],
  ])
    createSvg('stop', { offset: at, 'stop-color': colour }, paint);
  createSvg('rect', { x: -11, y: -8, width: 22, height: 16, fill: '#3a1407' }, svg);
  for (let x = -9.4; x < 10; x += 3.1)
    createSvg('path', { d: `M${x} -8 q2 8 0 16`, stroke: '#d98a4e', 'stroke-width': 2.2, fill: 'none' }, svg);
  for (const x of [-12, 12])
    createSvg(
      'ellipse',
      { cx: x, cy: 0, rx: 4.6, ry: 12, fill: `url(#${name})`, stroke: '#2a1609', 'stroke-width': 0.9 },
      svg,
    );
  if (id === 'dust')
    for (const [x, y] of [[-13, -6], [-11, 1], [-13.6, 5], [11, -5], [13.4, 0], [11.6, 6], [-10.6, -3], [13, -8]]) // prettier-ignore
      createSvg('circle', { cx: x, cy: y, r: 0.75, fill: light }, svg);
  return svg;
}

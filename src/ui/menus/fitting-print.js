/** The brass parts, printed: the same drawings the stage cuts from brass (shared/fitting-drawings.js), as a stationer's catalogue would have them.
    What stands forward is printed over what lies behind, and shaded a little lighter. */
import { platesOf } from '../../shared/fitting-drawings.js';
import { createSvg } from '../dom.js';

const path = edges =>
  edges.map(edge => `M${edge.map(([x, y]) => `${x.toFixed(3)} ${(-y).toFixed(3)}`).join('L')}Z`).join('');
let made = 0;

/** `known`: false for one you have never picked up, which is only its shadow. */
export function printFitting(kind, parent, known = true) {
  const svg = createSvg(
    'svg',
    { viewBox: '-0.74 -0.74 1.48 1.48', class: `ov-part ${known ? '' : 'is-unknown'}` },
    parent,
  );
  const plates = platesOf(kind).toSorted((a, b) => a.to - b.to);
  if (!known) {
    createSvg('path', { d: plates.map(p => path([p.out])).join(''), class: 'ov-part-shadow' }, svg);
    return svg;
  }
  const id = `ov-brass-${made++}`;
  const shine = createSvg('linearGradient', { id, x1: 0, y1: 0, x2: 0.7, y2: 1 }, createSvg('defs', {}, svg));
  for (const [offset, colour] of [
    [0, '#fbe7ab'],
    [0.42, '#d9a548'],
    [0.75, '#a8702a'],
    [1, '#c99444'],
  ])
    createSvg('stop', { offset, 'stop-color': colour }, shine);
  for (const { out, holes, to } of plates) {
    const d = path([out, ...holes]);
    createSvg(
      'path',
      { d, class: 'ov-part-cast', transform: `translate(${0.02 + to * 0.1} ${0.03 + to * 0.14})` },
      svg,
    );
    createSvg('path', { d, class: 'ov-part-plate', fill: `url(#${id})` }, svg);
  }
  return svg;
}

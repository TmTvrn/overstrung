/** Three small stars, as they are printed beside a piece. */
import { createSvg } from './dom.js';

const POINTS = Array.from({ length: 10 }, (_, i) => {
  const r = i % 2 ? 4.3 : 10;
  const a = -Math.PI / 2 + (i * Math.PI) / 5;
  return `${(r * Math.cos(a)).toFixed(2)},${(r * Math.sin(a)).toFixed(2)}`;
}).join(' ');

/** `earned`: a bit for each. Those that aren't are only an outline. */
export function printStars(parent, earned = 0) {
  return [0, 1, 2].map(i => {
    const svg = createSvg('svg', { viewBox: '-11 -11 22 22', class: 'ov-pip' }, parent);
    createSvg('polygon', { points: POINTS }, svg);
    svg.classList.toggle('is-out', !(earned & (1 << i)));
    return svg;
  });
}
export const starsIn = bits => (bits & 1) + ((bits >> 1) & 1) + ((bits >> 2) & 1);

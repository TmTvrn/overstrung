// The second stop of the tour: a ukulele, left on a beach in Hawaii. Noon, the end of the afternoon, and then the torches.
import { curve, doubled, ease } from '../outline.js';

/** The back of the body, lying face down on the sand: a big round end, a waist, a smaller round end. */
function body() {
  const half = x => 7.25 - 2.15 * ease(-3.4, 2.4, x) + 1.25 * ease(2.4, 6.6, x);
  const end = (at, k) => (1 - Math.abs(k) ** 3.1) ** (1 / 2.5) * at;
  const back = curve(34, t => {
    const x = -12.9 + 25.8 * (0.5 - 0.5 * Math.cos(t * Math.PI));
    return [x, -Math.max(0.9, end(half(x), x < 0 ? x / 13 : x / 12.95))];
  });
  return doubled(back);
}

/** The headstock. Two pegs reach in from the back and two from the front, with a bay beside each. */
function headstock() {
  const [r, deep, wide] = [1.75, 3, 5.1];
  const peg = x => curve(8, t => [x - r * Math.cos(t * Math.PI), -7.15 + deep - r + r * Math.sin(t * Math.PI)]);
  const dent = x => [[x - r, -7.15], ...peg(x), [x + r, -7.15]];
  return doubled([
    [-12.9, -2.2],
    [-12.6, -6.3],
    [-11.8, -7.15],
    ...dent(-wide),
    ...dent(wide),
    [11.8, -7.15],
    [12.6, -6.3],
    [12.9, -2.2],
  ]);
}

/** Inside, under the soundhole: the round pool of light. Nowhere to be cornered, for anybody. */
function pool() {
  const full = v => Math.sign(v) * Math.abs(v) ** 0.9;
  return curve(47, t => [
    12.9 * full(Math.sin(t * (47 / 48) * 2 * Math.PI)),
    7.25 * full(Math.cos(t * (47 / 48) * 2 * Math.PI)),
  ]);
}

export const ukulele = {
  id: 'ukulele',
  name: 'Ukulele',
  steps: [0, 2, 4, 7, 9], // D major pentatonic
  bosses: ['conch'],
  stops: [
    { id: 'koa', name: 'Koa', outline: body() },
    { id: 'pegs', name: 'Pegs', outline: headstock() },
    { id: 'soundhole', name: 'Soundhole', outline: pool() },
  ],
  sizes: { gecko: 1, coconut: 1, husk: 1, puffer: 1, hermit: 1, octopus: 1, jelly: 1, conch: 1 },
};

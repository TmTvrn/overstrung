// The floor, cut into spaces by your strings. What happens to whoever is in one is in chords.js, or, on a dividing floor, in territory.js.
import { ARENA } from '../../shared/arena.js';
import { createPocket, cutBeyond } from '../../shared/pocket.js';
import { insidePolygon, nearestOnSegment, polygonArea } from '../geometry.js';
import { TUNE } from '../tuning.js';
import { closesOff, stringOf } from './wire.js';

/** The largest space that rings. */
export const trapSize = W => TUNE.tuned * (W.playing.forte > 0 ? 1.7 : 1) * (W.fittings.longscale ? 1.6 : 1);

/** The floor, cut along every standing string. */
export function findSpaces(W) {
  let pieces = [{ poly: ARENA, strings: [] }];
  for (const s of W.strings) if (closesOff(s)) pieces = pieces.flatMap(c => halve(c, s));
  return pieces.map(({ poly, strings }) => ({
    poly,
    strings: strings.filter(id => borders(poly, stringOf(W, id))),
    area: polygonArea(poly),
    enemies: [],
    tuned: false,
    held: false, // small, and somebody is in it, but so are you
    sprung: false, // it has closed on whoever was in it
    ring: 0,
    rest: 0,
    due: false, // shut, and about to ring
  }));
}
/** One piece cut along one string: two pieces, or the same one if the string only grazes it. */
export function halve(piece, s) {
  const { poly, strings } = piece;
  const x = (s.a[0] + s.b[0]) / 2;
  const z = (s.a[1] + s.b[1]) / 2;
  const c = (s.a[1] - s.b[1]) / s.L;
  const n = (s.b[0] - s.a[0]) / s.L;
  const one = cutBeyond(poly, x, z, c, n, createPocket());
  if (!one.cut) return [piece];
  const other = cutBeyond(poly, x, z, -c, -n, createPocket());
  return [
    { poly: one.poly, strings: [...strings, s.id] },
    { poly: other.poly, strings: [...strings, s.id] },
  ];
}
/** Does this string run along an edge of it? */
export const borders = (poly, s) => poly.filter(([x, z]) => nearestOnSegment(x, z, s.a, s.b).d < 1e-3).length > 1;

export function cellAt(W, x, z) {
  for (const c of W.cells) if (insidePolygon(x, z, c.poly)) return c;
  return null;
}

export const inSmallSpace = (W, x, z) => {
  const c = cellAt(W, x, z);
  return !!c && c.area < trapSize(W);
};

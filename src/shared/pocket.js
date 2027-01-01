// Before a string is fired: what would it shut in? Asked every frame, so answers are written into a pocket you keep.
import { FLOOR, toRim } from './arena.js';
import { lerp } from './math.js';
import { insidePolygon, polygonArea } from './polygon.js';

const CLEAR = 0.05; // past the line by less than this, you are standing on it and not inside

const SLIVER = 0.05; // a cut leaving less than this on one side isn't one
const PLAIN = 0.001; // this far from an edge there is no doubt about being inside it

/** poly: the outline. area. inside: ids of who it would hold. player: whether it would hold you, and so never ring. */
export function createPocket() {
  return { poly: [], area: 0, inside: [], player: false, cut: true, pool: [] };
}

function corner(pocket, n, x, z) {
  const p = (pocket.pool[n] ||= [0.5, 0.5]);
  p[0] = x;
  p[1] = z;
  pocket.poly[n] = p;
}

const CROSSINGS = [];
/** Where the line through (x,z) square to (c,s) goes in and out of `poly`, and which of those stretches a string laid there would be:
    walls that jut in can stop it short. False if it never gets here. Leaves the two edges it crosses in IN and OUT. */
const IN = { i: 0, u: 0.5, x: 0.5, z: 0.5, up: true };
const OUT = { i: 0, u: 0.5, x: 0.5, z: 0.5, up: true };
function copy(to, from) {
  to.i = from.i;
  to.u = from.u;
  to.x = from.x;
  to.z = from.z;
  to.up = from.up;
}
function crossed(poly, x, z, c, s) {
  let n = 0;
  let there = (poly[0][0] - x) * c + (poly[0][1] - z) * s;
  for (let i = 0; i < poly.length; i++) {
    const w = poly[i + 1 === poly.length ? 0 : i + 1];
    const here = there;
    there = (w[0] - x) * c + (w[1] - z) * s;
    if (here > 0 === there > 0) continue;
    const v = poly[i];
    const t = here / (here - there);
    const o = (CROSSINGS[n++] ||= { i: 0, u: 0.5, x: 0.5, z: 0.5, up: true });
    o.i = i;
    o.x = lerp(v[0], w[0], t);
    o.z = lerp(v[1], w[1], t);
    o.u = (o.z - z) * c - (o.x - x) * s;
    o.up = there > 0;
  }
  if (!n) return false;
  // along the line, in order; there are hardly ever more than two
  for (let i = 1; i < n; i++)
    for (let j = i; j > 0 && CROSSINGS[j].u < CROSSINGS[j - 1].u; j--) {
      const later = CROSSINGS[j];
      CROSSINGS[j] = CROSSINGS[j - 1];
      CROSSINGS[j - 1] = later;
    }
  // In and out once each, with (x,z) in between: then no wall is in the way, and there is no need to go and ask them all.
  if (n === 2 && CROSSINGS[0].u < -PLAIN && CROSSINGS[1].u > PLAIN) {
    copy(IN, CROSSINGS[0]);
    copy(OUT, CROSSINGS[1]);
    return true;
  }
  const back = FLOOR.convex ? Infinity : toRim(x, z, s, -c);
  const on = FLOOR.convex ? Infinity : toRim(x, z, -s, c);
  let wide = -1;
  for (let k = 0; k + 1 < n; k += 2) {
    const middle = (CROSSINGS[k].u + CROSSINGS[k + 1].u) / 2;
    const long = CROSSINGS[k + 1].u - CROSSINGS[k].u;
    if (middle < -back || middle > on || long <= wide) continue;
    wide = long;
    copy(IN, CROSSINGS[k]);
    copy(OUT, CROSSINGS[k + 1]);
  }
  return wide >= 0;
}

/** What is left of `poly` beyond a string laid through (x,z), rim to rim, on the side (c,s) points to. (x,z) is somewhere on the floor. Writes
    pocket.poly and pocket.area, and pocket.cut: whether the string gets here at all. If it doesn't, all of `poly` is left.
    `whole`: its area, if you have it. */
export function cutBeyond(poly, x, z, c, s, pocket, whole = polygonArea(poly)) {
  pocket.cut = crossed(poly, x, z, c, s);
  if (pocket.cut) {
    const from = IN.up ? IN : OUT;
    const to = IN.up ? OUT : IN;
    let n = 0;
    corner(pocket, n++, from.x, from.z);
    for (let i = from.i; i !== to.i; ) {
      i = i + 1 === poly.length ? 0 : i + 1;
      corner(pocket, n++, poly[i][0], poly[i][1]);
    }
    corner(pocket, n++, to.x, to.z);
    pocket.poly.length = n;
    pocket.area = polygonArea(pocket.poly);
    // along an edge it already has, a string cuts off nothing
    if (pocket.area > SLIVER && whole - pocket.area > SLIVER) return pocket;
    pocket.cut = false;
  }
  for (let i = 0; i < poly.length; i++) corner(pocket, i, poly[i][0], poly[i][1]);
  pocket.poly.length = poly.length;
  pocket.area = whole;
  return pocket;
}

/** Of the spaces a string aimed `aim` from (x,z) would newly close off under `most` in area, the one holding the most bodies, and of
    equals the smallest. Null if it would shut nobody in. `cells`, `enemies`, `player`: as in W. `lead`: judge bodies where they will be
    that many seconds on. The pocket returned is `out`; `spare` is scratch of the same kind. */
export function wouldShut(cells, enemies, player, x, z, aim, most, lead, out, spare) {
  const c = Math.cos(aim);
  const s = Math.sin(aim);
  let found = false;
  let best = 0;
  let least = 0;
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i].poly;
    for (let side = 1; side >= -1; side -= 2) {
      cutBeyond(cell, x, z, c * side, s * side, spare);
      if (!spare.cut) break; // the string misses it
      if (spare.poly.length < 3 || spare.area >= most) continue;
      let count = 0;
      for (let k = 0; k < enemies.length; k++) {
        const f = enemies[k];
        if (!f.ghost && !f.dead && insidePolygon(f.x + f.vx * lead, f.z + f.vz * lead, spare.poly)) count++;
      }
      if (!count || count < best || (count === best && spare.area >= least)) continue;
      best = count;
      least = spare.area;
      found = true;
      out.area = spare.area;
      for (let k = 0; k < spare.poly.length; k++) corner(out, k, spare.poly[k][0], spare.poly[k][1]);
      out.poly.length = spare.poly.length;
      let held = 0;
      for (let k = 0; k < enemies.length; k++) {
        const f = enemies[k];
        if (!f.ghost && !f.dead && insidePolygon(f.x + f.vx * lead, f.z + f.vz * lead, out.poly))
          out.inside[held++] = f.id;
      }
      out.inside.length = held;
      out.player =
        ((player.x - x) * c + (player.z - z) * s) * side > CLEAR && insidePolygon(player.x, player.z, out.poly);
    }
  }
  return found ? out : null;
}

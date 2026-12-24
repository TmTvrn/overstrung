// Before a string is fired: what would it shut in? Asked every frame, so answers are written into a pocket you keep.
import { lerp } from './math.js';
import { insidePolygon, polygonArea } from './polygon.js';

const CLEAR = 0.05; // past the line by less than this, you are standing on it and not inside

/** poly: the outline. area. inside: ids of who it would hold. player: whether it would hold you, and so never ring. */
export function createPocket() {
  return { poly: [], area: 0, inside: [], player: false, pool: [] };
}

function corner(pocket, n, x, z) {
  const p = (pocket.pool[n] ||= [0.5, 0.5]);
  p[0] = x;
  p[1] = z;
  pocket.poly[n] = p;
}

/** What is left of `poly` beyond the line through (x,z), on the side (c,s) points to. Writes pocket.poly and pocket.area. */
export function cutBeyond(poly, x, z, c, s, pocket) {
  let n = 0;
  for (let i = 0; i < poly.length; i++) {
    const v = poly[i];
    const w = poly[(i + 1) % poly.length];
    const here = (v[0] - x) * c + (v[1] - z) * s;
    const there = (w[0] - x) * c + (w[1] - z) * s;
    if (here > 0) corner(pocket, n++, v[0], v[1]);
    if (here > 0 !== there > 0) {
      const t = here / (here - there);
      corner(pocket, n++, lerp(v[0], w[0], t), lerp(v[1], w[1], t));
    }
  }
  pocket.poly.length = n;
  pocket.area = polygonArea(pocket.poly);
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
    let ahead = false;
    let behind = false;
    for (let j = 0; j < cell.length; j++)
      if ((cell[j][0] - x) * c + (cell[j][1] - z) * s > 0) ahead = true;
      else behind = true;
    if (!ahead || !behind) continue; // the line misses it
    for (let side = 1; side >= -1; side -= 2) {
      cutBeyond(cell, x, z, c * side, s * side, spare);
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
      out.player = ((player.x - x) * c + (player.z - z) * s) * side > CLEAR && insidePolygon(player.x, player.z, cell);
    }
  }
  return found ? out : null;
}

/** The trap you could close this instant: by firing the string you are aiming, or by letting go of the one you have drawn. */
import { ARENA, FLOOR, toRim } from '../../shared/arena.js';
import { createPocket, cutBeyond, wouldShut } from '../../shared/pocket.js';
import { insidePolygon } from '../../shared/polygon.js';
import { stringMeant } from '../../shared/reach.js';
import { wiresOf } from '../../sim/strings/weapon.js';
import { TUNE } from '../../sim/tuning.js';
import { trapSize } from '../../sim/strings/spaces.js';

const DRAWN = 0.3, // how far a string must be drawn for letting it go to count as closing
  ON = 1e-3,
  KEPT = 8; // strings the recut floor is remembered by: more than ever stand

export class TrapPlan {
  constructor() {
    this.pocket = createPocket();
    this.spare = createPocket();
    this.cells = [];
    this.bodies = [];
    // the floor as it will be once the oldest string has let go, and the strings it was cut by
    this.floor = [];
    this.key = new Float64Array(KEPT * 5);
    this.keyed = -1;
    this.on = 0; // how firmly to draw it
    // where the string runs, rim to rim; the part of that which is a side of the trap; and the way in from it
    this.x = this.z = this.dz = this.len = 0;
    this.dx = 1;
    this.ax = this.az = this.long = this.inX = this.inZ = 0;
  }
  look(W) {
    this.forecast = null;
    this.on = 0;
    const p = W.player;
    if (W.mode !== 'play') return;
    let { x, z, aim } = p,
      firm = 1;
    if (p.mode === 'hold') {
      const s = inHand(W);
      if (W.territory || !s || s.pull < DRAWN) return;
      aim = Math.atan2(s.a[0] - s.b[0], s.b[1] - s.a[1]);
      x = (s.a[0] + s.b[0]) / 2;
      z = (s.a[1] + s.b[1]) / 2;
      firm = 0.6;
    } else if (p.mode !== 'free' || stringMeant(p, W.strings, TUNE.grab)) return; // a press would take hold of it, and fire nothing
    const { pocket } = this;
    if (!this.sort(W, x, z, aim, p.mode === 'free')) return;
    // In a dividing round the chalk measures empty wood. A small pocket
    // offers no trap kill, even if it would have rung in an ordinary wave.
    if (W.territory) {
      if (W.secured || W.enemies.some(f => f.ghost || f.enter > 0)) return;
      if (this.crossing(x, z, aim)) return;
      this.forecast = this.emptyShare(x, z, aim);
      return;
    }
    if (!wouldShut(this.cells, this.bodies, p, x, z, aim, trapSize(W), 0, pocket, this.spare) || pocket.player) return;
    this.on = firm;
    this.measure(x, z, aim);
  }
  // A marble heading across the line may cut the hook or change sides
  // before the longer end lands. Wait for a clear path to quote a percentage.
  crossing(x, z, aim) {
    const c = Math.cos(aim);
    const s = Math.sin(aim);
    const flight = Math.max(toRim(x, z, -s, c), toRim(x, z, s, -c)) / TUNE.fence;
    for (const f of this.bodies) {
      const signed = (f.x - x) * c + (f.z - z) * s;
      const closing = -Math.sign(signed) * (f.vx * c + f.vz * s);
      if (Math.abs(signed) - flight * closing < f.r * 0.6) return true;
    }
    return false;
  }
  emptyShare(x, z, aim) {
    let area = 0;
    const dx = Math.cos(aim);
    const dz = Math.sin(aim);
    for (const cell of this.cells) {
      if (!cell.enemies.length && this.cells.length > 1) {
        area += cell.area;
        continue;
      }
      for (let side = -1; side <= 1; side += 2) {
        const cut = cutBeyond(cell.poly, x, z, dx * side, dz * side, this.spare);
        if (cut.cut && !this.bodies.some(f => insidePolygon(f.x, f.z, cut.poly))) area += cut.area;
      }
    }
    return Math.floor((100 * area) / FLOOR.area);
  }
  /** Who counts, and which spaces will still be there: a fourth string lets go of your oldest. False if a body would cut the wire. */
  sort(W, x, z, aim, fresh) {
    const { bodies } = this;
    let up = 0,
      oldest = 0;
    for (let i = 0; i < W.strings.length; i++) {
      const s = W.strings[i];
      if (s.mode === 'gone' || s.old) continue;
      up++;
      if (s.mode === 'set') oldest ||= s.id;
    }
    if (up < wiresOf(W) || !fresh) oldest = 0;
    bodies.length = 0;
    for (let i = 0; i < W.enemies.length; i++) {
      const f = W.enemies[i];
      if (f.ghost || f.dead) continue;
      if (fresh && Math.abs((f.x - x) * Math.cos(aim) + (f.z - z) * Math.sin(aim)) < f.r * 0.6) return false;
      if (f.kind !== 'metronome' || f.flat) bodies.push(f);
    }
    this.cells = oldest && !W.territory ? this.without(W.strings, oldest) : W.cells;
    return bodies.length > 0;
  }
  /** The floor cut by every string that will still close it off. Recut only when those change: asked every frame. */
  without(strings, oldest) {
    const { key } = this;
    let n = 0,
      same = true;
    for (let i = 0; i < strings.length; i++) {
      const s = strings[i];
      if (s.id === oldest || !closes(s) || n === KEPT) continue;
      const k = n++ * 5;
      // ids start again with each game, so where it lies is part of which string it is
      if (key[k] !== s.id || key[k + 1] !== s.a[0] || key[k + 2] !== s.a[1]) same = false;
      else if (key[k + 3] !== s.b[0] || key[k + 4] !== s.b[1]) same = false;
      key[k] = s.id;
      key[k + 1] = s.a[0];
      key[k + 2] = s.a[1];
      key[k + 3] = s.b[0];
      key[k + 4] = s.b[1];
    }
    if (!same || n !== this.keyed) this.recut(n);
    this.keyed = n;
    return this.floor;
  }
  recut(n) {
    const { key } = this;
    let cells = [{ poly: ARENA }];
    for (let i = 0; i < n * 5; i += 5) {
      const x = (key[i + 1] + key[i + 3]) / 2,
        z = (key[i + 2] + key[i + 4]) / 2,
        c = key[i + 2] - key[i + 4],
        s = key[i + 3] - key[i + 1],
        long = Math.sqrt(c * c + s * s);
      cells = cells.flatMap(cell => {
        const one = cutBeyond(cell.poly, x, z, c / long, s / long, createPocket()),
          other = cutBeyond(cell.poly, x, z, -c / long, -s / long, createPocket());
        return one.cut ? [one, other] : [cell];
      });
    }
    this.floor = cells;
  }
  measure(x, z, aim) {
    const { poly } = this.pocket,
      c = Math.cos(aim),
      s = Math.sin(aim),
      dx = (this.dx = -s),
      dz = (this.dz = c),
      back = toRim(x, z, -dx, -dz);
    this.x = x - dx * back;
    this.z = z - dz * back;
    this.len = back + toRim(x, z, dx, dz);
    let from = 1e9,
      to = -1e9,
      side = 1;
    for (let i = 0; i < poly.length; i++) {
      const off = (poly[i][0] - x) * c + (poly[i][1] - z) * s,
        along = (poly[i][0] - x) * dx + (poly[i][1] - z) * dz;
      if (Math.abs(off) < ON) {
        from = Math.min(from, along);
        to = Math.max(to, along);
      } else side = off > 0 ? 1 : -1;
    }
    this.ax = x + dx * from;
    this.az = z + dz * from;
    this.long = to - from;
    this.inX = c * side;
    this.inZ = s * side;
  }
}
/** Up, and in line: as the rules have it. */
const closes = s => (s.mode === 'set' || s.mode === 'hold') && !s.drawn;

function inHand(W) {
  for (let i = 0; i < W.strings.length; i++)
    if (W.strings[i].id === W.player.string && W.strings[i].mode === 'hold') return W.strings[i];
  return null;
}

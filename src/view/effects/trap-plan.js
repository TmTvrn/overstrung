/** The trap you could close this instant: by firing the string you are aiming, or by letting go of the one you have drawn. */
import { toRim } from '../../shared/arena.js';
import { createPocket, wouldShut } from '../../shared/pocket.js';
import { TUNE } from '../../sim/tuning.js';

const DRAWN = 0.3, // how far a string must be drawn for letting it go to count as closing
  ON = 1e-3;

export class TrapPlan {
  constructor() {
    this.pocket = createPocket();
    this.spare = createPocket();
    this.cells = [];
    this.bodies = [];
    this.on = 0; // how firmly to draw it
    // where the string runs, rim to rim; the part of that which is a side of the trap; and the way in from it
    this.x = this.z = this.dz = this.len = 0;
    this.dx = 1;
    this.ax = this.az = this.long = this.inX = this.inZ = 0;
  }
  look(W) {
    this.on = 0;
    const p = W.player;
    if (W.mode !== 'play') return;
    let { x, z, aim } = p,
      firm = 1;
    if (p.mode === 'hold') {
      const s = inHand(W);
      if (!s || s.pull < DRAWN) return;
      aim = Math.atan2(s.a[0] - s.b[0], s.b[1] - s.a[1]);
      x = (s.a[0] + s.b[0]) / 2;
      z = (s.a[1] + s.b[1]) / 2;
      firm = 0.6;
    } else if (p.mode !== 'free' || p.byT > 0) return; // a press would take hold of the string beside you
    const { pocket } = this;
    if (!this.sort(W, x, z, aim, p.mode === 'free')) return;
    if (!wouldShut(this.cells, this.bodies, p, x, z, aim, TUNE.tuned, 0, pocket, this.spare) || pocket.player) return;
    this.on = firm;
    this.measure(x, z, aim);
  }
  /** Who counts, and which spaces will still be there: a fourth string lets go of your oldest. False if a body would cut the wire. */
  sort(W, x, z, aim, fresh) {
    const { cells, bodies } = this;
    let up = 0,
      oldest = 0;
    for (let i = 0; i < W.strings.length; i++) {
      const s = W.strings[i];
      if (s.mode === 'gone' || s.old) continue;
      up++;
      if (s.mode === 'set') oldest ||= s.id;
    }
    if (up < TUNE.most || !fresh) oldest = 0;
    bodies.length = cells.length = 0;
    for (let i = 0; i < W.enemies.length; i++) {
      const f = W.enemies[i];
      if (f.ghost || f.dead) continue;
      if (fresh && Math.abs((f.x - x) * Math.cos(aim) + (f.z - z) * Math.sin(aim)) < f.r * 0.6) return false;
      if (f.kind !== 'metronome') bodies.push(f);
    }
    for (let i = 0; i < W.cells.length; i++)
      if (!oldest || !W.cells[i].strings.includes(oldest)) cells.push(W.cells[i]);
    return bodies.length > 0;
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
function inHand(W) {
  for (let i = 0; i < W.strings.length; i++)
    if (W.strings[i].id === W.player.string && W.strings[i].mode === 'hold') return W.strings[i];
  return null;
}

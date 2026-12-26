/** Where caught balls are drawn. The rules keep a load as a tidy grid ahead of the crook and throw it all from one point;
    the picture has it sit against the wire you can see (seating.js), and be thrown by it (thrown.js).
    Only the picture's copy of the world is moved, never the rules'. */
import { SIZE } from '../../shared/arena.js';
import { dampAngle } from '../../shared/math.js';
import { CLOSE, FIRST, Seating } from './seating.js';
import { fly, launch } from './thrown.js';

export const LEAD = 1.12; // lead is drawn this much bigger than the rules have it
const GLASS = 0.75 * SIZE.marble, // the marble as modelled and scaled
  SINK = 14; // units a second, at least, on to the wire from where it was caught

/** One ball, remembered from picture to picture. */
const record = () => ({
  stamp: 0,
  held: 0,
  // drawn, and how fast it got there
  x: 0.5,
  z: 0.5,
  r: 0.5,
  // on the wire: which leg (-1 the a end, 1 the b end), how far out from the hand (less than nothing: on the flat), how far off it
  side: 1,
  s: 0.5,
  h: 0.5,
  v: 0.5,
  sink: 0.5,
  angle: 0.5, // which way a held pin points
  toSide: 1,
  toS: 0.5,
  toH: 0.5,
  unseen: false,
  along: 0.5, // its place in the line of beads
  // thrown (see thrown.js): when; riding the wire or flying free; its place along the string and off it
  flying: false,
  riding: false,
  string: 0,
  at: 0.5,
  along0: 0.5,
  across: 0.5,
  perp: 0.5,
  hurry: 0.5,
  freed: 0.5,
  dx: 0.5,
  dz: 0.5,
});

export class Carried {
  constructor() {
    this.shots = new Map();
    this.rolls = new Map(); // where each marble was last drawn, for the catch
    this.spare = [];
    this.seating = new Seating();
    this.clear();
  }
  clear() {
    for (const c of this.shots.values()) this.spare.push(c);
    this.shots.clear();
    this.rolls.clear();
    this.stamp = 0;
    this.clock = -1;
  }

  /** W is the picture's own world (it has `heard`); strings, for where each wire was last laid. */
  pose(W, strings) {
    if (!W.heard) return; // the rules' own world is never touched
    // The world's time, not the screen's: stopped for a blow, so is everything here.
    const now = Math.max(this.clock, W.t),
      dt = this.clock < 0 ? 0 : Math.min(0.05, now - this.clock);
    this.clock = now;
    this.stamp++;
    for (let i = 0; i < W.shots.length; i++) this.meet(W.shots[i], W);
    for (let i = 0; i < W.strings.length; i++) {
      const s = W.strings[i];
      if (s.mode === 'hold') this.seating.load(s, W, strings, this.shots, dt);
    }
    for (let i = 0; i < W.shots.length; i++) this.draw(W.shots[i], W, strings, dt);
    for (let i = 0; i < W.enemies.length; i++) this.marble(W.enemies[i], W);
    for (const [id, c] of this.shots)
      if (c.stamp !== this.stamp) {
        this.spare.push(c);
        this.shots.delete(id);
      }
  }

  meet(q, W) {
    let c = this.shots.get(q.id);
    const fresh = !c;
    if (fresh) {
      this.shots.set(q.id, (c = this.spare.pop() || record()));
      c.held = 0;
      c.flying = false;
      c.x = q.x;
      c.z = q.z;
      // the marble was being drawn somewhere already
      const was = q.heavy && this.rolls.get(q.enemy);
      if (was) {
        c.x = was.x;
        c.z = was.z;
      }
    }
    c.stamp = this.stamp;
    c.r = q.heavy ? GLASS : q.r * LEAD;
    if (q.held && c.held !== q.held) {
      c.flying = false;
      // no `side` yet: load() reads it off where the ball is
      c.side = fresh && !q.heavy ? 0 : 2;
      c.sink = Math.max(SINK, Math.sqrt(q.vx * q.vx + q.vz * q.vz));
      c.angle = Math.atan2(q.vz, q.vx);
      c.v = FIRST;
    } else if (!q.held && c.held) launch(c, q, W, this.clock);
    c.held = q.held;
  }
  /** Move the picture's ball to where it is to be seen, and say how fast it is sliding. */
  draw(q, W, strings, dt) {
    const c = this.shots.get(q.id);
    q.slideX = q.slideZ = 0;
    q.riding = false;
    if (q.held) {
      // a wire not yet laid: leave it where it is
      if (c.side !== 0 && c.side !== 2) {
        const p = this.seating.point(c.side, c.s, c.h, W.player, c.r);
        // slid, and not merely carried along as you walk
        if (dt > 0 && (c.side !== c.toSide || Math.abs(c.toS - c.s) > CLOSE)) {
          q.slideX = (p.x - c.x) / dt;
          q.slideZ = (p.z - c.z) / dt;
        }
        c.x = p.x;
        c.z = p.z;
        // a pin is nocked: head on the wire, point the way it will go. It comes round to that as it lands.
        c.angle = dampAngle(c.angle, Math.atan2(p.inz, p.inx), 18, dt);
      }
      q.face = c.angle;
      q.x = c.x;
      q.z = c.z;
      return;
    }
    if (c.flying) fly(c, q, W, strings, this.clock);
    c.x = q.x;
    c.z = q.z;
  }

  /** While it rides a shot, the marble is wherever the shot is drawn, and not the tick behind that the rules' copy is. */
  marble(f, W) {
    if (f.kind !== 'marble' && f.kind !== 'top') return;
    if (f.shot)
      for (let i = 0; i < W.shots.length; i++)
        if (W.shots[i].id === f.shot) {
          f.x = W.shots[i].x;
          f.z = W.shots[i].z;
        }
    let at = this.rolls.get(f.id);
    if (!at) this.rolls.set(f.id, (at = { x: 0.5, z: 0.5 }));
    at.x = f.x;
    at.z = f.z;
  }
}

// The composer's hands: what somebody at the keys could do, one tick at a time. A performance (piano.js and the others) is a generator that
// walks, looks, strings and throws with these. They never touch the world: all that leaves here is what a player's own hands would send.
import { hyp, turn } from '../../shared/math.js';
import { wayTo } from '../../shared/arena.js';
import { stringOf } from '../../sim/strings/wire.js';
import { DT } from '../../sim/tuning.js';

const QUICK = 16; // radians a second they can turn
const HAND = 0.07; // seconds between looking and pressing

export class Hands {
  constructor(W, play, late = 0) {
    this.W = W;
    this.now = { mx: 0, mz: 0, aim: W.player.aim, fire: false, dash: false };
    this.to = W.player.aim;
    this.score = play(this);
    this.over = false;
    this.late = late; // seconds of clearing the throat first
  }
  /** What they do this tick. */
  read() {
    const I = this.now;
    I.dash = false;
    if (this.late > 0) this.late -= DT;
    else if (!this.over && this.score.next().done) {
      this.over = true;
      I.mx = I.mz = 0;
      I.fire = false;
    }
    I.aim += Math.max(-QUICK * DT, Math.min(QUICK * DT, turn(I.aim, this.to)));
    return I;
  }

  // ── what they see ─────────────────────────────────────────────────────────
  get me() {
    return this.W.player;
  }
  /** Everybody of a kind who is on the floor. */
  all(kind) {
    return this.W.enemies.filter(f => (!kind || f.kind === kind) && !f.dead && !f.ghost);
  }
  one(kind) {
    return this.all(kind)[0];
  }
  far(o) {
    return hyp(o.x - this.me.x, o.z - this.me.z);
  }
  nearest(kind) {
    return this.all(kind).sort((a, b) => this.far(a) - this.far(b))[0];
  }
  heard(type, test) {
    return this.W.events.some(e => e.type === type && (!test || test(e)));
  }
  /** Lead on its way to you, soonest first: { q, t, miss }. */
  coming(reach = 9) {
    const p = this.me;
    const list = [];
    for (const q of this.W.shots) {
      if (q.mine || q.held || q.lies || q.spent || q.past) continue;
      const x = p.x - q.x;
      const z = p.z - q.z;
      const v = hyp(q.vx, q.vz) || 1;
      const t = (x * q.vx + z * q.vz) / v / v;
      const miss = Math.abs(x * q.vz - z * q.vx) / v;
      if (t > 0 && miss < 1.6 && hyp(x, z) < reach) list.push({ q, t, miss });
    }
    return list.sort((a, b) => a.t - b.t);
  }
  get string() {
    return stringOf(this.W, this.me.string);
  }

  // ── what they do ──────────────────────────────────────────────────────────
  *wait(seconds) {
    for (let t = 0; t < seconds; t += DT) yield;
  }
  /** Until something is so, or `limit` seconds have gone. True if it is. */
  *until(test, limit = 8) {
    for (let t = 0; t < limit; t += DT) {
      if (test()) return true;
      yield;
    }
    return false;
  }
  at(x, z) {
    this.to = Math.atan2(z - this.me.z, x - this.me.x);
  }
  *look(x, z) {
    this.at(x, z);
    yield* this.until(() => {
      this.at(x, z);
      return Math.abs(turn(this.now.aim, this.to)) < 0.01;
    }, 0.6);
  }
  *face(a) {
    this.to = a;
    yield* this.until(() => Math.abs(turn(this.now.aim, a)) < 0.004, 0.6);
  }
  push(x, z) {
    const d = hyp(x, z) || 1;
    this.now.mx = x / d;
    this.now.mz = z / d;
  }
  stand() {
    this.now.mx = this.now.mz = 0;
  }
  /** To (x, z), round whatever juts in. */
  *walk(x, z, near = 0.18, limit = 6) {
    yield* this.until(() => {
      const p = this.me;
      const d = hyp(x - p.x, z - p.z);
      if (d < near) return true;
      const a = wayTo(p.x, p.z, x, z);
      const k = Math.min(1, d / 0.6);
      this.now.mx = Math.cos(a) * k;
      this.now.mz = Math.sin(a) * k;
      return false;
    }, limit);
    this.stand();
  }
  *dash(x, z) {
    yield* this.until(() => this.me.cool <= 0, 1);
    this.push(x, z);
    this.now.dash = true;
    yield;
    yield* this.until(() => this.me.mode !== 'dash', 0.4);
    this.stand();
  }
  /** A wire, square to where they look, and let be. */
  *wire(x, z) {
    if (x !== undefined) yield* this.look(x, z);
    yield* this.press();
    this.now.fire = false;
    yield* this.until(() => this.me.mode === 'free', 1.2);
  }
  /** The same by the angle: `a` is where they face, the wire lies across it. */
  *lay(a) {
    yield* this.face(a);
    yield* this.press();
    this.now.fire = false;
    yield* this.until(() => this.me.mode === 'free', 1.2);
  }
  *press() {
    this.now.fire = false;
    yield* this.wait(HAND);
    this.now.fire = true;
    yield;
    yield;
  }
  /** One in the hands, new or old: pressed and kept. */
  *take(x, z) {
    if (x !== undefined) yield* this.look(x, z);
    yield* this.press();
    return yield* this.until(() => this.me.mode === 'hold', 1.2);
  }
  /** Walk back from it, so far drawn (0..1), looking at `mark`, who may be moving. */
  *draw(k, mark, limit = 1.4) {
    yield* this.until(() => {
      const s = this.string;
      if (!s) return true;
      if (mark) this.lead(mark);
      const back = s.square ?? this.me.aim;
      this.push(-Math.cos(back), -Math.sin(back));
      return s.pull >= k;
    }, limit);
    this.stand();
  }
  /** Look where it will be. */
  lead(mark, speed = 32) {
    const from = this.string?.bend || [this.me.x, this.me.z];
    const f = typeof mark === 'function' ? mark() : mark;
    if (!f) return;
    const t = hyp(f.x - from[0], f.z - from[1]) / speed;
    this.to = Math.atan2(f.z + (f.vz || 0) * t - from[1], f.x + (f.vx || 0) * t - from[0]);
  }
  *loose(mark) {
    if (mark)
      yield* this.until(() => {
        this.lead(mark);
        return Math.abs(turn(this.now.aim, this.to)) < 0.02;
      }, 0.3);
    this.now.fire = false;
    yield;
    yield;
  }
}

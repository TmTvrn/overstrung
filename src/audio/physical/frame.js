/** Same fixed-size frame for the audio thread, offline films and the listening bench.
 * Slots include four standing wires plus room for retiring tails. */
import { clamp } from '../../shared/math.js';
import { Soundboard } from './board.js';
import { GRAND, Wire } from './wire.js';

// Positive solos select a wire id. Negative solos isolate a physical contribution in the lab.
export const BOARD = -1,
  SURFACE = -2,
  AXIAL = -3;

export class Frame {
  constructor(sr, { quality = 'high', piano = GRAND, seed = 4242 } = {}) {
    this.sr = sr;
    this.seed = seed;
    this.board = new Soundboard(sr, quality === 'low');
    this.body = piano.body;
    this.ceiling = piano.refined ? 1.8 : 0.8;
    this.bridge = clamp(piano.bridge, 0, 4);
    this.bite = 0.23 / (piano.strike ?? 1); // an end going home is as it was, however hard the lead comes
    this.wires = Array.from({ length: 8 }, () => new Wire(sr, quality === 'low', piano));
    this.sounding = new Array(this.wires.length);
    this.stolen = 0; // tails cut short to make room,
    this.refused = 0; // and wires there was no room for
    this.fault = false; // something came out that isn't a number
  }

  reset() {
    this.board.reset();
    for (let i = 0; i < this.wires.length; i++) this.wires[i].active = false;
    this.stolen = this.refused = 0;
    this.fault = false;
  }

  /** The game they belonged to is over. They ring out under a hand while the next one's begin beside them. */
  leave() {
    for (let i = 0; i < this.wires.length; i++) {
      const w = this.wires[i];
      if (w.active) w.leave();
    }
  }

  get(id) {
    for (let i = 0; i < this.wires.length; i++) {
      const w = this.wires[i];
      if (w.id === id && w.active) return w;
    }
  }

  open(id, note, pan) {
    let victim;
    for (let i = 0; i < this.wires.length; i++) {
      const w = this.wires[i];
      if (!w.active) {
        victim = w;
        break;
      }
      if ((w.broken || w.retired) && (!victim || w.age > victim.age)) victim = w;
    }
    if (!victim) {
      this.refused++;
      return;
    }
    if (victim.active) this.stolen++;
    victim.start(id, clamp(note, 38, 81), this.seed ^ Math.imul(id, 7919), pan);
    return victim;
  }

  send(e) {
    if (e.type === 'reset') return this.reset();
    if (e.type === 'leave') return this.leave();
    let w = this.get(e.id);
    if (!w && Number.isFinite(e.note)) w = this.open(e.id, e.note, e.pan);
    if (!w) return;
    switch (e.type) {
      case 'hold':
        w.hold(e.u, e.draw);
        break;
      case 'bite':
        w.hit(e.u, this.bite);
        break;
      case 'twang':
        w.hit(e.u, clamp((e.speed ?? 8) / 16, 0.35, 1));
        break;
      case 'pluck':
        w.hit(e.u, e.amp ?? 0.5, true);
        break;
      case 'catch':
        w.catch(e.u, e.count, e.heavy);
        break;
      case 'loose':
        w.loose(e.u, e.power);
        break;
      case 'cut':
        w.cut(e.u);
        break;
      case 'gone':
        w.retire();
        break;
    }
  }

  // No new arrays, views, messages, closures or objects in the render loop.
  render(left, right, start = 0, end = left.length, solo = 0) {
    let count = 0;
    let bridge = 0;
    const ceiling = this.ceiling;
    const dt = (end - start) / this.sr;
    const sounding = this.sounding;
    let pan = 0;
    for (let i = 0; i < this.wires.length; i++) {
      const w = this.wires[i];
      if (!w.active) continue;
      w.prepare(dt);
      if (!w.active) continue;
      sounding[count++] = w;
      pan += w.pan;
      bridge += w.flux;
    }
    if (count) pan /= count;
    for (let i = start; i < end; i++) {
      let wood = 0;
      let l = 0,
        r = 0,
        sum = 0;
      for (let j = 0; j < count; j++) {
        const w = sounding[j];
        const x = w.step(bridge * this.bridge);
        sum += w.flux;
        if (solo > 0 && w.id !== solo) continue;
        wood += w.wood;
        const signal = solo === SURFACE ? w.hand.surface : solo === AXIAL ? w.along : x;
        l += signal * (1 - w.pan) - w.wide;
        r += signal * (1 + w.pan) + w.wide;
      }
      bridge = sum;
      if (!solo || solo === BOARD) {
        this.board.step((l + r) * 0.5, wood, pan);
        const wet = solo === BOARD ? 1 : this.body;
        l += wet * (this.board.left - l);
        r += wet * (this.board.right - r);
      }
      if (!Number.isFinite(l + r)) {
        this.fault = true;
        l = r = 0;
      }
      left[i] = ceiling * Math.tanh(l / ceiling);
      right[i] = ceiling * Math.tanh(r / ceiling);
    }
  }
}

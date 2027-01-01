/** The desk. Six lanes in, one pair of ears out:

      wire   your own strings             ─┐
      foley  everything else that knocks   ├─┬──────────── clearing ─┐
      score  the piano playing itself     ─┘ └─ room ─┘              │
      tell   what is about to hurt you    ───────────────────────────┼─ sum ─ lid ─ volume ─ limiter ─ ceiling ─ out
      last   the note that ends it        ───────────────────────────┘                 │
      ui     menus, never under the lid   ─────────────────────────────────────────────┘

    When your strings speak, the score and the foley step back. When a warning speaks, everything does, and most of all in the
    warning's own part of the spectrum. (The room hears tell and last as well.) */
import { ROOM_CROSSOVER } from './synthesis/string-sounds.js';

const LANES = {
  //      loudness, how much of it the room hears, whether it makes way for warnings
  tell: { level: 1.6, room: 0.2 },
  wire: { level: 1, room: 0.34, back: true },
  foley: { level: 0.95, room: 0.22, back: true },
  score: { level: 0.6, room: 0.4, back: true },
  last: { level: 1, room: 0.6 },
  ui: { level: 0.7, room: 0 },
};
const ROOM = 0.55;
const WIDTH = 0.011; // seconds between the ears for the part of the room that is in mono
const DRIVE = 0.76; // into the limiter: sets how loud the whole game is
const CEILING = 0.8; // about -1.9 dBFS, so that peaks between samples stay under -1 too
const KNEE = 0.62; // below this the ceiling does nothing at all
const LID = { tone: 420, level: 0.4 };
const CLOSING = 0.8; // seconds until the lid is altogether open again

/** Where the sliders start, and where the mix was balanced. Above these there is still some to spare. */
const USUAL = { master: 0.9, music: 0.8, effects: 1 };
/** Sliders are heard as steps of loudness, not of voltage. */
const taper = (v, usual) => (v / usual) ** 2;

export class Mixer {
  constructor(ctx, dest) {
    this.ctx = ctx;
    this.volume = this.level(1);
    this.volume.connect(this.level(DRIVE, this.limiter(this.ceiling(dest))));

    // The lid: a second way through, joined up only while the game is paused.
    this.open = this.level(1, this.volume);
    this.sum = this.level(1, this.open);
    this.muffle = this.filter('lowpass', LID.tone, 0.5);
    this.shut = this.level(0, this.volume);
    this.muffle.connect(this.shut);
    this.lid = 0; // when it can be taken out again: never, while it is down

    this.away = this.level(1, this.sum);
    this.clearing = this.filter('peaking', 1000, 0.6);
    this.clearing.gain.automationRate = this.clearing.frequency.automationRate = 'k-rate';
    this.clearing.connect(this.away);
    this.cleared = 0; // until when
    this.rooms();

    this.lanes = {};
    for (const name in LANES) {
      const { level, room, back } = LANES[name];
      const volume = this.level(level, name === 'ui' ? this.volume : back ? this.clearing : this.sum);
      const send = this.level(room, this.room);
      if (room) volume.connect(send);
      const duck = this.level(1, volume);
      this.lanes[name] = { in: duck, duck: duck.gain, volume: volume.gain, send: send.gain, level };
    }
    this.ducked = ['score', 'foley'].map(name => ({ lane: this.lanes[name], to: 1, until: 0, soft: name === 'foley' }));

    // Overtones for what small speakers can't reach: a hard-driven copy with the fundamental taken out.
    this.grit = this.overtones(3.2, 0.25, 700, 0.5, this.level(0.5, this.lanes.wire.in));
    this.warmth = this.overtones(5, 0.4, 330, 0.8, this.level(0.55, this.lanes.score.in));
    this.set(USUAL);
  }
  level(value, to) {
    const g = this.ctx.createGain();
    g.gain.value = value;
    if (to) g.connect(to);
    return g;
  }
  filter(type, frequency, Q) {
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = frequency;
    f.Q.value = Q;
    return f;
  }
  /** The wood, and after it the strings, spread to both ears by a small delay: see strings.js. */
  rooms() {
    const { ctx } = this;
    this.room = this.level(1);
    this.wet = this.level(ROOM, this.clearing);
    this.box = ctx.createConvolver();
    this.box.normalize = false;
    this.room.connect(this.box);
    this.box.connect(this.wet);

    this.hum = ctx.createConvolver();
    this.hum.normalize = false;
    this.hum.channelCount = 1;
    this.hum.channelCountMode = 'explicit';
    const after = ctx.createDelay(1);
    const later = ctx.createDelay(1);
    const ears = ctx.createChannelMerger(2);
    after.delayTime.value = ROOM_CROSSOVER;
    later.delayTime.value = WIDTH;
    this.room.connect(this.hum);
    this.hum.connect(after);
    after.connect(ears, 0, 0);
    after.connect(later);
    later.connect(ears, 0, 1);
    ears.connect(this.wet);
    this.light = this.low = this.abroad = false;
  }
  overtones(drive, lean, centre, Q, to) {
    const bend = this.ctx.createWaveShaper();
    bend.curve = Float32Array.from(
      { length: 1025 },
      (_, i) => Math.tanh((i / 512 - 1) * drive + lean) - Math.tanh(lean),
    );
    const tone = this.filter('bandpass', centre, Q);
    bend.connect(tone);
    tone.connect(to);
    return bend;
  }
  limiter(to) {
    const c = this.ctx.createDynamicsCompressor();
    c.threshold.value = -9;
    c.knee.value = 6;
    c.ratio.value = 14;
    c.attack.value = 0.002;
    c.release.value = 0.16;
    c.connect(to);
    return c;
  }
  /** The last word: untouched up to the knee, then bends, and can never pass the ceiling. */
  ceiling(dest) {
    const SPAN = 4;
    const s = this.ctx.createWaveShaper();
    const room = CEILING - KNEE;
    s.curve = Float32Array.from({ length: 8193 }, (_, i) => {
      const x = (i / 4096 - 1) * SPAN;
      const a = Math.abs(x);
      return Math.sign(x) * (a < KNEE ? a : KNEE + room * Math.tanh((a - KNEE) / room));
    });
    s.connect(dest);
    return this.level(1 / SPAN, s); // a shaper reads its curve over -1..1, so shrink what goes in to match
  }

  set({ master, music, effects, quality }) {
    const t = this.ctx.currentTime;
    this.volume.gain.setTargetAtTime(taper(master, USUAL.master), t, 0.03);
    for (const name in this.lanes) {
      const lane = this.lanes[name];
      const v = name === 'score' ? taper(music, USUAL.music) : taper(effects, USUAL.effects);
      lane.volume.setTargetAtTime(lane.level * v, t, 0.03);
    }
    // On a slow machine the strings stop singing along, and only the wood is left.
    this.low = quality === 'low';
    this.furnish();
  }
  /** Only a piano has two hundred other strings to sing along. `room`: what is round you there, instead of its wood. */
  travel(instrument, room) {
    this.abroad = instrument > 0;
    if (room && room !== this.box.buffer) this.box.buffer = room; // even the same one again would cut off what it is saying
    this.furnish();
  }
  /** At another stop more of the wires goes to the room behind, or less. */
  move(send) {
    this.lanes.wire.send.setTargetAtTime(send, this.ctx.currentTime, 0.3);
  }
  furnish() {
    const light = this.low || this.abroad;
    if (light === this.light) return;
    this.light = light;
    if (light) this.room.disconnect(this.hum);
    else this.room.connect(this.hum);
  }
  /** Make way for a warning around `hz`, by `deep` decibels there and `all` everywhere, for `long` seconds. One warning never cuts
      short the room made for another. */
  clear(hz, long, deep = 14, all = 5) {
    const t = this.ctx.currentTime;
    const { frequency, gain } = this.clearing;
    const away = this.away.gain;
    const end = (this.cleared = Math.max(this.cleared, t + long));
    frequency.setTargetAtTime(hz, t, 0.004);
    gain.cancelScheduledValues(t);
    gain.setTargetAtTime(-deep, t, 0.004);
    gain.setTargetAtTime(0, end, 0.09);
    away.cancelScheduledValues(t);
    away.setTargetAtTime(10 ** (-all / 20), t, 0.004);
    away.setTargetAtTime(1, end, 0.09);
  }
  /** The score steps back to `to`, the foley half as far, and both return over `back` seconds. A small dip never undoes a deeper one. */
  dip(to, back) {
    const t = this.ctx.currentTime;
    for (const d of this.ducked) {
      const depth = d.soft ? (1 + to) / 2 : to;
      if (t < d.until && depth >= d.to) continue;
      d.to = depth;
      d.until = t + 0.12 + back * 0.7;
      d.lane.duck.cancelScheduledValues(t);
      d.lane.duck.setTargetAtTime(depth, t, 0.008);
      d.lane.duck.setTargetAtTime(1, t + 0.12, back);
    }
  }
  /** The score stops playing, and what still rings is let go of over about `k` seconds. */
  silence(k) {
    const t = this.ctx.currentTime;
    const { duck } = this.lanes.score;
    duck.cancelScheduledValues(t);
    duck.setTargetAtTime(0, t, k);
    this.ducked[0].until = Infinity;
    this.ducked[0].to = 0;
  }
  /** Every open string damped by one hand, until `t + back`, when they are let ring again. */
  damp(from, back) {
    const t = this.ctx.currentTime;
    this.wet.gain.setTargetAtTime(0, t + from, 0.25);
    this.wet.gain.setTargetAtTime(ROOM * 1.45, t + back, 0.01);
  }
  /** Lid down: still there, further off. */
  pause(on) {
    const t = this.ctx.currentTime;
    const k = on ? 0.09 : 0.06;
    if (!this.lid) {
      if (!on) return;
      this.sum.connect(this.muffle);
    }
    this.lid = on ? Infinity : t + CLOSING;
    this.open.gain.setTargetAtTime(on ? 0 : 1, t, k);
    this.shut.gain.setTargetAtTime(on ? LID.level : 0, t, k);
  }
  /** Every tick: take the lid's filter out once it has been open a while. */
  hear() {
    if (!this.lid || this.ctx.currentTime < this.lid) return;
    this.lid = 0;
    this.sum.disconnect(this.muffle);
  }
  reset() {
    const t = this.ctx.currentTime;
    for (const d of this.ducked) {
      d.to = 1;
      d.until = 0;
      d.lane.duck.cancelScheduledValues(t);
      d.lane.duck.setTargetAtTime(1, t, 0.05);
    }
    this.wet.gain.cancelScheduledValues(t);
    this.wet.gain.setTargetAtTime(ROOM, t, 0.05);
  }
}

/** The desk. Six lanes in, one pair of ears out:

      tell   what is about to hurt you       ─┐
      wire   your own strings                 │        ┌ the room: the case, and every open string singing along
      foley  everything else that knocks      ├─ sum ──┴─ muffle ─ rumble cut ─ volume ─ limiter ─ ceiling ─ out
      score  the piano playing itself         │                                     │
      last   the note that ends it           ─┘         ui: menus, never muffled ───┘

    When `tell` or `wire` speak, the score and the foley step back. */
const LANES = {
  //      loudness, how much of it the room hears
  tell: { level: 1.6, room: 0.2 },
  wire: { level: 1, room: 0.34 },
  foley: { level: 0.95, room: 0.22 },
  score: { level: 0.6, room: 0.4 },
  last: { level: 1, room: 0.6 },
  ui: { level: 0.7, room: 0 },
};
const ROOM = 0.55;
const DRIVE = 0.68; // into the limiter: sets how loud the whole game is
const CEILING = 0.8; // about -1.9 dBFS, so that peaks between samples stay under -1 too
const KNEE = 0.62; // below this the ceiling does nothing at all
const OPEN = 20000; // a lowpass up here is no lowpass
const MUFFLED = { tone: 420, level: 0.4 };

const AIR = { above: 3200, by: 3 }; // dB: the room swallows a little of what makes wire sound like wire
/** Where the sliders start, and where the mix was balanced. Above these there is still some to spare. */
const USUAL = { master: 0.9, music: 0.8, effects: 1 };
/** Sliders are heard as steps of loudness, not of voltage. */
const taper = (v, usual) => (v / usual) ** 2;

export class Mixer {
  constructor(ctx, dest) {
    this.ctx = ctx;
    const gain = (value, to) => {
      const g = ctx.createGain();
      g.gain.value = value;
      if (to) g.connect(to);
      return g;
    };
    const filter = (type, frequency, Q = 0.7) => {
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = frequency;
      f.Q.value = Q;
      return f;
    };
    const chain = (...nodes) => {
      for (let i = 1; i < nodes.length; i++) nodes[i - 1].connect(nodes[i]);
      return nodes[0];
    };

    this.volume = gain(1);
    chain(this.volume, gain(DRIVE), this.limiter(), this.ceiling(), dest);
    this.muffle = filter('lowpass', OPEN, 0.5);
    this.hush = gain(1);
    const air = filter('highshelf', AIR.above);
    air.gain.value = AIR.by;
    this.sum = chain(filter('highpass', 28), air, this.muffle, this.hush, this.volume);

    this.room = ctx.createConvolver();
    this.wet = gain(ROOM, this.sum);
    this.room.connect(this.wet);

    this.lanes = {};
    for (const name in LANES) {
      const { level, room } = LANES[name];
      const volume = gain(level, name === 'ui' ? this.volume : this.sum);
      const duck = gain(1, volume);
      const echo = gain(1, this.room); // follows the volume and the ducking, so a quiet lane has a quiet room
      this.lanes[name] = { duck: duck.gain, volume: volume.gain, echo: echo.gain, in: duck, send: echo, level, room };
    }
    this.ducked = ['score', 'foley'].map(name => ({ lane: this.lanes[name], to: 1, until: 0, soft: name === 'foley' }));

    // Overtones for what small speakers can't reach: a hard-driven copy with the fundamental taken out.
    this.grit = this.overtones(3.2, 0.25, 700, 0.5, gain(0.5, this.lanes.wire.in));
    this.warmth = this.overtones(5, 0.4, 330, 0.8, gain(0.55, this.lanes.score.in));
    this.set(USUAL);
  }
  overtones(drive, lean, centre, Q, to) {
    const { ctx } = this;
    const bend = ctx.createWaveShaper();
    bend.curve = Float32Array.from(
      { length: 1025 },
      (_, i) => Math.tanh((i / 512 - 1) * drive + lean) - Math.tanh(lean),
    );
    const tone = ctx.createBiquadFilter();
    tone.type = 'bandpass';
    tone.frequency.value = centre;
    tone.Q.value = Q;
    bend.connect(tone);
    tone.connect(to);
    return bend;
  }
  limiter() {
    const c = this.ctx.createDynamicsCompressor();
    c.threshold.value = -9;
    c.knee.value = 6;
    c.ratio.value = 14;
    c.attack.value = 0.002;
    c.release.value = 0.16;
    return c;
  }
  /** The last word: untouched up to the knee, then bends, and can never pass the ceiling. */
  ceiling() {
    const SPAN = 4;
    const s = this.ctx.createWaveShaper();
    const room = CEILING - KNEE;
    s.curve = Float32Array.from({ length: 8193 }, (_, i) => {
      const x = (i / 4096 - 1) * SPAN;
      const a = Math.abs(x);
      return Math.sign(x) * (a < KNEE ? a : KNEE + room * Math.tanh((a - KNEE) / room));
    });
    // a shaper reads its curve over -1..1, so shrink what goes in to match
    const fit = this.ctx.createGain();
    fit.gain.value = 1 / SPAN;
    fit.connect(s);
    fit.connect = to => s.connect(to);
    return fit;
  }

  set({ master, music, effects }) {
    const t = this.ctx.currentTime;
    this.volume.gain.setTargetAtTime(taper(master, USUAL.master), t, 0.03);
    for (const name in this.lanes) {
      const lane = this.lanes[name];
      const v = name === 'score' ? taper(music, USUAL.music) : taper(effects, USUAL.effects);
      lane.volume.setTargetAtTime(lane.level * v, t, 0.03);
      lane.echo.setTargetAtTime(lane.room * v, t, 0.03);
    }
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
    this.muffle.frequency.cancelScheduledValues(t);
    this.hush.gain.cancelScheduledValues(t);
    this.muffle.frequency.setTargetAtTime(on ? MUFFLED.tone : OPEN, t, on ? 0.06 : 0.12);
    this.hush.gain.setTargetAtTime(on ? MUFFLED.level : 1, t, on ? 0.12 : 0.06);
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

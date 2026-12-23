// Overstrung, heard from inside the piano. Give it a live AudioContext or an OfflineAudioContext and call hear() once per tick.
// Every sound is scheduled from ctx.currentTime; there are no timers, so a film rendered by suspending an offline context matches the game.
//
//   foley ─┐
//   score ─┼─ (each also feeds the resonance: the case, and all the open strings singing along) ─ soft ceiling ─ out
//   wire  ─┘   wire is the player's own string; when it speaks, the score and the foley step back
import { bank, nearest, WIRE, FELT } from './bank.js';
import { chance } from './synth.js';
import { hz, above } from './tuning.js';
import { Score } from './score.js';
import { ARENA } from '../sim/arena.js';
export { prepare } from './bank.js';

const TIGHTEN = 5; // semitones a string climbs when drawn all the way back
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const edgeAt = (x, z) => {
  // which rim did a hook bite?
  let best = 0,
    far = 1e9;
  ARENA.forEach(([ax, az], i) => {
    const [bx, bz] = ARENA[(i + 1) % ARENA.length],
      dx = bx - ax,
      dz = bz - az,
      k = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)),
      d = Math.hypot(x - ax - dx * k, z - az - dz * k);
    if (d < far) {
      far = d;
      best = i;
    }
  });
  return best;
};

export class Audio {
  constructor(ctx, dest = ctx.destination) {
    this.ctx = ctx;
    const B = (this.bank = bank(ctx.sampleRate));
    const gain = (v, to) => {
      const g = ctx.createGain();
      g.gain.value = v;
      g.connect(to);
      return g;
    };
    // Soft ceiling: untouched below 0.6, then bends, and can never pass 0.96. The curve spans inputs up to 4.
    const ceil = ctx.createWaveShaper(),
      curve = new Float32Array(8193);
    curve.forEach((_, i) => {
      const x = (i / 4096 - 1) * 4,
        a = Math.abs(x);
      curve[i] = Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.36 * Math.tanh((a - 0.6) / 0.36));
    });
    ceil.curve = curve;
    ceil.connect(dest);
    this.master = gain(1, gain(0.25, ceil));
    const low = ctx.createBiquadFilter();
    low.type = 'highpass';
    low.frequency.value = 28;
    low.connect(this.master);
    const room = ctx.createConvolver();
    room.buffer = B.resonance;
    this.wet = gain(0.55, low);
    room.connect(this.wet);
    this.bus = {};
    for (const [k, dry, wet] of [
      ['wire', 1, 0.34],
      ['foley', 0.8, 0.22],
      ['score', 0.85, 0.4],
      ['last', 1, 0.6],
    ]) {
      const g = gain(dry, low);
      g.connect(gain(wet, room));
      this.bus[k] = g;
    }
    this.duck = { score: gain(1, this.bus.score), foley: gain(1, this.bus.foley) };
    // A hard-driven copy of the big twangs: overtones, so a bass string still speaks through laptop speakers.
    const grit = (this.grit = ctx.createWaveShaper()),
      tone = ctx.createBiquadFilter(),
      g2 = new Float32Array(1025);
    g2.forEach((_, i) => {
      g2[i] = Math.tanh((i / 512 - 1) * 3.2 + 0.25) - Math.tanh(0.25);
    });
    grit.curve = g2;
    tone.type = 'bandpass';
    tone.frequency.value = 700;
    tone.Q.value = 0.5;
    grit.connect(tone);
    tone.connect(gain(0.5, this.bus.wire));
    // Things that sound for as long as they last.
    const loop = (buf, type, bus) => {
      const s = ctx.createBufferSource(),
        f = ctx.createBiquadFilter(),
        g = gain(0, bus),
        p = ctx.createStereoPanner();
      s.buffer = buf;
      s.loop = true;
      f.type = type;
      f.frequency.value = 600;
      s.connect(f);
      f.connect(p);
      p.connect(g);
      s.start();
      return { rate: s.playbackRate, tone: f.frequency, vol: g.gain, pan: p.pan, f };
    };
    this.strain = loop(B.strain, 'lowpass', this.bus.wire);
    this.lead = loop(B.rollLead, 'lowpass', this.duck.foley);
    this.glass = loop(B.rollGlass, 'lowpass', this.duck.foley);
    this.sweep = loop(B.rollLead, 'bandpass', this.duck.foley);
    this.sweep.f.Q.value = 2.5;
    this.score = new Score({
      felt: (n, at, vol, lp, hold) => this.note('felt', n, { at, vol, lp, hold, bus: 'score' }),
      one: (k, at, vol) => this.one(k, { at, vol, bus: 'score' }),
    });
    this.voices = [];
    this.reset();
  }
  reset() {
    for (const v of this.voices) v.stop();
    Object.assign(this, {
      rnd: chance(4242),
      voices: [],
      notes: new Map(),
      foes: new Map(),
      ringing: new Map(),
      last: {},
      wasDraw: 0,
      creak: 0,
      cog: 0,
      teeth: 0,
      chords: 0,
      zip: null,
      tick: -1,
    });
    this.score.reset();
    for (const [g, v] of [
      [this.duck.score.gain, 1],
      [this.duck.foley.gain, 1],
      [this.wet.gain, 0.55],
    ]) {
      g.cancelScheduledValues(this.ctx.currentTime);
      g.setTargetAtTime(v, this.ctx.currentTime, 0.05);
    }
  }
  volume(v) {
    this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.03);
  }

  // ── playing things ─────────────────────────────────────
  play(buf, { at = 0, vol = 1, rate = 1, x = 0, lp = 0, hold = 0, fall = 0, tau = 0.1, bus = 'foley', grit = 0 } = {}) {
    const { ctx } = this,
      s = ctx.createBufferSource(),
      g = ctx.createGain(),
      p = ctx.createStereoPanner();
    at = Math.max(at, ctx.currentTime);
    s.buffer = buf;
    s.playbackRate.value = rate;
    if (fall) {
      s.playbackRate.value = rate * 2 ** (fall / 12);
      s.playbackRate.setTargetAtTime(rate, at, tau);
    }
    p.pan.value = clamp(x / 12, -1, 1) * 0.62;
    g.gain.setValueAtTime(vol, at);
    let head = s;
    if (lp) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.Q.value = 0.3;
      f.frequency.value = Math.min(lp, 18000);
      s.connect(f);
      head = f;
    }
    head.connect(g);
    g.connect(p);
    p.connect(this.duck[bus] || this.bus[bus]);
    if (grit) {
      const d = ctx.createGain();
      d.gain.value = grit;
      g.connect(d);
      d.connect(this.grit);
    }
    let end = at + buf.duration / rate;
    if (hold) {
      g.gain.setTargetAtTime(0, at + hold, hold * 0.35);
      end = Math.min(end, at + hold * 3.4);
    }
    s.start(at);
    s.stop(end);
    const v = {
      end,
      stop: (when = ctx.currentTime, k = 0.04) => {
        if (when < v.end) {
          g.gain.cancelScheduledValues(when);
          g.gain.setTargetAtTime(0, when, k);
          v.end = Math.min(v.end, when + k * 7);
          s.stop(v.end);
        }
      },
    };
    this.voices = this.voices.filter(o => o.end > ctx.currentTime);
    this.voices.push(v);
    if (this.voices.length > 48) this.voices.shift().stop();
    return v;
  }
  one(name, o = {}) {
    let b = this.bank[name];
    if (Array.isArray(b)) b = b[(this.rnd() * b.length) | 0];
    return this.play(b, o);
  }
  note(kind, midi, o = {}) {
    const from = nearest(kind === 'wire' ? WIRE : FELT, midi);
    return this.play(this.bank[kind][from], { ...o, rate: 2 ** ((midi - from) / 12) });
  }
  ok(key, gap) {
    const t = this.ctx.currentTime;
    if (t - (this.last[key] ?? -9) < gap) return false;
    this.last[key] = t;
    return true;
  } // the same sound twice at once is mush, not detail
  vary(d = 0.06) {
    return 1 + (this.rnd() * 2 - 1) * d;
  }
  dip(to, back) {
    if (this.score.off) return;
    const t = this.ctx.currentTime;
    for (const k in this.duck) {
      const g = this.duck[k].gain;
      g.cancelScheduledValues(t);
      g.setTargetAtTime(k === 'foley' ? (1 + to) / 2 : to, t, 0.008);
      g.setTargetAtTime(1, t + 0.12, back);
    }
  }
  own(id, voices) {
    for (const v of this.ringing.get(id) || []) v.stop(undefined, 0.02);
    this.ringing.set(id, voices);
  } // a string sounds one note at a time: playing it again takes over
  name(id) {
    return this.notes.get(id) ?? 50;
  }
  low(n) {
    while (n > 47) n -= 12;
    return n;
  } // a slingshot is always a bass string, whatever octave the note lives in

  hear(W, dt = 1 / 60) {
    if (W.tick < this.tick) this.reset();
    this.tick = W.tick;
    for (const s of W.strings) this.notes.set(s.id, s.note);
    for (const f of W.foes)
      if (!this.foes.has(f.id)) {
        this.foes.set(f.id, { kind: f.kind, x: f.x, z: f.z, gone: 0, mode: f.mode, enter: f.enter });
        if (f.kind === 'metronome') this.one('gears', { vol: 0.3, rate: 0.7, x: f.x });
      }
    for (const e of W.events) this[`on_${e.type}`]?.(e, W);
    this.lasting(W, dt);
    this.score.update(W, dt, this.ctx.currentTime);
  }

  lasting(W, dt) {
    const t = this.ctx.currentTime,
      p = W.player,
      to = (param, v, k = 0.03) => param.setTargetAtTime(v, t, k),
      draw = p.mode === 'hold' ? p.draw || 0 : 0,
      d = Math.abs(draw - this.wasDraw);
    // Drawing: friction hum, climbing with the tension, and the bridge complaining.
    const h = this.strain;
    if (draw > 0.01) {
      to(h.rate, hz(this.low(this.name(p.string)) + TIGHTEN * draw) / 110, 0.02);
      to(h.tone, 260 + 1500 * draw * draw);
      to(h.pan, p.x / 20);
    }
    to(h.vol, draw > 0.01 ? 0.05 * draw + Math.min(0.13, d * 4) : 0, draw > 0.01 ? 0.05 : 0.012);
    this.creak += d * 26 + (draw > 0.85 ? dt * 3 * this.rnd() : 0);
    if (this.creak > 1 && draw) {
      this.creak = -this.rnd() * 0.8;
      this.one('creak', { vol: 0.16 + 0.3 * draw, rate: (0.75 + 0.75 * draw) * this.vary(), x: p.x, bus: 'wire' });
    }
    this.wasDraw = draw;
    if (this.zip && p.mode !== 'fire') {
      this.zip.stop(t, 0.012);
      this.zip = null;
    }
    // Feet, wheels and balls.
    let glass = 0,
      gx = 0,
      arm = 0;
    for (const o of W.foes) {
      const m = this.foes.get(o.id),
        v = Math.hypot(o.x - m.x, o.z - m.z),
        was = m.mode;
      m.x = o.x;
      m.z = o.z;
      m.mode = o.mode;
      m.enter = o.enter;
      m.gone += v;
      if (o.enter > 0) continue;
      if (o.kind === 'thimble' && m.gone > 0.3) {
        m.gone = -this.rnd() * 0.12;
        if (v < 1) this.one('pin', { vol: 0.09 + this.rnd() * 0.07, rate: this.vary(0.12), x: o.x });
      }
      if (o.kind === 'scissors') {
        if (m.gone > 1) {
          m.gone = 0;
          this.one('shear', { vol: 0.12, rate: 1.5 * this.vary(), hold: 0.05, x: o.x });
        }
        if (o.mode === 'open' && was !== 'open') this.one('blades', { vol: 0.34, x: o.x });
      }
      if (o.kind === 'marble' && !o.held && v < 1) {
        const k = clamp(v / Math.max(dt, 1e-3) / 9, 0, 1.3);
        if (k > glass) {
          glass = k;
          gx = o.x;
        }
      }
      if (o.kind === 'metronome') {
        arm = clamp(Math.abs(o.armV || 0) / 3);
        if (o.mode === 'enter') {
          glass = 0.24;
          gx = o.x;
        } // walnut feet dragging over spruce
        if (was === 'enter' && o.mode !== 'enter') {
          this.one('clunk', { vol: 0.6, rate: 0.8, x: o.x });
          this.one('thump', { vol: 0.6, x: o.x });
        }
        if (o.mode === 'open' && (this.cog += dt) > 0.085) {
          this.cog = 0;
          this.teeth++;
          this.one('pin', { vol: this.teeth % 4 ? 0.13 : 0.24, rate: 0.62 + (this.teeth % 4) * 0.05, x: o.x });
        } // the escapement, naked
      }
    }
    const g = this.glass,
      l = this.lead,
      s = this.sweep,
      live = W.shots.filter(o => !o.held).length;
    to(g.vol, glass * 0.3);
    to(g.rate, 0.45 + glass * 0.8);
    to(g.tone, 300 + glass * 2600);
    to(g.pan, gx / 20);
    to(l.vol, live ? Math.min(0.09, 0.035 + live * 0.007) : 0, 0.05);
    to(l.tone, 1300);
    to(s.vol, arm * 0.22, 0.06);
    to(s.tone, 180 + arm * 500);
    to(s.rate, 0.4 + arm * 0.5);
  }

  // ── the string ─────────────────────────────────────────
  on_fire({ x }) {
    this.zip?.stop();
    this.zip = this.one('zip', { vol: 0.34, rate: 1.05 * this.vary(0.04), x, bus: 'wire' });
  }
  on_bite({ string, x, z }) {
    const i = edgeAt(x, z);
    this.one(i > 1 && i < 8 ? 'biteIron' : 'biteWood', { vol: 0.42, rate: this.vary(), x, bus: 'wire' });
    if (this.ok(`taut${string}`, 0.02))
      this.note('wire', this.name(string), { vol: 0.1, lp: 1800, hold: 0.25, x, bus: 'wire' });
  }
  on_catch({ string, x, count = 1, heavy }) {
    if (heavy) {
      this.one('glass', { vol: 0.5, rate: 0.55, lp: 4500, x, bus: 'wire' });
      this.one('thump', { vol: 0.6, x, bus: 'wire' });
      this.note('wire', this.low(this.name(string)), {
        vol: 0.34,
        lp: 900,
        hold: 0.3,
        fall: 2,
        tau: 0.08,
        x,
        bus: 'wire',
      });
      this.last.catch = this.ctx.currentTime;
      return;
    }
    if (this.ok('catch', 0.03))
      this.one('thup', {
        vol: 0.5,
        rate: 2 ** ((this.low(this.name(string)) + Math.min(7, count - 1) - 41) / 12),
        x,
        bus: 'wire',
      });
  }
  on_loose({ string, x, power = 0.5, count = 0 }) {
    const n = this.name(string),
      deep = this.low(n),
      p = clamp(power),
      hold = 0.5 + p * 1.1,
      o = { x, bus: 'wire', fall: TIGHTEN * Math.max(p, 0.15), tau: 0.05 + p * 0.07 };
    this.own(string, [
      this.note('wire', deep, { ...o, vol: 0.42 + p * 0.36, lp: 700 + p * 6500, hold, grit: 0.25 + p * 0.75 }),
      this.note('wire', n > deep ? n : n + 12, { ...o, vol: 0.2 + p * 0.16, lp: 1500 + p * 5000, hold: hold * 0.7 }),
    ]);
    this.one('thump', { vol: 0.22 + p * 0.45, x, bus: 'wire' });
    if (p > 0.35) this.one('air', { vol: 0.3 * p, rate: 0.9 + p * 0.5, x, bus: 'wire' });
    if (count) this.one('lead', { vol: Math.min(0.5, 0.2 + count * 0.06), x, bus: 'wire' });
    this.dip(1 - 0.65 * p, 0.45);
  }
  // Batted off a standing string: short and bright. Off a string laid at the last instant: it sings, with its harmonics above it.
  on_twang({ string, x, speed = 8, parry }) {
    if (!this.ok(`twang${string}${!!parry}`, 0.045)) return;
    let n = this.name(string);
    while (n < 57) n += 12;
    const k = clamp(speed / 16, 0.35, 1),
      t = this.ctx.currentTime;
    if (parry) {
      this.note('wire', n, { vol: 0.62, lp: 14000, hold: 0.5, fall: 1.2, tau: 0.03, x, bus: 'wire', grit: 0.3 });
      this.note('wire', n + 12, { at: t + 0.018, vol: 0.3, hold: 0.6, x: x - 4, bus: 'wire' });
      this.note('wire', Math.min(98, above(n, 3) + 12), { at: t + 0.05, vol: 0.24, hold: 0.7, x: x + 4, bus: 'wire' });
      this.one('biteIron', { vol: 0.26, rate: 1.4, x, bus: 'wire' });
      this.dip(0.45, 0.4);
    } else {
      this.note('wire', n, { vol: 0.42 * k + 0.12, lp: 9000, hold: 0.13, fall: 0.7, tau: 0.02, x, bus: 'wire' });
      this.one('pin', { vol: 0.2 * k, x, bus: 'wire' });
      if (this.ok('twangdip', 0.1)) this.dip(0.75, 0.2);
    }
  }
  on_pluck({ string, x, amp = 0.5 }) {
    if (this.ok(`pluck${string}`, 0.05))
      this.own(string, [
        this.note('wire', this.name(string), {
          vol: 0.16 + 0.34 * clamp(amp),
          lp: 900 + 2200 * clamp(amp),
          hold: 0.8,
          x,
          bus: 'wire',
        }),
      ]);
  }
  on_cut({ string, x }) {
    this.own(string, []);
    this.zip?.stop();
    this.zip = null;
    if (this.ok('cut', 0.05)) {
      this.one('spang', { vol: 0.8, rate: this.vary(0.08), x, bus: 'wire' });
      this.dip(0.35, 0.5);
    }
  }
  on_gone({ string }) {
    this.own(string, []);
    if (this.ok('gone', 0.08)) this.one('whip', { vol: 0.3, rate: this.vary(), bus: 'wire' });
  }
  // The reward: every string around the space, spoken as one rolled chord, low to high, with its own octave blooming above.
  // Chords can come thick and fast, so a full one has to be earned by a little quiet. Close on another's heels it is shorter and drier,
  // and turned one inversion higher: a run of them climbs instead of piling up.
  on_chord({ notes = [] }) {
    const t = this.ctx.currentTime,
      gap = t - (this.last.chord ?? -9);
    if (!notes.length || !this.ok('chord', 0.09)) return;
    const full = clamp((gap - 0.6) / 3.4),
      all = [...new Set(notes)].sort((a, b) => a - b).slice(0, 5);
    this.chords = gap < 4 ? Math.min(4, this.chords + 1) : 0;
    while (all[0] > 55) {
      all[0] -= 12;
      all.sort((a, b) => a - b);
    }
    for (let k = 2; all.length < 4; k++) {
      const n = above(all[0], k);
      if (!all.includes(n)) all.push(n);
    } // one string alone still deserves a whole chord
    all.sort((a, b) => a - b);
    for (let i = 0; i < this.chords; i++) {
      const n = all.shift() + 12;
      if (!all.includes(n) && n < 90) all.push(n);
      all.sort((a, b) => a - b);
    }
    const v = (0.58 + 0.22 * full) / Math.sqrt(all.length),
      hold = 0.5 + 1.3 * full,
      voices = [];
    all.forEach((n, i) => {
      const x = (i / Math.max(1, all.length - 1) - 0.5) * 12,
        at = t + i * (0.018 + 0.016 * full);
      voices.push(this.note('wire', n, { at, vol: v, lp: 7000, hold, x, bus: 'wire' }));
      if (full > 0.5 || n === all.at(-1))
        voices.push(
          this.note('wire', Math.min(98, n + 12), {
            at: at + 0.05,
            vol: v * 0.36,
            lp: 9000,
            hold: hold * 0.9,
            x: -x,
            bus: 'wire',
          }),
        );
    });
    if (full > 0.5) voices.push(this.note('felt', this.low(all[0]), { vol: 0.34, lp: 1200, hold: 2, bus: 'wire' }));
    this.own('chord', voices);
    this.one('knock', { vol: 0.2 + 0.15 * full, bus: 'wire' });
    this.dip(0.65 - 0.25 * full, 0.4 + 0.7 * full);
  }

  // ── the player ─────────────────────────────────────────
  // One hit point back: a tuning pin turned three times with the string sounding, and on the third it comes true.
  on_mend({ x }) {
    const t = this.ctx.currentTime + 0.5;
    [
      [-5, 0],
      [-2.2, 0.42],
      [-0.4, 0.84],
    ].forEach(([flat, at], i) => {
      this.note('wire', 57, {
        at: t + at,
        vol: 0.2 + i * 0.05,
        fall: flat,
        tau: i < 2 ? 0.9 : 0.12,
        lp: 3200,
        hold: i < 2 ? 0.26 : 1.5,
        x,
        bus: 'wire',
      });
      for (let k = 0; k < 3; k++)
        this.one('creak', { at: t + at + 0.09 + k * 0.05, vol: 0.2, rate: 0.7 + i * 0.12 + k * 0.04, x, bus: 'wire' });
    });
    this.note('wire', 69, { at: t + 1.02, vol: 0.13, hold: 1.2, x, bus: 'wire' });
  }
  on_dash({ x, arrow }) {
    this.one('air', { vol: arrow ? 0.6 : 0.36, rate: arrow ? 1 : 1.5, x });
    this.one('zip', { vol: 0.1, rate: 1.7, hold: 0.08, x });
  }
  on_step({ x }) {
    this.one('step', { vol: 0.11, rate: this.vary(0.12), x });
  }
  on_hurt({ x }) {
    this.one('slap', { vol: 0.75, x });
    this.dip(0.3, 0.9);
  }

  // ── the things ─────────────────────────────────────────
  on_spit({ x }) {
    this.one('spit', { vol: 0.42, rate: this.vary(), x });
  }
  // `heavy` covers glass on iron, steel points landing, and shot turned away by the boss's case: ask who is standing there.
  on_bump({ x, z, speed = 5, heavy }, W) {
    const fell = W.foes.find(
      f => !(f.enter > 0) && this.foes.get(f.id)?.enter > 0 && Math.hypot(f.x - x, f.z - z) < 0.5,
    );
    if (fell) return this.land(fell.kind, x);
    if (!this.ok(heavy ? 'clack' : 'bump', 0.035)) return;
    const k = clamp(speed / 14, 0.15, 1),
      who = heavy && W.foes.find(f => f.kind !== 'marble' && Math.hypot(f.x - x, f.z - z) < 2.2)?.kind;
    if (who === 'scissors') {
      this.one('shear', { vol: 0.34, rate: 0.9, hold: 0.25, x });
      this.one('lead', { vol: 0.3, x });
      return;
    }
    if (who === 'metronome') {
      this.one('knock', { vol: 0.4, x });
      this.one('tick', { vol: 0.3, rate: 0.8, x });
      return;
    }
    this.one(heavy ? 'glass' : 'lead', {
      vol: (heavy ? 0.55 : 0.34) * k,
      rate: this.vary() * (heavy ? 0.9 : 1),
      lp: 1500 + 9000 * k,
      x,
    });
  }
  // Dropped in from above, each on its own weight.
  land(kind, x) {
    const t = this.ctx.currentTime,
      hit = (name, after, o) => this.one(name, { at: t + after, x, ...o });
    if (kind === 'thimble') {
      hit('thimble', 0, { vol: 0.34, rate: 0.9, hold: 0.09 });
      hit('lead', 0, { vol: 0.34 });
      for (let i = 0; i < 4; i++) hit('pin', 0.02 + i * 0.023, { vol: 0.2, rate: this.vary(0.2) });
    } else if (kind === 'marble') {
      hit('glass', 0, { vol: 0.55, rate: 0.72 });
      hit('thump', 0, { vol: 0.62, bus: 'foley' });
      hit('glass', 0.15, { vol: 0.24, rate: 0.75 });
      hit('glass', 0.23, { vol: 0.12, rate: 0.76 });
    } else {
      hit('shear', 0, { vol: 0.42, rate: 0.8, hold: 0.3 });
      hit('knock', 0, { vol: 0.5 });
      hit('shear', 0.045, { vol: 0.24, rate: 1.12, hold: 0.16 });
      hit('lead', 0.045, { vol: 0.35 });
    }
  }
  on_snip({ x }) {
    this.one('snip', { vol: 0.6, x });
  }
  on_hit({ foe, x, dmg = 1 }) {
    if (!this.ok(`hit${foe}`, 0.04)) return;
    const kind = this.foes.get(foe)?.kind,
      vol = clamp(0.36 + dmg * 0.09, 0, 0.7),
      o = { vol, x, rate: this.vary(0.05) };
    if (kind === 'marble') this.one('glass', o);
    else if (kind === 'scissors') this.one('shear', { ...o, hold: 0.4 });
    else if (kind === 'metronome') {
      this.one('knock', { ...o, vol: vol * 1.2 });
      this.one('tick', { ...o, rate: 0.7 });
    } else this.one('thimble', o);
  }
  // Beaten, each thing drops back into being the ordinary object it was, a piece at a time.
  on_die({ foe, kind = this.foes.get(foe)?.kind, x }) {
    const t = this.ctx.currentTime,
      scatter = (name, n, from, len, vol) => {
        for (let i = 0; i < n; i++) {
          const k = i / n;
          this.one(name, {
            at: t + from + len * k ** 1.3 + this.rnd() * 0.03,
            vol: vol * (1 - k * 0.7),
            rate: this.vary(0.2),
            x: x + (this.rnd() - 0.5) * 7,
          });
        }
      };
    const settle = (name, n, at, gap, by, vol, fade, o) => {
      for (let i = 0; i < n; i++, at += gap, gap *= by)
        this.one(name, { at: t + at, vol: vol * fade ** i, x: x + i * 0.2, ...o });
    }; // bouncing or spinning to rest, quicker and quieter
    if (kind === 'thimble') {
      this.one('thimble', { vol: 0.5, rate: 0.85, x });
      scatter('pin', 6, 0.08, 0.6, 0.3);
      settle('thimble', 9, 0.2, 0.17, 0.8, 0.24, 0.86, { rate: 1.05, hold: 0.07 });
    } else if (kind === 'marble') {
      this.one('glass', { vol: 0.7, rate: 0.8, x });
      settle('glass', 7, 0.16, 0.2, 0.74, 0.4, 0.72, { rate: 0.95 });
    } else if (kind === 'scissors') {
      this.one('snip', { vol: 0.5, rate: 0.8, x });
      this.one('shear', { at: t + 0.16, vol: 0.5, rate: 0.72, x: x - 1 });
      this.one('shear', { at: t + 0.33, vol: 0.38, rate: 0.93, x: x + 2 });
      scatter('pin', 3, 0.42, 0.35, 0.3);
    } else {
      this.one('crack', { vol: 0.95, x });
      this.one('clunk', { at: t + 0.22, vol: 0.7, x });
      this.one('gears', { at: t + 0.3, vol: 0.5, x });
      this.one('crack', { at: t + 0.7, vol: 0.55, rate: 0.75, x: x + 3 });
      scatter('pin', 9, 0.5, 1.5, 0.36);
      this.one('shear', { at: t + 1.05, vol: 0.3, rate: 0.6, x: x - 4 });
      this.one('thump', { at: t + 0.72, vol: 0.8, x });
    }
  }
  on_wave({ n = 1 }) {
    this.score.wave(n - 1);
    const t = this.ctx.currentTime;
    this.note('felt', 26, { at: t, vol: 0.62, lp: 1400, bus: 'score' });
    this.note('felt', 38, { at: t + 0.015, vol: 0.3, lp: 1400, bus: 'score' });
    this.one('scrape', { vol: 0.14 + n * 0.03, bus: 'score' });
  }
  on_tick({ side = 0, phase = 1, foe }) {
    this.one(side > 0 ? 'tick' : 'tock', {
      vol: 0.5 + phase * 0.05,
      x: (this.foes.get(foe)?.x || 0) + (side > 0 ? 5 : -5),
    });
  }
  on_jam({ foe, string }) {
    const x = this.foes.get(foe)?.x || 0;
    this.one('clunk', { vol: 0.85, x });
    this.one('creak', { vol: 0.5, rate: 0.5, x });
    this.own(string, [
      this.note('wire', this.low(this.name(string)), {
        vol: 0.5,
        fall: -3,
        tau: 0.25,
        lp: 2500,
        hold: 0.9,
        x,
        bus: 'wire',
      }),
    ]);
    this.dip(0.4, 0.6);
  }
  on_open({ x }) {
    const t = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) this.one('creak', { at: t + i * 0.035, vol: 0.3, rate: 1.9 + i * 0.25, x });
    this.one('slab', { at: t + 0.13, vol: 0.95, x });
    this.one('gears', { at: t + 0.16, vol: 0.55, x });
    this.dip(0.5, 0.4);
  }
  on_phase({ foe }) {
    const x = this.foes.get(foe)?.x || 0,
      t = this.ctx.currentTime;
    this.one('crack', { vol: 0.8, x });
    this.one('gears', { at: t + 0.2, vol: 0.45, x });
    this.one('scrape', { at: t + 0.3, vol: 0.34, bus: 'score' });
  }

  // ── the end ────────────────────────────────────────────
  hush(k) {
    this.score.off = true;
    const t = this.ctx.currentTime,
      g = this.duck.score.gain;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(0, t, k);
    return t;
  }
  on_won() {
    const t = this.hush(0.08),
      end = t + 3.4;
    this.wet.gain.setTargetAtTime(0, t + 1.6, 0.25);
    this.wet.gain.setTargetAtTime(0.8, end - 0.1, 0.01);
    this.note('felt', 26, { at: end, vol: 0.38, lp: 1500, bus: 'last' });
    this.note('felt', 38, { at: end + 0.01, vol: 0.32, lp: 1800, bus: 'last' });
    this.note('felt', 57, { at: end + 0.03, vol: 0.2, lp: 2200, bus: 'last' });
  }
  on_lost() {
    const t = this.hush(0.15);
    this.one('spang', { vol: 0.75, rate: 0.62, bus: 'last' });
    this.note('wire', 26, { at: t + 0.05, vol: 0.6, fall: 7, tau: 0.5, lp: 1200, bus: 'last' });
  }
}

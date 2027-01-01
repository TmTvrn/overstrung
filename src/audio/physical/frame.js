/** Same fixed-size frame for the audio thread, offline films and the listening bench.
 * Slots include four standing wires plus room for retiring tails. */
import { clamp } from '../../shared/math.js';
import { Soundboard } from './board.js';
import { REFINED, Wire } from './wire.js';
import { Song } from './song.js';
import { TONES } from './tones.js';

// Positive solos select a wire id. Negative solos isolate a physical contribution in the lab.
export const BOARD = -1,
  SURFACE = -2,
  AXIAL = -3;

const PARTING = 0.04; // time constant of a song that is no longer wanted

export class Frame {
  constructor(sr, { quality = 'high', piano = REFINED, seed = 4242 } = {}) {
    this.sr = sr;
    this.seed = seed;
    piano = { ...piano, tone: null }; // shared by every wire, so one change does for all of them
    this.piano = piano;
    this.board = new Soundboard(sr, quality === 'low');
    this.tune(0);
    this.bridge = clamp(piano.bridge, 0, 4);
    this.bite = 0.23 / (piano.strike ?? 1); // an end going home is as it was, however hard the lead comes
    this.wires = Array.from({ length: 8 }, () => new Wire(sr, quality === 'low', piano));
    this.songs = Array.from({ length: quality === 'low' ? 8 : 12 }, () => new Song(sr, quality === 'low', piano));
    this.sounding = new Array(this.wires.length + this.songs.length);
    // What has been asked for but isn't due yet: a chord is rolled, a tuning pin takes its time.
    this.due = Array.from({ length: 48 }, () => ({ at: 0, what: null }));
    this.now = 0; // seconds
    this.stolen = 0; // tails cut short to make room,
    this.refused = 0; // and wires there was no room for
    this.fault = false; // something came out that isn't a number
  }

  reset() {
    this.board.reset();
    for (let i = 0; i < this.wires.length; i++) this.wires[i].active = false;
    for (let i = 0; i < this.songs.length; i++) this.songs[i].stop();
    this.forget();
    this.now = 0;
    this.stolen = this.refused = 0;
    this.fault = false;
  }

  /** Another instrument: those begun from here on are its. What still rings goes on as it was, but in the new box. */
  tune(n) {
    const { piano } = this;
    const tone = (piano.tone = TONES[n] || null);
    this.body = tone ? tone.body : piano.body;
    this.ceiling = (piano.refined ? 1.8 : 0.8) * (tone ? tone.drive : 1);
    this.level = (piano.level ?? 1) * (tone ? tone.level : 1);
    this.board.build(tone ? tone.size : 1, tone ? tone.skin : 1);
  }
  /** The game they belonged to is over. They ring out under a hand while the next one's begin beside them. */
  leave() {
    for (let i = 0; i < this.wires.length; i++) {
      const w = this.wires[i];
      if (w.active) w.leave();
    }
    for (let i = 0; i < this.songs.length; i++) if (this.songs[i].active) this.songs[i].hush(PARTING);
    this.forget();
  }
  forget() {
    for (let i = 0; i < this.due.length; i++) this.due[i].what = null;
  }

  /** Keep it until its time comes. With no room left it is said now: early is better than never. */
  later(e) {
    for (let i = 0; i < this.due.length; i++) {
      const d = this.due[i];
      if (d.what) continue;
      d.at = this.now + e.after;
      d.what = e;
      return true;
    }
    return false;
  }
  sing(e) {
    let song = this.songs[0];
    for (let i = 0; i < this.songs.length && song.active; i++) {
      const s = this.songs[i];
      if (!s.active || s.main.energy < song.main.energy) song = s;
    }
    song.start(e);
  }
  hush(key, k) {
    for (let i = 0; i < this.songs.length; i++) if (this.songs[i].id === key) this.songs[i].hush(k);
    for (let i = 0; i < this.due.length; i++) if (this.due[i].what?.key === key) this.due[i].what = null;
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
    if (e.type === 'tone') return this.tune(e.n);
    if (e.after > 0 && this.later(e)) return;
    this.say(e);
  }
  say(e) {
    if (e.type === 'sing') return this.sing(e);
    if (e.type === 'swell') return; // only Blood's know how
    if (e.type === 'hush') return this.hush(e.key, e.k);
    let w = this.get(e.id);
    if (!w && e.type === 'strum') return; // it has come down since
    if (!w && Number.isFinite(e.note)) w = this.open(e.id, e.note, e.pan);
    if (!w) return;
    if (e.wear) w.tire(e.wear);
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
      case 'strum':
        w.strum(e.u, e.amp);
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
    const { ceiling, level } = this;
    const dt = (end - start) / this.sr;
    for (let i = 0; i < this.due.length; i++) {
      const { at, what } = this.due[i];
      if (!what || at > this.now) continue;
      this.due[i].what = null;
      this.say(what);
    }
    this.now += dt;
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
    for (let i = 0; i < this.songs.length; i++) {
      const s = this.songs[i];
      if (!s.active) continue;
      s.prepare(dt);
      if (!s.active) continue;
      sounding[count++] = s;
      pan += s.pan;
      bridge += s.flux;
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
      left[i] = level * ceiling * Math.tanh(l / ceiling);
      right[i] = level * ceiling * Math.tanh(r / ceiling);
    }
  }
}

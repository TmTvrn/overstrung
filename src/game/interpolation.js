/** The rules move sixty times a second; screens don't. This keeps the last two ticks and shows the view any moment between them,
    as one long-lived world of the same shape, so motion is smooth at any rate and nothing is allocated to do it. */
import { lerp, turn } from '../shared/math.js';
import { DT } from '../sim/index.js';

/** What moves in a straight line from tick to tick, and what turns. Everything else is simply copied. */
const PLAYER = { slides: ['x', 'z', 'vx', 'vz', 'draw'], turns: ['aim'] };
const ENEMY = {
  slides: [
    'x',
    'z',
    'vx',
    'vz',
    'enter',
    'modeT',
    'tilt',
    'gape',
    'bob',
    'spin',
    'twist',
    'leap',
    'high',
    'fly',
    'ring',
    'lidX',
    'lidZ',
    'lidH',
    'paid',
    'swung',
  ],
  turns: ['face', 'arm'],
};
const SHOT = { slides: ['x', 'z', 'spent'], turns: [], snaps: ['mine', 'held'] }; // a bat, a catch or a throw puts it somewhere new
const CHARM = { slides: ['x', 'z', 'age'], turns: [] };
const STRING = { slides: ['la', 'lb', 'pull', 'amp', 'gone'], turns: [] };

/** One thing, seen between two ticks. */
class Mirror {
  constructor(kind, bends) {
    this.kind = kind;
    this.seen = {};
    this.was = {};
    this.now = {};
    this.bend = bends ? { was: [0, 0], now: [0, 0], seen: [0, 0] } : null;
    this.fresh = true;
    this.stamp = 0;
  }
  take(from) {
    const { was, now, bend } = this;
    const { slides, turns, snaps } = this.kind;
    if (snaps)
      for (let i = 0; i < snaps.length; i++) {
        if (from[snaps[i]] !== now[snaps[i]]) this.fresh = true;
        now[snaps[i]] = from[snaps[i]];
      }
    for (let i = 0; i < slides.length; i++) {
      const k = slides[i];
      was[k] = this.fresh ? from[k] : now[k];
      now[k] = from[k];
    }
    for (let i = 0; i < turns.length; i++) {
      const k = turns[i];
      was[k] = this.fresh ? from[k] : now[k];
      now[k] = from[k];
    }
    if (bend) {
      const last = this.fresh ? from.bend : bend.now;
      bend.was[0] = last[0];
      bend.was[1] = last[1];
      bend.now[0] = from.bend[0];
      bend.now[1] = from.bend[1];
    }
    this.fresh = false;
  }
  show(from, k) {
    const { seen, was, now, bend } = this;
    const { slides, turns } = this.kind;
    Object.assign(seen, from);
    for (let i = 0; i < slides.length; i++) {
      const key = slides[i];
      if (now[key] !== undefined) seen[key] = lerp(was[key], now[key], k);
    }
    for (let i = 0; i < turns.length; i++) {
      const key = turns[i];
      if (now[key] !== undefined) seen[key] = was[key] + turn(was[key], now[key]) * k;
    }
    if (bend) {
      bend.seen[0] = lerp(bend.was[0], bend.now[0], k);
      bend.seen[1] = lerp(bend.was[1], bend.now[1], k);
      seen.bend = bend.seen;
    }
    return seen;
  }
}

/** Mirrors for a list whose members come and go, matched by id. */
class Crowd {
  constructor(kind, bends = false) {
    this.kind = kind;
    this.bends = bends;
    this.by = new Map();
    this.seen = [];
    this.stamp = 0;
  }
  take(list) {
    this.stamp++;
    for (let i = 0; i < list.length; i++) {
      let m = this.by.get(list[i].id);
      if (!m) this.by.set(list[i].id, (m = new Mirror(this.kind, this.bends)));
      m.stamp = this.stamp;
      m.take(list[i]);
    }
    if (this.by.size > list.length) this.by.forEach(this.forget, this);
  }
  forget(m, id) {
    if (m.stamp !== this.stamp) this.by.delete(id);
  }
  show(list, k) {
    this.seen.length = list.length;
    for (let i = 0; i < list.length; i++) this.seen[i] = this.by.get(list[i].id).show(list[i], k);
    return this.seen;
  }
}

export class Interpolation {
  constructor() {
    this.player = new Mirror(PLAYER);
    this.enemies = new Crowd(ENEMY);
    this.shots = new Crowd(SHOT);
    this.charms = new Crowd(CHARM);
    this.strings = new Crowd(STRING, true);
    this.F = { heard: [] };
  }
  /** After every tick. */
  take(W) {
    this.player.take(W.player);
    this.enemies.take(W.enemies);
    this.shots.take(W.shots);
    this.charms.take(W.charms);
    this.strings.take(W.strings);
    for (let i = 0; i < W.events.length; i++) this.F.heard.push(W.events[i]);
  }
  /** Before every picture. k: 0 is the tick before last, 1 the last. */
  show(W, k) {
    const { F } = this;
    const { heard } = F;
    Object.assign(F, W);
    F.heard = heard;
    F.t = W.t - (1 - k) * DT;
    F.player = this.player.show(W.player, k);
    F.enemies = this.enemies.show(W.enemies, k);
    F.charms = this.charms.show(W.charms, k);
    F.shots = this.shots.show(W.shots, k);
    F.strings = this.strings.show(W.strings, k);
    return F;
  }
  /** The picture has been made; what was heard has been answered. */
  done() {
    this.F.heard.length = 0;
  }
}

/** Who speaks for the wires. Where the browser allows it every wire is worked out as you touch it, on the audio thread, in the files beside
    this one. Until that is ready, and whenever it can't be had, the engine it replaces goes on exactly as before: nothing about it has been taken out.

    There is one flag, `active`. The handful of sounds a wire now makes for itself are played with `silent: wires.active`, and nothing
    else asks. So the two can never both be heard, nor neither: when anything goes wrong the flag drops first and the rest is tidying. */
import { clamp } from '../../shared/math.js';
import { WIDE, nearness } from '../voices.js';
import { placeOf } from '../blood/places.js';
import { commands, connectStrings } from './port.js';

export const LEVEL = 1.5; // brings a hard throw to where the mix was balanced for one
export const GRIT = 0.18; // how much of it goes through the overtones for small speakers
const SUNG = 1.25; // a sung note against a recording of the same
const NEVER = -9;

/** 'live' is worked out in Blood (../blood), and in JavaScript where that can't be had. 'classic' is the engine both replace. From the address
    bar only, for listening tests: 'js' is never Blood, and 'first' is the study it all grew out of. */
const WAYS = { live: { blood: true }, js: {}, first: { first: true } };

/** Every wire up is straight and out of your hands, so there is no motion the new voice would have to take over halfway. */
const settled = W => W.strings.every(s => s.mode === 'set' || s.mode === 'gone');

export class Wires {
  constructor(audio) {
    this.audio = audio;
    this.active = false;
    this.route = null; // { node, out, send, ready }: the one that is, or is about to be, heard
    this.turn = 0; // counts beginnings, so that one overtaken by the next can't come in late
    this.asked = ''; // what the settings last wanted
    this.heard = NEVER; // the last tick it was told of
    this.batch = []; // what there is to tell it this tick
    this.tone = 0; // whose wires it was last told they are,
    this.place = -1; // and at which stop
    this.songs = 0; // counts them, so that each can be let go by name
    this.notes = null; // offline, everything it is told and when: see write()
  }

  // ── which of them ─────────────────────────────────────────────────────────
  /** From the settings. Asking for the same again changes nothing, even if it failed: the player can turn it off and on to try once more. */
  choose({ strings = 'classic', quality }) {
    const fine = quality === 'low' ? 'low' : 'high';
    if (this.asked === strings + fine) return;
    this.asked = strings + fine;
    this.start({ way: strings, quality: fine });
  }
  /** Resolves true once it is joined up. Offline that is all; live it still has to rehearse, and is heard from the first tick after that
      with nobody's hands on a wire. `timeline`: offline, everything that will happen, since messages can't be relied on to arrive in time. */
  async start({ way = 'live', quality = 'high', timeline } = {}) {
    const turn = ++this.turn;
    const { ctx, mixer, live } = this.audio;
    this.stop();
    if (!WAYS[way]) return false;
    const out = mixer.level(LEVEL, mixer.lanes.wire.in);
    const send = mixer.level(GRIT, mixer.grit);
    out.connect(send);
    const route = { node: null, out, send, way, quality, blood: false, ready: false, failed: false };
    route.node = await connectStrings(ctx, out, {
      ...WAYS[way],
      quality,
      timeline,
      live,
      seed: 4242,
      onFailure: () => this.fail(route),
      onWord: word => this.told(route, word),
    });
    if (!route.node || route.failed || turn !== this.turn) {
      this.unplug(route);
      return false;
    }
    this.route = route;
    this.tone = 0;
    this.place = -1;
    this.active = !live;
    return true;
  }
  /** Back to the other engine at once; what this one was sounding is let ring out under a hand. */
  stop() {
    const { route } = this;
    this.active = false;
    this.route = null;
    route?.node.port.postMessage([{ type: 'end' }]);
  }
  fail(route) {
    route.failed = true;
    if (route !== this.route) return;
    this.active = false;
    this.route = null;
    this.unplug(route);
    // It was Blood that broke, and the same wires can be had without it.
    if (route.blood && this.audio.live) this.start({ way: 'js', quality: route.quality });
  }
  /** What the audio thread has to say for itself. */
  told(route, word) {
    if (word === 'ended') this.unplug(route);
    if (word === 'blood') route.blood = true;
    if (route !== this.route) return;
    if (word === 'ready') route.ready = true;
    // More than this machine can do: once more with half the partials, and if that is too many, not at all.
    if (word === 'late') this.start({ way: route.quality === 'low' ? 'classic' : route.way, quality: 'low' });
  }
  unplug({ node, out, send }) {
    if (node) {
      node.onprocessorerror = node.port.onmessage = null;
      node.port.close();
      node.disconnect();
    }
    out.disconnect();
    send.disconnect();
  }

  // ── what happens to them ──────────────────────────────────────────────────
  /** A new game: at its first tick the old one's wires are let go. */
  reset() {
    this.heard = NEVER;
  }
  /** Once a tick, before anything else hears of it, so that both engines agree whose tick it is. */
  tick(W) {
    this.batch.length = 0;
    if (this.notes) {
      this.strung(W);
      commands(W, this.batch);
    }
    if (!this.route || !this.audio.live || W.tick === this.heard) return;
    if (!this.active) {
      if (!this.route.ready || !settled(W)) return;
      this.active = true;
      this.heard = NEVER;
    }
    // Another game, or it missed some of this one (a sleeping tab): it can't know what has come down since, and starts from what stands.
    const lost = W.tick !== this.heard + 1;
    if (lost) this.batch.push({ type: 'leave' });
    this.strung(W);
    if (lost) this.batch.push(...this.standing(W));
    this.heard = W.tick;
    commands(W, this.batch);
  }
  /** Which instrument they are on (tones.js) and at which stop of it (../blood/places.js), when that changes. */
  strung({ instrument = 0, area }) {
    if (instrument !== this.tone) this.batch.push({ type: 'tone', n: (this.tone = instrument) });
    const place = placeOf(area);
    if (place !== this.place) this.batch.push({ type: 'place', n: (this.place = place) });
  }
  /** And once after everything else, with whatever that asked to be sung. */
  tell() {
    const { batch, notes, route, active } = this;
    if (!batch.length) return;
    if (notes) notes.push({ frame: Math.round(this.audio.now * this.audio.ctx.sampleRate), commands: batch.slice() });
    else if (active && this.audio.live) route.node.port.postMessage(batch);
    batch.length = 0;
  }
  /** A note that belongs to none of your wires: a chord's, a parry's, a tuning pin's. `options` as for a recording of one (voices.js).
      Returns what hush() lets go of. */
  sing(note, { at = 0, vol = 1, x = 0, z = 0, lp, hold, fall, tau }) {
    const key = ++this.songs;
    const pan = clamp(x / 12, -1, 1) * WIDE;
    const after = Math.max(0, at - this.audio.now);
    this.batch.push({ type: 'sing', key, after, note, pan, vol: SUNG * vol * nearness(z), lp, hold, fall, tau });
    return { song: key };
  }
  /** Notes nobody strikes: the other strings in the instrument take them up from what has just been played, and let them go again.
      Only Blood's wires can; with any other there is nothing, and nothing is missed. */
  bloom(notes, { vol = 0.3, x = 0, after = 0.12 } = {}) {
    if (!this.active) return;
    const pan = clamp(x / 12, -1, 1) * WIDE;
    for (const note of notes)
      this.batch.push({ type: 'swell', key: ++this.songs, after, note, pan, vol, rise: 0.5, hold: 1.3, tau: 0.5 });
  }
  hush({ song }, k) {
    this.batch.push({ type: 'hush', key: song, k });
  }
  /** For the tools, which have to know the whole of a run before they can render it: play it through once with this on, and what comes
      back is the `timeline` that start() wants. */
  write() {
    this.active = true;
    this.tone = 0;
    this.place = -1;
    return (this.notes = []);
  }
  standing(W) {
    const up = W.strings.filter(s => s.mode === 'set');
    return up.map(s => ({
      type: 'open',
      id: s.id,
      note: s.note,
      pan: (s.a[0] + s.b[0]) / 36,
      span: Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]),
    }));
  }
}

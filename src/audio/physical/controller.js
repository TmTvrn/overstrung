/** Who speaks for the wires. Where the browser allows it every wire is worked out as you touch it, on the audio thread, in the files beside
    this one. Until that is ready, and whenever it can't be had, the engine it replaces goes on exactly as before: nothing about it has been taken out.

    There is one flag, `active`. The handful of sounds a wire now makes for itself are played with `silent: wires.active`, and nothing
    else asks. So the two can never both be heard, nor neither: when anything goes wrong the flag drops first and the rest is tidying. */
import { commands, connectStrings } from './port.js';

export const LEVEL = 1.5; // brings a hard throw to where the mix was balanced for one
export const GRIT = 0.18; // how much of it goes through the overtones for small speakers
const NEVER = -9;

/** 'classic' is the engine it replaces. 'first' and 'hybrid' are only for listening tests, and only from the address bar: see README.md. */
const WAYS = {
  live: { study: true },
  first: { study: false },
  hybrid: { study: true, sampled: true },
};
export const isWay = way => way === 'classic' || way in WAYS;

/** The one real upright there is to compare with. Not part of the game: lab/prepare-knight.py fetches it. Without it 'hybrid' is 'live'. */
async function upright(ctx) {
  try {
    const { prepareZones } = await import('./study.js');
    const file = await fetch(new URL('./lab/knight.wav', import.meta.url));
    if (!file.ok) return [];
    return prepareZones([{ root: 41, buffer: await ctx.decodeAudioData(await file.arrayBuffer()) }]);
  } catch {
    return [];
  }
}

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
    this.batch = [];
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
    const zones = WAYS[way].sampled ? await upright(ctx) : [];
    if (turn !== this.turn) return false;
    const out = mixer.level(LEVEL, mixer.lanes.wire.in);
    const send = mixer.level(GRIT, mixer.grit);
    out.connect(send);
    const route = { node: null, out, send, way, quality, ready: false, failed: false };
    route.node = await connectStrings(ctx, out, {
      study: WAYS[way].study,
      quality,
      zones,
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
  }
  /** What the audio thread has to say for itself. */
  told(route, word) {
    if (word === 'ended') this.unplug(route);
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
    if (!this.route || !this.audio.live || W.tick === this.heard) return;
    if (!this.active) {
      if (!this.route.ready || !settled(W)) return;
      this.active = true;
      this.heard = NEVER;
    }
    const { port } = this.route.node;
    // Another game, or it missed some of this one (a sleeping tab): it can't know what has come down since, and starts from what stands.
    if (W.tick !== this.heard + 1) port.postMessage([{ type: 'leave' }, ...this.standing(W)]);
    this.heard = W.tick;
    if (commands(W, this.batch).length) port.postMessage(this.batch);
  }
  standing(W) {
    const up = W.strings.filter(s => s.mode === 'set');
    return up.map(s => ({ type: 'open', id: s.id, note: s.note, pan: (s.a[0] + s.b[0]) / 36 }));
  }
}

/** Overstrung, heard from inside the piano. Give it a live AudioContext or an offline one and call hear() once a tick.
    Every sound is scheduled from the context's own clock; there are no timers, so a run rendered offline is the game you heard. */
import { sampleBank } from './samples.js';
import { seededRandom } from '../shared/random.js';
import { Mixer } from './mixer.js';
import { Voices } from './voices.js';
import { SustainedSounds, SoundLoop } from './sustained.js';
import { Music } from './music.js';
import { Show } from './show.js';
import { sendOf } from './blood/places.js';
import { Wires } from './physical/controller.js';
import { STRING_EVENTS } from './reactions/string-events.js';
import { WORLD_EVENTS } from './reactions/world-events.js';
import { ROAD_EVENTS } from './reactions/road-events.js';
import { MENU_EVENTS } from './reactions/menu-events.js';
import { EVENTS, MEETS, SCORES } from './instruments/index.js';
export { prepare } from './samples.js';

const SAYS = { ...STRING_EVENTS, ...WORLD_EVENTS, ...ROAD_EVENTS, ...EVENTS };
const NEVER = -9;
const SOME_NOTE = 50;
const DAMP = 0.02; // time constant of a note taken over by the next

export class AudioEngine {
  constructor(ctx, dest = ctx.destination) {
    this.ctx = ctx;
    this.live = !(ctx instanceof OfflineAudioContext);
    this.dice = seededRandom(4242);
    this.bank = sampleBank(ctx.sampleRate);
    if (this.live) this.bank.begin();
    else this.bank.finish();
    this.instrument = 0;
    this.area = null; // which stop of it
    this.mixer = new Mixer(ctx, dest);
    this.bank.when('box', () => this.mixer.travel(this.instrument, this.around(this.instrument)));
    this.bank.when('hum', buffer => (this.mixer.hum.buffer = buffer));
    this.wires = new Wires(this);
    this.voices = new Voices(ctx, this.mixer, this.bank, () => this.dice());
    this.pitches = new Map(); // what note each string is
    this.enemies = new Map(); // where each creature was last tick, and what it was doing
    this.ringing = new Map(); // what each string is sounding
    this.brushed = new Map(); // and what something brushing past has added to that
    this.last = new Map(); // when each kind of sound was last made
    this.lasting = new SustainedSounds(this);
    this.score = new Music(this, new SoundLoop(this, 'bowed', { lane: 'score', tone: 300 }));
    this.show = new Show(this);
    this.reset();
  }
  /** Recorded takes, from here on and on this engine only. Null: its own sounds again. */
  installTakes(bank) {
    this.voices.takes.install(bank);
  }
  reset() {
    this.voices.stopAll();
    this.voices.takes.reset();
    this.dice = seededRandom(4242);
    for (const map of [this.pitches, this.enemies, this.ringing, this.brushed, this.last]) map.clear();
    this.reel = null; // the wire running out, while it does
    this.climb = 0; // chords in a row
    this.waited = 0; // seconds a trap has been marked out, ready to be shut
    this.beatAt = 0;
    this.tick = -1;
    this.lasting.reset();
    this.score.reset();
    this.show.reset();
    this.mixer.reset();
    this.wires.reset();
  }
  /** The same étude from the top. What was sounding is let go of, but the score never notices. */
  again() {
    this.voices.stopAll('score');
    for (const map of [this.pitches, this.enemies, this.ringing, this.brushed, this.last]) map.clear();
    this.reel = null;
    this.climb = 0;
    this.tick = -1;
    this.lasting.reset();
    this.show.reset();
    this.wires.reset();
  }
  configure(settings) {
    this.mixer.set(settings);
    this.wires.choose(settings);
  }
  /** Paused, the piano is still there with its lid down: what rings goes on ringing, softly. */
  pause(on) {
    this.mixer.pause(on);
    if (on) this.lasting.quiet();
  }
  /** After an interruption (a call, a sleeping laptop, another tab) sound comes back at the next touch. */
  wake() {
    if (this.live && this.ctx.state !== 'running' && this.ctx.state !== 'closed') this.ctx.resume().catch(() => {});
  }
  /** name: 'move', 'pick', 'back', 'start'. k: 0..1, how far along the list or the scale, which is how high it sounds. */
  ui(name, k = 0) {
    MENU_EVENTS[name]?.(this, k);
  }

  hear(W, dt = 1 / 60) {
    // A context that isn't running has a clock that isn't either: everything said now would be shouted at once when it wakes.
    if (this.live && this.ctx.state !== 'running') return;
    this.mixer.hear();
    if (W.tick < this.tick) this.reset();
    this.tick = W.tick;
    if ((W.instrument || 0) !== this.instrument) this.travel(W.instrument || 0);
    if (W.area !== this.area) this.mixer.move(sendOf((this.area = W.area)));
    for (let i = 0; i < W.strings.length; i++) this.pitches.set(W.strings[i].id, W.strings[i].note);
    this.wires.tick(W);
    for (let i = 0; i < W.enemies.length; i++) if (!this.enemies.has(W.enemies[i].id)) this.meet(W.enemies[i]);
    if (this.reel && W.player.mode !== 'fire') {
      this.stop(this.reel, 0.012);
      this.reel = null;
    }
    for (let i = 0; i < W.events.length; i++) SAYS[W.events[i].type]?.(this, W.events[i], W);
    this.lasting.hear(W, dt);
    this.score.hear(W, dt);
    this.show.hear(W, dt);
    this.wires.tell();
  }
  /** A trap is marked out round `many` of them, and only wants shutting: a heart beats, quicker the more there are. `offered`: how plainly,
      0..1, as the chalk has it. */
  expect(offered, many, dt) {
    this.waited = offered > 0.5 && many ? this.waited + dt : 0;
    if (this.waited < 0.12 || (this.live && this.ctx.state !== 'running') || this.now < this.beatAt) return;
    const gap = Math.max(0.26, 0.56 - 0.08 * many - Math.min(0.1, this.waited * 0.06));
    this.beatAt = this.now + gap;
    const vol = Math.min(0.34, 0.13 + 0.05 * many);
    this.one('thump', { vol, rate: 0.72, rank: 0 });
    this.one('thump', { at: this.now + gap * 0.32, vol: vol * 0.6, rate: 0.62, rank: 0 });
  }
  /** On to another instrument: its own strings in the score, and a room without a piano's worth of them humming along. */
  travel(instrument) {
    this.instrument = instrument;
    this.bank.visit(instrument);
    this.mixer.travel(instrument, this.around(instrument));
    // It may still have to be made. By then you can have gone somewhere else.
    const room = `room${instrument}`;
    if (instrument && !this.bank.get(room))
      this.bank.when(room, buffer => this.instrument === instrument && this.mixer.travel(instrument, buffer));
  }
  /** What is round you: the piano's own wood, and until it has been made, also abroad. */
  around(instrument) {
    return this.bank.get(`room${instrument}`) ?? this.bank.get('box');
  }
  meet({ id, kind, x, z, mode, enter }) {
    this.enemies.set(id, { kind, x, z, mode, enter, went: 0, gone: 0 });
    MEETS[kind]?.(this, x, z);
  }

  // ── for the sounds themselves ─────────────────────────────────────────────
  get now() {
    return this.ctx.currentTime;
  }
  one(name, options) {
    return this.voices.one(name, options);
  }
  /** Any note on the wire in the wires' own lane is sung by the wires, when they speak for themselves. */
  note(kind, midi, options) {
    if (kind === 'felt' && this.instrument && this.bank.get(`pluck${this.instrument}`, 50)) {
      kind = `pluck${this.instrument}`;
      if (options.lp) options.lp *= 2.4; // fingers are brighter than felt
      options.vol = (options.vol ?? 1) * SCORES[this.instrument].carry.note;
    }
    const sung = kind === 'wire' && options.lane === 'wire' && !options.silent && this.wires.active;
    if (sung) options.silent = true;
    const voice = this.voices.note(kind, midi, options);
    return sung ? this.wires.sing(midi, { ...options, ...options.sung }) : voice;
  }
  stop(voice, k = 0.04) {
    if (voice?.song) this.wires.hush(voice, k);
    else this.voices.stop(voice, k);
  }
  /** A string sounds one note at a time: speaking again takes over from whatever it was saying. */
  speak(string, ...voices) {
    this.hush(string);
    this.ringing.set(string, voices);
  }
  /** A brush or a passing shot is heard beside the ring, not instead of it. Only the last brush gives way. */
  brush(string, voice) {
    this.stop(this.brushed.get(string), DAMP);
    this.brushed.set(string, voice);
  }
  /** Lets go of everything a string is saying, over about `k` seconds. */
  hush(string, k = DAMP) {
    this.letGo(string, k);
    this.stop(this.brushed.get(string), k);
    this.brushed.delete(string);
  }
  /** The same, but what brushed it rings on. */
  letGo(string, k = DAMP) {
    const old = this.ringing.get(string);
    if (old) for (const v of old) this.stop(v, k);
    this.ringing.delete(string);
  }
  pitch(string) {
    return this.pitches.get(string) ?? SOME_NOTE;
  }
  /** A slingshot is always a bass string, whatever octave the note lives in. */
  deep(string) {
    let n = this.pitch(string);
    while (n > 47) n -= 12;
    return n;
  }
  forget(string) {
    this.pitches.delete(string);
    this.last.delete(string);
    this.ringing.delete(string);
    this.brushed.delete(string);
  }
  since(what) {
    return this.now - (this.last.get(what) ?? NEVER);
  }
  /** False if the same thing was heard less than `gap` seconds ago: the same sound twice at once is mush, not detail. */
  apart(what, gap) {
    if (this.since(what) < gap) return false;
    this.last.set(what, this.now);
    return true;
  }
  vary(by = 0.06) {
    return 1 + (this.dice() * 2 - 1) * by;
  }
}

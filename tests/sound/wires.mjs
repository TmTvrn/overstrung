/* Who speaks for the wires, without a browser: node tests/sound/wires.mjs
   The engine it can always fall back to must not know anything has changed, and there must be one of them speaking, whatever happens. */
import { createSoundCard } from '../kit/sound-card.mjs';
import { report } from '../kit/report.mjs';
import { BOSS_START } from '../../src/shared/tour.js';
import { createWorld, step } from '../../src/sim/index.js';
import { createBot } from '../../src/dev/bot/index.js';
import { AudioEngine } from '../../src/audio/index.js';
import { Frame } from '../../src/audio/physical/frame.js';
import { Rehearsal } from '../../src/audio/physical/rehearsal.js';

const { ok, end } = report();
const soon = () => new Promise(done => setTimeout(done));

// ── a browser's worklet, on paper ───────────────────────────────────────────
const made = [];
globalThis.AudioWorkletNode = class {
  constructor(ctx, name, { processorOptions }) {
    this.options = processorOptions;
    this.said = [];
    this.on = 0;
    this.port = { postMessage: batch => this.said.push(...structuredClone(batch)), close: () => (this.shut = true) };
    made.push(this);
  }
  connect() {
    this.on++;
  }
  disconnect() {
    this.on = 0;
  }
  hear(word) {
    this.port.onmessage?.({ data: word });
  }
  /** What it has been told since you last asked. */
  told() {
    return this.said.splice(0);
  }
};
const worklet = { addModule: async () => {} };
const LIVE = { master: 0.9, music: 0.8, effects: 1, quality: 'auto', strings: 'live' };
const CLASSIC = { ...LIVE, strings: 'classic' };

/** An engine whose every sound is noted down: what it would play, and whether it did. */
function engine(card) {
  const a = new AudioEngine(card, card.destination);
  const { play } = a.voices;
  a.sounds = [];
  a.voices.play = function (buffer, options) {
    const { silent, ...rest } = options;
    a.sounds.push({ silent: !!silent, what: JSON.stringify([buffer?.name, rest]) });
    return play.call(this, buffer, options);
  };
  return a;
}
function perform(a, card, { seed, wave, skill = 0.8 }) {
  const W = createWorld({ seed, wave });
  const bot = createBot({ skill, seed });
  for (let i = 1, tail = 0; tail < 240 && i < 9000; i++) {
    step(W, bot(W));
    card.currentTime = i / 60;
    a.hear(W, 1 / 60);
    if (W.mode !== 'play') tail++;
  }
  return a.dice();
}

// 1. The same run with each of them. Everything a wire doesn't say for itself is said the same, to the last roll of the dice.
for (const run of [
  { seed: 7, wave: 0 },
  { seed: 5, wave: BOSS_START },
]) {
  const cards = [createSoundCard({ worklet }), createSoundCard({ worklet })];
  const [classic, live] = cards.map(engine);
  await live.wires.start({ timeline: [] });
  const dice = [perform(classic, cards[0], run), perform(live, cards[1], run)];
  const quiet = live.sounds.filter(s => s.silent).length;
  const same =
    classic.sounds.length === live.sounds.length && classic.sounds.every((s, i) => s.what === live.sounds[i].what);
  ok(`seed ${run.seed}: both make the same choices`, same && dice[0] === dice[1], `${classic.sounds.length} sounds`);
  ok(
    `seed ${run.seed}: only the wire's own are left to it`,
    quiet > 50 && !classic.sounds.some(s => s.silent),
    `${quiet}`,
  );
}

const OF_A_WIRE = new Set(['bite', 'loose', 'catch', 'pluck', 'twang', 'cut', 'gone']);
// 2. What the wires are told: only of wires that are there, and nothing after the end of one.
{
  let astray = 0;
  let most = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const W = createWorld({ seed, wave: seed % (BOSS_START + 1) });
    const down = new Set();
    let r = seed;
    let I = { mx: 0, mz: 0, aim: 0, fire: false, dash: false };
    const R = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 1500; i++) {
      if (R() < 0.08) I = { mx: R() * 2 - 1, mz: R() * 2 - 1, aim: R() * 7 - 3.5, fire: R() < 0.55 };
      I.dash = R() < 0.02;
      W.player.hp = 5;
      step(W, I);
      for (const e of W.events) {
        if (!OF_A_WIRE.has(e.type)) continue;
        if (down.has(e.string) || !W.strings.some(s => s.id === e.string)) astray++;
        if (e.type === 'cut' || e.type === 'gone') down.add(e.string);
      }
      most = Math.max(most, W.strings.length);
    }
  }
  ok('no news of a wire that is gone', astray === 0);
  ok('there is a place for every wire', most <= 8, `${most} at most`);
}

// 3. Whatever happens to it, one of them is speaking.
const still = () => {
  const W = createWorld({ seed: 1 });
  W.enemies = [];
  return W;
};
const idle = { mx: 0, mz: 0, aim: -Math.PI / 2, fire: false, dash: false };
/** An engine in the middle of a game, and a way to play a little more of it. */
async function session(settings, card = createSoundCard({ live: true, worklet })) {
  made.length = 0;
  const a = engine(card);
  const W = still();
  a.configure(settings);
  await soon();
  const play = (ticks, input = {}) => {
    for (let i = 0; i < ticks; i++) {
      step(W, { ...idle, ...input });
      W.enemies = [];
      card.currentTime += 1 / 60;
      a.hear(W, 1 / 60);
    }
  };
  const throwOne = () => {
    play(40, { fire: true });
    play(40, { fire: true, mz: 1 });
    a.sounds.length = 0;
    play(1);
    return a.sounds.filter(s => s.silent).length;
  };
  return { a, W, card, play, throwOne };
}
{
  const { a, play, throwOne } = await session(LIVE);
  ok('until it has rehearsed, the other speaks', !a.wires.active && throwOne() === 0 && !made[0].told().length);
  play(40, { fire: true });
  made[0].hear('ready');
  play(5, { fire: true });
  ok('it never takes over a wire you are holding', !a.wires.active);
  play(2);
  const first = made[0].told();
  const opened = first.filter(e => e.type === 'open').length;
  ok(
    'but does as soon as you let go, and is told what stands',
    a.wires.active && first[0].type === 'leave' && opened >= 2,
  );
  ok('then it says what a wire says', throwOne() === 2);
  const told = made[0].told();
  ok(
    'and hears each thing once',
    told.filter(e => e.type === 'loose').length === 1 && !told.some(e => e.type === 'leave'),
  );
  a.hear({ ...still(), tick: 0 }, 1 / 60);
  play(1);
  ok(
    'a gap in the news and it starts again from what stands',
    made[0].told().some(e => e.type === 'leave'),
  );

  made[0].onprocessorerror();
  ok('if it breaks, the other speaks at once', !a.wires.active && !made[0].on && made[0].shut && throwOne() === 0);
}
{
  const { a, play, throwOne } = await session(LIVE);
  made[0].hear('ready');
  play(1);
  made[0].hear('late');
  await soon();
  const [fine, coarse] = made;
  ok(
    'too much for this machine: once more with less',
    !a.wires.active && fine.told().at(-1).type === 'end' && coarse?.options.quality === 'low',
  );
  fine.hear('ended');
  coarse.hear('ready');
  play(1);
  ok('and only that one is heard', a.wires.active && !fine.on && coarse.on === 1);
  coarse.hear('late');
  await soon();
  ok('still too much: the other, for good', !a.wires.active && made.length === 2 && throwOne() === 0);
}
{
  const { a, play, throwOne } = await session(LIVE);
  a.configure(CLASSIC);
  a.configure(LIVE);
  a.configure(CLASSIC);
  a.configure(LIVE);
  a.configure({ ...LIVE, master: 0.3 });
  await soon();
  for (const node of made) node.hear(node.said.some(e => e.type === 'end') ? 'ended' : 'ready');
  play(1);
  ok(
    'however fast it is switched, one is left',
    a.wires.active && made.filter(node => node.on).length === 1,
    `${made.length} begun`,
  );
  a.configure(CLASSIC);
  ok('switched off, it is off', !a.wires.active && throwOne() === 0);
}
// The same wires two ways: Blood, and if that breaks, without.
{
  const real = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) });
  const { a, play, throwOne } = await session(LIVE);
  await soon();
  made[0].hear('blood');
  made[0].hear('ready');
  play(1);
  ok('Blood is asked for first', a.wires.active && made[0].options.wasm?.byteLength === 8);
  made[0].onprocessorerror();
  ok('when it breaks there is no silence', !a.wires.active && throwOne() === 0);
  await soon();
  made[1].hear('ready');
  play(1);
  ok('then it is JavaScript', a.wires.active && !made[1].options.wasm && made[1].on === 1 && !made[0].on);
  made[1].onprocessorerror();
  await soon();
  ok('and when that breaks, the recordings', !a.wires.active && made.length === 2 && throwOne() === 0);
  globalThis.fetch = real;
}
for (const [name, broken] of [
  ['no worklets', null],
  ['a worklet that will not load', { addModule: () => Promise.reject(new Error('blocked')) }],
]) {
  const { a, throwOne } = await session(LIVE, createSoundCard({ live: true, worklet: broken }));
  ok(`${name}: the other, as always`, !a.wires.active && !made.length && throwOne() === 0);
}

// 4. The notes that are nobody's wire: played by one, sung by the other, and never both.
{
  const trap = { type: 'chord', cell: 0, notes: [50, 53, 57], enemies: [], area: 5, cause: 'close' };
  const say = async settings => {
    const { a, W, card } = await session(settings);
    const [node] = made;
    node?.hear('ready');
    const tick = events => {
      W.tick++;
      card.currentTime += 1 / 60;
      a.sounds.length = 0;
      a.hear({ ...W, events, cells: [{ strings: [] }] }, 1 / 60);
      const notes = a.sounds.filter(s => s.what.includes('"lane":"wire"') && s.what.includes('"rate"'));
      return {
        sung: node?.told().filter(e => e.type === 'sing') ?? [],
        played: notes.filter(s => !s.silent).length,
      };
    };
    tick([]);
    return { a, tick };
  };
  const live = await say(LIVE);
  const classic = await say(CLASSIC);
  const here = live.tick([trap]);
  const there = classic.tick([trap]);
  // left to recordings in both: the soft bass under it, and the knock
  ok(
    'a chord is sung by the one and played by the other',
    here.sung.length >= 8 && there.sung.length === 0 && there.played - here.played === here.sung.length,
    `${here.sung.length} notes`,
  );
  ok('and rolled', here.sung.some(e => e.after === 0) && here.sung.some(e => e.after > 0.1));
  const again = live.tick([]);
  ok('once', again.sung.length === 0);
  const menu = (live.a.ui('pick'), live.a.sounds.every(s => !s.silent));
  ok('a menu is not a wire', menu);
}
// What a tool writes down beforehand is what the engine would have said.
{
  const run = { seed: 7, wave: 0 };
  const cards = [createSoundCard({ worklet }), createSoundCard({ worklet })];
  const lines = cards.map(card => {
    const a = engine(card);
    const line = a.wires.write();
    perform(a, card, run);
    return line;
  });
  const kinds = new Set(lines[0].flatMap(l => l.commands.map(c => c.type)));
  ok(
    'a run written down is the same twice, songs and all',
    JSON.stringify(lines[0]) === JSON.stringify(lines[1]) &&
      ['sing', 'strum', 'loose', 'hold'].every(k => kinds.has(k)),
    `${lines[0].length} ticks`,
  );
}

// 5. The rehearsal leaves no trace.
{
  const play = frame => {
    const l = new Float32Array(48000);
    const r = new Float32Array(48000);
    frame.send({ type: 'loose', id: 3, note: 45, u: 0.3, power: 0.8, pan: 0.2 });
    for (let i = 0; i < l.length; i += 128) frame.render(l, r, i, Math.min(l.length, i + 128));
    return l;
  };
  const fresh = new Frame(48000);
  const used = new Frame(48000);
  const rehearsal = new Rehearsal(used);
  let peak = 0;
  while (!rehearsal.step()) for (const x of rehearsal.left) peak = Math.max(peak, Math.abs(x));
  const [a, b] = [play(fresh), play(used)];
  ok('a rehearsal is real playing, and is forgotten', peak > 0.1 && a.every((x, i) => x === b[i]));
  used.send({ type: 'leave' });
  const after = new Float32Array(24000);
  let jump = 0;
  for (let i = 0; i < after.length; i += 128) used.render(after, new Float32Array(24000), i, Math.min(24000, i + 128));
  for (let i = 1; i < 480; i++) jump = Math.max(jump, Math.abs(after[i] - after[i - 1]));
  const loud = (x, from, to) => Math.max(...x.subarray(from, to).map(Math.abs));
  ok(
    'a wire that is left fades and does not click',
    jump < 0.05 && loud(after, 20000, 24000) < 0.01 * loud(b, 40000, 48000) + 1e-5,
  );
}

end();

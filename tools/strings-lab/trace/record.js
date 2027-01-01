/** Writes down what the wires are told, a tick at a time, so that two engines can be given exactly the same evening.
 *   node tools/strings-lab/trace/record.js            writes gestures.json and busy.json again. The same bytes, or the rules have changed
 *   node tools/strings-lab/trace/record.js --check    writes nothing, and says whether they still are
 *   node tools/strings-lab/trace/record.js --search   looks through whole nights for the ten busiest seconds: several minutes
 * A name on the end, and it is only that one. It is the real rules, the real engine and the real controller, with a worklet made of paper
 * that notes what it is sent. */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createSoundCard } from '../../../tests/kit/sound-card.mjs';
import { AudioEngine } from '../../../src/audio/index.js';
import { createBot } from '../../../src/dev/bot/index.js';
import { createWorld, shoot, step } from '../../../src/sim/index.js';
import { spawnEnemy } from '../../../src/sim/enemies/spawn.js';
import { place } from './render.mjs';
import { clamp } from '../../../src/shared/math.js';

export const TICKS = 60; // a second
const LIVE = { master: 0.9, music: 0.8, effects: 1, quality: 'auto', strings: 'live' };

// What a wire or a song reads of a command (frame.js, song.js). Where on the floor it was, and which way it went, is for the others. Only
// what physical/ reads is here on purpose: anything more that a newer engine is told would be a difference between them that was meant,
// and this is for finding those that weren't. To hear it with more, add the word here and write the traces again.
const READ = ['type', 'id', 'key', 'n', 'note', 'pan', 'u', 'draw', 'wear', 'amp', 'speed', 'power', 'count', 'heavy'];
READ.push('after', 'vol', 'lp', 'hold', 'fall', 'tau', 'k');
/** What goes is `undefined` or not a number to begin with: where a wire that only came down was touched. */
const there = v => v !== undefined && v !== false && !Number.isNaN(v);
/** And what it has never heard of at all. */
const NEWER = new Set(['swell', 'place']);
/** Five figures: finer than anybody's hand, and a hundredth of a millimetre of wire. */
const short = v => (typeof v === 'number' ? Number(v.toPrecision(5)) : v);
const reads = (e, k) => there(e[k]) && (k !== 'speed' || e.type === 'twang');
const terse = e => Object.fromEntries(READ.filter(k => reads(e, k)).map(k => [k, short(e[k])]));

/** An engine with live wires, and `hear(W)`: one tick more, and what the audio thread was sent during it. */
async function listener() {
  let sent = [];
  let node;
  const was = globalThis.AudioWorkletNode;
  globalThis.AudioWorkletNode = class {
    constructor() {
      node = this;
      this.port = { postMessage: batch => sent.push(...batch.filter(e => !NEWER.has(e.type)).map(terse)), close() {} };
    }
    connect() {}
    disconnect() {}
  };
  const card = createSoundCard({ live: true, worklet: { addModule: async () => {} } });
  const audio = new AudioEngine(card, card.destination);
  audio.configure(LIVE);
  while (!audio.wires.route) await new Promise(done => setTimeout(done));
  globalThis.AudioWorkletNode = was;
  node.port.onmessage({ data: 'ready' });
  return W => {
    card.currentTime += 1 / TICKS;
    audio.hear(W, 1 / TICKS);
    const batch = sent;
    sent = [];
    return batch;
  };
}

/** The ticks are the clock's and not the game's: while the world holds its breath for a blow, sound goes on. */
function notebook(name) {
  const trace = { name, rate: TICKS, ticks: 0, parts: [], events: [] };
  return {
    trace,
    add(batch) {
      if (batch.length) trace.events.push([trace.ticks, batch]);
      trace.ticks++;
    },
    /** From here on it is this. */
    part(what) {
      trace.parts.push([trace.ticks, what]);
    },
  };
}

// ── every gesture once ──────────────────────────────────────────────────────
const UP = -Math.PI / 2; // facing away from the camera: what you string then runs from left to right,
const ACROSS = 0; // and facing right, from front to back
const AWAY = -1.5; // how far up the floor the long wire lies
const BOX = [-2.6, 2.6]; // and where the two that make a trap against it cross it

/** Somebody quite deliberate: walks to where they want to be, and looks at the wire to see how far it is drawn. */
export async function gestures() {
  const W = createWorld({ seed: 7, wave: 1 });
  const hear = await listener();
  const book = notebook('gestures');
  const p = W.player;
  const guests = new Set();
  const I = { mx: 0, mz: 0, aim: UP, fire: false, dash: false };
  const play = (ticks, each = () => {}) => {
    for (let i = 0; i < ticks; i++) {
      I.mx = I.mz = 0;
      I.dash = false;
      each(i, ticks);
      step(W, I);
      W.enemies = W.enemies.filter(f => guests.has(f.id)); // nobody comes who wasn't asked
      p.hp = p.maxHp;
      book.add(hear(W));
    }
  };
  const walk = (x, z, brisk = 6) => {
    I.mx = clamp((x - p.x) * brisk, -1, 1);
    I.mz = clamp((z - p.z) * brisk, -1, 1);
  };
  const ask = (kind, x, z) => {
    const f = spawnEnemy(W, kind, x, z);
    guests.add(f.id);
    return f;
  };
  const lead = (x, z) => shoot(W, x, z - 4, Math.PI / 2, 14);

  W.script.wait = Infinity; // and the night never begins
  while (Math.hypot(p.x - -4, p.z - AWAY) > 0.02) {
    walk(-4, AWAY);
    step(W, I);
    hear(W); // it takes over as soon as nobody is holding anything
  }

  book.part('creep');
  I.fire = true;
  play(18);
  play(132, (i, n) => walk(-4, AWAY + 4.9 * ((i + 1) / n)));
  const back = p.z;
  book.part('hold');
  play(54);
  book.part('slide');
  play(84, (i, n) => walk(-4 + 7 * Math.sin((Math.PI * 1.25 * (i + 1)) / n), back));
  book.part('catch');
  play(42, i => {
    if (i % 9 === 0 && i < 18) lead(p.x - 1 + i / 9, p.z - 2);
    // and last something heavy, already on the floor and rolling
    if (i === 14) Object.assign(ask('marble', p.x + 2, p.z - 3.5), { enter: 0, ghost: false, vx: 0, vz: 10 });
  });
  book.part('release');
  I.fire = false;
  play(84, () => walk(p.x, AWAY + 0.5));
  guests.clear(); // the marble has done what it came for, and would be in the way
  book.part('again'); // still ringing, and taken hold of
  I.fire = true;
  play(28, () => walk(p.x, 4, 20));
  I.fire = false;
  play(40, i => (i < 2 ? walk(p.x, 4) : walk(p.x, 2)));
  book.part('bat');
  lead(-6, AWAY - 1);
  play(40, () => walk(BOX[0], 1.5));

  book.part('strings');
  I.aim = ACROSS;
  for (const x of BOX) {
    play(x === BOX[0] ? 4 : 44, () => walk(x, 1.5));
    I.fire = true;
    play(3);
    I.fire = false;
    play(13);
  }
  ask('scissors', 5, 2); // it takes a while to make up its mind
  ask('thimble', 0, -4.4); // and falls into it: a trap closing
  const until = (type, what) => {
    for (let i = 0; i < 400; i++) {
      play(1, () => walk(-5, 3));
      if (!W.events.some(e => e.type === type)) continue;
      book.trace.parts.push([book.trace.ticks - 1, what]);
      return;
    }
    throw new Error(`No ${type} ever came`);
  };
  until('chord', 'chord');
  until('cut', 'cut');
  play(65, () => walk(-5, 3));

  // Another game begins, and the wires of this one are let go.
  book.part('leave');
  const next = createWorld({ seed: 7, wave: 1 });
  for (let i = 0; i < 54; i++) book.add(hear(step(next, { ...I, mx: 0, mz: 0 })));
  return book.trace;
}

// ── a real evening ──────────────────────────────────────────────────────────
/** One that somebody who plays well would have, from after the `wave`th on. Ends when it does. */
function* evening({ seed, wave, skill }) {
  const W = createWorld({ seed, wave });
  const bot = createBot({ seed, skill });
  for (let i = 0; W.mode === 'play' && i < 400 * TICKS; i++) yield step(W, bot(W));
}
const BEFORE = 2 * TICKS; // heard first, so that they begin with what was ringing already
/** What --search found: the ten seconds with the most partials going, over the last stop of every instrument. */
const BUSIEST = { seed: 2, wave: 52, skill: 0.9, from: 7987, ticks: 10 * TICKS };

export async function busy({ from: busiest, ticks, ...night } = BUSIEST) {
  const from = busiest - BEFORE;
  const hear = await listener();
  const book = notebook('busy');
  book.trace.night = { ...night, from };
  book.part('before');
  let i = -1;
  for (const W of evening(night)) {
    // It misses the tick before, as in a tab that slept, and so begins by being told which wires stand.
    if (++i === from - 1) continue;
    const batch = hear(W);
    if (i === busiest) book.part('busy');
    if (i >= from) book.add(batch);
    if (i === busiest + ticks - 1) break;
  }
  return book.trace;
}

/** As much as there is ever room for, without a let-up: one wire being drawn, three being hit, four just cut, and every song sung again
 * before it has died. No game asks for this. Made when it is wanted, since it is only a loop. */
export function worst(ticks = 10 * TICKS) {
  const { trace, add, part } = notebook('worst');
  part('worst');
  const notes = [38, 40, 43, 45];
  let id = 4;
  let key = 0;
  for (let t = 0; t < ticks; t++) {
    const batch = [];
    if (!t) notes.forEach((note, i) => batch.push({ type: 'open', id: i + 1, note, pan: (i - 1.5) / 3 }));
    batch.push({ type: 'hold', id: 1, note: 38, u: short(0.4 + 0.2 * Math.sin(t / 20)), draw: 0.8, pan: -0.5 });
    if (t % 20 === 0)
      for (let i = 2; i <= 4; i++) batch.push({ type: 'twang', id: i, u: 0.27, speed: 16, pan: (i - 2.5) / 3 });
    // four more in turn, and each is cut as soon as it is rung
    if (t % 10 === 0) {
      const wire = { id: ++id, note: notes[id % 4], pan: 0 };
      batch.push({ type: 'loose', ...wire, u: 0.37, power: 1 }, { type: 'cut', ...wire, u: 0.37 });
    }
    if (t % 5 === 0)
      batch.push({ type: 'sing', key: ++key, after: 0, note: 38 + (key % 12), pan: 0, vol: 0.5, lp: 7000, hold: 1.8 });
    add(batch);
  }
  return trace;
}

/** Partials that would be going in each tick of a night. A coarse frame will do, since it is only voices that are counted. */
function weigh(frame, batches) {
  const l = new Float32Array(134);
  const r = new Float32Array(134);
  return batches.map(batch => {
    for (const e of batch) frame.send(e);
    frame.render(l, r, 0, 133);
    let n = 0;
    for (const w of frame.wires) if (w.active) n += (w.main.alive ? 90 : 0) + (w.parts ? 28 : 0);
    for (const s of frame.songs) if (s.active) n += 44;
    return n;
  });
}
async function search() {
  const { Frame } = await import('../../../src/audio/physical/frame.js');
  const { INSTRUMENTS, startOf } = await import('../../../src/shared/tour.js');
  const found = [];
  for (let instrument = 0; instrument < INSTRUMENTS.length; instrument++)
    for (let seed = 1; seed <= 4; seed++) {
      const night = { seed, wave: startOf(instrument + 1) - 4, skill: 0.9 };
      const hear = await listener();
      const batches = [];
      for (const W of evening(night)) batches.push(hear(W));
      const weight = weigh(new Frame(8000), batches);
      const long = BUSIEST.ticks;
      let sum = 0;
      let best = { ...night, from: 0, mean: 0 };
      weight.forEach((n, i) => {
        sum += n - (i >= long ? weight[i - long] : 0);
        if (i >= long - 1 && sum / long > best.mean)
          best = { ...night, from: i - long + 1, mean: Math.round(sum / long) };
      });
      console.log(JSON.stringify(best), `of ${batches.length} ticks`);
      found.push(best);
    }
  console.log('busiest', found.sort((a, b) => b.mean - a.mean)[0]);
}

// ── on disk ─────────────────────────────────────────────────────────────────
/** A line to a tick, so that a change in the rules can be read as one. */
export function write(trace) {
  const { events, ...head } = trace;
  return `${JSON.stringify(head).slice(0, -1)},"events":[\n${events.map(e => JSON.stringify(e)).join(',\n')}\n]}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const asked = process.argv.slice(2).filter(w => !w.startsWith('--'));
  if (process.argv.includes('--search')) await search();
  else
    for (const make of [gestures, busy].filter(f => asked.includes(f.name) || !asked.length)) {
      const text = write(await make());
      const at = place(make.name);
      const same = fs.existsSync(at) && fs.readFileSync(at, 'utf8') === text;
      if (process.argv.includes('--check')) process.exitCode ||= same ? 0 : 1;
      else fs.writeFileSync(at, text);
      console.log(`${make.name}.json`, `${(text.length / 1024).toFixed(0)} KB`, same ? 'the same bytes' : 'CHANGED');
    }
  process.exit(); // the score of an engine that was never played is still being worked out
}

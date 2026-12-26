import { SCISSORS_START } from '../../src/shared/tour.js';
// Exercise the optional effects without needing a recording or a network connection.
import assert from 'node:assert/strict';
import { createSoundCard } from './sound-card.mjs';
import { AudioEngine } from '../../src/audio/index.js';
import { previewTake } from '../../src/dev/review-takes.js';
import { prepareTake, targetFor, rate } from '../../src/dev/prepare-take.js';
import { decodePack } from '../../src/audio/takes.js';
import { createWorld, step } from '../../src/sim/index.js';
import { createBot } from '../../src/dev/bot/index.js';

const limits = { crack: 2, gears: 2, slab: 1, clunk: 1, snip: 3, blades: 2 };
const names = Object.keys(limits);
const card = createSoundCard();

// A sharp peak followed by a quiet tail used to cap the whole preview's
// gain. Sixty milliseconds of leading silence also survived on the page.
const reference = targetFor('snip');
const delay = 0.06 * rate;
const delayed = new Float32Array(reference.length + 2 * delay);
delayed.set(
  reference.map(v => v * 0.1),
  delay,
);
delayed[delay] = 1;
const context = {
  createBuffer: (numberOfChannels, length, sampleRate) => new AudioBuffer({ numberOfChannels, length, sampleRate }),
};
const input = context.createBuffer(1, delayed.length, rate);
input.copyToChannel(delayed, 0);
const preview = previewTake(context, 'snip', input);
const { samples, actual, target } = prepareTake(delayed, 'snip');
assert.deepEqual(preview.getChannelData(0), samples);
assert.equal(
  samples.findIndex(v => v !== 0),
  144,
);
assert.ok(samples.length < reference.length);
assert.ok(Math.abs(actual - target) < 0.2);
assert.ok(samples.every(v => Math.abs(v) <= 0.98002 && Number.isInteger(v * 32768)));
assert.throws(() => prepareTake(new Float32Array(rate), 'snip'), /Silent/);
console.log('PASS P1 preview and pack trim, transient limiting, loudness and PCM precision');

function pack(entries, samples = []) {
  const json = new TextEncoder().encode(JSON.stringify(entries));
  const bytes = new Uint8Array(8 + json.length + 2 * samples.length);
  const view = new DataView(bytes.buffer);
  bytes.set([79, 83, 80, 49]); // OSP1
  view.setUint32(4, json.length, true);
  bytes.set(json, 8);
  samples.forEach((v, i) => view.setInt16(8 + json.length + 2 * i, v, true));
  return bytes.buffer;
}

const partial = pack([{ name: 'snip', frames: 4 }], [-32768, -1, 0, 32767]);
const subset = decodePack(partial, context);
const [snip] = subset.snip;
assert.equal(snip.numberOfChannels, 1);
assert.equal(snip.sampleRate, 48000);
assert.deepEqual([...snip.getChannelData(0)], [-1, -1 / 32768, 0, 32767 / 32768]);

const bad = bytes => assert.throws(() => decodePack(bytes, card));
bad(new ArrayBuffer(7));
const wrongMagic = partial.slice(0);
new Uint8Array(wrongMagic)[0] = 0;
bad(wrongMagic);
bad(partial.slice(0, 9));
bad(partial.slice(0, -1));
bad(pack([]));
bad(pack([{ name: 'snip', frames: 1 }], [0, 1]));
for (const name of ['wire', 'tick', '__proto__', ['slab']]) bad(pack([{ name, frames: 1 }], [0]));
for (const frames of [0, -1, 0.5, '1', null]) bad(pack([{ name: 'snip', frames }], [0]));
for (const name of names) {
  const n = limits[name] + 1;
  bad(pack(Array(n).fill({ name, frames: 1 }), Array(n).fill(0)));
}
// An otherwise valid, space-padded directory exactly at the forbidden size.
const large = new Uint8Array(1_000_000).fill(32);
large.set(new Uint8Array(partial).subarray(0, -8));
new DataView(large.buffer).setUint32(4, large.length - 16, true);
bad(large.buffer);
console.log('PASS OSP1 signed PCM, partial directory, size and take limits');

const entries = names.flatMap(name => Array(limits[name]).fill({ name, frames: 1 }));
const bank = decodePack(
  pack(
    entries,
    entries.map((_, i) => i + 1),
  ),
  card,
);
const probe = new AudioEngine(card);
probe.voices.play = buffer => buffer;
probe.installPriorityOne(subset);
assert.equal(probe.one('snip'), snip);
assert.equal(probe.one('crack'), probe.bank.get('crack'));
probe.installPriorityOne(bank);
let sample = 1;
for (const name of names) {
  assert.equal(bank[name].length, limits[name]);
  for (const take of bank[name]) assert.equal(take.getChannelData(0)[0], sample++ / 32768);
  for (const take of [...bank[name], ...bank[name], bank[name][0]]) assert.equal(probe.one(name), take);
}
probe.reset();
for (const name of names) assert.equal(probe.one(name), bank[name][0]);
probe.installPriorityOne(null);
for (const name of names) assert.equal(probe.one(name), probe.bank.get(name));
console.log('PASS partial fallback, independent rotation, reset and removal');

// Use a single world so all three players hear exactly the same events. Check
// the buffer selected by Voices as well as the downstream playback options.
const absent = new AudioEngine(card);
const installed = new AudioEngine(card);
const cleared = new AudioEngine(card);
installed.installPriorityOne(bank);
cleared.installPriorityOne(bank);
cleared.installPriorityOne(null);
const counts = Object.fromEntries(names.map(name => [name, 0]));
const original = new Map(names.map(name => [absent.bank.get(name), name]));
const players = [absent, installed, cleared];
const calls = players.map(engine => {
  const log = [];
  const play = engine.voices.play;
  engine.voices.play = function (buffer, options) {
    log.push({ buffer, options: { ...options } });
    return play.call(this, buffer, options);
  };
  return log;
});
const world = createWorld({ seed: 7, wave: SCISSORS_START });
const bot = createBot({ seed: 7, skill: 0.85 });
for (let i = 1; i <= 9000 && world.mode === 'play'; i++) {
  step(world, bot(world));
  card.currentTime = i / 60;
  for (const player of players) player.hear(world);
  const [base, packed, restored] = calls;
  assert.equal(packed.length, base.length);
  assert.equal(restored.length, base.length);
  base.forEach(({ buffer, options }, j) => {
    const name = original.get(buffer);
    const expected = name ? bank[name][counts[name]++ % limits[name]] : buffer;
    assert.equal(packed[j].buffer, expected);
    assert.equal(restored[j].buffer, buffer);
    assert.deepEqual(packed[j].options, options);
    assert.deepEqual(restored[j].options, options);
  });
  for (const log of calls) log.length = 0;
  card.log.length = 0;
}
for (const name of names) assert.ok(counts[name] > 0, 'missing effect: ' + name);
const next = absent.dice();
assert.equal(installed.dice(), next);
assert.equal(cleared.dice(), next);
console.log('PASS seed 7, Last Stand, identical playback choices and dice', counts);

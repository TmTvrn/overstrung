// node tests/sound/string-physics.mjs
import assert from 'node:assert/strict';
import { Frame as Bench, BOARD, SURFACE, AXIAL } from '../../src/audio/physical/frame.js';
import { Contact } from '../../src/audio/physical/contact.js';
import { Soundboard } from '../../src/audio/physical/board.js';
import { Axial } from '../../src/audio/physical/axial.js';
import { GRAND } from '../../src/audio/physical/wire.js';
import { Modes } from '../../src/audio/physical/modes.js';
import { commands } from '../../src/audio/physical/port.js';
import { physical as play } from '../../tools/strings-lab/render.js';
import { trials } from '../../tools/strings-lab/trials.js';
import { hz } from '../../src/audio/scale.js';

const sr = 48000;
// The physics, on study II, which has fewer things going on at once. string-voice.mjs listens to the game's.
class Frame extends Bench {
  constructor(rate, options = {}) {
    super(rate, { piano: GRAND, ...options });
  }
}
const physical = (trial, solo = 0) => play(trial, solo, new Frame(sr));
const near = (a, b, tol) => assert.ok(Math.abs(a - b) < tol, `${a} vs ${b}`);
const rms = samples => Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length);

// Measure zero crossings and the decay of positive peaks in one isolated strand, without the bridge or board.
function measure(note, n) {
  const b = GRAND.stiffness(note);
  const modes = new Modes(sr, n, 1);
  modes.tune(note, hz(note), b);
  modes.v[n - 1] = 1;
  modes.prepare(1, 0, false);
  const x = new Float64Array(sr);
  for (let i = 0; i < sr; i++) x[i] = modes.step(0);
  const crossings = [],
    peaks = [];
  for (let i = 1; i < sr - 1; i++) {
    if (x[i] <= 0 && x[i + 1] > 0) crossings.push(i - x[i] / (x[i + 1] - x[i]));
    if (x[i] > x[i - 1] && x[i] > x[i + 1]) peaks.push(i);
  }
  const f = (sr * (crossings.length - 1)) / (crossings.at(-1) - crossings[0]);
  const first = peaks[0],
    last = peaks.at(-1);
  const t = (((last - first) / sr) * 3) / Math.log10(x[first] / x[last]);
  const want = hz(note) * n * Math.sqrt((1 + b * n * n) / (1 + b));
  const decay = 1 / (2 ** ((note - 28) / 19) / 13 + (note < 45 ? 0.17 : 0.13) * (want / 1000) ** 1.35);
  near(f, want, 0.002);
  near(t, decay, 0.01);
  console.log(note, n, 'Hz', f.toFixed(3), 'T60', t.toFixed(3), 's');
}

for (const note of [38, 50, 62]) {
  for (const n of [1, 2, 5]) measure(note, n);
  for (const u of [0.5, 0.25, 0.063]) {
    const w = new Frame(sr).open(1, note, 0);
    w.loose(u, 1);
    for (let i = 0; i < 10; i++) {
      const n = i + 1;
      const shape = Math.sin(Math.PI * n * u) / (Math.sin(Math.PI * u) * n ** 2);
      const displacement = w.main.q[i] / w.main.hz[i] / (w.main.q[0] / w.main.hz[0]);
      near(displacement, shape * Math.exp(-(0.014 ** 2) * (n * n - 1)), 1e-10);
    }
  }
}
const frame = new Frame(sr);
const w = frame.open(1, 50, 0);
w.hit(0.25, 1);
w.hold(0.5, 0);
assert.ok(w.main.touch[0] > 50 && w.main.touch[1] < 1e-12);
w.hold(0.25, 1);
w.prepare(128 / sr);
const pitch = m => (Math.atan2(m.s[0], m.c[0]) * sr) / (Math.PI * 2);
const ratio = 3 * Math.sqrt((w.ratio + 4 * w.left.B) / (w.ratio + (4 * w.right.B) / 9));
near(pitch(w.left) / pitch(w.right), ratio, 1e-9);
w.catch(0.15, 1, true);
assert.ok(w.left.load[0] > 0.4);
w.loose(0.4, 1);
assert.ok(w.main.touch.every(x => !x) && w.main.load.every(x => !x));
const l = new Float32Array(128),
  r = l.slice();
frame.render(l, r);
assert.ok(w.ratio > 1.4);
for (let i = 0; i < 375; i++) frame.render(l, r);
assert.ok(w.ratio < 1.001);
const motion = w.main.v.slice();
w.hit(0.34, 0.3, true);
assert.deepEqual(w.main.v, motion);
w.cut(0.12);
assert.ok(w.left.energy > 0.01 && w.right.energy > 0.01);
near(w.left.hz[0] / w.right.hz[0], 0.88 / 0.12, 1e-9);
for (let i = 0; i < 1600; i++) frame.render(l, r);
assert.equal(frame.get(1), undefined);

function transfer(note, bridge) {
  const f = new Frame(sr, { piano: { ...GRAND, bridge } });
  f.open(1, 38, 0).hit(0.27, 1);
  f.open(2, note, 0);
  const a = new Float32Array(sr),
    b = a.slice();
  for (let i = 0; i < sr; i += 128) f.render(a, b, i, i + 128, 2);
  return rms(a);
}
assert.equal(transfer(50, 0), 0);
const sympathetic = transfer(50, 1);
const other = transfer(55, 1);
assert.ok(sympathetic > other * 2);
console.log('Receiver RMS', sympathetic.toFixed(6), 'other length', other.toFixed(6));

const W = {
  player: { string: 1 },
  strings: [{ id: 1, mode: 'hold', at: 0.4, pull: 0.5, note: 50, a: [0, 0], b: [10, 0], bend: [4, 4] }],
  events: [{ type: 'catch', string: 1, x: 7, z: 2 }],
};
const before = structuredClone(W);
near(commands(W, [])[1].u, 0.7, 1e-9);
assert.deepEqual(W, before);
for (const trial of trials) {
  const pair = physical(trial);
  assert.deepEqual(pair, physical(trial));
  for (const samples of pair) {
    assert.ok(samples.every(x => Math.abs(x) <= 0.801));
    assert.ok(rms(samples) > 0.001);
  }
}

// Disable the direct longitudinal strike. Stretch from a pair of transverse modes
// must still excite the axial response, while a static bend must settle to silence.
for (const rate of [44100, 48000, 96000]) {
  const axial = new Axial(rate, false);
  axial.tune(110, 0.0002, 0.004, true);
  const q = new Float64Array(8);
  assert.equal(axial.step(q), 0);
  q[0] = 0.6;
  q[1] = 0.45;
  assert.ok(Math.abs(axial.step(q)) > 0.001);
  for (let i = 0; i < rate; i++) axial.step(q);
  assert.ok(Math.abs(axial.step(q)) < 1e-8);

  const hand = new Contact(rate);
  hand.reset(31, 41);
  hand.move(0.3, 0);
  const samples = new Float32Array(2 * rate);
  for (let i = 0; i < samples.length; i++) {
    if (i % (rate / 60) === 0) hand.move(0.3, Math.min(i / rate, 1));
    samples[i] = hand.step();
  }
  const moving = rms(samples.subarray(rate / 2, rate));
  const still = rms(samples.subarray(rate * 1.5));
  assert.ok(moving > still * 3 && still > 0 && moving < 0.01);
  hand.release();
  for (let i = 0; i < rate / 10; i++) hand.step();
  assert.equal(hand.step(), 0);
  assert.equal(hand.surface, 0);
  assert.equal(hand.wood, 0);

  for (const low of [true, false]) {
    const board = new Soundboard(rate, low);
    board.step(1, 0, 0);
    assert.notEqual(board.left, board.right);
    board.step(0, 0, 0);
    assert.ok(Math.abs(board.left) > 0);
    for (let i = 0; i < rate / 2; i++) board.step(0, 0, 0);
    assert.equal(board.left, 0);
    assert.equal(board.right, 0);
  }
}

const draw = trials.find(t => t.title === 'Slow draw');
const grip = physical(draw, SURFACE)[0];
const plate = physical(draw, BOARD)[0];
const axial = physical(draw, AXIAL)[0];
assert.ok(rms(grip.subarray(sr, 2 * sr)) > 0.001);
assert.equal(rms(grip.subarray(3 * sr)), 0);
assert.ok(rms(plate.subarray(sr, 2 * sr)) > 0.001);
assert.ok(rms(axial.subarray(2.65 * sr, 2.81 * sr)) > 0.01);
const clean = new Frame(sr);
clean.open(1, 38, 0).loose(0.35, 1);
clean.render(l, r);
clean.reset();
clean.render(l, r);
assert.equal(rms(l) + rms(r), 0);
console.log('PASS   grip, board, axial motion, reset and release');

for (const quality of ['high', 'low']) {
  const f = new Frame(sr, { quality });
  for (let i = 1; i <= 4; i++) f.open(i, 38, 0).loose(0.35, 1);
  const times = [];
  for (let i = -300; i < 1500; i++) {
    const t = performance.now();
    if (i % 38 === 0) f.get(1).loose(0.35, 1);
    f.render(l, r);
    if (i >= 0) times.push(((performance.now() - t) * sr) / 1280);
  }
  times.sort((a, b) => a - b);
  console.log(
    quality,
    f.get(1).main.size,
    'modes per wire, % of quantum p50/p99/max',
    ...[times[750], times[1485], times.at(-1)].map(x => x.toFixed(1)),
  );
}
console.log('PASS');

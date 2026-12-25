// Run from repo root with node src/audio/physical/check-study.mjs. No asset required.
import assert from 'node:assert/strict';
import { StudyFrame, prepareZones } from './study.js';
import { Frame } from './frame.js';
import { REFINED } from './wire.js';
import { Focus, OrbitRoom, PolishHeat, PolishWidth } from './midimancy/mix.js';
import { SampleInstrument } from './midimancy/sampler.js';

const block = 128;
const pair = () => [new Float32Array(block), new Float32Array(block)];
const energy = x => x.reduce((sum, f) => sum + f * f, 0);
const event = (id, type = 'loose', note = 41) => ({ id, type, note, u: 0.37, draw: 0.75, power: 1, speed: 13 });
function fixture(rate) {
  // A bounded DC test vector isolates the playback envelope from the wire motion.
  const x = new Float32Array(rate).fill(0.1);
  return { numberOfChannels: 1, length: x.length, sampleRate: rate, getChannelData: () => x };
}
function test(rate) {
  const buffer = fixture(rate);
  const zones = prepareZones([
    { root: 53, buffer },
    { root: 41, buffer },
  ]);
  const bank = new SampleInstrument(zones);
  assert.equal(bank.find(47, 60)[0].root, 41);
  assert.equal(bank.find(48, 60)[0].root, 53);
  assert.equal(bank.find(64, 60).length, 0);
  assert.throws(() =>
    prepareZones([
      { root: 41, buffer },
      { root: 41, buffer },
    ]),
  );
  const takes = new SampleInstrument([1, 2].map(n => ({ ...zones[0], seqLength: 2, seqPosition: n })));
  for (const turn of [1, 2, 1]) {
    assert.equal(takes.match(41, 90, true), 1);
    assert.equal(takes.hits[0].seqPosition, turn);
  }
  const f = new StudyFrame(rate, { zones });
  const [l, r] = pair();
  f.send(event(1));
  f.render(l, r);
  assert.ok(energy(l) > 0);
  assert.ok(f.get(1).ratio > 1 && f.get(1).ratio < 1.014);
  assert.ok(f.pool.voices[0].pos > 0);
  const first = l.slice();
  f.reset();
  f.send(event(1));
  f.render(l, r);
  assert.deepEqual(l, first);
  f.send(event(2));
  f.render(l, r);
  f.send(event(1, 'hold'));
  for (let i = 0; i < Math.ceil((rate * 0.045) / block); i++) {
    f.send(event(1, 'hold'));
    f.render(l, r);
  }
  assert.equal(f.pool.active(), 1);
  assert.equal(f.pool.voices.find(x => !x.dead).wireId, 2);
  f.send(event(2, 'cut'));
  for (let i = 0; i < Math.ceil((rate * 0.02) / block); i++) f.render(l, r);
  assert.equal(f.pool.active(), 0);
  f.send(event(2, 'loose'));
  assert.equal(f.pool.active(), 0);
  f.reset();
  for (let i = 0; i < 11; i++) {
    f.send(event(1, 'twang'));
    f.render(l, r);
  }
  assert.equal(f.pool.steals, 3);
  assert.ok(f.pool.active() <= 16);
  f.reset();
  f.render(l, r);
  assert.equal(energy(l) + energy(r), 0);
  assert.equal(f.pool.active(), 0);
  f.send(event(2, 'hold'));
  f.send({ ...event(2, 'catch'), heavy: true, count: 1 });
  f.render(l, r);
  f.send(event(2, 'hold'));
  assert.ok(f.pool.voices.some(v => !v.dead && !v.released && v.wireId === 2));
  f.reset();
  const bare = new Frame(rate, { piano: REFINED });
  const [a, b] = pair();
  for (const engine of [bare, f]) engine.send(event(3, 'loose', 72));
  bare.render(a, b);
  f.render(l, r);
  for (let i = 0; i < block; i++) assert.equal(l[i], Math.fround(a[i] * 0.52));
  assert.equal(f.pool.active(), 0);

  // Separate buses and a dry bypass. Width must not change the mono sum.
  const width = new PolishWidth(0.12, rate),
    heat = new PolishHeat(2);
  heat.run(l, r, block, 0);
  for (let i = 0; i < block; i++) assert.equal(l[i], Math.fround(a[i] * 0.52));
  let widened = false;
  for (let j = 0; j < 20; j++) {
    l.set(a);
    r.set(b);
    width.run(l, r, block, 1);
    for (let i = 0; i < block; i++) {
      assert.ok(Math.abs(l[i] + r[i] - a[i] - b[i]) < 1e-6);
      if (l[i] !== a[i]) widened = true;
    }
  }
  assert.ok(widened);
  heat.run(l, r, block, 0.2);
  assert.ok(l.every(Number.isFinite) && r.every(Number.isFinite));
  const focus = new Focus(rate);
  l.set(a);
  r.set(b);
  const [silence, zero] = pair();
  focus.run(silence, zero, l, r, block);
  assert.deepEqual(l, a);
  focus.run(a, b, l, r, block);
  assert.notDeepEqual(l, a);
  const room = new OrbitRoom(rate, [17, 23, 29, 31, 5, 7], 0.4, 4500);
  let early = 0,
    late = 0;
  for (let j = 0; j < rate; j++) {
    room.inL = room.inR = j === 0 ? 1 : 0;
    room.process();
    if (j < rate / 4) early += room.left ** 2;
    if (j >= rate * 0.75) late += room.left ** 2;
  }
  assert.ok(early > 0 && late < early * 0.0001);
  room.reset();
  room.process();
  assert.equal(room.left, 0);
  console.log('PASS', rate, 'zones, selective damping, reset, steals, fallback, mix');
}
for (const sr of [44100, 48000, 96000]) test(sr);

// What makes it sound like a wire and not a note: judged on the dry signal, one gesture at a time.
const SR = 48000;
function gesture(note, commands, seconds) {
  const f = new StudyFrame(SR);
  const n = Math.round((seconds * SR) / block) * block;
  const [l, r] = [new Float32Array(n), new Float32Array(n)];
  let next = 0;
  for (let i = 0; i < n; i += block) {
    while (next < commands.length && commands[next].time * SR <= i)
      f.send({ id: 1, note, pan: 0, ...commands[next++] });
    f.render(l, r, i, i + block);
  }
  return { l, r, f };
}
const level = (x, from, to) => 10 * Math.log10(energy(x.subarray(from * SR, to * SR)) / ((to - from) * SR) + 1e-14);
/** How much of it is fine detail: the difference from one sample to the next, against the whole. */
function edge(x, from, to) {
  let d = 0;
  for (let i = from * SR + 1; i < to * SR; i++) d += (x[i] - x[i - 1]) ** 2;
  return d / energy(x.subarray(from * SR, to * SR));
}
for (const note of [38, 50, 62]) {
  const { l, r } = gesture(note, [{ time: 0, type: 'loose', u: 0.37, power: 1 }], 4);
  const fall = level(l, 0, 0.1) - level(l, 1, 2);
  assert.ok(fall > 9 && fall < 23, `note ${note}: a ring that lasts, ${fall.toFixed(1)} dB down after a second`);
  assert.ok(edge(l, 1, 2) > 0.18 * edge(l, 0.2, 0.4), `note ${note}: and keeps its colour as it goes`);
  assert.ok(energy(l.map((x, i) => x - r[i])) > 0.002 * energy(l), 'and is not flat between the ears');
}
{
  // Pulled as hard and let go at the same place: once with the hand at rest, once still going back, once sliding.
  const pull = (draw, u) =>
    Array.from({ length: 60 }, (_, i) => ({ time: i / 60, type: 'hold', draw: draw(i / 59), u: u(i / 59) }));
  const go = { time: 1, type: 'loose', u: 0.4, power: 0.9 };
  const at = () => 0.4;
  const [still, back, along] = [
    pull(k => 0.9 * Math.min(1, k * 2), at),
    pull(k => 0.9 * Math.max(0, k * 2 - 1), at),
    pull(
      k => 0.9 * Math.min(1, k * 2),
      k => 0.4 - 0.3 * Math.max(0, 1 - k),
    ),
  ].map(hands => gesture(50, [...hands, go], 2).l);
  for (const moving of [back, along])
    assert.ok(Math.abs(level(moving, 1, 1.5) - level(still, 1, 1.5)) < 0.6, 'moving hands are no louder');
  const crisp = x => edge(x, 1, 1.03);
  assert.ok(crisp(back) > 1.03 * crisp(still), 'but still going back they are crisper');
  assert.ok(crisp(along) !== crisp(still) && crisp(along) < 2.5 * crisp(still), 'and sliding is a little of its own');
}
{
  // Drawn and held: heard while it moves, next to nothing once it stops, and nowhere a tick.
  const hands = Array.from({ length: 180 }, (_, i) => ({
    time: i / 60,
    type: 'hold',
    u: 0.4,
    draw: Math.min(1, i / 60),
  }));
  const { l } = gesture(41, hands, 3);
  assert.ok(level(l, 0.3, 0.95) > level(l, 1.5, 3) + 12, 'a hand at rest is quiet');
  let loudest = 0;
  for (let i = 1.5 * SR; i < 3 * SR; i++) loudest = Math.max(loudest, Math.abs(l[i]));
  assert.ok(loudest < 0.012, `no tick at rest, ${loudest.toFixed(4)}`);
}
{
  // Taking hold of a wire that rings: gone in a moment, but never chopped.
  const { l } = gesture(
    50,
    [
      { time: 0, type: 'loose', u: 0.3, power: 1 },
      ...Array.from({ length: 60 }, (_, i) => ({ time: 0.5 + i / 60, type: 'hold', u: 0.45, draw: 0 })),
    ],
    1.5,
  );
  const after = level(l, 0.45, 0.5) - level(l, 0.52, 0.54);
  assert.ok(after > 0.5 && after < 12, `a soft hand, ${after.toFixed(1)} dB in a thirtieth of a second`);
  assert.ok(level(l, 1, 1.4) < level(l, 0.45, 0.5) - 14);
}
console.log('PASS the ring lasts and keeps its colour, hands are felt, a drawn wire at rest is quiet');

if (process.argv.includes('--timing')) {
  const sr = 48000;
  for (const quality of ['high', 'low']) {
    const zones = prepareZones([{ root: 41, buffer: fixture(sr) }]);
    const f = new StudyFrame(sr, { quality, zones }),
      [l, r] = pair();
    const events = Array.from({ length: 4 }, (_, i) => event(i + 1));
    const times = new Float64Array(1800);
    for (let i = 0; i < times.length; i++) {
      const t = performance.now();
      if (!i) for (const e of events) f.send(e);
      else if (i % 30 === 0) f.send(events[(i / 30) % 4]);
      f.render(l, r);
      times[i] = ((performance.now() - t) * sr) / (10 * block);
      assert.ok(l.every(Number.isFinite) && r.every(Number.isFinite));
    }
    for (const [phase, values] of [
      ['first', times.slice(0, 300)],
      ['warm', times.slice(300)],
    ]) {
      values.sort();
      console.log(
        quality,
        phase,
        'p99/max % of block',
        values[Math.floor(values.length * 0.99)].toFixed(1),
        values.at(-1).toFixed(1),
      );
    }
  }
}

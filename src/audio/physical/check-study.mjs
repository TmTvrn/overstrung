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

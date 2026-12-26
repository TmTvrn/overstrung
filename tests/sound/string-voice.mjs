// Run from repo root with node tests/sound/string-voice.mjs. The game's wire.
import assert from 'node:assert/strict';
import { Frame } from '../../src/audio/physical/frame.js';
import { Focus, OrbitRoom, PolishHeat, PolishWidth } from '../../docs/strings/midimancy/mix.js';

const block = 128;
const pair = () => [new Float32Array(block), new Float32Array(block)];
const energy = x => x.reduce((sum, f) => sum + f * f, 0);
const event = (id, type = 'loose', note = 41) => ({ id, type, note, u: 0.37, draw: 0.75, power: 1, speed: 13 });
function test(rate) {
  const f = new Frame(rate);
  const [l, r] = pair();
  f.send(event(1));
  f.render(l, r);
  assert.ok(energy(l) > 0);
  assert.ok(f.get(1).ratio > 1 && f.get(1).ratio < 1.014);
  const first = l.slice();
  f.reset();
  f.render(l, r);
  assert.equal(energy(l) + energy(r), 0);
  f.send(event(1));
  f.render(l, r);
  assert.deepEqual(l, first);
  const [a, b] = [l.slice(), r.slice()];

  // Separate buses and a dry bypass. Width must not change the mono sum.
  const width = new PolishWidth(0.12, rate),
    heat = new PolishHeat(2);
  heat.run(l, r, block, 0);
  assert.deepEqual(l, a);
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
  console.log('PASS', rate, 'start, reset, mix');
}
for (const sr of [44100, 48000, 96000]) test(sr);

// What makes it sound like a wire and not a note: judged on the dry signal, one gesture at a time.
const SR = 48000;
function gesture(note, commands, seconds) {
  const f = new Frame(SR);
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
{
  // A worn wire rattles while it swings wide, and only then. A fresh one never does.
  const fine = (wear, type, from, to) => {
    const { l } = gesture(53, [{ time: 0, type, u: 0.4, speed: 12, amp: 0.3, wear }], 2.5);
    return level(
      l.map((x, i) => (i > 3 ? x - 3 * l[i - 1] + 3 * l[i - 2] - l[i - 3] : 0)),
      from,
      to,
    );
  };
  assert.ok(Math.abs(fine(0.2, 'twang', 0.1, 0.4) - fine(0, 'twang', 0.1, 0.4)) < 0.01, 'one touch does not fray it');
  assert.ok(fine(0.68, 'twang', 0.2, 0.5) > fine(0, 'twang', 0.2, 0.5) + 2, 'two, and it can be heard');
  assert.ok(fine(0.68, 'pluck', 0.05, 0.3) > fine(0, 'pluck', 0.05, 0.3) + 8, 'even when it is only brushed');
  assert.ok(fine(0.68, 'twang', 1.8, 2.4) < fine(0, 'twang', 1.8, 2.4) + 0.5, 'until it swings too little to reach');
}
{
  // What is sung: in tune, when it was asked for, and let go when it is told.
  const sung = { type: 'sing', key: 5, note: 57, vol: 0.5, lp: 7000, hold: 1 };
  const { l, f } = gesture(57, [{ time: 0, ...sung, after: 0.25 }], 5);
  assert.ok(level(l, 0, 0.245) < -120 && level(l, 0.26, 0.4) > -50, 'not before its time');
  assert.ok(level(l, 0.3, 1.2) > level(l, 3, 3.5) + 30 && !f.songs.some(s => s.active), 'and it ends');
  let best = 0;
  let pitch = 0;
  for (let hz = 200; hz < 240; hz += 0.25) {
    let [a, b] = [0, 0];
    for (let i = 0.3 * SR; i < 1.2 * SR; i++) {
      a += l[i] * Math.cos((2 * Math.PI * hz * i) / SR);
      b += l[i] * Math.sin((2 * Math.PI * hz * i) / SR);
    }
    if (a * a + b * b > best) [best, pitch] = [a * a + b * b, hz];
  }
  assert.ok(Math.abs(pitch - 220) < 1, `in tune, ${pitch} Hz`);
  const early = gesture(
    57,
    [
      { time: 0, ...sung },
      { time: 0.3, type: 'hush', key: 5, k: 0.03 },
    ],
    1,
  ).l;
  assert.ok(level(early, 0.6, 0.9) < level(early, 0.1, 0.3) - 40, 'let go');
  for (const word of ['hush', 'leave', 'reset']) {
    const { l: none } = gesture(
      57,
      [
        { time: 0, ...sung, after: 0.3 },
        { time: 0.1, type: word, key: 5, k: 0.03 },
      ],
      1,
    );
    assert.equal(energy(none), 0, `${word}: what was still to come does not`);
  }
  // More than there is room for: the quietest gives way, without a click.
  const crowd = Array.from({ length: 40 }, (_, i) => ({
    ...sung,
    key: i + 1,
    time: i * 0.05,
    note: 45 + (i % 20),
    hold: 2,
  }));
  const { l: full, f: busy } = gesture(57, crowd, 3);
  assert.ok(!busy.fault && full.every(x => Math.abs(x) < 0.94));
  // A chord's own wires are shaken, and a wire that has come down is not raised by it.
  const shaken = gesture(
    50,
    [
      { time: 0, type: 'open' },
      { time: 0.1, type: 'strum', u: 0.3, amp: 0.7 },
    ],
    1,
  );
  assert.ok(level(shaken.l, 0.2, 0.5) > -60);
  assert.equal(gesture(50, [{ time: 0, type: 'strum', u: 0.3, amp: 0.7 }], 0.5).f.get(1), undefined);
}
console.log('PASS the ring lasts and keeps its colour, hands are felt, a drawn wire at rest is quiet');
console.log('PASS a worn wire rattles, and what is sung is in tune and in time');

if (process.argv.includes('--timing')) {
  const sr = 48000;
  for (const quality of ['high', 'low']) {
    const f = new Frame(sr, { quality }),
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

/* The wires in Blood (docs/strings/blood.md): node tests/sound/blood.mjs
   That what is in the repository was built from what is in the repository, that with nothing added it is the JavaScript to the last sample
   on every instrument, and that what has been added does what it is there for. Measured, not listened to. */
import fs from 'node:fs';
import { report } from '../kit/report.mjs';
import { fingerprint } from '../../tools/blood/build.mjs';
import { centroid, jump, residual } from '../../tools/strings-lab/trace/compare.mjs';
import { BloodFrame } from '../../src/audio/blood/frame.js';
import { PLACES, placeOf } from '../../src/audio/blood/places.js';
import { Frame } from '../../src/audio/physical/frame.js';
import { REFINED } from '../../src/audio/physical/wire.js';

const SAME = -140; // dB under the sound
const { ok, end } = report();
const at = name => new URL(`../../src/audio/blood/${name}`, import.meta.url);
const bytes = fs.readFileSync(at('strings.wasm'));
const note = JSON.parse(fs.readFileSync(at('strings.json'), 'utf8'));
const module = new WebAssembly.Module(bytes);

/** `score`: [seconds, command]. A block at a time, as the worklet has it, with everything on the edge of one. */
function play(frame, seconds, score, sr = 48000) {
  const left = new Float32Array(Math.ceil((seconds * sr) / 128) * 128);
  const right = left.slice();
  let next = 0;
  let most = 0;
  for (let i = 0; i < left.length; i += 128) {
    while (next < score.length && score[next][0] * sr <= i) frame.send(score[next++][1]);
    frame.render(left.subarray(i, i + 128), right.subarray(i, i + 128));
    if (frame.stat) most = Math.max(most, frame.stat(4));
  }
  return { left, right, sr, fault: frame.fault, most };
}
const blood = (o, sr = 48000) => new BloodFrame(module, sr, o);
const loud = ({ left, right, sr }, from, to) => {
  let sum = 0;
  for (let i = (from * sr) | 0; i < to * sr; i++) sum += left[i] ** 2 + right[i] ** 2;
  return 10 * Math.log10(sum / (2 * sr * (to - from)) + 1e-20);
};
const middle = ({ left, right, sr }, from, to) =>
  centroid(
    left.slice((from * sr) | 0, (to * sr) | 0).map((x, i) => x + right[((from * sr) | 0) + i]),
    sr,
  );

ok('it was built from these sources', note.sources === fingerprint(), 'else: node tools/blood/build.mjs');

// A little of everything that can be asked of a wire, on each instrument.
const every = n => {
  const score = [
    [0, { type: 'tone', n }],
    [0, { type: 'open', id: 1, note: 45, pan: -0.3 }],
    [0, { type: 'open', id: 2, note: 57, pan: 0.3 }],
  ];
  for (let t = 0; t < 40; t++)
    score.push([0.1 + t / 60, { type: 'hold', id: 1, note: 45, u: 0.3 + t * 0.003, draw: Math.min(1, t / 30) }]);
  return [
    ...score,
    [0.5, { type: 'twang', id: 2, note: 57, u: 0.7, speed: 14 }],
    [0.6, { type: 'catch', id: 1, note: 45, u: 0.6, count: 3 }],
    [0.8, { type: 'loose', id: 1, note: 45, u: 0.42, power: 0.9 }],
    [1.0, { type: 'sing', key: 9, note: 62, pan: 0, vol: 0.5, lp: 7000, hold: 0.3 }],
    [1.1, { type: 'strum', id: 2, u: 0.31, amp: 0.7 }],
    [1.3, { type: 'cut', id: 2, note: 57, u: 0.2 }],
    [1.5, { type: 'gone', id: 1 }],
  ];
};
for (let n = 0; n < 5; n++)
  for (const sr of n ? [48000] : [48000, 44100]) {
    const js = play(new Frame(sr, { piano: REFINED, seed: 4242 }), 2.2, every(n), sr);
    const left = residual(js, play(blood({ bare: true }, sr), 2.2, every(n), sr));
    ok(`bare, it is the JavaScript: instrument ${n + 1} at ${sr}`, left < SAME, `${left.toFixed(0)} dB`);
  }

// Long and loose, short and taut: drawn just the same, and nothing thrown yet.
const draw = span => {
  const score = [[0, { type: 'open', id: 1, note: 50, span }]];
  for (let t = 0; t < 60; t++)
    score.push([0.1 + t / 60, { type: 'hold', id: 1, note: 50, span, u: 0.3 + t * 0.002, draw: t / 60 }]);
  return play(blood(), 1.1, score);
};
const long = middle(draw(26), 0.3, 1.1);
const short = middle(draw(8), 0.3, 1.1);
ok('a short wire is drawn brighter than a long one', short > 1.25 * long, `${short | 0} and ${long | 0} Hz`);

const bat = speed =>
  play(blood(), 0.4, [
    [0, { type: 'open', id: 1, note: 50 }],
    [0.05, { type: 'twang', id: 1, note: 50, u: 0.3, speed }],
  ]);
// Past sixteen units a second it gets no louder: only the edge of it can still tell.
const slow = middle(bat(6), 0.05, 0.25);
const fast = middle(bat(40), 0.05, 0.25);
ok('a quick blow is brighter than a slow one', fast > 1.12 * slow, `${fast | 0} and ${slow | 0} Hz`);

// Every stop: the same throw, moved to another place halfway through its ringing.
{
  const stops = PLACES.length / 24;
  const thrown = n => [
    [0, { type: 'place', n }],
    [0, { type: 'open', id: 1, note: 50 }],
    [0.2, { type: 'loose', id: 1, note: 50, u: 0.3, power: 0.9 }],
  ];
  const plain = play(blood(), 1.6, thrown(placeOf(null)));
  let far = 0;
  let steep = 0;
  let sudden = 0;
  let sane = true;
  for (let n = 0; n < stops; n++) {
    const heard = play(blood(), 1.6, [...thrown(n), [0.9, { type: 'place', n: (n + 1) % stops }]]);
    sane &&= !heard.fault;
    far = Math.max(far, Math.abs(loud(heard, 0.2, 0.6) - loud(plain, 0.2, 0.6)));
    steep = Math.max(steep, jump(heard, 0.9 * 48000, 1.5 * 48000).most);
    // and while the plate is still loud, against the same with nobody going anywhere
    const soon = [...thrown(n), [0.35, { type: 'place', n: (n + 1) % stops }]];
    const there = jump(play(blood(), 0.6, thrown(n)), 0.36 * 48000, 0.6 * 48000).most;
    sudden = Math.max(sudden, jump(play(blood(), 0.6, soon), 0.36 * 48000, 0.6 * 48000).most / there);
  }
  ok('no place is much louder than another', sane && far < 2.5, `${far.toFixed(1)} dB at most`);
  ok('and going from one to the next does not click', steep < 0.02, steep.toFixed(4));
  ok('not even when it has just been thrown', sudden < 1.5, `${sudden.toFixed(2)} times as steep`);
}

// The worst of it: every wire there can be let go at once, over a chord.
{
  const score = [];
  for (let id = 1; id <= 30; id++) {
    const t = id * 0.09;
    score.push([t, { type: 'open', id, note: 38 + ((id * 7) % 36), span: 6 + id, pan: 0 }]);
    score.push([t + 0.01, { type: 'loose', id, note: 50, u: 0.3, power: 1 }]);
    if (id > 6) score.push([t + 0.02, { type: 'gone', id: id - 6 }]);
  }
  const frame = blood();
  const heard = play(frame, 4, score);
  ok('thirty wires one after another and nothing comes apart', !heard.fault);
  ok('the last of them is as plain as the first', loud(heard, 2.7, 2.9) > loud(heard, 0.09, 0.29) - 3);
  // Somebody else's place taken while it is at its loudest: what it was saying is let down, whatever the new one begins with.
  let torn = 0;
  for (const first of [
    { type: 'bite', u: 0.025 },
    { type: 'hold', u: 0.4, draw: 0 },
  ]) {
    const full = [];
    for (let id = 1; id <= 12; id++) full.push([0, { type: 'open', id, note: 50 }]);
    full.push([0.1, { type: 'loose', id: 1, note: 50, u: 0.3, power: 1 }], [0.11, { type: 'gone', id: 1 }]);
    // At the edge of a block, the next sample against where the last two were going; at ten of them, so as to meet it in full swing.
    for (let block = 50; block < 60; block++) {
      const at = block * 128;
      const { left } = play(blood(), 0.2, [...full, [(at - 1) / 48000, { ...first, id: 13, note: 50 }]]);
      torn = Math.max(torn, Math.abs(left[at] - 2 * left[at - 1] + left[at - 2]));
    }
  }
  ok('a wire whose place is taken is not torn off', torn < 0.04, torn.toFixed(3));
  // More in one block than there are rows, and the last of it is what lets go.
  const flood = [[0, { type: 'open', id: 1, note: 50 }]];
  for (let i = 0; i < 300; i++) flood.push([0.1, { type: 'hold', id: 1, note: 50, u: 0.3 + i * 0.001, draw: 1 }]);
  flood.push([0.1, { type: 'loose', id: 1, note: 50, u: 0.5, power: 1 }], [0.1, { type: 'gone', id: 1 }]);
  const held = blood();
  play(held, 8, flood);
  ok('however much happens at once, a wire let go is let go', held.stat(0) === 0);
  ok('and the old ones are seen out', frame.stat(0) <= 12 && heard.most < 1100, `${heard.most} partials at most`);
}
end();

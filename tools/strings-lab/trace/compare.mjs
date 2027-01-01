/** Two engines, the same trace, and how far apart they are.
 *   node tools/strings-lab/trace/compare.mjs js bare [--trace gestures|busy|worst] [--rate 48000] [--quality high|low]
 *   node tools/strings-lab/trace/compare.mjs js --cost [--trace worst] [--repeats 5]      what it takes, and nothing else
 *   node tools/strings-lab/trace/compare.mjs js --references     against the recordings in audio/studies. Says itself what that is worth
 * Everything here is measured. None of it says which is the better to listen to. */
import { fileURLToPath } from 'node:url';
import { trials } from '../trials.js';
import { again, asked, frameOf, load, open, readWav, render, BLOCK } from './render.mjs';

const db = x => 10 * Math.log10(Math.max(x, 1e-20));
const mono = ({ left, right }) => left.map((x, i) => 0.5 * (x + right[i]));

/** In place, and the size a power of two. */
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let size = 2; size <= n; size *= 2) {
    const half = size / 2;
    for (let k = 0; k < half; k++) {
      const c = Math.cos((-2 * Math.PI * k) / size);
      const s = Math.sin((-2 * Math.PI * k) / size);
      for (let i = k; i < n; i += size) {
        const x = re[i + half] * c - im[i + half] * s;
        const y = re[i + half] * s + im[i + half] * c;
        re[i + half] = re[i] - x;
        im[i + half] = im[i] - y;
        re[i] += x;
        im[i] += y;
      }
    }
  }
}

/** Where the middle of its power lies, in Hz, over all of x. */
export function centroid(x, sr) {
  const n = 4096;
  let top = 0;
  let all = 0;
  for (let at = 0; at === 0 || at + n <= x.length; at += n / 2) {
    const re = new Float64Array(n);
    const im = new Float64Array(n);
    for (let i = 0; i < n; i++) re[i] = (x[at + i] || 0) * Math.sin((Math.PI * i) / n) ** 2;
    fft(re, im);
    for (let i = Math.ceil((30 * n) / sr); i < n / 2; i++) {
      const p = re[i] ** 2 + im[i] ** 2;
      top += (p * i * sr) / n;
      all += p;
    }
  }
  return all ? top / all : NaN;
}

/** How loud, in dB, every `hop` seconds. */
export function envelope(x, sr, hop = 0.02) {
  const n = Math.round(hop * sr);
  return Array.from({ length: Math.floor(x.length / n) }, (_, i) => {
    let e = 0;
    for (let j = i * n; j < (i + 1) * n; j++) e += x[j] * x[j];
    return db(e / n);
  });
}
/** Seconds to fall 60 dB, going by the straight line through its fall from the loudest it gets until it is 30 dB down or begins to rise
 * again. NaN where it doesn't fall: a draw, a hold, or something too short to say. */
export function decay(x, sr, hop = 0.02) {
  const loud = envelope(x, sr, hop);
  const from = loud.indexOf(Math.max(...loud));
  let to = from;
  let least = loud[from];
  while (to < loud.length && loud[to] > loud[from] - 30 && loud[to] < least + 3) least = Math.min(least, loud[to++]);
  const n = to - from;
  if (n * hop < 0.2) return NaN;
  const mid = (n - 1) / 2;
  let top = 0;
  let under = 0;
  for (let i = 0; i < n; i++) {
    top += (i - mid) * loud[from + i];
    under += (i - mid) ** 2;
  }
  const slope = top / under / hop;
  return slope < -3 ? -60 / slope : NaN;
}

/** The pitch of the clearest third of a second, by how well it agrees with itself a period later. { hz, clear }, clear 0..1: under 0.7 or
 * so there isn't one. Of a chord it is whatever they have in common. */
export function pitch(x, sr) {
  const n = 2 ** Math.round(Math.log2(0.17 * sr));
  let best = { hz: NaN, clear: 0 };
  for (let at = 0; at + 2 * n <= x.length; at += n) {
    const re = new Float64Array(4 * n);
    const im = new Float64Array(4 * n);
    for (let i = 0; i < 2 * n; i++) re[i] = x[at + i];
    fft(re, im);
    for (let i = 0; i < 4 * n; i++) {
      re[i] = re[i] ** 2 + im[i] ** 2;
      im[i] = 0;
    }
    fft(re, im);
    // McLeod's measure: twice the likeness, over the energy of what was compared
    let energy = (2 * re[0]) / (4 * n);
    const like = new Float64Array(Math.ceil(sr / 45));
    for (let lag = 0; lag < like.length; lag++) {
      like[lag] = energy > 1e-9 ? (2 * re[lag]) / (4 * n) / energy : 0;
      energy -= x[at + lag] ** 2 + x[at + 2 * n - 1 - lag] ** 2;
    }
    const peaks = [];
    let lag = like.findIndex(v => v < 0);
    if (lag < 0) continue;
    for (lag = Math.max(lag, Math.floor(sr / 1500)); lag < like.length - 1; lag++)
      if (like[lag] > 0 && like[lag] >= like[lag - 1] && like[lag] > like[lag + 1]) peaks.push(lag);
    if (!peaks.length) continue;
    const most = Math.max(...peaks.map(p => like[p]));
    const p = peaks.find(k => like[k] > 0.9 * most);
    const [a, b, c] = [like[p - 1], like[p], like[p + 1]];
    if (b > best.clear) best = { hz: sr / (p + (0.5 * (a - c)) / (a - 2 * b + c)), clear: b };
  }
  return best;
}

/** The furthest it goes from one sample to the next, and when. A click is that and nothing round about it as steep. */
export function jump({ left, right, sr }, from = 0, to = left.length) {
  let most = 0;
  let at = from;
  for (const x of [left, right])
    for (let i = Math.max(1, from); i < to; i++) {
      const d = Math.abs(x[i] - x[i - 1]);
      if (d > most) [most, at] = [d, i];
    }
  return { most, at: at / sr };
}
function size(sound, from = 0, to = sound.left.length) {
  let peak = 0;
  let sum = 0;
  for (const x of [sound.left, sound.right])
    for (let i = from; i < to; i++) {
      peak = Math.max(peak, Math.abs(x[i]));
      sum += x[i] * x[i];
    }
  return { peak, power: sum / (2 * (to - from)) };
}
const STILL = 1e-10; // -100 dB: what is left of a wire nobody hears is not worth agreeing about more exactly than this
/** How loud the difference between two is, in dB against the first. */
export function residual(a, b, from = 0, to = a.left.length) {
  let off = 0;
  for (const side of ['left', 'right']) for (let i = from; i < to; i++) off += (a[side][i] - b[side][i]) ** 2;
  return db(off / (2 * (to - from)) / Math.max(size(a, from, to).power, STILL));
}

/** [name, from, to] in samples. */
export const partsOf = (trace, sr) =>
  trace.parts.map(([t, name], i) => [
    name,
    frameOf(trace, sr, t),
    frameOf(trace, sr, trace.parts[i + 1]?.[0] ?? trace.ticks),
  ]);
/** All there is to say of one stretch of it. */
export function describe(sound, from = 0, to = sound.left.length) {
  const { sr } = sound;
  const x = mono({ left: sound.left.subarray(from, to), right: sound.right.subarray(from, to) });
  const { peak, power } = size(sound, from, to);
  return {
    peak,
    rms: db(power),
    centroid: centroid(x, sr),
    decay: decay(x, sr),
    ...pitch(x, sr),
    step: jump(sound, from, to).most,
  };
}

/** What it takes. The first time through isn't counted, and is only to warm it. `worst`: the dearest block there is, each taken at its
 * quickest over all the repeats, so that it is the engine's doing and not somebody else's on the same machine. `seen`: as it came. */
export async function cost(trace, name, sr = 48000, { repeats = 5, ...options } = {}) {
  const frame = await open(name, sr, options);
  render(trace, frame, sr);
  const runs = Array.from({ length: repeats }, () => again(trace, frame, sr).blocks);
  const quickest = runs[0].map((_, i) => Math.min(...runs.map(blocks => blocks[i])));
  const total = blocks => blocks.reduce((sum, ms) => sum + ms, 0);
  const sorted = quickest.toSorted();
  return {
    times: (1000 * trace.ticks) / trace.rate / Math.min(...runs.map(total)),
    middle: sorted[sorted.length >> 1],
    late: sorted[Math.floor(0.99 * sorted.length)],
    worst: sorted.at(-1),
    seen: Math.max(...runs.map(blocks => blocks.reduce((a, b) => Math.max(a, b), 0))),
    budget: (1000 * BLOCK) / sr,
  };
}

// ── against the recordings ──────────────────────────────────────────────────
const trial = title => trials.find(t => t.title === title);
const RELEASE = { note: 41, events: [{ type: 'loose', time: 0.08, power: 1, u: 0.37 }] };
/** What is on them. The first and last were made from the lab's own trials (../trials.js), whose times and notes they keep, so the same can
 * be played again. Of Release III only the pitch is certain, which was measured; that it was a full draw at 37% is the likeliest guess. */
const RECORDED = [
  ['Gameplay-III', 0, 4, trial('Catch and throw'), { catch: [0.6, 1.25], throw: [1.3, 3.8] }],
  ['Gameplay-III', 4, 4, trial('Take hold'), { ring: [0.08, 0.9], stopped: [1, 1.5], release: [1.85, 3.8] }],
  ['Gameplay-III', 8, 3.5, trial('Cut near the pin'), { ring: [0.08, 0.8], cut: [0.85, 2] }],
  ['Creep-and-hold-II', 0, 6, trial('Creep and hold'), { creep: [0.1, 1.8], hold: [2, 2.8], ease: [3, 4.2] }],
  ['Release-III', 4, 4, RELEASE, { release: [0.08, 3.8] }],
];
/** A trial as a trace. */
function traceOf({ note, events }, seconds) {
  const rate = 600;
  const out = [[0, [{ type: 'open', id: 1, note, pan: 0 }]]];
  for (const { time, ...e } of events)
    if (time < seconds) out.push([Math.round(time * rate), [{ ...e, id: 1, note, pan: 0 }]]);
  return { rate, ticks: seconds * rate, parts: [[0, 'all']], events: out };
}
const piece = ({ left, right, sr }, from, to) => {
  const [a, b] = [from, to].map(t => Math.round(t * sr));
  return { left: left.subarray(a, b), right: right.subarray(a, b), sr };
};
/** How far apart two levels are as they go, in dB, once one of them is turned up to be the other's equal in the middle. */
function shape(a, b) {
  const [x, y] = [a, b].map(s => envelope(mono(s), s.sr, 0.05));
  const both = x.map((v, i) => [v, y[i]]).filter(([v, w]) => v > -70 && w > -70);
  const apart = both.map(([v, w]) => w - v).sort((p, q) => p - q);
  const gain = apart[apart.length >> 1];
  return { gain, off: Math.sqrt(apart.reduce((sum, d) => sum + (d - gain) ** 2, 0) / apart.length) };
}

const pad = (v, n) => String(v).padStart(n);
const fig = (v, n, digits = 0) => pad(Number.isFinite(v) ? v.toFixed(digits) : '-', n);
const COLUMNS = '  peak   rms dB   centroid   T60 s   pitch (clear)   step';
const line = d =>
  `${fig(d.peak, 6, 3)} ${fig(d.rms, 8, 1)} ${fig(d.centroid, 7)} Hz ${fig(d.decay, 7, 2)} ${fig(d.clear > 0.7 ? d.hz : NaN, 7, 1)} (${fig(d.clear, 4, 2)}) ${fig(d.step, 6, 3)}`;

function show(sound, trace) {
  console.log(`${pad('', 10)}${COLUMNS}`);
  console.log(`${pad('all', 10)}${line(describe(sound))}`);
  for (const [name, from, to] of partsOf(trace, sound.sr))
    console.log(`${pad(name, 10)}${line(describe(sound, from, to))}`);
}
async function references(name, options) {
  for (const [file, at, seconds, what, parts] of RECORDED) {
    const recorded = piece(
      readWav(fileURLToPath(new URL(`../../../audio/studies/${file}.wav`, import.meta.url))),
      at,
      at + seconds,
    );
    const ours = render(traceOf(what, seconds), await open(name, recorded.sr, options), recorded.sr);
    const { gain, off } = shape(recorded, ours);
    console.log(`\n${file}, from ${at} s: ${what.title ?? 'a release'}`);
    console.log(`  level as it goes: ${off.toFixed(1)} dB apart (rms) once ours is turned by ${(-gain).toFixed(1)} dB`);
    console.log(`${pad('', 19)}${COLUMNS}`);
    for (const [part, [from, to]] of Object.entries(parts)) {
      console.log(`${pad(part, 10)} recorded${line(describe(piece(recorded, from, to)))}`);
      console.log(`${pad('', 10)} ${pad(name, 8)}${line(describe(piece(ours, from, to)))}`);
    }
  }
  console.log(`
What this is worth. The recordings are earlier studies of this same model, not of a wire: Creep and hold is the second round, and Gameplay
III has a sampled upright mixed in. Since then the game's wire was given an aftersound and a softer hand on purpose, so a difference here is
not a fault, and agreement is not a proof. They were matched in loudness and carry the lab's whole mix, so only the shape of the level
means anything and not its height. Pitch, and how long it rings, are the firmest of these; the centroid of a quiet
draw is mostly the texture of its noise. Use it to see that an engine moves with the other one, and the residual to see that it is the same.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const names = process.argv
    .slice(2)
    .filter((w, i, all) => !w.startsWith('--') && !/^--(?!cost|ref)/.test(all[i - 1] || ''));
  const [first = 'js', second] = names;
  const sr = Number(asked('rate', 48000));
  const options = { quality: asked('quality', 'high') };
  const has = flag => process.argv.includes(`--${flag}`);
  const trace = await load(asked('trace', 'gestures'));
  if (has('references')) await references(first, options);
  else {
    if (!has('cost')) {
      const a = render(trace, await open(first, sr, options), sr);
      console.log(`${first}, ${trace.name}, ${sr} Hz${a.fault ? ', FAULT' : ''}`);
      show(a, trace);
      if (second) {
        const b = render(trace, await open(second, sr, options), sr);
        console.log(`\n${second}${b.fault ? ', FAULT' : ''}`);
        show(b, trace);
        console.log(`\nwhat is left when one is taken from the other, against ${first}`);
        console.log(`${pad('all', 10)} ${residual(a, b).toFixed(1)} dB`);
        for (const [name, from, to] of partsOf(trace, sr)) {
          const [p, q] = [a, b].map(s => describe(s, from, to));
          const cents = p.clear > 0.7 && q.clear > 0.7 ? 1200 * Math.log2(q.hz / p.hz) : NaN;
          console.log(
            `${pad(name, 10)} ${residual(a, b, from, to).toFixed(1)} dB   pitch ${fig(cents, 6, 2)} cents   centroid ${fig((q.centroid / p.centroid - 1) * 100, 6, 2)} %   T60 ${fig((q.decay / p.decay - 1) * 100, 6, 2)} %`,
          );
        }
      }
      console.log('');
    }
    for (const name of second ? [first, second] : [first]) {
      const c = await cost(trace, name, sr, { ...options, repeats: Number(asked('repeats', 5)) });
      const share = ms => `${ms.toFixed(3)} ms (${((100 * ms) / c.budget).toFixed(0)}%)`;
      console.log(
        `${name}, ${trace.name}: ${c.times.toFixed(1)} x real time. Of a block's ${c.budget.toFixed(2)} ms: middle ${share(c.middle)}, 99th ${share(c.late)}, worst ${share(c.worst)}; worst as it came ${share(c.seen)}`,
      );
    }
  }
}

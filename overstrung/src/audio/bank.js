// Turns the arithmetic in synth.js into AudioBuffers, once per sample rate. Buffers may be shared between contexts, so a second
// Audio (a restart, an offline film) costs nothing. prepare() does the work in small bites while the page loads.
import { piano, foley, resonance } from './synth.js';

const banks = new Map(),
  range = (a, b, step) => Array.from({ length: Math.floor((b - a) / step) + 1 }, (_, i) => a + i * step);
export const WIRE = range(26, 98, 3),
  FELT = range(26, 74, 4);
const MANY = ['creak', 'lead', 'glass', 'pin'];

function open(sr) {
  if (banks.has(sr)) return banks.get(sr);
  const b = { wire: {}, felt: {}, todo: [] },
    wrap = (...chans) => {
      const a = new AudioBuffer({ numberOfChannels: chans.length, length: chans[0].length, sampleRate: sr });
      chans.forEach((c, i) => a.copyToChannel(c, i));
      return a;
    };
  for (const m of WIRE)
    b.todo.push(() => {
      b.wire[m] = wrap(piano(m, sr, { seconds: Math.max(1.2, 7 * 2 ** (-(m - 26) / 26)) }));
    });
  for (const m of FELT)
    b.todo.push(() => {
      b.felt[m] = wrap(piano(m, sr, { felt: 1, seconds: Math.max(1.5, 6 * 2 ** (-(m - 26) / 26)), seed: m + 100 }));
    });
  for (const k in foley)
    if (k !== 'roll')
      b.todo.push(() => {
        b[k] = MANY.includes(k) ? range(0, 3, 1).map(i => wrap(foley[k](sr, i))) : wrap(foley[k](sr));
      });
  b.todo.push(
    () => {
      b.rollLead = wrap(foley.roll(sr, false));
    },
    () => {
      b.rollGlass = wrap(foley.roll(sr, true));
    },
    () => {
      b.resonance = wrap(...resonance(sr));
    },
  );
  banks.set(sr, b);
  return b;
}
export function bank(sr) {
  const b = open(sr);
  while (b.todo.length) b.todo.shift()();
  return b;
}
export async function prepare(sr = 48000) {
  const b = open(sr);
  while (b.todo.length) {
    b.todo.shift()();
    await new Promise(r => setTimeout(r));
  }
}
export const nearest = (list, midi) => list.reduce((a, m) => (Math.abs(m - midi) < Math.abs(a - midi) ? m : a));

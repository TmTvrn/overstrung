/** What the wires are told, as numbers. The commands are the ones physical/port.js makes; here each becomes a row of sixteen, in the order
    blood/strings/frame.blood reads them. Units are said once, here: `at` is samples into the block, `after`, `hold` and `tau` are seconds,
    `lp` is Hz, `note` and `fall` are semitones, `span` is how long a wire is on the floor, `rise` the
    seconds a song takes to swell, and everything else is a share from 0 to 1 unless it says so. */
export const LANES = 16;
const KINDS = {
  open: 0,
  hold: 1,
  bite: 2,
  twang: 3,
  pluck: 4,
  strum: 5,
  catch: 6,
  loose: 7,
  cut: 8,
  gone: 9,
  sing: 10,
  hush: 11,
  leave: 12,
  reset: 13,
  tone: 14,
  place: 15,
  swell: 10, // a note nobody strikes: a sing with a `rise`
};
/** Which of its own words a command says "how much" in, where it says it at all. twang and catch: how fast, in units a second. */
const AMOUNT = {
  hold: e => e.draw,
  twang: e => e.speed ?? 8,
  pluck: e => e.amp ?? 0.5,
  strum: e => e.amp,
  catch: e => e.speed || 0,
  loose: e => e.power,
  sing: e => e.vol ?? 0.5,
  swell: e => e.vol ?? 0.5,
  hush: e => e.k,
  tone: e => e.n,
  place: e => e.n,
};
/** Never thrown away when there is no room for everything: without one of these something would sound for ever. */
const LAST = new Set(['loose', 'cut', 'gone', 'hush', 'leave', 'reset', 'tone', 'place']);
export const ends = e => LAST.has(e.type);

/** Write one into `to` at row `row`. False, and nothing written, if it isn't a thing that can be asked. */
export function write(to, row, e, at = 0) {
  const kind = KINDS[e.type];
  if (kind === undefined) return false;
  const o = row * LANES;
  to[o] = kind;
  to[o + 1] = e.id ?? e.key ?? 0;
  to[o + 2] = at;
  to[o + 3] = e.note ?? NaN;
  to[o + 4] = e.u ?? NaN;
  to[o + 5] = AMOUNT[e.type]?.(e) ?? 0;
  to[o + 6] = e.pan || 0;
  to[o + 7] = e.wear || 0;
  to[o + 8] = e.count || 1;
  to[o + 9] = e.heavy ? 1 : 0;
  to[o + 10] = e.after || 0;
  to[o + 11] = e.lp ?? 20000;
  to[o + 12] = e.hold || 0;
  to[o + 13] = e.fall || 0;
  to[o + 14] = e.tau ?? 0.1;
  to[o + 15] = e.span ?? e.rise ?? 0;
  return true;
}

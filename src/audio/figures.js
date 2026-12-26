/** The little figures everything else is made of. `a` is the Audio they speak through, and what isn't listed here goes on to a.one(). */

/** What is about to hurt you is said in a lane of its own, over everything else. */
export const tell = (x, z, rank = 2) => ({ x, z, lane: 'tell', rank });

/** The same recording a few times over.
      after, gap   seconds until the first, and from each to the next
      quicken      0..1, how much of the gap is gone each time; below 0 it slows down
      vol          of the first. Each after it has `swell` added, and is `fade` times as loud as it would have been
      rate         of the first. Each after it is `up` higher, and `climb` of the first one's again; `loose` is how unlike they all are
      step         how far to the right each is of the last */
export function run(
  a,
  name,
  count,
  {
    after = 0,
    gap = 0,
    quicken = 0,
    vol,
    swell = 0,
    fade = 1,
    rate = 1,
    up = 0,
    climb = 0,
    loose = 0,
    x = 0,
    step = 0,
    ...more
  },
) {
  let at = a.now + after;
  for (let i = 0; i < count; i++) {
    a.one(name, {
      ...more,
      at,
      x: x + i * step,
      vol: Math.max(LEAST, (vol + swell * i) * fade ** i),
      rate: Math.max(LOWEST, (rate + up * i) * (1 + climb * i) * (loose ? a.vary(loose) : 1)),
    });
    at += gap;
    gap *= 1 - quicken;
  }
}
const LEAST = 0.02;
const LOWEST = 0.2;

/** Bouncing or spinning to rest, quicker and quieter. */
export const settle = (a, name, count, o) =>
  run(a, name, count, { quicken: 0.22, fade: 0.78, step: 0.2, rank: 0, ...o });

/** A handful of small parts, dropped, over `long` seconds. */
export function scatter(a, name, count, { after, long, vol, x, z }) {
  for (let i = 0; i < count; i++) {
    const k = i / count;
    const at = a.now + after + long * k ** 1.3 + a.dice() * 0.03;
    a.one(name, { at, vol: vol * (1 - k * 0.7), rate: a.vary(0.2), x: x + (a.dice() - 0.5) * 7, z, rank: 0 });
  }
}

/** What a.apart() is to know one creature's `n`th small habit by. Strings are in the same book by their own numbers, so these are below nothing. */
export const habit = (id, n) => -(id * 8 + n);

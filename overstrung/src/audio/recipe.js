/** Everything that has to be made before the piano can play, in the order it is wanted: the title's soft notes first, the boss's
    last breath last. The same list is worked through by the worker, by the page if there is no worker, and by the tools. */
import { piano, resonance, strain, bowed, slap, scrape } from './strings.js';
import { HANDS } from './hands.js';
import { THINGS, roll } from './things.js';

/** Notes recorded; the ones between are borrowed from the nearest. */
export const FELT = [26, 30, 34, 38, 42, 46, 50, 54, 58, 62, 66, 70, 74];
export const WIRE = Array.from({ length: 25 }, (_, i) => 26 + i * 3);
/** Heard so often that one recording would give the game away. */
const TAKES = { creak: 4, lead: 4, glass: 4, pin: 4 };

const felt = m => sr => piano(m, sr, { felt: 1, seconds: Math.max(1.5, 6 * 2 ** (-(m - 26) / 26)), seed: m + 100 });
const wire = m => sr => piano(m, sr, { seconds: Math.max(1.2, 7 * 2 ** (-(m - 26) / 26)) });
/** One entry a part: where it goes (`group` and `slot`, or `group` alone) and how it is made: a list of channels. */
const shelf = things =>
  Object.entries(things).flatMap(([group, make]) =>
    TAKES[group]
      ? Array.from({ length: TAKES[group] }, (_, slot) => ({ group, slot, make: sr => [make(sr, slot)] }))
      : [{ group, make: sr => [make(sr)] }],
  );

export const RECIPE = [
  ...FELT.map(m => ({ group: 'felt', slot: m, make: sr => [felt(m)(sr)] })),
  { group: 'resonance', make: resonance },
  ...shelf(HANDS),
  ...WIRE.map(m => ({ group: 'wire', slot: m, make: sr => [wire(m)(sr)] })),
  ...shelf({ strain, bowed, slap }),
  { group: 'rollLead', make: sr => [roll(sr, false)] },
  { group: 'rollGlass', make: sr => [roll(sr, true)] },
  ...shelf({ ...THINGS, scrape }),
];

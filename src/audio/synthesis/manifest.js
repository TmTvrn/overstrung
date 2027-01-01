/** Everything that has to be made before the piano can play, in the order it is wanted: the title's soft notes first, the boss's
    last breath last. The same list is worked through by the worker, by the page if there is no worker, and by the tools. */
import { piano, box, hum, strain, bowed, slap, scrape } from './string-sounds.js';
import { PLAYER_SOUNDS } from './player-sounds.js';
import { OBJECT_SOUNDS, roll } from './object-sounds.js';
import { PLUCKED } from './plucked.js';
import { CABIN_SOUNDS } from './cabin-sounds.js';
import { ROOMS } from './rooms.js';
import { voiced } from './modal.js';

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
      ? Array.from({ length: TAKES[group] }, (_, slot) => ({ group, slot, make: sr => [voiced(make(sr, slot), sr)] }))
      : [{ group, make: sr => [voiced(make(sr), sr)] }],
  );

export const MANIFEST = [
  ...FELT.map(m => ({ group: 'felt', slot: m, make: sr => [voiced(felt(m)(sr), sr)] })),
  { group: 'box', make: box },
  { group: 'hum', make: hum },
  ...shelf(PLAYER_SOUNDS),
  ...WIRE.map(m => ({ group: 'wire', slot: m, make: sr => [voiced(wire(m)(sr), sr)] })),
  ...shelf({ strain, bowed, slap }),
  { group: 'rollLead', make: sr => [voiced(roll(sr, false), sr)] },
  { group: 'rollGlass', make: sr => [voiced(roll(sr, true), sr)] },
  ...shelf({ ...OBJECT_SOUNDS, scrape }),
];

/** What the score is played on at each stop after the piano, by instrument: made when you set out for it, and `pluck1` is the ukulele's. */
export const ABROAD = [
  [],
  ...PLUCKED.map((make, i) =>
    FELT.map(m => ({ group: `pluck${i + 1}`, slot: m, make: sr => [voiced(make(m, sr), sr)] })),
  ),
];
// and where it is that you are, before anything else
ROOMS.forEach((make, i) => ABROAD[i + 1].unshift({ group: `room${i + 1}`, make }));
// and what is heard nowhere else
ABROAD[4].push(...shelf(CABIN_SOUNDS));

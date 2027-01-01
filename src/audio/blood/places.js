/** What each stop of the tour does to the wires. An instrument is one thing and where you stand in it is another: a soundboard is a broad
    plate that rings, the hammers are felt and close wood, and a lacquered stage has a hall in front of it.
      size   how much higher the plate's own notes are, `skin` how much sooner they are over, `ring` the same for steel: against the
             instrument's own (../physical/tones.js)
      body   how much more of what you hear is the plate
      width  how far apart the ears are. It cancels in mono, so there it costs nothing
      send   how much of the wires goes to the room behind it all (../mixer.js)
      walls  the nearest ones, up to four: milliseconds there and back, loudness, side, and the Hz above which they swallow it
    The numbers come from what each place is made of and how big it is, and from measuring, not yet from listening. Together the walls of a
    place add up to less than a half, so that a small mono speaker isn't combed hollow. */
import { TOUR } from '../../shared/tour.js';

const PLAIN = { size: 1, skin: 1, body: 0, ring: 1, width: 1, send: 0.34, walls: [] };
/* prettier-ignore */
const AT = {
  // Inside the grand piano
  soundboard: { size: 0.9, skin: 0.9, body: 0.07, ring: 0.92, width: 1.15, send: 0.36, walls: [[9, 0.14, -0.6, 5200], [15, 0.11, 0.6, 4200], [24, 0.08, -0.3, 3000]] },
  hammers: { size: 1.18, skin: 1.5, body: -0.05, ring: 1.3, width: 0.8, send: 0.2, walls: [[3.1, 0.2, -0.35, 3200], [5.3, 0.15, 0.35, 2600], [8.9, 0.07, 0, 1800]] },
  keys: { size: 1.08, skin: 1.2, body: -0.09, ring: 1.05, width: 0.95, send: 0.26, walls: [[4.3, 0.17, 0.5, 7000], [7.9, 0.12, -0.5, 6000], [12.7, 0.07, 0.2, 4500]] },
  pedals: { size: 0.94, skin: 0.85, body: 0.03, ring: 0.75, width: 1.1, send: 0.44, walls: [[11, 0.13, -0.5, 2200], [19, 0.11, 0.5, 1800], [31, 0.08, 0, 1300]] },
  concert: { size: 0.97, body: -0.05, ring: 0.95, width: 1.25, send: 0.4, walls: [[17, 0.12, -0.7, 5000], [23, 0.11, 0.7, 4600], [37, 0.08, -0.4, 3200], [53, 0.05, 0.4, 2400]] },
  // A ukulele on the beach
  koa: { skin: 1.05, width: 1.1, send: 0.2, walls: [[13, 0.08, -0.5, 2600]] },
  pegs: { size: 1.15, skin: 1.25, body: -0.12, ring: 0.95, width: 0.9, send: 0.2, walls: [[4.7, 0.14, -0.5, 4200], [7.3, 0.12, 0.5, 3800]] },
  soundhole: { size: 0.88, skin: 0.85, body: 0.08, ring: 0.92, width: 1.15, send: 0.4, walls: [[5.9, 0.18, -0.4, 2200], [10.1, 0.15, 0.4, 1800], [17, 0.1, 0, 1300]] },
  // A shamisen in a garden
  drum: { size: 0.92, skin: 0.85, body: 0.07, width: 1.1, send: 0.22, walls: [[21, 0.07, 0.5, 2200]] },
  plectrum: { size: 1.1, skin: 1.15, body: -0.11, ring: 0.95, width: 0.9, send: 0.24, walls: [[5.1, 0.13, -0.4, 5200], [11, 0.07, 0.4, 3600]] },
  path: { width: 1.15, send: 0.34, walls: [[13, 0.12, -0.6, 3600], [19, 0.1, 0.6, 3000], [29, 0.07, 0, 2000]] },
  // A hollow body in a van
  cutaway: { size: 0.94, skin: 0.9, body: 0.05, send: 0.28, walls: [[5.3, 0.14, -0.4, 3000], [8.7, 0.11, 0.4, 2400]] },
  trapeze: { size: 1.15, skin: 0.8, body: -0.03, ring: 0.9, width: 1.1, send: 0.24, walls: [[3.7, 0.16, 0.5, 7500], [6.1, 0.11, -0.5, 6500]] },
  shag: { skin: 1.5, body: -0.01, ring: 1.2, width: 0.85, send: 0.16, walls: [[7, 0.06, 0, 1400]] },
  // A fiddle in a cabin
  bouts: { send: 0.3, walls: [[6.7, 0.13, -0.4, 4200], [11, 0.1, 0.4, 3400]] },
  scroll: { size: 1.08, skin: 0.85, body: -0.05, ring: 0.92, width: 1.15, send: 0.34, walls: [[7.1, 0.15, -0.6, 8000], [12.1, 0.12, 0.6, 7000]] },
  case: { size: 0.95, skin: 1.4, body: -0.08, ring: 1.1, width: 1.25, send: 0.14, walls: [[31, 0.05, -0.6, 1500]] },
};
const IDS = TOUR.map(stop => stop.id);
/** All of them in the order of the tour, and one more for nowhere in particular. */
const ALL = [...IDS, null].map(id => ({ ...PLAIN, ...AT[id] }));
export const placeOf = area => (IDS.indexOf(area) + ALL.length) % ALL.length;
export const sendOf = area => ALL[placeOf(area)].send;

const WALLS = 4;
/** The same for Blood, twenty-four numbers each: blood/strings/abi.blood, os_places. */
export const PLACES = Float64Array.from(
  ALL.flatMap(({ size, skin, body, ring, width, walls }) => [
    ...[size, skin, body, ring, width],
    ...Array.from({ length: WALLS }, (_, i) => walls[i] ?? [0, 0, 0, 8000]).flat(),
    ...[0, 0, 0],
  ]),
);

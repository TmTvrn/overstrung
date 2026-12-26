// The tour: five instruments, each in its own part of the world. Every stop is a floor and four encounters, and the last encounter of each
// instrument is its boss. An instrument is a night of its own: beat it, and the next one is open.
// Offsets are waves already completed, as in createWorld. They run on from one instrument to the next.
import { piano } from './instruments/piano.js';
import { ukulele } from './instruments/ukulele.js';
import { shamisen } from './instruments/shamisen.js';
import { hollow } from './instruments/hollow.js';
import { fiddle } from './instruments/fiddle.js';

export const INSTRUMENTS = [piano, ukulele, shamisen, hollow, fiddle];
export const STOP_LENGTH = 4;
/** `instrument`: which it belongs to. `n`: which of that one's stops it is, from 1. */
export const TOUR = INSTRUMENTS.flatMap(({ stops }, instrument) =>
  stops.map(({ id, name }, i) => ({ id, name, instrument, n: i + 1 })),
);
export const stopAt = wave => Math.min(TOUR.length - 1, Math.floor(Math.max(0, wave - 1) / STOP_LENGTH));
/** The first stop of an instrument, and the wave before its first. One past the last instrument is the end of the tour. */
export const firstStop = instrument => {
  const at = TOUR.findIndex(stop => stop.instrument === instrument);
  return at < 0 ? TOUR.length : at;
};
export const startOf = instrument => firstStop(instrument) * STOP_LENGTH;
export const instrumentAt = wave => TOUR[stopAt(wave)].instrument;
const BOSSES = INSTRUMENTS.flatMap(i => i.bosses);
export const isBoss = kind => BOSSES.includes(kind);

// The piano's
export const BOSS_START = startOf(1) - 1;
export const SCISSORS_START = BOSS_START - 1;
export const GOAL = 70;

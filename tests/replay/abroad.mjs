/* The same for everywhere else: every encounter of the other nights, a few roads and an encore. Compare, or --keep, as replay.mjs. */
import { startOf, STOP_LENGTH, TOUR } from '../../src/shared/tour.js';
import { compare, fingerprint } from '../kit/fingerprint.mjs';

const MINUTE = 3600;
const games = [];
for (let wave = startOf(1); wave < TOUR.length * STOP_LENGTH; wave++)
  games.push([{ seed: wave, wave }, wave % 2 ? 0.85 : 0.5]);
for (let seed = 1; seed <= 6; seed++) games.push([{ seed, road: true }, 0.85]);
for (let seed = 1; seed <= 6; seed++) games.push([{ seed, encore: true }, 0.85]);
compare('abroad', fingerprint(games, 1.5 * MINUTE));

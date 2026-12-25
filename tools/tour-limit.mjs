import { DT } from '../src/sim/tuning.js';

// A stalled bot must eventually stop. Allow fifteen minutes of play, excluding title and tail.
export const TOUR_TICKS = Math.round(900 / DT);

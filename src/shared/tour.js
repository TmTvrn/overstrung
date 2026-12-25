// Four encounters per stop. Offsets are waves already completed, as in createWorld.
export const STOP_LENGTH = 4;
export const TOUR = [
  { id: 'soundboard', name: 'Soundboard' },
  { id: 'hammers', name: 'Hammers' },
  { id: 'keys', name: 'Keys' },
  { id: 'pedals', name: 'Pedals' },
  { id: 'concert', name: 'Concert' },
];
export const stopAt = wave => Math.min(TOUR.length - 1, Math.floor(Math.max(0, wave - 1) / STOP_LENGTH));
export const BOSS_START = TOUR.length * STOP_LENGTH - 1;
export const SCISSORS_START = BOSS_START - 1;
export const GOAL = 70;

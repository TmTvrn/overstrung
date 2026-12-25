// Two encounters per stop. Offsets are waves already completed, as in createWorld.
export const TOUR = [
  { id: 'soundboard', name: 'Soundboard' },
  { id: 'hammers', name: 'Hammers' },
  { id: 'keys', name: 'Keys' },
  { id: 'pedals', name: 'Pedals' },
  { id: 'concert', name: 'Concert' },
];
export const stopAt = wave => Math.min(TOUR.length - 1, Math.floor(Math.max(0, wave - 1) / 2));
export const BOSS_START = TOUR.length * 2 - 1;
export const SCISSORS_START = 7;
export const GOAL = 70;

// Every number you would reach for first when changing how the game feels. Units and seconds, unless it says otherwise.

export const DT = 1 / 60;

/** How loud your own shot plucks your own string on its way through. Picture and sound know a volley by it. */
export const SHOT_PLUCK = 0.3;

/** How hard it is. The Metronome keeps the same time at all three, because the music does. */
export const LEVELS = {
  gentle: { hp: 7, mercy: 2.2, tell: 1.25, rest: 1.35, shot: 0.85, assist: 0.12 },
  true: { hp: 5, mercy: 1.5, tell: 1, rest: 1, shot: 1, assist: 0.06 },
  fierce: { hp: 4, mercy: 1.2, tell: 0.85, rest: 0.7, shot: 1.15, assist: 0 },
};
//   hp      what you start with, and the most you can have
//   mercy   seconds nothing can hurt you after a hit
//   tell    how long every attack warns you, against the usual
//   rest    how long they wait between attacks, against the usual
//   shot    how fast lead flies, against the usual
//   assist  how far a throw that would barely miss is nudged, radians

/** And how much harder the road makes it, by instrument: you have learnt a thing or two since the piano, and so have they. */
export const ROAD = [
  { tell: 1, rest: 1, shot: 1 },
  { tell: 0.87, rest: 0.66, shot: 1.17 },
  { tell: 0.94, rest: 0.8, shot: 1.06 },
  { tell: 0.88, rest: 0.66, shot: 1.13 },
  { tell: 0.86, rest: 0.63, shot: 1.16 },
];

export const TUNE = {
  speed: 7.8,
  accel: 60,
  r: 0.72,
  wire: 46, // how fast each end flies
  fence: 25, // give marbles time to break a growing fence on the dividing floor
  most: 3, // strings you may have standing
  grab: 1.15, // reach for taking hold of a standing string
  depth: [1.4, 5.2], // least and most you can draw one back; longer strings bend deeper
  bend: 0.36, // ...as a share of its length
  swing: 0.7, // how far off square you can aim it, radians
  throw: [11, 36], // speed of what you let go, from a twitch to a full draw
  seat: 0.45, // the crook rides this far in front of your hands
  hold: 12, // most it can carry
  bat: 1.2, // a standing string returns shot this much faster
  parry: 1.35, // ...and one laid at the last instant this much faster again
  fresh: 0.45, // how long after it is fired a string still parries
  wear: 0.34, // how much each return tires it
  early: 0.15, // a press this much before your hands are free still counts
  late: 0.12, // ...and so does one this long after leaving a string you meant to take hold of
  dash: 0.17,
  dashSpeed: 25,
  dashCool: 0.75,
  arrow: 0.26, // a dash off a drawn string lasts longer,
  arrowSpeed: [24, 42], // and flies as hard as you drew
  tuned: 55, // a space this small rings (the floor is about 320)
  again: 0.6, // least time between two rings of one space, so each one counts
};

/** The Metronome's time, by phase: seconds at rest, seconds to cross, shot in a fan. The music and the bot keep it too. */
export const BEAT = [
  null,
  { rest: 1.35, swing: 1.6, fan: 4 },
  { rest: 1.2, swing: 1.35, fan: 4 },
  { rest: 1.05, swing: 1.15, fan: 6 },
  { rest: 0.4, swing: 0.55, fan: 5 }, // on its feet: a step to a tick
];

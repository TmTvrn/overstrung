// The first stop of the tour: inside a grand piano, in a workshop at night.
import { curve, round } from '../outline.js';

const GRAND = [
  [-11.2, 7],
  [11.2, 7],
  [12, 6.2],
  [12, 1.4],
  [11.5, -0.9],
  [10.2, -3],
  [8, -4.9],
  [5.2, -6.3],
  [2.2, -7],
  [-11.2, -7],
  [-12, -6.2],
  [-12, 6.2],
];

/** Two arches with a pillar between them, for the hammers to stand round. */
function arcade() {
  const [pillar, wide, spring, tall] = [1.35, 5.55, -1.7, 5.8];
  const full = v => Math.sign(v) * Math.abs(v) ** 0.84; // a squarer arch than half a circle
  const arch = curve(15, t => [
    pillar + wide + wide * full(Math.cos(t * Math.PI)),
    spring - tall * full(Math.sin(t * Math.PI)),
  ]);
  const tip = curve(3, t => [pillar * Math.cos((t * Math.PI) / 2), spring + pillar * Math.sin((t * Math.PI) / 2)]);
  const right = [[11.7, 7], [12.45, 6.25], ...arch, ...tip.slice(1, -1)];
  return [
    [-11.7, 7],
    ...right,
    [0, spring + pillar],
    ...right
      .slice(1)
      .toReversed()
      .map(([x, z]) => [-x, z]),
  ];
}

/** Where the black keys are, on white ones as wide as KEY: two together, a gap, and the first of three. The rest are off the end. */
export const KEY = 5.12;
export const SHARPS = [-1.5, -0.5, 1.5].map(k => k * KEY);
/** One long run of white keys, and the black ones reaching in over them. */
function keyboard() {
  const [half, tip, back] = [1.15, -2.7, -6.7];
  const sharps = SHARPS.toReversed().flatMap(x => [
    [x + half, back],
    [x + half, tip - 0.35],
    [x + half - 0.35, tip],
    [x - half + 0.35, tip],
    [x - half, tip - 0.35],
    [x - half, back],
  ]);
  const ends = [
    [-12.2, 6.9],
    [12.2, 6.9],
    [12.8, 6.3],
    [12.8, -6.1],
    [12.2, back],
  ];
  return [...ends, ...sharps.map(v => v.map(round)), [-12.2, back], [-12.8, -6.1], [-12.8, 6.3]];
}

/** An hourglass: two rooms and a throat. */
function hourglass() {
  const [wide, deep, neck] = [12.6, 7.15, 5.6];
  const waist = curve(12, t => [neck * (1 - 2 * t), deep - 2.1 * (1 + Math.cos((2 * t - 1) * Math.PI))]);
  const near = waist.toReversed();
  const corner = [
    [11.4, deep],
    [12.25, 6.8],
    [wide, 5.95],
  ];
  const right = [...corner, ...corner.toReversed().map(([x, z]) => [x, -z])];
  return [...near, ...right, ...waist.map(([x, z]) => [x, -z]), ...right.toReversed().map(([x, z]) => [-x, z])];
}

/** A stage: wide at the curtain, with a round front reaching out among the seats. */
function thrust() {
  const front = curve(7, t => [8.35 * Math.sin((t * Math.PI) / 2), 3.4 + 4 * Math.cos((t * Math.PI) / 2)]);
  const wing = [
    [8.45, 2.6],
    [8.8, 1.95],
    [9.45, 1.55],
    [11.9, 0.95],
    [12.5, 0.5],
    [12.7, -0.2],
    [12.7, -6.5],
    [12, -7.2],
  ];
  const right = [...front.slice(1), ...wing];
  return [front[0], ...right, ...right.toReversed().map(([x, z]) => [-x, z])];
}

export const piano = {
  id: 'piano',
  name: 'Grand Piano',
  steps: [0, 3, 5, 7, 10], // D minor pentatonic
  bosses: ['metronome'],
  stops: [
    { id: 'soundboard', name: 'Soundboard', outline: GRAND, iron: [2, 7], print: true },
    { id: 'hammers', name: 'Hammers', outline: arcade() },
    { id: 'keys', name: 'Keys', outline: keyboard() },
    { id: 'pedals', name: 'Pedals', outline: hourglass(), iron: [0, 99], title: 2.5 },
    { id: 'concert', name: 'Concert', outline: thrust(), iron: [0, 99], print: true },
  ],
  sizes: {
    bobbin: 1,
    fork: 1,
    bell: 1,
    thimble: 1.3,
    marble: 1.3,
    scissors: 1.3,
    cushion: 1.2,
    bunny: 1,
    moth: 1,
    cymbal: 1,
    mother: 1,
    key: 1,
    metronome: 1.2,
  },
};

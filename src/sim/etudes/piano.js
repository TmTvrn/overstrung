// The Grand Piano's eight. What a wire is, taken apart: that one can be enough, that it can be short, that it can fire you; what glass is for; that
// one has two ends; that what you shut in goes off; and that there is such a thing as a rest.
const ALWAYS = 99; // seconds: too dazed ever to notice you

export const piano = [
  {
    id: 'pizzicato',
    floor: 'soundboard',
    home: [6.8, 1.6],
    cast: [
      { kind: 'thimble', x: 10.6, z: 0.4, dazed: ALWAYS },
      { kind: 'thimble', x: 8.8, z: 3.6, dazed: ALWAYS },
      { kind: 'thimble', x: 5.6, z: 5.7, dazed: ALWAYS },
    ],
    goal: ['trapped', 3],
    most: { wires: 1 },
    well: { most: { time: 12 } },
    best: { most: { walked: 0.8, dashes: 0 } },
  },
  {
    id: 'staccato',
    floor: 'concert',
    home: [0, 3],
    cast: [
      { kind: 'thimble', x: -6, z: -3, hp: 9 },
      { kind: 'thimble', x: 0, z: -5, hp: 9 },
      { kind: 'thimble', x: 6, z: -3, hp: 9 },
    ],
    goal: ['parries', 9],
    well: { most: { hurts: 1 } },
    best: { most: { hurts: 0, catches: 0 } },
  },
  {
    id: 'volante',
    floor: 'soundboard',
    home: [-8, 3.4],
    cast: [
      { kind: 'thimble', x: -5.6, z: 2.4, hp: 3, dazed: ALWAYS },
      { kind: 'thimble', x: -3.6, z: 1.7, hp: 3, dazed: ALWAYS },
      { kind: 'thimble', x: -1.7, z: 0.9, hp: 3, dazed: ALWAYS },
      { kind: 'thimble', x: 2.6, z: -0.9, hp: 3, dazed: ALWAYS },
      { kind: 'thimble', x: 3.7, z: 0.8, hp: 3, dazed: ALWAYS },
      { kind: 'thimble', x: 4.8, z: 2.5, hp: 3, dazed: ALWAYS },
    ],
    goal: ['arrowed', 6],
    most: { stray: 0 },
    well: { most: { arrows: 3 } },
    best: { most: { arrows: 2 } },
  },
  {
    id: 'rubato',
    floor: 'pedals',
    home: [-6, 1],
    cast: [
      { kind: 'marble', x: 7, z: -2.5 },
      { kind: 'marble', x: 8.5, z: 2.5 },
      { kind: 'marble', x: 3, z: 0, at: 5 },
    ],
    goal: ['bowled', 2],
    well: { most: { hurts: 0 } },
    best: { most: { throws: 2 } },
  },
  {
    id: 'legato',
    floor: 'keys',
    home: [9, 3],
    cast: [
      { kind: 'thimble', x: 10.2, z: -4.2, hp: 9 },
      { kind: 'cushion', x: -5.1, z: -4.6 },
    ],
    goal: ['slid', 2],
    well: { most: { hurts: 0 } },
    best: { least: { thrown: 6 } },
  },
  {
    id: 'sforzando',
    floor: 'hammers',
    home: [1, 5],
    cast: [
      { kind: 'cushion', x: -6.9, z: -4.6 },
      { kind: 'thimble', x: -10, z: -0.9, hp: 1, dazed: ALWAYS },
      { kind: 'thimble', x: -7.4, z: 0.4, hp: 1, dazed: ALWAYS },
      { kind: 'thimble', x: -4, z: -0.9, hp: 1, dazed: ALWAYS },
    ],
    goal: ['downed', 4],
    most: { wires: 3 },
    well: { most: { throws: 0 } },
    best: { most: { wires: 1 } },
  },
  {
    id: 'tacet',
    floor: 'soundboard',
    home: [0, 2],
    cast: [
      { kind: 'thimble', x: -7, z: -4 },
      { kind: 'thimble', x: 7, z: -4 },
      { kind: 'cushion', x: 0, z: -5, at: 6 },
      { kind: 'marble', x: -8, z: 0, at: 12 },
    ],
    goal: ['time', 20],
    most: { wires: 0 },
    well: { most: { hurts: 1 } },
    best: { most: { hurts: 0 } },
  },
  {
    id: 'perpetuum',
    floor: 'concert',
    finale: true,
    home: [0, 2.4],
    cast: [{ kind: 'metronome', x: 0, z: -4.7 }],
    // It is up and swinging, and it hurries: two strokes at each of its three times.
    set(W) {
      const [f] = W.enemies;
      Object.assign(f, { mode: 'sweep', z: -4.7, lift: 0, bob: 0.6, nextMarble: Infinity });
    },
    turn(W, n) {
      W.enemies[0].phase = 1 + Math.min(2, Math.floor(n.skipped / 2));
    },
    goal: ['skipped', 6],
    most: { wires: 0 },
    well: { most: { hurts: 0 } },
    best: { most: { dashes: 6 } },
  },
];

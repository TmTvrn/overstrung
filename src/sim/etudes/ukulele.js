// The Ukulele's eight: everything here is somebody's holiday, and nearly all of it can be thrown back. What a wire does when it is shaken, or
// stood on, or lit; what a coconut is good for, both ways up; and that a trap may be made before there is anyone to put in it.
const ALWAYS = 99;

/** Is there a bowl left anywhere? */
const bowls = W => W.shots.some(q => q.ammo === 'bowl' && !q.dead);

export const ukulele = [
  {
    id: 'diminuendo',
    floor: 'koa',
    home: [0, 2],
    cast: [
      { kind: 'puffer', x: -7, z: -1, wait: 0.4 },
      { kind: 'puffer', x: 7.5, z: -1, wait: 2.6 },
    ],
    goal: ['popped', 3],
    well: { most: { hurts: 0 } },
    best: { most: { wires: 1 } },
  },
  {
    id: 'tutti',
    floor: 'koa',
    home: [-6, 0.5],
    cast: [
      { kind: 'coconut', x: -1, z: -3.6, wait: 0.2 },
      { kind: 'thimble', x: 4.4, z: 0, dazed: ALWAYS },
      { kind: 'thimble', x: 6.2, z: -1.05, dazed: ALWAYS },
      { kind: 'thimble', x: 6.2, z: 1.05, dazed: ALWAYS },
      { kind: 'thimble', x: 8, z: -2.1, dazed: ALWAYS },
      { kind: 'thimble', x: 8, z: 0, dazed: ALWAYS },
      { kind: 'thimble', x: 8, z: 2.1, dazed: ALWAYS },
    ],
    goal: ['shot', 6],
    most: { throws: 3, trapped: 0 },
    well: { most: { throws: 2 } },
    best: { most: { throws: 1 } },
  },
  {
    id: 'glissando',
    floor: 'koa',
    home: [0, 2],
    cast: [
      { kind: 'gecko', x: -8, z: -4.4, way: 1 },
      { kind: 'gecko', x: 8, z: 4.4, way: 1 },
    ],
    goal: ['trapped', 2],
    well: { most: { hurts: 0 } },
    best: { most: { wires: 4 } },
  },
  {
    id: 'sordino',
    floor: 'soundhole',
    home: [0, 4.5],
    cast: [
      { kind: 'thimble', x: -7, z: -2.6, hp: 8, dazed: ALWAYS },
      { kind: 'thimble', x: 0, z: -5, hp: 8, dazed: ALWAYS },
      { kind: 'thimble', x: 7, z: -2.6, hp: 8, dazed: ALWAYS },
    ],
    lying: [
      { ammo: 'bowl', x: -5, z: 3.6 },
      { ammo: 'bowl', x: 0, z: 1.6 },
      { ammo: 'bowl', x: 5, z: -0.4 },
      { ammo: 'bowl', x: -3, z: -2.4 },
    ],
    turn(W, n) {
      if (!bowls(W)) n.out = 1;
    },
    goal: ['hatted', 3],
    most: { out: 0 },
    well: { most: { throws: 3 } },
    best: { least: { hats: 3 } },
  },
  {
    id: 'accelerando',
    floor: 'pegs',
    home: [0, 1],
    cast: [
      { kind: 'thimble', x: -9.6, z: -5, dazed: ALWAYS },
      { kind: 'thimble', x: -9.6, z: 5, dazed: ALWAYS },
      { kind: 'thimble', x: 9.6, z: -5, dazed: ALWAYS },
      { kind: 'thimble', x: 9.6, z: 5, dazed: ALWAYS },
    ],
    goal: ['downed', 4],
    most: { time: 25 },
    well: { most: { time: 15 } },
    best: { most: { time: 10 } },
  },
  {
    id: 'conbrio',
    floor: 'soundhole',
    home: [-4, 3],
    cast: [
      { kind: 'jelly', x: 0, z: -4 },
      { kind: 'thimble', x: 6.4, z: 0.4, dazed: ALWAYS },
      { kind: 'thimble', x: 8.5, z: 0.8, dazed: ALWAYS },
      { kind: 'thimble', x: 10.5, z: 0.3, dazed: ALWAYS },
    ],
    lying: [
      { ammo: 'shell', x: -7, z: -1 },
      { ammo: 'shell', x: -7, z: 1 },
      { ammo: 'shell', x: -7, z: 3 },
    ],
    goal: ['lit', 3],
    well: { most: { hurts: 0 } },
    best: { most: { throws: 1 } },
  },
  {
    id: 'acappella',
    floor: 'soundhole',
    home: [0, 4],
    cast: [
      { kind: 'hermit', x: -7, z: -2, wait: 0.5 },
      { kind: 'hermit', x: 0, z: -4.6, wait: 1.5 },
      { kind: 'hermit', x: 7, z: -2, wait: 2.5 },
    ],
    goal: ['homeless', 3],
    well: { most: { hurts: 0 } },
    best: { most: { wires: 1 } },
  },
  {
    id: 'subito',
    floor: 'pegs',
    finale: true,
    home: [0, 0],
    cast: [{ kind: 'octopus', x: 0, z: -8.65, enter: 0, mode: 'hide' }],
    goal: ['trapped', 1],
    well: { most: { hurts: 0 } },
    best: { most: { inked: 0 } },
  },
];

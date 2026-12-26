// The Hollow Body's eight: loud. Cables that are walls until you go through them, glass that will wait for you but not for long, wires that
// buzz and howl; and how much one wire will carry, if you ask it nicely.
const ALWAYS = 99;
const PLENTY = 99; // it is only here to be shot at by

export const hollow = [
  {
    id: 'unplugged',
    floor: 'cutaway',
    home: [0, 2],
    cast: [{ kind: 'jack', x: -4, z: -3, hp: PLENTY, wait: 0.2 }],
    goal: ['yanked', 3],
    most: { wires: 0 },
    well: { most: { hurts: 0 } },
    best: { most: { dashes: 3 } },
  },
  {
    id: 'crescendo',
    floor: 'trapeze',
    home: [0, 0],
    cast: [
      { kind: 'thimble', x: -9, z: -3, hp: PLENTY },
      { kind: 'thimble', x: -9.5, z: 2.5, hp: PLENTY },
      { kind: 'thimble', x: -6.5, z: -5, hp: PLENTY },
    ],
    goal: ['handful', 12],
    most: { wires: 3 },
    well: { most: { wires: 2 } },
    best: { most: { wires: 1 } },
  },
  {
    id: 'obbligato',
    floor: 'cutaway',
    home: [-2, 2],
    cast: [
      { kind: 'jack', x: 3, z: 3, hp: PLENTY, wait: 0.2 },
      { kind: 'thimble', x: -7, z: -1, hp: 1, dazed: ALWAYS },
      { kind: 'thimble', x: 7, z: -1, hp: 1, dazed: ALWAYS },
    ],
    goal: ['borrowed', 1],
    most: { wires: 3 },
    well: { most: { wires: 1 } },
    best: { most: { hurts: 0, yanked: 0 } },
  },
  {
    id: 'divisi',
    floor: 'cutaway',
    home: [0, 4],
    cast: [
      { kind: 'dice', x: -4, z: -2, hp: 1, back: true }, // and no second chances,
      { kind: 'dice', x: 1.5, z: -2, hp: 1, back: true },
    ],
    goal: ['trapped', 2],
    well: { most: { hurts: 0 } },
    best: { most: { wires: 3 } },
  },
  {
    id: 'ritardando',
    floor: 'shag',
    home: [-5, 0],
    cast: [
      { kind: 'valve', x: 1, z: 0, heat: 0.8 },
      { kind: 'thimble', x: 7.4, z: -1.4, hp: 2, dazed: ALWAYS },
      { kind: 'thimble', x: 7.4, z: 1.4, hp: 2, dazed: ALWAYS },
      { kind: 'thimble', x: 9.4, z: 0, hp: 2, dazed: ALWAYS },
    ],
    goal: ['roasted', 1],
    most: { burnt: 0 },
    well: { least: { nerve: 2.8 } },
    best: { least: { nerve: 3.1 } },
  },
  {
    id: 'tremolo',
    floor: 'shag',
    home: [-3, 1],
    cast: [
      { kind: 'fuzz', x: 0, z: -4, hp: PLENTY },
      { kind: 'thimble', x: 8.4, z: 0, hp: PLENTY },
      { kind: 'thimble', x: 7.4, z: -4, hp: 1, dazed: ALWAYS },
      { kind: 'thimble', x: 7.4, z: 4, hp: 1, dazed: ALWAYS },
    ],
    goal: ['buzzed', 2],
    most: { plain: 0, trapped: 0 },
    well: { most: { hurts: 0 } },
    best: { most: { throws: 2 } },
  },
  {
    id: 'response',
    floor: 'trapeze',
    home: [-6, 0],
    cast: [
      { kind: 'thimble', x: 6, z: -4, hp: PLENTY },
      { kind: 'thimble', x: 8, z: 1, hp: PLENTY },
    ],
    goal: ['answers', 5],
    most: { missed: 4 },
    well: { most: { missed: 2 } },
    best: { most: { missed: 0 } },
  },
  {
    id: 'feedback',
    floor: 'trapeze',
    finale: true,
    home: [0, 0.5],
    cast: [
      { kind: 'amp', x: 7, z: -2 },
      { kind: 'thimble', x: -9, z: 4, at: 11 }, // somebody who hasn't gone home
    ],
    // It can never leave one alone; and it doesn't lie there for long.
    turn(W) {
      const [f] = W.enemies;
      if (f.last === 'reach') f.last = '';
      f.spilt = 1.6;
    },
    goal: ['jolts', 4],
    well: { most: { hurts: 0 } },
    best: { most: { howls: 0, wires: 4 } },
  },
];

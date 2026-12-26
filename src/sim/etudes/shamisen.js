// The Shamisen's eight: a theatre, where it is a matter of placing. That a trap needs no wall; that lead goes round corners, and a very long way;
// who can hear you, who can be hemmed in, and who has only to be sung to.
import { empty } from './facts.js';

const ALWAYS = 99;
const PLENTY = 99; // it is only here to be shot at by

export const shamisen = [
  {
    id: 'terzetto',
    floor: 'drum',
    home: [0, 4.4],
    cast: [
      { kind: 'thimble', x: -1.2, z: -0.6, dazed: ALWAYS },
      { kind: 'thimble', x: 1.2, z: -0.6, dazed: ALWAYS },
      { kind: 'thimble', x: 0, z: 1.4, dazed: ALWAYS },
    ],
    goal: ['trio', 1],
    well: { least: { crowd: 3 } },
    best: { most: { wires: 3 } },
  },
  {
    id: 'confuoco',
    floor: 'path',
    home: [2, 5],
    cast: [
      { kind: 'lantern', x: 4, z: 1, wait: 0.2 },
      { kind: 'thimble', x: 6, z: -4, hp: 1, dazed: ALWAYS },
      { kind: 'thimble', x: 3.4, z: -5, hp: 1, dazed: ALWAYS },
      { kind: 'thimble', x: 8.6, z: -5, hp: 1, dazed: ALWAYS },
      { kind: 'thimble', x: 4.2, z: -2, hp: 1, dazed: ALWAYS },
      { kind: 'thimble', x: 7.8, z: -2, hp: 1, dazed: ALWAYS },
    ],
    goal: ['shot', 5],
    most: { throws: 3 },
    well: { most: { hurts: 0 } },
    best: { most: { throws: 1 } },
  },
  {
    id: 'dalontano',
    floor: 'plectrum',
    home: [-8, 1],
    cast: [
      { kind: 'thimble', x: 0, z: -2, hp: PLENTY },
      { kind: 'thimble', x: 10.4, z: -5, hp: 1, dazed: ALWAYS },
      { kind: 'thimble', x: 11, z: 0, hp: 1, dazed: ALWAYS },
      { kind: 'thimble', x: 10.4, z: 5, hp: 1, dazed: ALWAYS },
    ],
    goal: ['far', 3],
    most: { near: 0, trapped: 0 },
    well: { most: { throws: 5 } },
    best: { most: { throws: 3 } },
  },
  {
    id: 'sottovoce',
    floor: 'drum',
    home: [-6, 5],
    cast: [{ kind: 'daruma', x: 6, z: -4 }],
    goal: ['tripped', 3],
    most: { trapped: 0 },
    well: { most: { hurts: 0 } },
    best: { most: { wires: 3 } },
  },
  {
    id: 'echo',
    floor: 'drum',
    home: [0, 2.6],
    // Round the corner from you, every one.
    cast: [
      { kind: 'thimble', x: -10.6, z: -4.4, hp: 1, dazed: ALWAYS },
      { kind: 'thimble', x: 10.6, z: -4.4, hp: 1, dazed: ALWAYS },
      { kind: 'thimble', x: 10.6, z: 4.4, hp: 1, dazed: ALWAYS },
    ],
    lying: [
      { ammo: 'shell', x: -3.6, z: 0 },
      { ammo: 'shell', x: -1.2, z: 0 },
      { ammo: 'shell', x: 1.2, z: 0 },
      { ammo: 'shell', x: 3.6, z: 0 },
    ],
    turn: (W, n) => empty(W, n, 'shell'),
    goal: ['banked', 3],
    most: { direct: 0, trapped: 0, out: 0 },
    well: { most: { throws: 3 } },
    best: { least: { spree: 2 } },
  },
  {
    id: 'rovescio',
    floor: 'plectrum',
    home: [-2, 0],
    cast: [{ kind: 'kasa', x: 8, z: 0, wait: 0.8 }],
    goal: ['flipped', 3],
    most: { wires: 0 },
    well: { most: { hurts: 0 } },
    best: { most: { dashes: 0 } },
  },
  {
    id: 'sostenuto',
    floor: 'path',
    home: [2, 3],
    cast: [
      { kind: 'fan', x: 9, z: -3, wait: 1.6 },
      { kind: 'fan', x: -2, z: -4, wait: 4 },
    ],
    goal: ['gales', 4],
    most: { lets: 0 },
    well: { most: { hurts: 0 } },
    best: { least: { catches: 8 } },
  },
  {
    id: 'berceuse',
    floor: 'path',
    finale: true,
    home: [2, 3],
    cast: [{ kind: 'lion', x: 8, z: -3, hp: 1 }],
    goal: ['lulled', 5],
    well: { most: { hurts: 0 } },
    best: { most: { wires: 5 } },
  },
];

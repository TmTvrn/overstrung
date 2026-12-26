// Three stops on a beach. Koa has two round ends and a waist, and brings what runs on wire and what rolls into walls. Pegs has bays, and brings
// what hides. The Soundhole has no corners at all: there you make your own. What they teach together is that the trap can come first.
import { marbles } from '../marbles.js';
import { coconut, husk } from '../enemies/ukulele/coconut.js';
import { conch } from '../enemies/ukulele/conch.js';
import { gecko } from '../enemies/ukulele/gecko.js';
import { hermit } from '../enemies/ukulele/hermit.js';
import { jelly } from '../enemies/ukulele/jelly.js';
import { octopus } from '../enemies/ukulele/octopus.js';
import { puffer } from '../enemies/ukulele/puffer.js';

/** Whoever is new comes alone, and lands where the floor itself makes the lesson. */
const SMALL_END = { kind: 'gecko', x: 9.6, z: -1.5 }; // one string across the narrow end, and it is in
const BIG_END = { kind: 'coconut', x: -8.5, z: -1 }; // room to step aside, and walls all round to run into
const BAY = { kind: 'hermit', x: 0, z: -5 }; // between two pegs
const MIDDLE = { kind: 'jelly', x: -5, z: -2 };

export const ukulele = {
  champions: { landlord: 'hermit', slip: 'gecko' },
  enemies: { gecko, coconut, husk, puffer, hermit, octopus, jelly, conch },
  waves: [
    // Koa. Your wires are somebody's road; then somebody who only stops for walls.
    { name: 'Lizard on a Wire', groups: [[SMALL_END], ['gecko', 'thimble'], ['gecko', 'gecko']] },
    { name: 'A Hard Nut', groups: [[BIG_END], ['coconut', 'gecko'], ['coconut', 'coconut', 'thimble']] },
    { name: 'Mind the Waist', territory: true, groups: marbles(2, 3, 4) },
    { name: 'Full of Air', groups: [['puffer']] },

    // Pegs. Four little bays, and everybody wants one.
    { name: 'Nobody Home', groups: [[BAY], ['hermit', 'thimble']] },
    {
      name: 'Musical Shells',
      groups: [
        ['hermit', 'hermit'],
        ['hermit', 'gecko'],
      ],
    },
    {
      name: 'Shell Game',
      groups: [['coconut', 'hermit'], ['gecko', 'gecko', 'thimble'], ['landlord']],
    },
    { name: 'All Hands', groups: [['octopus']] },

    // Soundhole. Nowhere to be cornered, so bring your own corners.
    { name: 'Night Light', groups: [[MIDDLE], ['jelly', 'hermit'], ['jelly', 'gecko', 'thimble']] },
    {
      name: 'Live Wire',
      groups: [
        ['jelly', 'gecko', 'thimble'],
        ['jelly', 'jelly', 'coconut'],
        ['jelly', 'hermit', 'hermit'],
      ],
    },
    {
      name: 'Everybody In',
      groups: [
        ['hermit', 'jelly', 'gecko', 'thimble'],
        ['coconut', 'jelly', 'hermit', 'gecko'],
        ['slip', 'coconut'],
      ],
    },
    { name: 'Old Conch', groups: [['conch']] },
  ],
  encore: {
    names: ['Da Capo', 'Crescendo', 'Stretto', 'Old Conch'],
    boss: 'conch',
    cost: { thimble: 1, marble: 2, gecko: 2, hermit: 2, coconut: 3, jelly: 3 },
  },
};

/** What the reel's brass can be done over in: only a pleasure, and nothing in the fight knows about it. `stars`: how many the études have to have
    given you. `once`: how many it was when there were fewer études, for whoever had it then; if you raise one, leave what it was here.
    `coat`: its colour as light, and which of the ways of being coloured it is (view/characters/materials.js). `ink`: the same for paper. */
const METAL = 1;
const WOOD = 2;
const BURST = 3;
const PEARL = 4;
const LACQUER = 5;
const DUST = 6; // lacquer, and gold in it

export const FINISHES = [
  { id: 'brass', stars: 0, coat: [0, 0, 0, 0], ink: ['#f4d98c', '#b98434', '#6d4415'] },
  { id: 'silver', stars: 6, coat: [0.6, 0.65, 0.73, METAL], ink: ['#ffffff', '#b9bfc6', '#5d656e'] },
  { id: 'rosewood', stars: 14, coat: [0.24, 0.045, 0.022, WOOD], ink: ['#b05a3a', '#6b2414', '#2c0c06'] },
  { id: 'blued', stars: 26, coat: [0.035, 0.11, 0.42, METAL], ink: ['#a8c6ff', '#2c4f9e', '#0d1c46'] },
  { id: 'sunburst', stars: 40, coat: [0.95, 0.42, 0.04, BURST], ink: ['#ffce5a', '#b8441a', '#1e0a05'] },
  { id: 'pearl', stars: 60, once: 56, coat: [0.86, 0.84, 0.8, PEARL], ink: ['#fffaf2', '#c9d8dc', '#a08fb0'] },
  { id: 'lacquer', stars: 86, once: 74, coat: [0.33, 0.008, 0.008, LACQUER], ink: ['#ff8a6a', '#a3160f', '#3a0504'] },
  { id: 'dust', stars: 120, once: 96, coat: [0.012, 0.01, 0.012, DUST], ink: ['#ffd978', '#1c1613', '#060403'] },
];
export const finishOf = id => FINISHES.find(one => one.id === id) || FINISHES[0];

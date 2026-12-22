'use strict';
// ─────────────────────────────────────────────────────────────
//  Everything you would tune or rewrite lives here: the grid, the
//  numbers, the cast, the nine lands and their words.
// ─────────────────────────────────────────────────────────────

const VIEW_W = 800, VIEW_H = 600;            // logical canvas size
const CELL = 16, COLS = 48, ROWS = 32;       // playfield grid (one-cell rim included)
const FIELD_X = 16, FIELD_Y = 72;            // playfield offset on the canvas
const FIELD_W = COLS * CELL, FIELD_H = ROWS * CELL;
const INTERIOR = (COLS - 2) * (ROWS - 2);    // cells the player can light
const TARGET = 0.75;                         // share of them that clears a land

const TUNE = {
  startLives: 3, maxLives: 6,
  wallSpeed: 260,          // px/s, each arm
  swiftMul: 3,             // wall speed while Swift charges remain
  swiftWalls: 3,
  hushTime: 5, hushSlow: 0.18,
  buffer: 0.28,            // a click this long before a wall finishes still counts
  chainWindow: 4, chainMax: 5,
  cornerCells: 90,         // one creature alone in this little room earns the bonus
  cornerBonus: 500,
  trapCells: 64,           // a Volatile lights its fuse in a pocket this small
  fuse: 1.4,
  blast: 104,              // px
  splitReach: 20,          // px from a finished wall that still rattles a Splitter
  scareRadius: 96,         // px
  seekerTurn: 1.5,         // rad/s
  giftLife: 14,
  parTime: 75,             // seconds; faster than this earns a speed bonus
};

// The cast. `r` is the body that bounces off walls (under half a cell, so a
// creature always fits a one-cell corridor). `hit` is the smaller core that
// breaks a wall in progress: a near miss should look like a near miss.
const ENEMY = {
  drifter:  { name: 'Drifter',  r: 7.9, hit: 5.5, speed: 150, color: '#a9e6ff', note: 'Breaks any wall it touches before the wall is finished.' },
  skitter:  { name: 'Skitter',  r: 7.9, hit: 5.5, speed: 150, color: '#ffc95c', note: 'Bolts straight away from every new wall. Herd it.' },
  splitter: { name: 'Splitter', r: 7.9, hit: 6,   speed: 112, color: '#9be88a', note: 'Breaks in two if a wall closes right beside it.' },
  volatile: { name: 'Volatile', r: 7.9, hit: 5.5, speed: 190, color: '#ff7a48', note: 'Trap it somewhere small. It takes its neighbours with it.' },
  seeker:   { name: 'Seeker',   r: 7.9, hit: 5.5, speed: 128, color: '#c7a0ff', note: 'Hunts the tips of your walls. Lead it away first.' },
  warden:   { name: 'The Warden', r: 28, hit: 25, speed: 66, color: '#ff5aa6', note: 'Close in until it has nowhere left to stand.',
    crushArea: 90,         // cells; at or below this it is crushed
    ringGap: 0.22,         // seconds between the rings of one volley
    brace: 0.25,           // speed while winding up, so the lanes it shows stay true
    //   speed · wind-up · sparks per ring · rings · ring-to-ring turn (share of a lane)
    //   aim: centre the volley on the cursor · rage: erratic heading
    phases: [null,
      { color: '#ff6fb1', speed: 1.00, tele: 1.00, n: 6,  rings: 1, step: 0,    spark: 150, aim: false, cooldown: 5.5, hatch: 9,   crowd: 3, rage: false },
      { color: '#ff9a4d', speed: 1.30, tele: 0.90, n: 8,  rings: 2, step: 0.5,  spark: 165, aim: true,  cooldown: 4.6, hatch: 7,   crowd: 4, rage: false },
      { color: '#ff5240', speed: 1.60, tele: 0.80, n: 10, rings: 2, step: 0.5,  spark: 178, aim: true,  cooldown: 3.4, hatch: 5,   crowd: 5, rage: true },
    ],
  },
};

const GIFTS = {
  swift: { name: 'Swift', note: 'your next 3 walls fly', w: 3 },
  hush:  { name: 'Hush',  note: 'everything slows', w: 3 },
  ward:  { name: 'Ward',  note: 'your next broken wall is free', w: 2 },
  flame: { name: 'Flame', note: 'one more life', w: 1.2 },
};

// Nine lands. Each new creature gets a land to itself before it is mixed in.
// `tempo` scales every creature's speed; `key` picks the music.
const LANDS = [
  { name: 'Crystal Hollow',  key: 'dawn',  enemies: { drifter: 2 },              gifts: 0, tempo: 0.85, meet: 'drifter' },
  { name: 'Gilded Falls',    key: 'dawn',  enemies: { drifter: 3 },              gifts: 2, tempo: 0.95 },
  { name: 'Mycelium Deep',   key: 'dawn',  enemies: { drifter: 2, skitter: 1 },  gifts: 2, tempo: 1.0,  meet: 'skitter' },
  { name: 'Aurora Gate',     key: 'dusk',  enemies: { drifter: 1, skitter: 3 },  gifts: 2, tempo: 1.0 },
  { name: 'Duskwind Dunes',  key: 'dusk',  enemies: { drifter: 2, splitter: 2 }, gifts: 2, tempo: 1.0,  meet: 'splitter' },
  { name: 'Ember Rift',      key: 'dusk',  enemies: { drifter: 3, volatile: 1 }, gifts: 2, tempo: 1.0,  meet: 'volatile' },
  { name: 'Stormspire',      key: 'storm', enemies: { drifter: 2, skitter: 1, seeker: 2 }, gifts: 3, tempo: 1.03, meet: 'seeker' },
  { name: 'Starfall Keep',   key: 'storm', enemies: { drifter: 2, skitter: 1, splitter: 1, volatile: 1, seeker: 1 }, gifts: 3, tempo: 1.05 },
  { name: 'The Crimson Eye', key: 'eclipse', enemies: { drifter: 2 }, boss: true, gifts: 3, tempo: 1.0, meet: 'warden' },
];

// Past the ninth land the game deals its own hands, with the Warden every fourth.
function endlessLand(n) {
  const pool = ['drifter', 'skitter', 'splitter', 'volatile', 'seeker'];
  const boss = n % 4 === 0, enemies = { drifter: boss ? 1 + (n >> 2) : 2 };
  if (!boss) for (let i = 0; i < 2 + (n >> 1); i++) {
    const t = pool[Math.floor(Math.random() * pool.length)];
    enemies[t] = (enemies[t] || 0) + 1;
  }
  return { name: `Endless ${n}`, key: boss ? 'eclipse' : ['dawn', 'dusk', 'storm'][n % 3], enemies, gifts: 3, boss, tempo: 1 + Math.min(0.4, n * 0.03) };
}

// One warm light, one danger colour, ink. The paintings bring the rest.
const INK = '#080a14', IVORY = '#fff1d8', GOLD = '#ffcf7d', DANGER = '#ff5a44';
const SERIF = 'Marcellus, "Palatino Linotype", Palatino, Georgia, serif';
const SANS = '"Alegreya Sans", "Gill Sans", "Trebuchet MS", sans-serif';

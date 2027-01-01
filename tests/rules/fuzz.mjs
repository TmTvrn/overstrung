/** Nobody plays like this, and somebody will: hands that twitch, lean on a corner, hold on for ever or run at everything, on every wave,
    road, étude and encore. Whatever they do the game keeps its feet. `node tests/rules/fuzz.mjs [ticks]`: more ticks, a longer search. */
import assert from 'node:assert/strict';
import { createWorld, step } from '../../src/sim/index.js';
import { ETUDES } from '../../src/sim/etudes/index.js';
import { FITTINGS } from '../../src/sim/road/fittings.js';
import { INSTRUMENTS } from '../../src/shared/tour.js';
import { depthInside } from '../../src/shared/arena.js';
import { seededRandom } from '../../src/shared/random.js';

const TICKS = +process.argv[2] || 900;
const MOST = 200; // of anything, anywhere: no list grows for ever
const LAST = 120; // ticks to look on after the end
const WAVES = INSTRUMENTS.reduce((sum, one) => sum + one.stops.length * 4, 0);

const HANDS = {
  twitch: (dice, W, i) => ({
    mx: dice() * 2 - 1,
    mz: dice() * 2 - 1,
    aim: dice() * 100 - 50,
    fire: i % 2 === 0,
    dash: i % 3 === 0,
  }),
  corner: (dice, W, i) => {
    const x = i % 900 < 450 ? 1 : -1;
    const z = i % 600 < 300 ? 1 : -1;
    return { mx: x, mz: z, aim: Math.atan2(z, x), fire: i % 50 < 30, dash: dice() < 0.03 };
  },
  hold: (dice, W, i) => {
    const way = Math.floor(i / 50) * 2.4;
    return { mx: Math.cos(way), mz: Math.sin(way), aim: way + 3, fire: i % 400 < 390, dash: dice() < 0.01 };
  },
  chase: (dice, W, i) => {
    const f = W.enemies[0];
    const way = f ? Math.atan2(f.z - W.player.z, f.x - W.player.x) : 0;
    return { mx: Math.cos(way), mz: Math.sin(way), aim: way, fire: i % 40 < 20, dash: i % 45 === 0 };
  },
};

/** Every number in it is one, however deep; and every list is short. Infinity is a fair way to say never. */
function sound(o, where, deep = 0) {
  if (deep > 3 || !o || typeof o !== 'object') return;
  const size = Array.isArray(o) ? o.length : o instanceof Map || o instanceof Set ? o.size : 0;
  assert(size < MOST, `${where} has grown to ${size}`);
  for (const k in o) {
    if (typeof o[k] === 'number') assert(!Number.isNaN(o[k]), `${where}.${k} is not a number`);
    else sound(o[k], `${where}.${k}`, deep + 1);
  }
}

let runs = 0;
function play(what, options, hands) {
  const label = `${what}, ${hands}`;
  const W = createWorld(options);
  const dice = seededRandom(options.seed * 77 + hands.length);
  const fittings = Object.keys(FITTINGS);
  let over = 0;
  for (let i = 0; i < TICKS && over < LAST; i++) {
    const at = `${label}, tick ${i}`;
    if (W.mode === 'play') W.player.hp = Math.max(W.player.hp, 2); // or it would all be over in a moment
    // all the charms at once, and anything off the shelf
    if (i % 200 === 50) {
      for (const k in W.playing) if (dice() < 0.5) W.playing[k] = 6;
      if (dice() < 0.4) W.overdrive = true;
      if (W.road) W.fittings[fittings[Math.floor(dice() * fittings.length)]] = 1;
    }
    try {
      step(W, HANDS[hands](dice, W, i));
    } catch (e) {
      e.message = `${at}: ${e.message}`;
      throw e;
    }
    const p = W.player;
    assert(Number.isFinite(p.x + p.z + p.vx + p.vz + p.aim), `${at}: you are nowhere`);
    assert(depthInside(p.x, p.z) > 0.3, `${at}: you are off the floor`);
    assert(p.hp >= 0 && p.hp <= p.maxHp, `${at}: ${p.hp} turns of wire`);
    if (i % 10 === 0) sound(W, at);
    if (W.mode === 'play') continue;
    if (over++) for (const e of W.events) assert(!['hurt', 'wave', 'won', 'lost'].includes(e.type), `${at}: ${e.type}`);
  }
  runs++;
}

const levels = ['gentle', 'true', 'fierce'];
const all = Object.keys(HANDS);
for (let wave = 0; wave < WAVES; wave++)
  for (const hands of all) play(`wave ${wave}`, { seed: wave + 1, wave, level: levels[wave % 3] }, hands);
for (let seed = 1; seed <= 24; seed++) play(`road ${seed}`, { seed, road: true }, all[seed % all.length]);
for (let seed = 1; seed <= 24; seed++)
  play(
    `encore ${seed}`,
    { seed, encore: true, wave: seed % 9, instrument: seed % INSTRUMENTS.length },
    all[(seed >> 2) % all.length],
  );
for (const { id } of ETUDES)
  for (const hands of ['twitch', 'chase']) play(`étude ${id}`, { seed: 1, etude: id }, hands);
console.log(
  `PASS nobody falls off, nothing runs away and nothing goes on after the end  (${runs} runs of ${TICKS} ticks)`,
);

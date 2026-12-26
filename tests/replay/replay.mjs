import { TOUR_TICKS } from '../../tools/tour-limit.mjs';
/* Fingerprints of thirty whole games. Change the code and not the game, and this line does not change.
   node tests/replay/replay.mjs            compare with tests/replay/replay.txt
   node tests/replay/replay.mjs --keep     the game changed on purpose: remember the new one */
import { BOSS_START } from '../../src/shared/tour.js';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { createWorld, step } from '../../src/sim/index.js';
import { createBot } from '../../src/dev/bot/index.js';

// Exact floating-point traces can differ across runtimes. Use a verified
// platform fixture when available and keep the original for all other builds.
const runtime = new URL(`./replay-${process.platform}-${process.arch}-${process.version}.txt`, import.meta.url);
const FILE = fs.existsSync(runtime) ? runtime : new URL('./replay.txt', import.meta.url);
const print = createHash('sha256');
let ticks = 0;
for (let seed = 1; seed <= 30; seed++) {
  const W = createWorld({ seed, wave: seed % (BOSS_START + 1) });
  const bot = createBot({ skill: [0.85, 0.5, 0.15][seed % 3], seed });
  for (let i = 1; i < TOUR_TICKS && (W.mode === 'play' || i % 600); i++) {
    step(W, bot(W));
    ticks++;
    if (i % 6 && !W.events.length) continue;
    const { x, z, hp } = W.player;
    print.update(
      JSON.stringify([
        [
          W.t,
          W.mode,
          x,
          z,
          hp,
          W.area,
          W.finale,
          W.round,
          W.rounds,
          W.percent,
          W.floorBonus,
          W.overdrive,
          W.shield,
          W.tally.score,
        ],
        W.strings.map(s => [s.id, s.mode, s.bend, s.amp]),
        W.shots.map(q => [q.id, q.x, q.z]),
        W.enemies.map(f => [f.id, f.x, f.z, f.hp, f.mode]),
        W.events,
      ]),
    );
  }
}
const now = `${ticks} ${print.digest('hex').slice(0, 24)}`;
if (process.argv.includes('--keep')) fs.writeFileSync(FILE, now + '\n');
const was = fs.readFileSync(FILE, 'utf8').trim();
console.log(now === was ? `ok   the same game, tick for tick  (${now})` : `CHANGED  was ${was}, now ${now}`);
process.exit(now === was ? 0 : 1);

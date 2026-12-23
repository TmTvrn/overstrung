/* Fingerprints of thirty whole games. Change the code and not the game, and this line does not change.
   node tools/golden.mjs            compare with tools/golden.txt
   node tools/golden.mjs --keep     the game changed on purpose: remember the new one */
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { createWorld, step } from '../src/sim/core.js';
import { createPilot } from '../src/sim/pilot.js';

const FILE = new URL('./golden.txt', import.meta.url);
const print = createHash('sha256');
let ticks = 0;
for (let seed = 1; seed <= 30; seed++) {
  const W = createWorld({ seed, wave: seed % 4 });
  const pilot = createPilot({ skill: [0.85, 0.5, 0.15][seed % 3], seed });
  for (let i = 1; i < 60 * 150 && (W.mode === 'play' || i % 600); i++) {
    step(W, pilot(W));
    ticks++;
    if (i % 6 && !W.events.length) continue;
    const { x, z, hp } = W.player;
    print.update(
      JSON.stringify([
        [W.t, W.mode, x, z, hp],
        W.strings.map(s => [s.id, s.mode, s.bend, s.amp]),
        W.shots.map(q => [q.id, q.x, q.z]),
        W.foes.map(f => [f.id, f.x, f.z, f.hp, f.mode]),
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

/** Hammered with nonsense, the rules hold. */
import { report } from '../kit/report.mjs';
import { FLOOR, depthInside } from '../../src/shared/arena.js';
import { BOSS_START } from '../../src/shared/tour.js';
import { createWorld, step, TUNE } from '../../src/sim/index.js';
import { idle } from '../kit/hands.mjs';

const { ok, end } = report();
let bad = '',
  n = 0;
for (let seed = 1; seed <= 80 && !bad; seed++) {
  const W = createWorld({ seed, wave: seed % (BOSS_START + 1) });
  let r = seed,
    I = idle();
  const R = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 1500 && !bad; i++, n++) {
    if (R() < 0.08) I = { mx: R() * 2 - 1, mz: R() * 2 - 1, aim: R() * 7 - 3.5, fire: R() < 0.55 };
    I.dash = R() < 0.02;
    W.player.hp = 5;
    try {
      step(W, I);
    } catch (e) {
      bad = `seed ${seed} tick ${i}: ${e.message}`;
      break;
    }
    const p = W.player,
      tile = W.cells.reduce((s, c) => s + c.area, 0);
    if (![p.x, p.z].every(Number.isFinite) || depthInside(p.x, p.z) < 0.4) bad = `player out at seed ${seed}`;
    if (W.strings.filter(s => !s.old && (s.mode === 'set' || s.mode === 'hold')).length > TUNE.most)
      bad = 'too many strings';
    if (Math.abs(tile - FLOOR.area) > 0.3) bad = `spaces do not tile: ${tile}`;
  }
}
ok('random hands never break the rules', !bad, bad || `${n} ticks`);
end();

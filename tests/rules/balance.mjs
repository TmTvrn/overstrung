/** A good player wins, a poor one struggles, and nobody wins by standing still.  node tests/rules/balance.mjs [--quick] */
import { report } from '../kit/report.mjs';
import { TOUR_TICKS } from '../../tools/tour-limit.mjs';
import { createWorld, step } from '../../src/sim/index.js';
import { createBot } from '../../src/dev/bot/index.js';

const { ok, end } = report();
const N = process.argv.includes('--quick') ? 12 : 40,
  play = (skill, tweak = I => I) => {
    let won = 0,
      T = 0;
    for (let seed = 1; seed <= N; seed++) {
      const W = createWorld({ seed }),
        P = createBot({ skill, seed });
      let i = 0;
      while (W.mode === 'play' && i++ < TOUR_TICKS) step(W, tweak(P(W)));
      if (W.mode === 'won') {
        won++;
        T += W.t;
      }
    }
    return [won / N, won ? T / won : 0];
  };
const good = play(0.85),
  poor = play(0.15),
  still = play(0.85, I => ({ ...I, mx: 0, mz: 0, dash: false }));
ok('a good player usually wins', good[0] >= 0.8, `${(good[0] * 100) | 0}%, ${good[1].toFixed(0)} s`);
ok('a beginner sometimes does', poor[0] > 0.1 && poor[0] < 0.65, `${(poor[0] * 100) | 0}%`);
ok('standing still never does', still[0] === 0);
end();

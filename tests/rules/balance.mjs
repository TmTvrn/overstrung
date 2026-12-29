/** A good player wins, a poor one struggles, and nobody wins by standing still.  node tests/rules/balance.mjs [--quick] */
import { report } from '../kit/report.mjs';
import { share } from '../kit/share.mjs';

const { ok, end } = report();
const N = process.argv.includes('--quick') ? 12 : 40;
const PLAYERS = [{ skill: 0.85 }, { skill: 0.15 }, { skill: 0.85, rooted: true }];
const nights = await share(
  new URL('../kit/jobs/night.mjs', import.meta.url),
  PLAYERS.flatMap(player => Array.from({ length: N }, (_, i) => ({ ...player, seed: i + 1 }))),
);
const [good, poor, still] = PLAYERS.map((_, k) => {
  const won = nights.slice(k * N, (k + 1) * N).filter(night => night.won);
  return { share: won.length / N, time: won.reduce((t, night) => t + night.time, 0) / won.length };
});
ok('a good player usually wins', good.share >= 0.8, `${(good.share * 100) | 0}%, ${good.time.toFixed(0)} s`);
ok('a beginner sometimes does', poor.share > 0.1 && poor.share < 0.65, `${(poor.share * 100) | 0}%`);
ok('standing still never does', still.share === 0);
end();

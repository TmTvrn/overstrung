// What the bot sees this tick: everything the rest of it goes by, gathered once.
import { hyp, turn } from '../../shared/math.js';
import { stringOf } from '../../sim/strings/wire.js';
import { coming } from './planning.js';
import { ANYWHERE, WAYS } from './instruments/index.js';
import { piano } from './instruments/piano.js';

const present = x => x !== null;

/** To this each instrument adds what it knows:
      charge, roller   something coming at me on purpose, and something that will merely roll through me ({ t, miss, mx, mz, q })
      mum              whoever's breath, or blast, wants a wire between us
      boss, arm, sweeping, blade, moth, swoop   the piano's own: see instruments/piano.js */
export function perceive(W, M) {
  const { rnd, lapse, react } = M;
  const p = W.player;
  const enemies = W.enemies.filter(f => !f.dead && !f.ghost);
  const S = stringOf(W, p.string);
  // a thing exists once it has been in view for a reaction time, and now and then it is simply not noticed
  for (const q of W.shots) if (!M.seen.has(q.id)) M.seen.set(q.id, W.t + (rnd() < lapse ? 0.45 : 0));
  if (M.seen.size > 400) M.seen.clear();
  const known = q => W.t - (M.seen.get(q.id) ?? W.t) >= react;
  const shots = W.shots.filter(q => !q.mine && !q.held && known(q));
  const E = {
    W,
    p,
    S,
    enemies,
    load: S ? W.shots.filter(q => q.held === S.id) : [],
    shots,
    hot: shots // on its way to me, soonest first
      .map(q => coming(p, q))
      .filter(present)
      .sort((a, b) => a.t - b.t),
    spitter: enemies
      .filter(
        f => ((f.mode === 'aim' || f.mode === 'squash') && f.modeT > react) || (f.mode === 'spit' && f.modeT < 0.3),
      )
      .sort((a, b) => b.modeT - a.modeT)[0],
    ways: W.road ? ANYWHERE : WAYS[W.instrument],
  };
  E.ways.perceive(E, W, M);
  E.mark = pick(E, M);
  M.mark = E.mark?.id;
  return E;
}

/** Who is worth throwing at? */
const usual = f => 5 + (f.mode === 'aim' || f.mode === 'spit' ? 3 : 0) + (4 - f.hp);
export const value = (f, heavy) => piano.worth(f, heavy) ?? usual(f);
function pick({ p, S, enemies, load, ways }, M) {
  const heavy = load.some(q => q.heavy);
  let best = null;
  let most = -Infinity;
  for (const f of enemies) {
    const off = S ? Math.abs(turn(Math.atan2(S.dir[1], S.dir[0]), Math.atan2(f.z - p.z, f.x - p.x))) : 0;
    const worth =
      (ways.worth(f, heavy) ?? usual(f)) - hyp(f.x - p.x, f.z - p.z) * 0.25 + -off * 4 + (f.id === M.mark ? 2 : 0);
    if (worth <= most) continue;
    most = worth;
    best = f;
  }
  return best;
}

// What the bot sees this tick: everything the rest of it goes by, gathered once.
import { BEAT } from '../../sim/tuning.js';
import { clamp, hyp, turn } from '../../shared/math.js';
import { stringOf } from '../../sim/strings/wire.js';
import { coming } from './planning.js';
import { ANYWHERE, WAYS } from './instruments/index.js';

const present = x => x !== null;

// On crowded floors dodge the marble that will get here first.
function nextRoller(marbles, p, territory) {
  let first;
  for (const f of marbles) {
    if (f.mode !== 'roll') continue;
    const pass = coming(p, f, 0.35);
    if (!pass) continue;
    if (!territory) return pass;
    if (!first || pass.t < first.t) first = pass;
  }
  return first;
}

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
  const marbles = enemies.filter(f => f.kind === 'marble');
  const noticed = f => Math.floor(f.born * 7 + W.t / 3) % 10 >= lapse * 10;
  const charging = f =>
    (f.mode === 'wind' && f.modeT > react) || (f.mode === 'roll' && hyp(f.vx, f.vz) > 8 && coming(p, f, 0.8));
  const boss = enemies.find(f => f.kind === 'metronome');
  const load = S ? W.shots.filter(q => q.held === S.id) : [];
  const E = {
    W,
    p,
    S,
    enemies,
    boss,
    load,
    shots,
    hot: shots // on its way to me, soonest first
      .map(q => coming(p, q))
      .filter(present)
      .sort((a, b) => a.t - b.t),
    charge: marbles.find(f => noticed(f) && charging(f)),
    roller: nextRoller(marbles, p, W.territory),
    // up in the air, but coming down on me: the one thing overhead that matters
    swoop: W.enemies.find(
      f => f.kind === 'moth' && noticed(f) && (f.mode === 'dive' || (f.mode === 'wind' && f.modeT > react)),
    ),
    moth: W.enemies.find(f => f.kind === 'moth' && !f.enter && f.mode === 'fly' && f.modeT > react),
    blade: enemies.find(f => f.kind === 'scissors'),
    // about to breathe me in, or at it
    mum: enemies.find(
      f => f.kind === 'mother' && noticed(f) && ((f.mode === 'aim' && f.modeT > react) || f.mode === 'breathe'),
    ),
    spitter: enemies
      .filter(
        f => ((f.mode === 'aim' || f.mode === 'squash') && f.modeT > react) || (f.mode === 'spit' && f.modeT < 0.3),
      )
      .sort((a, b) => b.modeT - a.modeT)[0],
    ...timeArm(p, boss),
  };
  E.ways = W.road ? ANYWHERE : WAYS[W.instrument];
  E.ways?.perceive?.(E, W, M);
  E.mark = pick(E, M);
  M.mark = E.mark?.id;
  return E;
}

/** The boss's rod: `arm` is how many seconds until it is on me. */
function timeArm(p, boss) {
  const never = { arm: 9, sweeping: false };
  if (!boss || boss.mode !== 'sweep' || boss.late) return never;
  if (hyp(p.x - boss.x, p.z - boss.z) >= boss.reach + 1) return never;
  const beat = BEAT[boss.phase];
  const at = Math.atan2(p.z - boss.z, p.x - boss.x);
  if (boss.resting) {
    const need = boss.hurry ? 0.5 : beat.rest;
    const share = Math.acos(clamp(1 - (2 * Math.abs(at - boss.arm)) / 2.9, -1, 1)) / Math.PI;
    return { arm: need - boss.rest + share * beat.swing, sweeping: false };
  }
  const left = (at - boss.arm) * Math.sign(boss.armV || 1);
  return { arm: left > -0.05 ? Math.max(0, left / Math.max(1.2, Math.abs(boss.armV))) : 9, sweeping: true };
}

/** Who is worth throwing at? */
export function value(f, heavy) {
  if (f.kind === 'metronome') return f.mode === 'open' ? 30 : f.phase === 4 ? 1 : -30;
  if (f.kind === 'scissors')
    return (heavy ? 14 : 5) + (f.mode === 'open' || f.mode === 'stuck' || f.mode === 'reel' ? 6 : -2);
  if (f.kind === 'marble') return heavy ? -5 : 1;
  if (f.kind === 'key' || f.kind === 'cushion') return 2; // it does them no harm, but it moves them
  return 5 + (f.mode === 'aim' || f.mode === 'spit' ? 3 : 0) + (4 - f.hp);
}
function pick({ p, S, enemies, load, ways }, M) {
  const heavy = load.some(q => q.heavy);
  let best = null;
  let most = -Infinity;
  for (const f of enemies) {
    const off = S ? Math.abs(turn(Math.atan2(S.dir[1], S.dir[0]), Math.atan2(f.z - p.z, f.x - p.x))) : 0;
    const worth =
      (ways?.worth?.(f, heavy) ?? value(f, heavy)) -
      hyp(f.x - p.x, f.z - p.z) * 0.25 +
      -off * 4 +
      (f.id === M.mark ? 2 : 0);
    if (worth <= most) continue;
    most = worth;
    best = f;
  }
  return best;
}

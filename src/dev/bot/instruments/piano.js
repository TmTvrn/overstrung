// What the bot has to know of whatever was lost in the piano: and that may turn up on any floor. The shape of this is in ./index.js.
import { clamp, hyp } from '../../../shared/math.js';
import { BEAT } from '../../../sim/tuning.js';
import { noticed } from '../moves.js';
import { coming } from '../planning.js';

export const piano = {
  perceive(E, W, M) {
    const { p, enemies } = E,
      { react } = M,
      find = (kind, when) => enemies.find(f => f.kind === kind && noticed(W, M, f) && when(f));
    E.boss = enemies.find(f => f.kind === 'metronome');
    Object.assign(E, timeArm(p, E.boss));
    E.charge = find(
      'marble',
      f => (f.mode === 'wind' && f.modeT > react) || (f.mode === 'roll' && hyp(f.vx, f.vz) > 8 && coming(p, f, 0.8)),
    );
    E.roller = nextRoller(enemies, p, W.territory);
    // about to breathe me in, or at it
    E.mum = find('mother', f => (f.mode === 'aim' && f.modeT > react) || f.mode === 'breathe');
    E.blade = enemies.find(f => f.kind === 'scissors');
    // up in the air, but coming down on me: the one thing overhead that matters
    E.swoop = W.enemies.find(
      f => f.kind === 'moth' && noticed(W, M, f) && (f.mode === 'dive' || (f.mode === 'wind' && f.modeT > react)),
    );
    E.moth = W.enemies.find(f => f.kind === 'moth' && !f.enter && f.mode === 'fly' && f.modeT > react);
  },
  ripe: f => ['bell', 'mother', 'cushion', 'key'].includes(f.kind),
  worth(f, heavy) {
    if (f.kind === 'metronome') return f.mode === 'open' ? 30 : f.phase === 4 ? 1 : -30;
    if (f.kind === 'scissors')
      return (heavy ? 14 : 5) + (f.mode === 'open' || f.mode === 'stuck' || f.mode === 'reel' ? 6 : -2);
    if (f.kind === 'marble') return heavy ? -5 : 1;
    if (f.kind === 'key' || f.kind === 'cushion') return 2; // it does them no harm, but it moves them
    return undefined;
  },
};

// On crowded floors dodge the marble that will get here first.
function nextRoller(enemies, p, territory) {
  let first;
  for (const f of enemies) {
    if (f.kind !== 'marble' || f.mode !== 'roll') continue;
    const pass = coming(p, f, 0.35);
    if (!pass) continue;
    if (!territory) return pass;
    if (!first || pass.t < first.t) first = pass;
  }
  return first;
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

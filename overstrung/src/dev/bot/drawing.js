// The bot with a string in its hands: where to walk, where to point it, and when to let go.
import { ARENA } from '../../shared/arena.js';
import { hyp, lerp, turn } from '../../shared/math.js';
import { insidePolygon } from '../../sim/geometry.js';
import { DT, TUNE } from '../../sim/tuning.js';
import { nearestOnString } from '../../sim/strings/wire.js';
import { value } from './perception.js';

/** Writes what it wants into G (gx, gz, look, fire, dash). */
export function decideDrawing(E, M, G) {
  const { p, S, boss, mark } = E;
  const { rnd } = M;
  if (!M.held) {
    M.want = rnd(0.72, 0.97);
    M.stay = rnd(1.1, 1.9);
    M.bold = rnd() < 0.3;
  }
  M.held += DT;
  const now = Math.atan2(S.dir[1], S.dir[0]);
  const at = mark ? lead(S, mark, lerp(TUNE.throw[0], TUNE.throw[1], S.pull)) + M.err * 0.5 : now;
  const jam = boss?.mode === 'jammed' && boss.snag === S.id;
  const way = M.can('draw') ? bestStep(E, M, at, jam) : null;
  if (way !== null) {
    G.gx = Math.cos(way);
    G.gz = Math.sin(way);
  }
  G.look = mark && S.square !== undefined ? at - M.err : now;
  const far = mark ? hyp(mark.x - p.x, mark.z - p.z) : 9;
  const good = mark ? Math.abs(turn(now, at)) < Math.max(0.07, Math.atan2(mark.r * 0.9, far)) : false;
  const act = jam ? 'hang on' : decide(E, M, good, far);
  G.fire = act !== 'loose' && act !== 'arrow';
  G.dash = act === 'arrow';
  const { blade } = E;
  if (blade?.mode === 'open' && blade.modeT > 0.6 && hyp(blade.x - p.x, blade.z - p.z) < 3.8 && !jam) {
    G.fire = false; // not my string, you don't
    if (p.cool <= 0 && S.pull > 0.3 && good) G.dash = true;
  }
  if (!G.fire) M.rest = rnd(0.08, 0.25);
}

/** Aim where it will be. */
function lead(S, f, speed) {
  const [x, z] = S.bend;
  const t = hyp(f.x - x, f.z - z) / speed;
  return Math.atan2(f.z + f.vz * t * 0.9 - z, f.x + f.vx * t * 0.9 - x);
}

/** Try a step each way in the head: which draws it further, and points it better? */
function bestStep({ p, S, enemies, hot, mark }, M, at, jam) {
  const ex = (S.b[0] - S.a[0]) / S.L;
  const ez = (S.b[1] - S.a[1]) / S.L;
  const drawn = (x, z) => Math.abs((x - S.a[0]) * -ez + (z - S.a[1]) * ex);
  let best = null;
  let most = -Infinity;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const x = p.x + Math.cos(a) * 0.7;
    const z = p.z + Math.sin(a) * 0.7;
    if (!insidePolygon(x, z, ARENA)) continue;
    const miss = mark && !jam ? offSquare(S, x, z, at) : 0;
    let score =
      (drawn(x, z) - drawn(p.x, p.z)) * (jam || S.pull < M.want ? 2.2 : 0.2) -
      miss * (S.pull > 0.25 ? 3 : 1) +
      (Math.cos(a) * M.mx + Math.sin(a) * M.mz) * 0.25;
    if (mark && Math.abs(turn(Math.atan2(z - S.bend[1], x - S.bend[0]), at)) < 1.2) score -= 1.5;
    for (const f of enemies) {
      const d = hyp(f.x - x, f.z - z);
      if (d < f.r + 1.8) score -= (f.r + 1.8 - d) * 1.5;
    }
    for (const { t, q } of hot) if (t < 0.5 && hyp(q.x + q.vx * 0.2 - x, q.z + q.vz * 0.2 - z) < 1.4) score -= 0.6;
    if (score <= most) continue;
    most = score;
    best = a;
  }
  return best;
}
/** How far outside the swing the mark lies. Before the string knows which way it faces, guess from its ends. */
function offSquare(S, x, z, at) {
  if (S.square !== undefined) return Math.max(0, Math.abs(turn(S.square, at)) - 0.6);
  const da = hyp(S.a[0] - x, S.a[1] - z) || 1;
  const db = hyp(S.b[0] - x, S.b[1] - z) || 1;
  const square = Math.atan2((S.a[1] - z) / da + (S.b[1] - z) / db, (S.a[0] - x) / da + (S.b[0] - x) / db);
  return Math.abs(turn(square, at));
}

/** How much more is about to land in it? */
function due({ p, S, shots, spitter, charge }) {
  let n = 0;
  for (const q of shots) {
    const now = nearestOnString(q.x, q.z, S).d;
    const soon = nearestOnString(q.x + q.vx * 0.1, q.z + q.vz * 0.1, S).d;
    if (soon < now && now / hyp(q.vx, q.vz) < 0.7) n++;
  }
  const front = f => (f.x - S.bend[0]) * S.dir[0] + (f.z - S.bend[1]) * S.dir[1] > 0;
  if (spitter && front(spitter) && hyp(spitter.x - p.x, spitter.z - p.z) < 14) n++;
  if (charge && nearestOnString(charge.x, charge.z, S).d < 9) n++;
  return n;
}

/** 'wait', 'loose' or 'arrow' */
function decide(E, M, good, far) {
  const { p, S, boss, mark, load, arm, sweeping } = E;
  const n = load.length;
  const wait = due(E) > 0;
  const loose = yes => (yes ? 'loose' : 'wait');
  const open = boss?.mode === 'open';
  if (boss && !n && S.pull > 0.1 && !(sweeping && arm < 0.4)) {
    const at = Math.atan2(boss.z - p.z, boss.x - p.x);
    if (Math.cos(S.square - at) < 0.2) return 'loose'; // it is on my side of the wire
  }
  if (M.held > 4.5) return 'loose'; // nothing is coming; stand somewhere better
  if (!M.can('draw')) return loose(M.held > 0.25 && !wait);
  if (open && !n && boss.modeT < 3.2 && M.held < 4)
    return M.bold && S.pull > 0.7 && good && p.cool <= 0 ? 'arrow' : 'wait';
  if (open && n) return loose((S.pull > 0.75 && good && !wait) || M.held > 4);
  if (boss && !open && (arm < 1.5 || sweeping)) return 'wait'; // for the arm
  if (n && !wait && S.pull >= M.want * 0.95 && good) return 'loose';
  if (n && !wait && M.held > M.stay + 0.8 && S.pull > 0.5) return 'loose';
  if (n || wait) return 'wait';
  if (S.pull > 0.62 && good && far < (open ? 11 : 10) && p.cool <= 0 && M.can('arrow') && value(mark) > 0)
    return 'arrow';
  return loose(M.held > M.stay);
}

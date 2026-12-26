/** The nearest thing that means you harm: how near, 0..1, and which way. */
import { turn } from '../../../shared/math.js';

const threat = { near: 0, x: 0, z: 0 };
function see(x, z, near) {
  if (near <= threat.near) return;
  threat.near = near;
  threat.x = x;
  threat.z = z;
}
export function watch(W, w) {
  threat.near = 0;
  for (let i = 0; i < W.shots.length; i++) {
    const q = W.shots[i];
    if (q.mine || q.held) continue;
    const x = q.x - w.x,
      z = q.z - w.z;
    if (x * q.vx + z * q.vz < 0) see(x, z, 1 - Math.sqrt(x * x + z * z) / 5.5);
  }
  for (let i = 0; i < W.enemies.length; i++) {
    const f = W.enemies[i],
      x = f.x - w.x,
      z = f.z - w.z,
      d = Math.sqrt(x * x + z * z);
    if (f.kind === 'metronome') {
      if (f.mode === 'lean' || f.mode === 'topple' || f.mode === 'tear') see(x, z, 1);
      if (f.mode !== 'sweep' || f.resting) continue;
      const off = Math.abs(turn(f.arm, Math.atan2(-z, -x)));
      see(Math.cos(f.arm) * 4 + x, Math.sin(f.arm) * 4 + z, 1 - (off * d) / 5);
    } else if (
      f.mode === 'wind' ||
      f.mode === 'open' ||
      f.mode === 'snip' ||
      f.mode === 'aim' ||
      f.mode === 'stab' ||
      (f.mode === 'roll' && !(f.enter > 0))
    )
      see(x, z, 1 - d / 7);
  }
  return threat;
}

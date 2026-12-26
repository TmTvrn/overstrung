// The Marble: rolls, ricochets, charges. A cannonball, if you are holding when it arrives.
import { keepIn } from '../../../shared/arena.js';
import { hyp, lerp } from '../../../shared/math.js';
import { DT } from '../../tuning.js';
import { TELL, become, mayStrike } from '../behaviour.js';
import { CALM, offRim, offWire } from '../rolling.js';

const ROLL = { cruise: 6, charge: 13, rest: [2, 3.2] };
// Whatever it glances off sets it turning (../rolling.js), and the turning bends its path until it wears off.
const SWERVE = { much: 0.05, slow: 1.1 };

export const marble = {
  r: 0.95,
  hp: 4,
  weight: 2.5,
  rolls: true,
  init(W, f) {
    f.spin = 0; // radians rolled
    f.twist = 0; // radians a second about the upright
    f.held = 0;
    f.shot = 0;
    f.calm = CALM; // seconds of that left. It comes in calm, so it can't hurt you by landing on you
    f.mode = 'roll';
    f.wait = W.rand(1, 1.8);
    const a = W.rand(0.4, 2.7);
    f.vx = Math.cos(a) * ROLL.cruise;
    f.vz = Math.sin(a) * ROLL.cruise;
  },
  hit: (W, f, dmg, dir, by) => (W.territory || f.ghost ? 0 : by === 'chord' ? dmg * 2 : dmg),
  step(W, f) {
    const p = W.player;
    const at = Math.atan2(p.z - f.z, p.x - f.x);
    f.calm = Math.max(0, f.calm - DT);
    // On the dividing floor the challenge is to read a glide and cut ahead of it.
    // No windup or homing. Always recover a steady pace, even after a collision.
    if (W.territory) {
      const dir = hyp(f.vx, f.vz) > 0.01 ? Math.atan2(f.vz, f.vx) : f.face;
      const speed = 5.4 * W.rules.shot;
      f.vx = Math.cos(dir) * speed;
      f.vz = Math.sin(dir) * speed;
      f.spin += (speed * DT) / f.r;
      f.face = dir;
      return;
    }
    if (f.mode === 'wind') return windUp(W, f, at);
    const v = hyp(f.vx, f.vz);
    if (v < 0.1) {
      f.vx = Math.cos(at);
      f.vz = Math.sin(at);
    } else {
      const n = lerp(v, ROLL.cruise, Math.min(1, (v > ROLL.cruise ? 0.35 : 2) * DT)) / v;
      f.vx *= n;
      f.vz *= n;
    }
    swerve(f);
    f.spin += (v * DT) / f.r;
    f.face = Math.atan2(f.vz, f.vx);
    f.wait -= DT;
    if (f.wait <= 0 && mayStrike(W, 0.9)) become(f, 'wind');
  },
  after(W, f, rim) {
    if (rim) offRim(W, f, rim);
    offWire(W, f);
    if (W.territory) keepIn(f);
  },
};

function swerve(f) {
  f.twist *= Math.exp(-SWERVE.slow * DT);
  const a = f.twist * SWERVE.much * DT;
  const c = Math.cos(a);
  const n = Math.sin(a);
  const { vx, vz } = f;
  f.vx = vx * c - vz * n;
  f.vz = vx * n + vz * c;
}
/** Stops dead and spins on the spot, facing you. */
function windUp(W, f, at) {
  const wind = TELL * W.rules.tell;
  f.vx *= 0.86;
  f.vz *= 0.86;
  f.twist = 0; // a charge runs true
  f.spin += DT * lerp(4, 30, f.modeT / wind);
  if (f.modeT < wind - 0.15) f.face = at;
  if (f.modeT < wind) return;
  become(f, 'roll');
  f.vx = Math.cos(f.face) * ROLL.charge;
  f.vz = Math.sin(f.face) * ROLL.charge;
  f.wait = W.rand(ROLL.rest[0], ROLL.rest[1]) * W.rules.rest;
}

/** Curly cable and cord: rings threaded on a line that sags between its ends. Drawn from the effects' box of small solid things, so that
    any length of it is one draw call, whoever it belongs to. */
import { Color, Euler, Quaternion, Vector3 } from 'three';

const TURN = new Quaternion(),
  ANGLE = new Euler(0, 0, 0, 'YZX'),
  AT = new Vector3(),
  LIT = new Color();
const RINGS = 130; // most in one cable

/** Ring by ring from one end to the other. `long`: how much of it there is; what isn't needed sags. `snag`: 0..1, how far its middle is
    held down at the height of a string. */
export function curlyCord(effects, ax, ay, az, bx, by, bz, long, snag, color, fat = 1, gap = 0.27) {
  const dx = bx - ax,
    dz = bz - az,
    run = Math.sqrt(dx * dx + dz * dz) || 1e-3,
    slack = Math.max(0, long - run),
    drop = Math.min(1.5, Math.sqrt(slack * run) * 0.5),
    n = Math.min(RINGS, Math.max(2, Math.ceil(run / gap))),
    a = -Math.atan2(dz, dx);
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      bow = 4 * t * (1 - t);
    let y = ay + (by - ay) * t - drop * bow;
    if (snag) y += (0.75 - y) * snag * bow;
    y = Math.max(0.13, y);
    TURN.setFromEuler(ANGLE.set(0, a + (i % 2 ? 0.34 : -0.34), 0));
    effects.coils.put(ax + dx * t, y, az + dz * t, fat, fat, fat, TURN, color, 0.1, 0.45);
  }
}
/** Lying along the floor, with something running down it: light in lumps, `lit` 0..1 of them. */
export function cable(effects, ax, az, bx, bz, y, color, glow, lit, t, wave = 0) {
  const dx = bx - ax,
    dz = bz - az,
    run = Math.sqrt(dx * dx + dz * dz) || 1e-3,
    n = Math.min(RINGS, Math.max(2, Math.ceil(run / 0.2))),
    a = -Math.atan2(dz, dx),
    nx = -dz / run,
    nz = dx / run;
  for (let i = 0; i <= n; i++) {
    const k = i / n,
      ends = Math.min(1, 6 * k, 6 * (1 - k)),
      off = wave * ends * Math.sin(k * run * 1.1 + t * 9),
      hot = lit * Math.max(0, Math.sin(k * run * 0.9 - t * 11)) ** 4;
    LIT.copy(color).lerp(glow, hot);
    const fat = 1 + 0.35 * hot;
    if (hot > 0.5 && i % 3 === 0) {
      AT.set(ax + dx * k + nx * off, y + 0.12, az + dz * k + nz * off);
      effects.howl(AT, 0.3, hot * 0.8, glow);
    }
    TURN.setFromEuler(ANGLE.set(0, a + (i % 2 ? 0.3 : -0.3), 0));
    effects.coils.put(ax + dx * k + nx * off, y, az + dz * k + nz * off, fat, fat, fat, TURN, LIT, 0.15, 0.38);
  }
}

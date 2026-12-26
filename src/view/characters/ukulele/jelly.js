/** The Glass Jelly: it breathes rather than walks. The light in it says everything: dim, it is looking for a wire; bright, stand back. */
import { Color, Vector3 } from 'three';
import { HEIGHT } from '../../../shared/arena.js';
import { clamp, lerp, smooth } from '../../../shared/math.js';
import { Character } from '../character.js';
import { GLEAM, STREAK } from '../../effects/sprites.js';
import { RADIUS, ROPES, ropeAt } from './jelly-model.js';

const FLOAT = 0.35; // units its ropes hang clear
const GLOW = new Color(0.25, 1, 0.92),
  SPARK = new Color(0.55, 1.1, 1.3),
  AT = new Vector3();
const STEPS = 24; // kinks in the light along a live wire

/* What it reads past x, z, face, r, id, enter:
     wind   0..1  lighting up
     zap    1 fades to 0, just after
     prey   the wire that is for, or 0 if it is for you
   and of W.strings: live (until when) and liveBy (whose) */
export class Jelly extends Character {
  constructor(rig, dice) {
    super('jelly', rig, dice);
    this.pulse = this.spring(95, 8);
    this.swayX = this.spring(38, 5);
    this.swayZ = this.spring(38, 5);
  }
  struck(dir, dmg) {
    super.struck(dir, dmg);
    this.pulse.v -= 6;
  }
  on(e) {
    if (e.type === 'jellylive' || e.type === 'jellysting') this.pulse.v += 9;
  }
  pose(f, W, dt, effects) {
    this.follow(f, dt);
    const wind = smooth(f.wind || 0),
      zap = clamp(f.zap || 0),
      silly = f.stun > 0 ? 1 : 0,
      dark = f.mode === 'dark' ? 1 : 0,
      size = f.r / RADIUS,
      c = Math.cos(f.face),
      s = Math.sin(f.face);
    this.pulse.to = 0.16 * Math.sin(this.age * 3.4) + 0.28 * wind - 0.1 * silly;
    // The ropes lag behind wherever it is going.
    this.swayX.to = clamp((-this.trail.vx * s + this.trail.vz * c) * 0.13, -0.7, 0.7);
    this.swayZ.to = clamp((this.trail.vx * c + this.trail.vz * s) * 0.13, -0.7, 0.7);
    this.stepSprings(dt);
    const p = clamp(this.pulse.x, -0.35, 0.45),
      up = FLOAT + 0.14 * Math.sin(this.age * 1.7 + f.id) - 0.32 * silly,
      { glass, net, eyes, mouth } = this.part;
    this.root.scale.setScalar(size);
    this.root.position.y = this.up + Math.max(-0.1, up);
    this.model.rotation.set(
      this.swayZ.x * 0.28 + this.bz * 0.4,
      0,
      this.swayX.x * 0.28 - this.bx * 0.4 + silly * 0.2 * Math.sin(this.age * 9),
    );
    for (const q of [glass, net]) q.scale.set(1 + p * 0.5, 1 - p * 0.55, 1 + p * 0.5);
    eyes.set(0, 0, silly * 0.3 * Math.sin(this.age * 11), 0, 0, p * 0.4);
    const blink = Math.max(0, Math.cos(this.age * 1.3 + f.id)) ** 80;
    eyes.scale.set(1 + 0.2 * wind, (1 - 0.85 * blink) * (1 - 0.35 * dark) * (1 + 0.2 * wind), 1);
    mouth.scale.set(1 + wind, 1 + 1.8 * wind, 1);
    mouth.set(0, 0, 0, 0, 0, p * 0.4);
    for (let i = 0; i < ROPES; i++) {
      const a = ropeAt(i),
        late = Math.sin(this.age * 3.4 - 1.1 + i * 0.35),
        out = 0.24 + 0.2 * late + 0.55 * wind + 0.35 * zap * Math.sin(this.age * 45 + i);
      const tx = -out * Math.cos(a) + this.swayZ.x * 0.8,
        tz = out * Math.sin(a) + this.swayX.x * 0.8;
      this.part[`rope${i}`].set(tx, 0, tz);
      this.part[`end${i}`].set(tx * 0.7 - 0.25 * late * Math.cos(a), 0, tz * 0.7 + 0.25 * late * Math.sin(a));
    }
    // The light inside.
    const bright = 0.32 + 0.1 * Math.sin(this.age * 3.4) + 1.5 * wind + 1.6 * zap - 0.22 * dark,
      y = this.root.position.y + 1.55 * size;
    this.dials.flash.value += 0.25 * wind + 0.4 * zap;
    effects.air.put(GLEAM, f.x, y, f.z, 0, 0, 0, GLOW, bright * 0.13, 2.5 * size * (1 + 0.3 * wind), 1);
    effects.air.put(GLEAM, f.x, 0.3, f.z, 0, 0, 0, GLOW, bright * 0.09, 3.4 * size, 1);
    if (dt > 0 || !this.posed) for (let i = 0; i < W.strings.length; i++) this.wire(W.strings[i], f, W, effects, wind);
    this.shade(effects, f.x, f.z, f.r * (0.95 - 0.6 * clamp(this.up / 16)));
  }
  /** Light running about in a wire: a little while it is being fed, and all along it once it is live. */
  wire(s, f, W, effects, wind) {
    const live = s.liveBy === f.id && s.live > W.t && s.mode !== 'gone',
      feeding = f.prey === s.id && f.mode === 'aim' && wind > 0;
    if (!live && !feeding) return;
    if (feeding) {
      const ex = (s.b[0] - s.a[0]) / s.L,
        ez = (s.b[1] - s.a[1]) / s.L,
        t = (f.x - s.a[0]) * ex + (f.z - s.a[1]) * ez;
      for (const way of [-1, 1]) {
        const k = clamp(t + way * wind * s.L * 0.5, 0, s.L);
        AT.set(s.a[0] + ex * k, HEIGHT, s.a[1] + ez * k);
        effects.air.put(GLEAM, AT.x, AT.y, AT.z, 0, 0, 0, SPARK, 1.1, 0.45, 1);
        this.bolt(effects, s.a[0] + ex * t, s.a[1] + ez * t, AT.x, AT.z, 0.5, W.t, 10);
      }
      return;
    }
    // It flickers before it goes out.
    const left = s.live - W.t,
      k = left < 0.7 && Math.sin(W.t * 50) > 0 ? 0.3 : 1,
      bx = s.mode === 'hold' ? s.bend[0] : s.b[0],
      bz = s.mode === 'hold' ? s.bend[1] : s.b[1];
    this.bolt(effects, s.a[0], s.a[1], bx, bz, k, W.t, STEPS);
    if (s.mode === 'hold') this.bolt(effects, bx, bz, s.b[0], s.b[1], k, W.t + 1, STEPS);
    for (let i = 0; i < 4; i++) {
      const u = (W.t * (0.35 + i * 0.13) + i * 0.27) % 1;
      effects.air.put(GLEAM, lerp(s.a[0], bx, u), HEIGHT, lerp(s.a[1], bz, u), 0, 0, 0, SPARK, 0.8 * k, 0.4, 1);
    }
  }
  bolt(effects, ax, az, bx, bz, k, t, steps) {
    const dx = bx - ax,
      dz = bz - az,
      L = Math.sqrt(dx * dx + dz * dz) || 1,
      beat = Math.floor(t * 24);
    let x = ax,
      z = az;
    for (let i = 1; i <= steps; i++) {
      const u = i / steps,
        // the same jag however fast the pictures come
        j = i === steps ? 0 : (((Math.sin(beat * 12.99 + i * 78.2) * 43758.5) % 1) + 0) * 0.2,
        nx = ax + dx * u - (dz / L) * j,
        nz = az + dz * u + (dx / L) * j;
      effects.air.put(STREAK, nx, HEIGHT + 0.24, nz, nx - x, 0, nz - z, SPARK, 1.5 * k, 0.085, 0);
      effects.air.put(STREAK, x, HEIGHT + 0.24, z, x - nx, 0, z - nz, SPARK, 1.5 * k, 0.085, 0);
      x = nx;
      z = nz;
    }
  }
}

/** The Gecko. On a road it pours along with its tail behind it; on its back it is all belly and complaint. */
import { HEIGHT } from '../../../shared/arena.js';
import { clamp, smooth } from '../../../shared/math.js';
import { Character } from '../character.js';
import { LEGS, RADIUS } from './gecko-model.js';
import { INK } from './beach-kit.js';
import { repainted } from '../../build/paint.js';

// Slip is the blue one, with a yellow belly and pink spots.
const SLIP = {
  [INK.LEAF]: 0x2f7dff,
  [INK.LEAFDARK]: 0x5b2fd6,
  [INK.LEAFPALE]: 0xffe169,
  [INK.RED]: 0xff5fae,
  [INK.SKY]: 0xff9f2e,
};

/* What it reads past x, z, face, r, id, enter:
     road   above 0 it is up on a wire; below, along a wall
     wind   0..1  throat filling, before it spits
     belly  shots it has licked up
     leap   0..1  out of a trap and over the wire
     tail   false once Slip has left hers behind
     tongue 1 fades to 0, tongueX, tongueZ: the lick, and where to */
export class Gecko extends Character {
  constructor(rig, dice) {
    super('gecko', rig, dice);
    this.own = rig.material.map;
    this.rise = this.spring(120, 13);
    this.roll = this.spring(120, 9); // 0 on its feet, 1 on its back
    this.gulp = this.spring(240, 9);
    this.wag = this.spring(60, 5);
    this.jaw = this.spring(260, 12);
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.was = face;
  }
  on(e) {
    if (e.type === 'geckotail') this.gulp.v += 9;
    else if (e.type === 'geckolick') this.gulp.v += 7;
    else if (e.type === 'geckoflung') this.rise.v += 13;
    else if (e.type === 'spit') {
      this.jaw.v += 9;
      this.gulp.v -= 6;
    }
  }
  pose(f, W, dt, effects) {
    this.follow(f, dt);
    this.rig.material.map = f.champion ? repainted(this.own, SLIP) : this.own;
    // The rules hang it at the side of a wire. It would rather be seen on top.
    const s = f.road > 0 && W.strings.find(o => o.id === f.road);
    if (s) {
      const ex = (s.b[0] - s.a[0]) / s.L,
        ez = (s.b[1] - s.a[1]) / s.L,
        off = (f.x - s.a[0]) * -ez + (f.z - s.a[1]) * ex,
        k = clamp(this.rise.x / HEIGHT);
      this.root.position.x += ez * off * k;
      this.root.position.z -= ex * off * k;
    }
    const silly = f.stun > 0 || f.mode === 'reel' ? 1 : 0,
      wind = smooth(f.wind || 0),
      size = f.r / RADIUS,
      full = (f.belly || 0) / 3,
      pace = clamp(this.trail.pace * 0.3) * (1 - silly);
    this.rise.to = f.road > 0 && !silly ? HEIGHT - 0.12 : 0;
    this.roll.to = silly;
    this.gulp.to = 0.5 * full + 0.9 * wind;
    this.wag.v += clamp(this.was - f.face, -0.5, 0.5) * 11;
    this.was = f.face;
    this.stepSprings(dt);
    const run = this.trail.walked * 5.2,
      snake = 0.24 * Math.sin(run) * pace + 0.05 * Math.sin(this.age * 1.7),
      kick = silly * Math.sin(this.age * 23),
      over = this.roll.x,
      { body, throat, head, eyes, tongue, tail0, tail1, tail2 } = this.part;
    this.root.scale.setScalar(size * 1.12);
    this.root.position.y =
      this.up + Math.max(0, this.rise.x) + 0.55 * over * size + 3.2 * Math.sin(clamp(f.leap || 0) * Math.PI);
    this.model.rotation.set(
      -0.16 * wind + this.bz * 0.3,
      0.16 * silly * Math.sin(this.age * 5),
      over * Math.PI * 0.94 - this.bx * 0.4,
    );
    this.model.scale.set(1 + 0.16 * full, 1 - this.sunk * 0.2, 1 - 0.05 * wind);
    body.set(0, snake, 0);
    const gulp = Math.max(0, this.gulp.x);
    throat.scale.set(0.8 + 0.75 * gulp, 0.7 + 0.85 * gulp, 0.8 + 0.7 * gulp);
    // It looks about while it stands: one side, and then, quite suddenly, the other.
    const peer = pace < 0.15 && !silly ? 0.34 * Math.sign(Math.sin(this.age * 1.9 + f.id)) * (1 - wind) : 0;
    this.peer = (this.peer || 0) + (peer - (this.peer || 0)) * Math.min(1, dt * 14);
    head.set(0.12 * wind - 0.25 * this.jaw.x * 0.3, -snake * 1.2 + this.peer, 0.05 * kick);
    const blink = Math.max(0, Math.cos(this.age * 1.7 + f.id)) ** 90;
    const pop = 1 + 0.14 * wind + 0.2 * silly;
    eyes.scale.set(pop, pop * (1 - 0.85 * blink), pop);
    const lick = clamp(f.tongue || 0);
    let far = 0.001;
    if (lick > 0) {
      const dx = f.tongueX - f.x,
        dz = f.tongueZ - f.z;
      far = (Math.sqrt(dx * dx + dz * dz) / (size * 1.12) - 1.5) * Math.sin(lick * Math.PI);
    } else if (!silly && Math.sin(this.age * 0.9 + f.id * 2) > 0.97) far = 0.32; // tasting the air
    tongue.scale.set(far > 0.01 ? 1 : 0.001, far > 0.01 ? 1 : 0.001, Math.max(0.001, far));
    for (let i = 0; i < 4; i++) {
      const [name, side, , reach] = LEGS[i],
        step = Math.sin(run + (i === 0 || i === 3 ? 0 : Math.PI));
      this.part[name].set(
        silly * 0.7 * Math.sin(this.age * 19 + i * 1.7),
        (0.5 * step * pace + silly * 0.5 * Math.cos(this.age * 21 + i * 2)) * side * -1,
        side * (0.12 * Math.max(0, step) * pace + 0.3 * silly) - side * 0.1 * wind * Math.sign(reach),
      );
    }
    const wave = this.wag.x * 0.5,
      swish =
        (0.12 + 0.24 * pace) * Math.sin(run - 0.9) +
        0.2 * Math.sin(this.age * 1.3) * (1 - pace) +
        0.3 * wind * Math.sin(this.age * 15);
    tail0.scale.setScalar(f.tail === false ? 1e-3 : 1);
    tail0.set(0.1 + 0.25 * wind, -snake + wave * 0.5 + swish * 0.5 + 0.4 * kick * 0.5, 0);
    tail1.set(0.08 + 0.3 * wind, wave * 0.8 + swish + 0.35 * kick, 0);
    tail2.set(0.12 + 0.3 * wind, wave + swish * 1.5 + 0.35 * kick, 0);
    this.shade(effects, f.x, f.z, f.r * (1.15 - 0.3 * clamp(this.rise.x) - 0.6 * clamp(this.up / 16)));
  }
}

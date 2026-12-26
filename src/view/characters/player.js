/** You: a reel of copper wire on one steel foot, two arms held out to the wire, and one eye. */
import * as THREE from 'three';
import { TAU, clamp, damp, dampAngle, lerp, smooth, turn } from '../../shared/math.js';
import { Character } from './character.js';
import { Foot } from './foot.js';
import { Eye } from './eye.js';
import { delight, glad, idle, lose, win } from './player-moods.js';

const RUN = 7.8, // units a second, flat out
  TALL = 1.25, // from the foot to what should stay over the rules' position
  SPIN_OUT = -46, // radians a second the reel pays out at while wire flies
  WIND_IN = 30,
  NOZZLE = 0.42, // out along the arm, where the wire leaves
  HALF = Math.PI / 2;
const GLINT = new THREE.Vector3();

/** The nearest thing that means you harm: how near, 0..1, and which way. */
const threat = { near: 0, x: 0, z: 0 };
function see(x, z, near) {
  if (near <= threat.near) return;
  threat.near = near;
  threat.x = x;
  threat.z = z;
}
function watch(W, w) {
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

export class Player extends Character {
  constructor(rig, dice) {
    super('tuner', rig, dice);
    this.pitch = this.spring(170, 13);
    this.roll = this.spring(150, 12);
    this.jolt = this.spring(260, 15);
    this.squash = this.spring(320, 15);
    this.stretch = this.spring(420, 24);
    this.nod = this.spring(190, 13); // the lens is heavy, and arrives late
    this.grip = this.spring(240, 18);
    this.liftL = this.spring(130, 11);
    this.liftR = this.spring(130, 11);
    this.yawL = this.spring(260, 22);
    this.yawR = this.spring(260, 22);
    this.kickL = this.spring(380, 20);
    this.kickR = this.spring(380, 20);
    this.foot = new Foot();
    this.eye = new Eye(this.dials);
    this.hands = [new THREE.Vector3(), new THREE.Vector3()];
    this.eyes = { look: 'calm', x: 0, y: 0, lively: 1 };
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.below = 0;
    this.foot.stand(x, z);
    this.eye.begin();
    this.reel =
      this.spin =
      this.windIn =
      this.pull =
      this.idle =
      this.over =
      this.wince =
      this.afraid =
      this.walked =
        0;
    this.glad = this.gladT = this.gladFor = this.cheer = 0;
    this.turning = this.fallen = this.tilt = this.hop = 0;
    this.habit = null;
    this.wait = 2.5;
    this.want = face; // which way to turn
    this.wasDashing = this.proud = false;
    this.string = 0;
  }

  on(e) {
    switch (e.type) {
      case 'fire':
        this.squash.v -= 6;
        this.kickL.v -= 5;
        this.kickR.v -= 5;
        this.string = e.string;
        break;
      case 'bite': {
        if (e.string !== this.string) break; // an old one coming down is not in your hands
        const s = e.end === 'a' ? -1 : 1;
        this.jolt.v += s * 3.4;
        (s < 0 ? this.kickR : this.kickL).v += 6;
        break;
      }
      case 'catch':
        this.pitch.v -= e.heavy ? 5 : 1.8;
        this.squash.v -= e.heavy ? 5 : 1;
        this.eye.blink();
        break;
      case 'loose':
        this.pitch.v += 2.5 + e.power * 8;
        this.squash.v += 2 + e.power * 4;
        this.nod.v -= e.power * 7;
        this.liftL.v += e.power * 9;
        this.liftR.v += e.power * 9;
        this.spin = 14 * e.power;
        break;
      case 'gone':
      case 'cut':
        if (e.string !== this.string) break;
        this.windIn = 0.45;
        this.jolt.v += 2;
        break;
      case 'shut':
        delight(this, clamp(0.2 + 0.18 * e.enemies.length + (e.breath > 0.4 ? 0.35 : 0)), e.x, e.z, 0.08);
        break;
      case 'trick':
        delight(this, clamp(e.points / 900, 0.35, 1), e.x, e.z);
        break;
      case 'die':
        if (e.champion) delight(this, 1, e.x, e.z);
        break;
      case 'twang':
        if (e.parry) this.nod.v -= 5;
        break;
      case 'mend':
      case 'charmPlayed':
        delight(this, 0.32, e.x, e.z);
        break;
      case 'hurt':
        this.gladFor = 0;
        this.flash = 0.75;
        this.wince = 0.34;
        this.jolt.x += 0.5;
        this.jolt.v += 9;
        this.pitch.x -= 0.25;
        this.pitch.v -= 8;
        this.squash.v -= 7;
        this.nod.v += 12;
        break;
    }
  }

  pose(W, dt, effects) {
    const w = W.player,
      hold = this.stringInHand(W, w),
      pull = hold ? hold.pull : 0,
      dash = w.mode === 'dash',
      v = Math.sqrt(w.vx * w.vx + w.vz * w.vz),
      go = Math.min(1, v / RUN),
      { eyes } = this;
    this.age += dt;
    this.x = w.x;
    this.z = w.z;
    this.go = go;
    this.breath = Math.sin(this.age * 2.4) * (1 - go);
    this.flash = Math.max(0, this.flash - dt * 5);
    this.wince = Math.max(0, this.wince - dt);

    // What it is doing, and what it feels about it.
    this.want = hold && pull > 0.02 ? Math.atan2(hold.dir[1], hold.dir[0]) : dash ? Math.atan2(w.vz, w.vx) : w.aim;
    this.lead = clamp(turn(this.face, w.aim), -0.8, 0.8); // the eye is there before the body
    const c = Math.cos(this.face),
      s = Math.sin(this.face),
      along = (w.vx * c + w.vz * s) / RUN,
      across = (w.vx * s - w.vz * c) / RUN,
      weary = w.hp <= 1 ? 1 : w.hp === 2 ? 0.5 : 0;
    this.pitch.to = (dash ? (w.arrow ? 1.0 : 0.62) : clamp(along, -1, 1) * 0.2) - smooth(pull) * 0.34 + weary * 0.09;
    this.roll.to = clamp(across, -1, 1) * -0.1 + this.turning * 0.16;
    this.squash.to = w.mode === 'fire' ? -0.14 : -pull * 0.1 - weary * 0.05;
    this.liftL.to = this.liftR.to = dash ? 0 : -0.1 + this.breath * 0.035 - weary * 0.22;
    this.yawL.to = this.yawR.to = dash ? 0.95 : go * 0.16 * (1 - this.grip.x);
    this.nod.to = 0;
    if (weary) this.liftR.to -= 0.25 * weary;
    this.reach(hold, dash);
    this.feel(W, w, pull, weary, dt);
    if (W.mode === 'play') this.over = 0;
    else this.over += dt;
    if (W.mode === 'title' || (W.mode === 'play' && w.mode === 'free')) idle(this, W, v, dt);
    else this.idle = 0;
    if (W.mode === 'play') glad(this, w, dt);
    if (W.mode === 'won') win(this, w, effects);
    if (W.mode === 'lost') lose(this, w, effects);

    this.ride(W, w, effects, dt);
    this.bearing(dash, dt);
    this.stand(w, hold, pull, dash, dt, effects);
    this.strike(W, w, pull, dt);
    this.turnReel(w, hold, pull, dt);
    this.eye.pose(eyes.look, eyes.x, eyes.y, eyes.lively, dt, this.dice);
    this.shine(W, w, dash, hold, pull, v, dt, effects);
    effects.under = false;
  }
  /** Down a hatch or through a hole in the floor, or off it for a moment because of what a drum does. */
  ride(W, w, effects, dt) {
    const P = W.place;
    const under = !!P && (P.rider > 0.25 || P.under > 0);
    this.below = damp(this.below, under ? 1 : 0, under ? 16 : 12, dt);
    const since = W.t - (w.hop ?? -9);
    this.lifted = -6 * this.below + (since < 0.36 ? 1.1 * Math.sin((since / 0.36) * Math.PI) : 0);
    effects.under = this.below > 0.15;
  }
  stringInHand(W, w) {
    if (!w.string) return null;
    for (let i = 0; i < W.strings.length; i++)
      if (W.strings[i].id === w.string) return W.strings[i].mode === 'hold' ? W.strings[i] : null;
    return null;
  }
  bearing(dash, dt) {
    const was = this.face;
    this.face = dampAngle(was, this.want, dash ? 40 : 18, dt);
    if (dt > 0) this.turning = damp(this.turning, clamp(turn(was, this.face) / dt / 12, -1, 1), 25, dt);
  }

  /** Plants the foot, and leans the whole body over wherever that is. */
  stand(w, hold, pull, dash, dt, effects) {
    const { foot } = this;
    // Against a string it digs in ahead and hangs its weight back.
    const brace = hold ? smooth(pull * 1.4) * 0.5 : 0,
      dx = hold ? hold.dir[0] * brace : 0,
      dz = hold ? hold.dir[1] * brace : 0;
    if (dash) {
      const l = Math.sqrt(w.vx * w.vx + w.vz * w.vz) || 1;
      foot.fly(w.x - (w.vx / l) * 0.3, w.z - (w.vz / l) * 0.3, 0.22);
    } else if (dt > 0) foot.step(w.x, w.z, w.vx, w.vz, dx, dz, dt);
    if (this.wasDashing && !dash) {
      this.squash.v -= 9;
      this.pitch.v -= 5;
    }
    this.wasDashing = dash;
    if (foot.landed) {
      this.squash.v -= 1.6 + this.go * 1.6;
      this.nod.v += 1.2 * this.go;
      if (hold && pull > 0.5) effects.smoke(foot.x, foot.z, 1, 0.8, 0.08, 0.3, 0.06);
    }
  }

  /** Arms out to the wire: straight at where it is made fast, once it is drawn. */
  reach(hold, dash) {
    if (!hold || dash) return;
    const c = Math.cos(this.face),
      s = Math.sin(this.face),
      k = smooth(hold.pull * 3),
      ax = (hold.a[0] - this.x) * s - (hold.a[1] - this.z) * c,
      bx = (hold.b[0] - this.x) * s - (hold.b[1] - this.z) * c,
      L = ax > bx ? hold.a : hold.b,
      R = ax > bx ? hold.b : hold.a;
    this.yawL.to = lerp(-0.25, this.toward(L, c, s), k);
    this.yawR.to = lerp(-0.25, this.toward(R, c, s), k);
    this.liftL.to = this.liftR.to = 0;
  }
  /** How far an arm swings (forward is negative) to point at a spot on the rim. */
  toward(spot, c, s) {
    const x = spot[0] - this.x,
      z = spot[1] - this.z;
    return -clamp(Math.atan2(x * c + z * s, Math.abs(x * s - z * c)), -0.2, 1.3);
  }

  feel(W, w, pull, weary, dt) {
    const { eyes } = this,
      danger = watch(W, w),
      c = Math.cos(this.face),
      s = Math.sin(this.face);
    this.afraid = damp(this.afraid, danger.near > 0.25 && w.safe <= 0.2 ? 1 : 0, danger.near > 0.25 ? 30 : 5, dt);
    // Turning is clockwise on the page, and the lens's own right is the other way.
    eyes.x = -this.lead * 1.2;
    eyes.y = clamp(s * -0.35 - pull * 0.1, -0.4, 0.4);
    eyes.lively = 1;
    eyes.look = weary === 1 ? 'weary' : 'calm';
    if (w.mode === 'fire') eyes.look = 'keen';
    if (pull > 0.12) eyes.look = 'drawing';
    if (this.afraid > 0.5 && pull < 0.5) {
      const l = Math.sqrt(danger.x * danger.x + danger.z * danger.z) || 1;
      eyes.look = 'alarmed';
      eyes.x = (danger.x * s - danger.z * c) / l;
      eyes.y = 0;
      eyes.lively = 0;
    }
    if (this.wince > 0) eyes.look = this.wince > 0.14 ? 'hurt' : 'alarmed';
  }

  /** From what was asked to what the parts do: everything goes by way of a spring. */
  strike(W, w, pull, dt) {
    this.stretch.to = w.mode === 'dash' ? (w.arrow ? 0.42 : 0.3) : 0;
    this.grip.to = pull > 0 ? 1 : 0;
    this.stepSprings(dt);
    const { part, foot, model, size } = this,
      pitch = this.pitch.x,
      roll = this.roll.x,
      jolt = this.jolt.x,
      squash = this.squash.x,
      stretch = this.stretch.x,
      nod = this.nod.x,
      grip = this.grip.x,
      shake = pull ** 3 * 0.02 * Math.sin(W.t * 190) + jolt * 0.1,
      c = Math.cos(this.face),
      s = Math.sin(this.face),
      ox = foot.x - w.x,
      oz = foot.z - w.z,
      footX = (ox * s - oz * c) / size,
      footZ = (ox * c + oz * s) / size,
      stood = 1 - this.fallen, // toppled, it no longer balances over its foot
      leanX = (-footZ / TALL) * 0.8 * stood + pitch * 0.55,
      leanZ = (footX / TALL) * 0.8 * stood + roll * 0.6;
    this.root.position.set(w.x, this.lifted, w.z);
    this.root.rotation.set(0, HALF - this.face, 0);
    this.root.scale.set(size * (1 - stretch * 0.32), size * (1 - stretch * 0.32), size * (1 + stretch));
    model.position.set(footX, foot.up / size + this.hop + this.cheer, footZ);
    model.rotation.set(leanX, 0, leanZ + this.tilt + (foot.air >= 0 ? foot.side * 0.05 * this.go : 0));
    part.foot.set(0, this.walkTurn(dt) + pull * 0.5, 0);
    // The body keeps itself upright on the leaning foot; that is most of what makes it look alive.
    part.body.set(
      pitch * 0.45 - leanX * 0.45 + shake * 0.6,
      -this.turning * 0.14,
      shake - leanZ * 0.45 - foot.side * foot.up * 0.25,
      0,
      squash * 0.17 + this.breath * 0.012 + foot.up * 0.25,
      -grip * pull * 0.05,
    );
    part.armL.set(0, this.yawL.x, this.liftL.x - jolt * 0.12, this.kickL.x * 0.1);
    part.armR.set(0, -this.yawR.x, -this.liftR.x - jolt * 0.12, this.kickR.x * -0.1);
    // Seen from behind, it puts its head up over the reel so you can still tell which way it is looking.
    const away = clamp(-s) * stood;
    part.lens.set(nod * 0.5 - pitch * 0.3 - away * 0.35, -this.lead * 0.55, -leanZ * 0.3, 0, away * 0.13, away * 0.04);
  }
  /** Its one foot is a screw, and it turns a little with every hop. */
  walkTurn(dt) {
    this.walked += this.go * RUN * dt;
    return this.walked * 0.5;
  }

  /** The reel pays out as wire flies, gives a little as you haul, and winds the slack back in when a string is lost. */
  turnReel(w, hold, pull, dt) {
    this.windIn = Math.max(0, this.windIn - dt);
    const want = w.mode === 'fire' ? SPIN_OUT : this.windIn > 0 ? WIND_IN : 0;
    if (hold) this.reel -= (pull - this.pull) * 5;
    this.pull = pull;
    this.spin = damp(this.spin, want, w.mode === 'fire' || this.windIn > 0 ? 30 : 5, dt);
    this.reel = (this.reel + this.spin * dt) % TAU;
    this.part.reel.set(this.reel);
  }

  /** What the light does on it, and the dust it raises. */
  shine(W, w, dash, hold, pull, v, dt, effects) {
    const { dials } = this,
      safe = W.mode === 'play' && w.hp < w.maxHp ? clamp(w.safe * 2.5) : 0;
    dials.flash.value = this.flash * this.flash + safe * (0.09 + 0.09 * Math.sin(W.t * 26)); // for as long as nothing can touch it, it shimmers
    this.shade(effects, w.x, w.z, 0.95);
    this.root.updateMatrixWorld(true);
    this.glint(effects);
    effects.fittings.wear(W.road?.order, this.part.body.matrixWorld);
    this.hands[0].set(NOZZLE, 0, 0).applyMatrix4(this.part.armL.matrixWorld);
    this.hands[1].set(-NOZZLE, 0, 0).applyMatrix4(this.part.armR.matrixWorld);
    if (dash)
      this.dust(effects, 'dash', dt, 60, w.x - Math.cos(this.face) * 0.5, w.z - Math.sin(this.face) * 0.5, 0.15);
    else if (hold && pull > 0.5 && v > 1) this.dust(effects, 'drag', dt, 18, this.foot.x, this.foot.z, 0.08);
  }
  /** The lens catches the lamp. */
  glint(effects) {
    effects.gleam(
      GLINT.set(-0.07, 0.24, 0.17).applyMatrix4(this.part.lens.matrixWorld),
      0.1 + 0.02 * Math.sin(this.age * 1.3),
      1.5 * this.eye.open * (1 - this.fallen * 0.8),
    );
  }
  hold(effects) {
    super.hold(effects);
    this.glint(effects);
  }
}

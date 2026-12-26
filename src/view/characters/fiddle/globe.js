/** The Globe. With its glass on it is dignified. With its glass off it is somebody whose front door has blown open. */
import { Color, Vector3 } from 'three';
import { clamp, damp, smooth } from '../../../shared/math.js';
import { Character } from '../character.js';
import { FOOT, RIM, glassDome } from './globe-model.js';
import { GLEAM } from '../../effects/sprites.js';

const HIGH = 4.4, // units up it holds its glass
  LEAP = 3.4,
  FLAKE = new Color(0.8, 0.9, 1.05),
  AT = new Vector3();

/* What it reads past x, z, face, r, id, enter:
     lid 'on', 'up', 'down', 'tipped', 'home'   lidX, lidZ   lidH 0..1   lidT   jar  you are in it
     wind 0..1   snow  seconds of it left   cracks   leap 0..1   cold  the time until which it is stiff
     mode 'walk', 'shake', 'lift', 'shiver', 'vault' */
export class Globe extends Character {
  constructor(rig, dice) {
    super('globe', rig, dice);
    this.glass = glassDome();
    rig.mesh.add(this.glass); // goes in and out with the rest of it, but goes its own way
    this.squash = this.spring(180, 8);
    this.jaw = this.spring(300, 13);
    this.brow = this.spring(160, 12);
    this.tip = this.spring(60, 4.5);
    this.settle = this.spring(240, 7);
    this.wide = this.spring(130, 12);
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.fog = this.storm = 0;
    this.wide.x = this.wide.to = 1;
    this.glass.visible = true;
    this.lidWas = 'on';
  }
  landed() {
    super.landed();
    this.squash.v -= 8;
    this.settle.v += 6;
    this.storm = 1;
  }
  on(e) {
    if (e.type === 'globedown') this.settle.v -= 9;
    else if (e.type === 'globeshut') {
      this.squash.v -= 8;
      this.settle.v += 6;
    } else if (e.type === 'globetip') this.tip.v += 9;
    else if (e.type === 'globecrack' || e.type === 'globeknock') this.settle.v += 5;
    else if (e.type === 'globeguest') this.squash.v += 9;
    else if (e.type === 'die') this.glass.visible = false;
    else if (e.type === 'hello') {
      // A shake, to show what it can do.
      this.storm = 1.2;
      this.squash.v += 6;
      this.brow.v -= 9;
    }
  }
  pose(f, W, dt, effects) {
    this.follow(f, dt);
    const { mode } = f,
      wind = smooth(f.wind || 0),
      shake = mode === 'shake' ? wind : 0,
      bare = f.lid !== 'on' ? 1 : 0,
      leap = clamp(f.leap || 0),
      arc = Math.sin(leap * Math.PI),
      stiff = f.cold > W.t ? 1 : 0,
      hello = this.flourish(1.2);
    this.squash.to = mode === 'lift' ? -0.2 * wind : 0;
    this.jaw.to = bare ? 0.55 + 0.3 * Math.sin(this.age * 31) : hello ? 0.8 * hello : 0.35 * shake;
    this.brow.to = bare && !f.jar ? -1 : 0.3 + 0.7 * wind;
    this.tip.to = f.lid === 'tipped' ? 1 : 0;
    this.settle.to = 0;
    this.wide.to = bare ? FOOT : 1;
    this.stepSprings(dt);
    const { plinth, scene, lid, footL, footR, eyes, brows, mouth } = this.part,
      stride = Math.sin(this.trail.walked * 2.7) * clamp(this.trail.pace * 0.45),
      rock = (shake * 0.3 + 0.2 * hello) * Math.sin(this.age * 21),
      cold = bare * (1 - arc) * 0.035 * Math.sin(this.age * 57),
      fat = clamp(this.squash.x - this.sunk * 0.13, -0.32, 0.32);
    this.root.position.y = this.up + LEAP * arc + 0.1 * Math.abs(stride);
    this.model.scale.set(1 - fat * 0.35, 1 + fat * 0.5, 1 - fat * 0.35);
    this.model.rotation.set(
      this.bz * 0.25 + (leap ? -0.3 * Math.cos(leap * Math.PI) : 0),
      cold,
      -this.bx * 0.25 + 0.1 * stride + rock + (leap ? Math.PI * 2 * smooth(leap) : 0),
    );
    plinth.set(0, 0, 0);
    // Tidied away inside while it is up in the air, so that nothing falls out.
    scene.set(0, 0, 0.05 * bare * Math.sin(this.age * 7) - rock * 0.3, 0, -0.03, 0);
    footL.set(0.6 * stride, 0, 0, 0, 0.26 * Math.max(0, stride), 0.24 * stride);
    footR.set(-0.6 * stride, 0, 0, 0, 0.26 * Math.max(0, -stride), -0.24 * stride);
    const blink = Math.max(0, Math.cos(this.age * 1.3 + f.id)) ** 90,
      wide = 1 + 0.2 * bare + 0.12 * wind;
    eyes.scale.set(wide, wide * (1 - 0.9 * blink) * (stiff ? 0.3 : 1), 1);
    eyes.set(0, 0, 0.06 * bare * Math.sin(this.age * 19));
    brows.set(0, 0, 0, 0, -0.13 * clamp(this.brow.x, -1.2, 1.1), 0.02);
    mouth.set(0, 0, 0, 0, -0.05 * clamp(this.jaw.x), 0);
    mouth.scale.set(1, 1 + 1.5 * clamp(this.jaw.x, 0, 1.2), 1);
    // The light in the window goes up when it is frightened.
    this.rig.material.emissiveIntensity = 0.9 + 0.5 * bare + 0.3 * Math.sin(this.age * 5) * bare;
    this.lid(f, lid, effects, dt);
    this.weather(f, effects, dt, bare, shake + hello);
    this.shade(effects, f.x, f.z, f.r * (1.25 - 0.35 * arc - 0.6 * clamp(this.up / 16)));
  }
  /** Its brass foot is one of the joints, and the glass is not: both are put where the rules say the lid is. */
  lid(f, foot, effects, dt) {
    const { glass, model, root } = this,
      on = f.lid === 'on' && f.lidH < 0.01;
    if (on !== this.sits) {
      this.sits = on;
      this.wide.v = 0;
    }
    if (on) this.wide.x = damp(this.wide.x, 1, 14, dt);
    const k = this.wide.x,
      size = this.size;
    if (on) {
      // Along with whatever the rest of it is doing.
      foot.set(0, 0, 0.02 * this.settle.x, 0, 0.03 * Math.abs(this.settle.x), 0);
      foot.scale.setScalar(k);
      root.updateMatrixWorld(true);
      foot.matrixWorld.decompose(glass.position, glass.quaternion, glass.scale);
      glass.scale.multiplyScalar(RIM / 1.4);
    } else {
      // Local to a body that may be turning, squashing and running: undo all of that.
      const tip = clamp(this.tip.x, 0, 1.25),
        y = 0.07 + HIGH * f.lidH * (1.4 - 0.4 * f.lidH) + tip * 1.15,
        roll = -1.75 * tip + 0.05 * this.settle.x + (f.lid === 'up' ? 0.05 * Math.sin(this.age * 9) : 0);
      glass.position.set(f.lidX, y, f.lidZ);
      glass.rotation.set(0, this.age * (f.lid === 'up' ? 1.5 : 0), roll);
      glass.scale.setScalar((k * RIM) / 1.4);
      AT.copy(glass.position);
      model.updateWorldMatrix(true, false);
      model.worldToLocal(AT);
      foot.position.copy(AT);
      foot.quaternion.copy(model.getWorldQuaternion(foot.quaternion).invert().multiply(glass.quaternion));
      foot.scale.setScalar(k / size);
      const near = f.lid === 'up' ? clamp(1 - f.lidH) : 1;
      effects.shade(f.lidX, f.lidZ, 1.75 * (1.25 - 0.25 * near));
      if (f.lid === 'up') effects.shade(f.lidX, f.lidZ, 1.7);
    }
    const { fog, cracks } = glass.material.uniforms;
    this.fog = damp(this.fog, f.jar ? 1 : 0, f.jar ? 1.6 : 4, dt);
    fog.value = this.fog;
    cracks.value = f.cracks > 2 ? 2 : f.cracks;
  }
  /** Snow: inside it, when it has been shaken, and then on everybody. */
  weather(f, effects, dt, bare, shaken) {
    this.storm = damp(this.storm, shaken > 0.05 || f.snow > 0 ? 1.2 : 0.12, 2, dt);
    const { glass } = this;
    for (let i = 0; i < 26; i++) {
      const own = i * 2.399,
        t = this.age * (0.35 + 1.6 * this.storm) + i,
        r = 1.05 * Math.sqrt(((i * 7) % 26) / 26),
        fall = (((i * 0.618 - this.age * (0.12 + 0.5 * this.storm)) % 1) + 1) % 1;
      AT.set(Math.cos(own + t * this.storm) * r, 0.25 + 1.45 * fall, Math.sin(own + t * this.storm) * r);
      if (AT.length() > 1.75) continue;
      AT.applyQuaternion(glass.quaternion).multiplyScalar(glass.scale.x).add(glass.position);
      effects.air.put(GLEAM, AT.x, AT.y, AT.z, 0, 0, 0, FLAKE, 0.5, 0.055, 1);
    }
    if (f.snow > 0)
      for (let i = 0; i < 70; i++) {
        const k = i / 70,
          high = 7 * ((((k * 17.3 - this.age * (0.3 + 0.12 * (i % 3))) % 1) + 1) % 1),
          x = -14 + 28 * ((k * 7.31) % 1) + Math.sin(this.age * 0.9 + i) * 1.2,
          z = -9 + 18 * ((k * 3.77) % 1) + Math.cos(this.age * 0.7 + i * 2) * 0.8;
        effects.air.put(GLEAM, x, high, z, 0, 0, 0, FLAKE, 0.45 * clamp(f.snow), 0.07 + 0.03 * (i % 3), 1);
      }
  }
}

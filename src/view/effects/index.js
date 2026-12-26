/** Small physical consequences: what the fight leaves in the air and on the boards. What it throws is in particles.js; what each event makes of that, in event-effects.js. */
import * as THREE from 'three';
import { lerp } from '../../shared/math.js';
import { AimGuide } from './aim-guide.js';
import { DustFigures } from './dust-figures.js';
import { Particles } from './particles.js';
import { EVENT_EFFECTS } from './event-effects.js';
import { boltShape, gearShape, poseProjectiles } from './projectiles.js';
import { CHARM_SHAPES, poseCharms } from './charms.js';
import { GLEAM, MOTE, SHADE, Sprites, spriteMaterial } from './sprites.js';
import { Chunks, chunkMaterial } from './chunks.js';
import { Shocks } from './shock.js';
import { ODDMENTS } from '../instruments/index.js';

const MOTES = 230,
  GLINT = new THREE.Color(1, 0.86, 0.66),
  BLACK = new THREE.Color(0, 0, 0);

export class Effects extends Particles {
  constructor(scene, rand, wood) {
    const clock = { value: 0 }, // seconds of fighting; it slows when the fight does
      u = {
        now: clock,
        px: { value: 720 },
        detail: { value: 1 },
        bright: { value: 1 },
        lamp: { value: new THREE.Vector3() },
      },
      look = spriteMaterial(u),
      solid = chunkMaterial(clock);
    super(
      new Sprites(scene, look, 7, { kept: MOTES, each: 72, thrown: 1400 }),
      new Chunks(scene, new THREE.BoxGeometry(1, 1, 1), solid, { thrown: 300 }),
      clock,
      rand,
    );
    this.u = u;
    this.flashes = 1;
    this.floor = new Sprites(scene, look, 2, { each: 80 });
    this.lead = new Chunks(scene, new THREE.IcosahedronGeometry(1, 3), solid, { each: 64 });
    this.gears = new Chunks(scene, gearShape(), solid, { each: 48 });
    this.bolts = new Chunks(scene, boltShape(), solid, { each: 48 });
    // A broken brass hoop travels with the reel until it takes a hit.
    const hoop = new THREE.TorusGeometry(1.13, 0.065, 6, 20, Math.PI * 0.55).rotateX(-Math.PI / 2);
    this.guard = new Chunks(scene, hoop, solid, { each: 3 });
    this.charms = {};
    for (const [kind, shape] of CHARM_SHAPES) this.charms[kind] = new Chunks(scene, shape(), solid, { each: 2 });
    this.shocks = new Shocks(scene);
    this.oddments = {}; // whatever else can be thrown, by its name
    for (const [name, { shape }] of Object.entries(ODDMENTS))
      this.oddments[name] = new Chunks(scene, shape(), solid, { each: 16 });
    this.families = [
      this.floor,
      this.air,
      this.lead,
      this.chips,
      this.gears,
      this.bolts,
      this.guard,
      this.shocks,
      ...Object.values(this.charms),
    ];
    this.families.push(...Object.values(this.oddments));
    this.figures = new DustFigures(scene, rand, wood);
    this.chalk = new AimGuide();
    this.motes();
  }
  configure({ flashes, detail }) {
    this.flashes = flashes ?? this.flashes;
    this.detail = detail ?? this.detail;
    this.u.detail.value = 0.25 + 0.75 * this.detail;
    this.u.bright.value = lerp(0.35, 1, this.flashes);
  }
  /** How tall the picture is, in pixels: small things are sized by it. */
  setHeight(h) {
    this.air.mesh.material.uniforms.px.value = h;
  }
  clear() {
    this.clock.value = this.wait = 0;
    this.owed.clear();
    for (const f of this.families) f.clear();
    this.figures.clear();
    this.chalk.clear();
  }
  /** Dust hanging in the lamp's beam: laid out once, drifting for ever. */
  motes() {
    const r = this.rand,
      s = this.air.pool.stride;
    for (let i = 0; i < MOTES; i++) {
      const x = lerp(-14, 13, r()),
        y = lerp(0.3, 13, r()),
        z = lerp(-9, 13, r());
      this.air.write(i * s, MOTE, x, y, z, 0, 0, 0, BLACK, 0, r(), r(), 0, i / MOTES);
    }
  }

  /** The dark right under something. */
  shade(x, z, r) {
    this.floor.put(SHADE, x, 0.01, z, 0, 0, 0, BLACK, 0, r, 0.62);
  }
  /** Something small and polished catching the lamp, for this picture. */
  gleam(p, r, k) {
    this.air.put(GLEAM, p.x, p.y, p.z, 0, 0, 0, GLINT, 2.2 * k, r, 1);
    this.air.put(GLEAM, p.x, p.y, p.z, 0, 0, 0, GLINT, 0.1 * k, r * 4, 1);
  }

  on(e, W) {
    EVENT_EFFECTS[e.type]?.(this, e, W);
    this.wait = 0;
  }
  /** Something loose landed hard. */
  knock(p, speed) {
    if (speed > 5) this.smoke(p.x, p.z, 1, 0.8, 0.08, 0.28, 0.06);
  }
  begin() {
    for (const f of this.families) f.begin();
  }
  pose(W, dt, camera, lamp) {
    this.u.lamp.value.copy(lamp);
    this.clock.value += dt;
    this.chalk.pose(W, dt, this.floor);
    poseProjectiles(W, this);
    if (W.charms) poseCharms(W, this);
    this.figures.mark(this.chalk.trap.pocket, this.chalk.offer);
    this.figures.pose(W, dt, this.air, this.clock.value, this.detail);
    this.tired(W, dt);
    for (const f of this.families) f.flush(this.clock.value);
  }
}

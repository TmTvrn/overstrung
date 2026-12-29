/** The camera: what it frames, how it is knocked about, and why it never looks past the edge of the photograph. */
import * as THREE from 'three';
import { CAMERA } from '../shared/arena.js';
import { clamp, lerp, smooth } from '../shared/math.js';
import { Glide, Spring } from '../shared/motion.js';

/** Toward the camera, on the floor: which way to shove it for a weight coming down. */
export const DOWN = Math.PI / 2;
const RAD = Math.PI / 360, // half an angle, in degrees, to radians
  WIDE = 15.3, // half the floor the camera sees at rest, across and down: turns shares of the picture into distance
  DEEP = 9.6,
  OVER = 1.112, // the photograph was taken this much wider than the picture
  FOLLOW = 0.42, // how much of your wandering the camera follows
  LEAD = 0.8, // how far it looks ahead of you, toward where you aim
  SPENT = 1.5, // trauma worn off a second
  HEADROOM = 1.09, // above its top edge the photograph folds back on itself in the dark; this much of that may show
  CLOSER = 0.2, // how much further in, for whoever has the light
  RIM = 0.985;
const FACES = [2.5, 0, -2.5]; // the set isn't flat, so ask at the floor, and above and below it

const hold = (v, most) => most * Math.tanh(v / most);
/** Smooth, never repeating, and the same every time you ask. */
const wander = (t, a) =>
  Math.sin(t * 31 + a) * 0.5 + Math.sin(t * 47.3 + a * 2.7) * 0.32 + Math.sin(t * 73.1 + a * 5.1) * 0.18;

const spot = new THREE.Vector4(),
  ray = new THREE.Vector3(),
  across = new THREE.Vector3(),
  up = new THREE.Vector3(),
  ahead = new THREE.Vector3(),
  turn = new THREE.Quaternion(),
  tilt = new THREE.Euler();

export class Camera {
  /** `plate`: the matrix that lays the photograph on the world. */
  constructor(plate) {
    this.plate = plate;
    this.lens = new THREE.PerspectiveCamera(CAMERA.fov, CAMERA.aspect, 4, 160);
    this.home = new THREE.PerspectiveCamera();
    this.home.position.set(...CAMERA.at);
    this.home.lookAt(...CAMERA.to);
    this.want = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), half: 0 };
    this.x = new Glide(0.75);
    this.z = new Glide(0.75);
    this.zoom = new Glide(0.85, 1.03);
    this.leadX = new Glide(0.6);
    this.leadZ = new Glide(0.6);
    this.back = new Spring(70, 11);
    this.kickX = new Spring(230, 15);
    this.kickZ = new Spring(230, 15);
    this.breath = new Spring(40, 6);
    this.near = new Spring(150, 20); // leaning in over a trap that has just shut
    this.springs = [this.back, this.kickX, this.kickZ, this.breath, this.near];
    this.shake = 1;
    this.roll = 0; // radians: the floor is going over, and the picture with it (places/)
    this.reset();
  }
  reset() {
    this.clock = this.trauma = 0;
    for (const g of [this.x, this.z, this.leadX, this.leadZ]) g.set(0);
    this.zoom.set(1.03);
    this.leanX = this.leanZ = this.leanT = this.near.to = 0;
    for (const s of this.springs) s.x = s.v = 0;
  }
  /** Knocked one way. */
  shove(dir, v) {
    this.kickX.v += Math.cos(dir) * v * this.shake;
    this.kickZ.v += Math.sin(dir) * v * this.shake;
  }
  /** Rattled every way. 0 to 1, and it adds up; what you feel is its square, so small knocks stay small. */
  rattle(k) {
    this.trauma = Math.min(1, this.trauma + k);
  }

  /** In over (x, z), by `k` 0..1, for as long as a breath is held; and back with the breath. */
  lean(x, z, k, seconds) {
    this.leanX = x;
    this.leanZ = z;
    this.leanT = seconds;
    this.near.to = k * this.shake;
    this.near.v += k * 5 * this.shake;
  }

  /** `star`: { x, z, dark }, somebody being shown off. The camera leans in to them as far as the house is dark. */
  pose(W, dt, star = null) {
    this.clock += dt;
    this.trauma = Math.max(0, this.trauma - SPENT * dt);
    const pull = this.frame(W, dt, star);
    this.stand(pull, dt);
    this.stay();
  }

  /** Decide what matters: you, your string, whoever is closest. Returns how far your string is drawn. */
  frame(W, dt, star) {
    const p = W.player;
    let x = p.x,
      z = p.z,
      n = 1,
      pull = 0,
      boss = null;
    for (let i = 0; i < W.strings.length; i++) {
      const s = W.strings[i];
      if (s.id !== p.string || s.mode !== 'hold') continue;
      pull = s.pull;
      x += (s.a[0] + s.b[0]) * 0.3;
      z += (s.a[1] + s.b[1]) * 0.3;
      n += 0.6;
    }
    const steady = W.mode === 'title' && !W.bows; // there is lettering to be read
    for (let i = 0; i < W.enemies.length && !steady; i++) {
      const f = W.enemies[i],
        dx = f.x - p.x,
        dz = f.z - p.z;
      if (f.kind === 'metronome') boss = f;
      const k = f === boss ? 0.8 : 1.6 / (2 + Math.sqrt(dx * dx + dz * dz));
      x += f.x * k;
      z += f.z * k;
      n += k;
    }
    const play = W.mode === 'play',
      lead = play ? LEAD * (1 + pull) : 0;
    const zoom =
      W.mode === 'title' && !boss
        ? 1.15
        : boss
          ? 0.95 + smooth(pull) * 0.04
          : 1.045 + smooth(pull) * 0.085 + (play ? 0 : 0.06);
    const lean = star && !boss && !W.bows ? star.dark * (star.on ?? 1) : 0;
    this.zoom.step(zoom + CLOSER * lean, dt);
    const room = Math.max(0, OVER - 0.007 - 1 / this.zoom.x),
      ax = this.leadX.step(Math.cos(p.aim) * lead, dt),
      az = this.leadZ.step(Math.sin(p.aim) * lead, dt);
    this.x.step(clamp(lerp((x / n) * FOLLOW + ax, star ? star.x * 0.8 : 0, lean), -WIDE * room, WIDE * room), dt);
    // The metronome is taller than the picture: with it here, look as high as the photograph goes.
    this.z.step(
      boss
        ? -DEEP * (OVER * HEADROOM * RIM - 1 / this.zoom.x)
        : clamp(lerp((z / n) * FOLLOW + az, star ? star.z * 0.8 - 0.8 : 0, lean), -DEEP * room, DEEP * room),
      dt,
    );
    return pull;
  }

  /** Put the camera there, with everything that is shaking it. */
  stand(pull, dt) {
    this.back.to = pull * 0.35;
    if (this.leanT > 0 && (this.leanT -= dt) <= 0) this.near.to = 0;
    for (let i = 0; i < this.springs.length; i++) this.springs[i].step(dt);
    const { lens, clock: t, zoom } = this,
      back = this.back.x,
      kx = hold(this.kickX.x, 0.45),
      kz = hold(this.kickZ.x, 0.4),
      breath = this.breath.x,
      near = this.near.x,
      rattle = this.trauma * this.trauma * this.shake,
      wide = Math.min(1, lens.aspect / CAMERA.aspect);
    // A picture that is turned has to be nearer, or its corners are off the photograph.
    this.want.half =
      Math.tan(CAMERA.fov * RAD) / (zoom.x + breath * 0.012 + near * 0.13 + Math.abs(this.roll) * 1.6) / wide;
    const x =
        this.x.x +
        (this.leanX - this.x.x) * near * 0.16 +
        kx +
        Math.sin(t * 0.31) * 0.05 +
        rattle * 0.16 * wander(t, 1),
      z = this.z.x + (this.leanZ - this.z.x) * near * 0.14 + kz + rattle * 0.12 * wander(t, 2);
    lens.position.set(
      CAMERA.at[0] + x + Math.sin(t * 0.21) * 0.12,
      CAMERA.at[1] + back * 0.5 + breath * 0.2,
      CAMERA.at[2] + z + back * 0.4,
    );
    lens.up.set(kx * 0.008, 1, 0);
    lens.lookAt(CAMERA.to[0] + x, CAMERA.to[1], CAMERA.to[2] + z);
    if (this.roll) lens.quaternion.multiply(turn.setFromEuler(tilt.set(0, 0, this.roll)));
    if (rattle > 0)
      lens.quaternion.multiply(
        turn.setFromEuler(
          tilt.set(rattle * 0.004 * wander(t, 3), rattle * 0.004 * wander(t, 4), rattle * 0.014 * wander(t, 5)),
        ),
      );
    this.want.position.copy(lens.position);
    this.want.quaternion.copy(lens.quaternion);
  }

  /** However hard it is thrown about, never past the edge of the photograph: ease back toward where that was taken until all four corners are on it. */
  stay() {
    this.toward(1);
    if (this.safe()) return;
    let lo = 0,
      hi = 1;
    for (let i = 0; i < 9; i++) {
      const k = (lo + hi) / 2;
      this.toward(k);
      if (this.safe()) lo = k;
      else hi = k;
    }
    this.toward(lo);
  }
  toward(k) {
    const { lens, home, want } = this;
    lens.position.lerpVectors(home.position, want.position, k);
    lens.quaternion.slerpQuaternions(home.quaternion, want.quaternion, k);
    this.half = lerp(Math.tan(CAMERA.fov * RAD), want.half, k);
    lens.fov = Math.atan(this.half) / RAD;
    lens.updateProjectionMatrix();
    lens.updateMatrixWorld();
  }
  safe() {
    const { lens, half, plate } = this,
      { position: at } = lens;
    lens.matrixWorld.extractBasis(across, up, ahead);
    for (let corner = 0; corner < 4; corner++) {
      const x = corner & 1 ? 1 : -1,
        y = corner & 2 ? 1 : -1;
      ray
        .copy(across)
        .multiplyScalar(x * half * lens.aspect)
        .addScaledVector(up, y * half)
        .sub(ahead);
      for (let i = 0; i < FACES.length; i++) {
        const far = (FACES[i] - at.y) / ray.y;
        spot.set(at.x + ray.x * far, FACES[i], at.z + ray.z * far, 1).applyMatrix4(plate);
        const edge = RIM * spot.w;
        if (Math.abs(spot.x) > edge || spot.y < -edge || spot.y > edge * HEADROOM) return false;
      }
    }
    return true;
  }
}

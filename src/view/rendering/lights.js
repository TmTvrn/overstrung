/** The work lamp, the cold window, and the brief fires of a blow landing. */
import * as THREE from 'three';
import './shading.js';
import { ARENA } from '../../shared/arena.js';
import { clamp } from '../../shared/math.js';
import { decode } from './backdrop.js';

export const MAX_FLASHES = 4; // flashes at once
const LIVELIER = 1.3, // the living get a touch more lamp than the photograph did, so they stand out from the furniture
  WINDOW = 0.35,
  ROOM = 1.05,
  SOFT = 0.046, // the edge of a shadow, in floor units
  SOFTEST = 2.6, // but never fewer texels than this, or the edge shows its steps
  TALL = 7.6, // the metronome's top
  DEEPEST = 0.6; // iron below the boards

export class Lights {
  constructor(scene) {
    this.scene = scene;
    scene.environmentIntensity = ROOM;
    const lamp = (this.lamp = new THREE.SpotLight('#fff', 0, 0, 0.5, 1, 2));
    lamp.castShadow = true;
    lamp.shadow.bias = -0.0006;
    lamp.shadow.normalBias = 0.03;
    this.window = new THREE.DirectionalLight('#fff', 0);
    this.sky = new THREE.Vector3(); // toward the window
    this.points = Array.from({ length: MAX_FLASHES }, () => new THREE.PointLight('#fff', 0, 0, 2));
    this.fires = this.points.map(() => ({ power: 0, life: 1, age: 1 }));
    // The same fires, as the photograph's own shader reads them: place and strength, colour.
    this.at = this.points.map(() => new THREE.Vector4(0, 1, 0, 0));
    this.tint = this.points.map(p => p.color);
    this.level = 0; // all of them together
    this.next = 0;
    this.strength = 1;
    this.full = [0, 0]; // the lamp and the window with the house lights up
    this.maker = null;
    this.around = null;
    scene.add(lamp, lamp.target, this.window, this.window.target, ...this.points);
  }

  /** Stand the lamp and the window where they stood for the photograph. */
  place({ key, cold }) {
    const { lamp, window } = this;
    lamp.color.setRGB(...key.color);
    lamp.intensity = (key.watts / (4 * Math.PI)) * LIVELIER;
    lamp.angle = THREE.MathUtils.degToRad(key.cone);
    lamp.penumbra = key.blend;
    lamp.position.set(...key.at);
    lamp.target.position.set(...key.to);
    window.color.setRGB(...cold.color);
    window.intensity = (cold.watts / Math.PI / 960) * WINDOW;
    window.position.set(...cold.at);
    window.target.position.set(...cold.to);
    this.sky.copy(window.position).sub(window.target.position).normalize();
    this.full = [lamp.intensity, window.intensity];
    this.fit();
    if (this.wanted) this.configure(...this.wanted, true);
  }

  /** The lamp never moves, so its shadow camera is worked out once: turned and cropped to hold the fighting floor and nothing else.
      The same map then has twice the detail, or half of it will do. */
  fit() {
    const { camera } = this.lamp.shadow,
      points = [];
    for (const [x, z] of ARENA) for (const y of [-DEEPEST, 1.4]) points.push(new THREE.Vector3(x * 1.07, y, z * 1.09));
    for (const x of [-2.6, 2.6]) for (const z of [-7.2, -2]) points.push(new THREE.Vector3(x, TALL, z));
    const middle = points.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(points.length),
      p = new THREE.Vector3();
    camera.position.copy(this.lamp.position);
    let best = null;
    for (let turn = 0; turn < 180; turn += 2) {
      camera.up.set(Math.cos(THREE.MathUtils.degToRad(turn)), 0, Math.sin(THREE.MathUtils.degToRad(turn)));
      camera.lookAt(middle);
      camera.updateMatrixWorld();
      const box = { l: 9, r: -9, b: 9, t: -9, near: 1e9, far: 0 };
      for (const q of points) {
        p.copy(q).applyMatrix4(camera.matrixWorldInverse);
        box.l = Math.min(box.l, p.x / -p.z);
        box.r = Math.max(box.r, p.x / -p.z);
        box.b = Math.min(box.b, p.y / -p.z);
        box.t = Math.max(box.t, p.y / -p.z);
        box.near = Math.min(box.near, -p.z);
        box.far = Math.max(box.far, -p.z);
      }
      const area = (box.r - box.l) * (box.t - box.b);
      if (box.r - box.l >= box.t - box.b && (!best || area < best.area))
        best = { ...box, area, up: camera.up.clone(), reach: camera.position.distanceTo(middle) };
    }
    camera.up.copy(best.up);
    camera.lookAt(middle);
    camera.updateMatrixWorld();
    const near = best.near * 0.92,
      far = best.far * 1.02;
    camera.near = near;
    camera.far = far;
    camera.projectionMatrix.makePerspective(best.l * near, best.r * near, best.t * near, best.b * near, near, far);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    this.across = (best.r - best.l) * best.reach;
    this.shape = (best.t - best.b) / (best.r - best.l);
  }

  configure(level, settings, moved = false) {
    this.wanted = [level, settings];
    const { shadow, contact } = level,
      { flashes } = settings;
    this.strength = flashes;
    const s = this.lamp.shadow,
      down = Math.ceil((shadow * this.shape) / 4) * 4,
      soft = Math.max(SOFTEST, (SOFT * shadow) / this.across);
    s.radius = contact ? -soft : soft; // shading.js reads a negative radius as "sharpen where things touch"
    if (s.map?.width === shadow && s.map.height === down) {
      if (moved) s._updateMatrix(s.camera, s.matrix, s._frustum);
      return;
    }
    s.map?.depthTexture.dispose();
    s.map?.dispose();
    s.mapSize.set(shadow, down);
    // Depth is all that's read, so the colour beside it is as thin as it goes.
    s.map = new THREE.WebGLRenderTarget(shadow, down, {
      format: THREE.RedFormat,
      depthTexture: this.depths(shadow, down),
    });
    s.updateMatrices = () => {}; // `fit` already did
    s._updateMatrix(s.camera, s.matrix, s._frustum);
  }
  depths(w, h) {
    const t = new THREE.DepthTexture(w, h, THREE.UnsignedShortType);
    t.compareFunction = THREE.LessEqualCompare;
    t.minFilter = t.magFilter = THREE.LinearFilter;
    return t;
  }

  /** The room as the metal sees it. */
  room(renderer, texture, info) {
    const wide = decode(renderer, texture, info, 1024, 512),
      maker = (this.maker ||= new THREE.PMREMGenerator(renderer));
    wide.texture.mapping = THREE.EquirectangularReflectionMapping;
    this.around?.dispose(); // the target: letting go of its texture alone frees nothing
    this.around = maker.fromEquirectangular(wide.texture);
    this.scene.environment = this.around.texture;
    wide.dispose();
    texture.dispose(); // from the graphics card; the picture itself is kept, in case the card is lost
  }

  /** The graphics chip lost it all: there is nothing left to dispose of. */
  forget() {
    this.scene.environment = this.around = this.maker = null;
  }
  /** The house lights, 0 to 1. */
  dim(k) {
    this.lamp.intensity = this.full[0] * k;
    this.window.intensity = this.full[1] * k;
    this.scene.environmentIntensity = ROOM * k;
  }
  /** A brief fire. The oldest gives way if there are too many. */
  flash(x, y, z, power, life, color) {
    const i = this.next;
    this.next = (i + 1) % MAX_FLASHES;
    const f = this.fires[i];
    f.power = power * this.strength;
    f.life = life;
    f.age = 0;
    this.points[i].position.set(x, y, z);
    this.points[i].color.copy(color);
    this.at[i].set(x, y, z, 0);
  }
  pose(dt) {
    this.level = 0;
    for (let i = 0; i < MAX_FLASHES; i++) {
      const f = this.fires[i],
        left = 1 - clamp((f.age += dt) / f.life),
        k = f.power * left * left;
      this.points[i].intensity = k * 9;
      this.at[i].w = k;
      this.level += k;
    }
  }
  reset() {
    this.next = 0;
    for (const f of this.fires) f.age = f.life;
    this.pose(0);
  }
}

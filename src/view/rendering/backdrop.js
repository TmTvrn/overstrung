/** The set is a photograph worn by its own geometry. It takes live shadows, flashes light its bare paint, its gilding glints as you
    move, and the lacquer gives back whatever is standing on it. */
import * as THREE from 'three';
import './shading.js';
import { PLACE } from '../places/floor.js';
import { CAMERA } from '../../shared/arena.js';
import { damp } from '../../shared/math.js';
import { FRAGMENT, VERTEX } from './backdrop-shader.js';
import { develop } from './develop.js';

const CLUMP = 40; // triangles
/** Sorts a mesh's triangles, a clump at a time, nearest to `eye` first, so what is hidden is thrown away before it is shaded. The camera never
    goes far enough to spoil it. Clumps, because neighbours share corners the chip has already worked out. */
function nearestFirst(geometry, eye) {
  const { index, attributes } = geometry,
    at = attributes.position.array,
    from = index.array,
    size = CLUMP * 3,
    n = Math.ceil(from.length / size),
    order = Array.from({ length: n }, (_, c) => {
      let near = Infinity;
      for (let i = c * size; i < Math.min(from.length, (c + 1) * size); i++) {
        const v = from[i] * 3;
        near = Math.min(near, (at[v] - eye[0]) ** 2 + (at[v + 1] - eye[1]) ** 2 + (at[v + 2] - eye[2]) ** 2);
      }
      return { c, near };
    }).sort((a, b) => a.near - b.near),
    to = new from.constructor(from.length);
  let k = 0;
  for (const { c } of order) {
    const part = from.subarray(c * size, (c + 1) * size);
    to.set(part, k);
    k += part.length;
  }
  geometry.setIndex(new THREE.BufferAttribute(to, 1));
  return geometry;
}

export class Backdrop {
  /** `mirror`: the texture that holds what the lacquer reflects. `ground`: which of the floor is won. `house`: how the room likes it. */
  constructor(scene, lights, mirror, ground, house) {
    this.lights = lights;
    this.set = new THREE.Group();
    scene.add(this.set);
    /** Lays the photograph on the world. */
    this.view = new THREE.Matrix4();
    this.uniforms = {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
      ...PLACE,
      photo: { value: null },
      paint: { value: null },
      mirror: { value: mirror },
      view: { value: this.view },
      pool: { value: new THREE.Vector4(0, 0, 0, 1) },
      wide: { value: 4 }, // units, from the middle of that pool to its edge
      star: { value: new THREE.Vector4() }, // x, z, how much of a pool there is, how dark it is round it
      at: { value: lights.at },
      tint: { value: lights.tint },
      lamp: { value: lights.lamp.position },
      home: { value: new THREE.Vector3(...CAMERA.at) },
      pixel: { value: new THREE.Vector2(1, 1) },
      gloss: { value: 0 },
      shade: { value: new THREE.Vector3() },
      metal: { value: new THREE.Vector3() },
      won: { value: ground.texture },
      span: { value: ground.half },
      contest: { value: 0 },
      applause: { value: house.applause },
      hop: { value: 1 }, // for anyone who would rather things kept still
      cheer: { value: 1 }, // how much more what shines here can take
      clock: { value: 0 },
      lit: { value: 1 }, // the house lights, down between two places
      hush: { value: 0 }, // the room holding its breath while a trap goes off
      blaze: { value: 0 }, // how much is burning; mostly nothing
    };
    const wear = boards =>
      new THREE.ShaderMaterial({
        lights: true,
        uniforms: { ...this.uniforms, boards: { value: boards } },
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT(lights.at.length),
      });
    this.iron = wear(0);
    this.wood = wear(1);
    this.negative = null;
    this.built = new Map();
    this.under = null;
  }
  /** `geometry`: the set's scene, whose floor is named so. `camera` and `fov`: where the photograph was taken. A place once put up is
      only hidden when another takes over. */
  setGeometry(geometry, { camera, photoFov }) {
    for (const o of this.set.children) o.visible = o === this.under;
    if (this.built.has(geometry)) {
      for (const o of this.built.get(geometry)) o.visible = true;
      return;
    }
    const first = this.set.children.length;
    const e = new THREE.PerspectiveCamera(photoFov, camera.aspect, 1, 200);
    e.position.set(...camera.at);
    e.lookAt(...camera.to);
    e.updateMatrixWorld();
    this.view.multiplyMatrices(e.projectionMatrix, e.matrixWorldInverse);
    geometry.updateMatrixWorld(true);
    geometry.traverse(o => {
      if (!o.isMesh) return;
      const floor = o.name.startsWith('floor');
      this.put(nearestFirst(o.geometry.applyMatrix4(o.matrixWorld), camera.at), floor ? this.wood : this.iron);
    });
    this.built.set(geometry, this.set.children.slice(first));
    // Whatever the geometry leaves open shows the photograph all the same.
    this.under ||= this.put(new THREE.PlaneGeometry(90, 70).rotateX(-Math.PI / 2).translate(0, -4, 0), this.iron);
  }
  /** One that won't be wanted again for a while. */
  takeDown(geometry) {
    for (const o of this.built.get(geometry) || []) {
      this.set.remove(o);
      o.geometry.dispose();
    }
    this.built.delete(geometry);
  }
  put(geometry, material) {
    const m = new THREE.Mesh(geometry, material);
    m.receiveShadow = true;
    m.frustumCulled = false;
    m.renderOrder = 10; // after everything solid, so nothing hidden behind that is ever shaded
    this.set.add(m);
    return m;
  }
  /** Expose the photograph. Again after a lost context: what was drawn into a texture is gone, the pictures aren't. */
  setPhotos(renderer, { photo, paint, info }) {
    this.negative?.dispose();
    const { width, height } = photo.image;
    this.negative = develop(renderer, photo, info.photo, width, height, true);
    photo.dispose();
    this.uniforms.photo.value = this.negative.texture;
    this.uniforms.paint.value = paint;
  }
  /** The graphics chip lost it: there is nothing left to dispose of. */
  forget() {
    this.negative = null;
  }
  setSize(w, h) {
    this.uniforms.pixel.value.set(1 / w, 1 / h);
  }
  /** A pool of light follows you about. `blaze`: how brightly the flashes are burning. */
  pose(you, blaze, dt) {
    const pool = this.uniforms.pool.value;
    pool.x = damp(pool.x, you.x, 5, dt);
    pool.y = damp(pool.y, you.z, 5, dt);
    this.uniforms.blaze.value = blaze;
  }
  reset() {
    this.uniforms.pool.value.set(0, 0, 0, 1);
  }
}

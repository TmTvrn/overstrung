/** Characters as they are drawn: named rigid parts, all in one mesh with a bone to each, so a thimble is one draw call
    and not eight, and a wrecked metronome one and not forty. */
import * as THREE from 'three';
import { SHADOW_MATERIAL, characterMaterial } from './materials.js';

const E = new THREE.Euler(0, 0, 0, 'YXZ'),
  Q = new THREE.Quaternion(),
  M = new THREE.Matrix4(),
  V = new THREE.Vector3(),
  STILL = new THREE.Matrix4(),
  EVERYWHERE = new THREE.Sphere(new THREE.Vector3(), 1e4);

/** One named part, which remembers how it was modelled. */
class Joint extends THREE.Object3D {
  constructor({ name, p, q }) {
    super();
    this.name = name;
    this.home = p;
    this.square = q;
    this.reset();
  }
  /** Turn and shift it from how it was modelled: radians about its own x, y, z, then units. */
  set(rx = 0, ry = 0, rz = 0, x = 0, y = 0, z = 0) {
    this.quaternion.copy(this.square).multiply(Q.setFromEuler(E.set(rx, ry, rz)));
    this.position.set(this.home.x + x, this.home.y + y, this.home.z + z);
  }
  reset() {
    this.scale.set(1, 1, 1);
    this.set();
  }
}

/** Joins copies of modelled parts into one geometry. `parts`: [{ mesh, bone, iris?, coat? }]; iris(x, y, z, part) gives [x, y] on an eye, or null;
    coat(x, part) says whether it is brass that may be done over. */
export function join(parts) {
  let n = 0,
    k = 0;
  for (const { mesh } of parts) {
    n += mesh.geometry.attributes.position.count;
    k += mesh.geometry.index.count;
  }
  const at = new Float32Array(n * 3),
    normal = new Float32Array(n * 3),
    uv = new Float32Array(n * 2),
    bone = new Int16Array(n * 4),
    index = new (n > 65535 ? Uint32Array : Uint16Array)(k);
  let v = 0,
    t = 0;
  for (const { mesh, bone: b, iris, coat } of parts) {
    const { position: p, normal: m, uv: u } = mesh.geometry.attributes,
      from = mesh.geometry.index;
    for (let i = 0; i < from.count; i++) index[t++] = v + from.getX(i);
    for (let i = 0; i < p.count; i++, v++) {
      const x = (at[v * 3] = p.getX(i)),
        y = (at[v * 3 + 1] = p.getY(i)),
        z = (at[v * 3 + 2] = p.getZ(i));
      normal[v * 3] = m.getX(i);
      normal[v * 3 + 1] = m.getY(i);
      normal[v * 3 + 2] = m.getZ(i);
      uv[v * 2] = u.getX(i);
      uv[v * 2 + 1] = u.getY(i);
      bone[v * 4] = b;
      const eye = iris && iris(x, y, z, mesh.name);
      if (eye) {
        bone[v * 4 + 1] = eye[0] * 1000;
        bone[v * 4 + 2] = eye[1] * 1000;
        bone[v * 4 + 3] = 1;
      } else if (coat?.(x, mesh.name)) bone[v * 4 + 3] = -1;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(at, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(bone, 4));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.boundingSphere = EVERYWHERE;
  return g;
}

function boxOf(mesh) {
  mesh.geometry.computeBoundingBox();
  const { min, max } = mesh.geometry.boundingBox;
  return { mid: min.clone().add(max).multiplyScalar(0.5), size: max.clone().sub(min) };
}

/** What every copy of a character shares: its geometry, its joints as modelled, and the box round each part. */
export class RigTemplate {
  constructor(scene, look = {}, iris = null, coat = null) {
    this.joints = [];
    this.look = look;
    const parts = [];
    const walk = (o, parent) => {
      let at = parent;
      if (o.name) {
        at = this.joints.length;
        this.joints.push({ name: o.name, parent, p: o.position, q: o.quaternion, box: o.isMesh ? boxOf(o) : null });
        if (o.isMesh) {
          this.material ||= o.material;
          parts.push({ mesh: o, bone: at, iris, coat });
        }
      }
      for (const c of o.children) walk(c, at);
    };
    for (const o of scene.children) walk(o, -1);
    this.geometry = join(parts);
  }
  /** A heap of loose things as one plan: `wants` is [name, how many, scale][]. */
  static heap(scene, wants) {
    const plan = Object.create(RigTemplate.prototype);
    plan.joints = [];
    plan.look = {};
    const parts = [];
    for (const [name, many, scale] of wants) {
      const mesh = scene.getObjectByName(name);
      if (!mesh) continue;
      plan.material ||= mesh.material;
      const box = boxOf(mesh);
      for (let i = 0; i < many; i++) {
        parts.push({ mesh, bone: plan.joints.length });
        plan.joints.push({ name, parent: -1, p: new THREE.Vector3(), q: new THREE.Quaternion(), box, scale });
      }
    }
    plan.geometry = join(parts);
    return plan;
  }
}

/** The bones as the shader reads them: where each part is, and in the spare slot how far it has dulled.
    Once a character is a wreck each part follows its own `piece`, wherever that has bounced to. */
class Frames extends THREE.Skeleton {
  constructor(joints) {
    super(
      joints,
      joints.map(() => STILL),
    );
    this.dull = new Float32Array(joints.length);
    this.pieces = null;
  }
  update() {
    for (let i = 0; i < this.bones.length; i++) {
      const p = this.pieces?.[i];
      if (!this.pieces) M.copy(this.bones[i].matrixWorld);
      else if (p && !p.gone) M.compose(p.object.position, p.object.quaternion, p.object.scale).multiply(p.fix);
      else M.makeScale(0, 0, 0);
      M.elements[3] = this.dull[i];
      M.toArray(this.boneMatrices, i * 16);
    }
    if (this.boneTexture) this.boneTexture.needsUpdate = true;
  }
}

/** One copy of a character, on its feet. `root` stands on the floor and turns; `model` leans, crouches and hops on it. */
export class Rig {
  constructor(plan) {
    this.plan = plan;
    this.root = new THREE.Object3D();
    this.model = new THREE.Object3D();
    this.root.add(this.model);
    this.part = {};
    this.joints = plan.joints.map(j => new Joint(j));
    plan.joints.forEach(({ name, parent }, i) => {
      this.part[name] = this.joints[i];
      (parent < 0 ? this.model : this.joints[parent]).add(this.joints[i]);
    });
    this.material = characterMaterial(plan.material, plan.look);
    this.dials = this.material.userData.dials;
    this.frames = new Frames(this.joints);
    this.mesh = new THREE.SkinnedMesh(plan.geometry, this.material);
    this.mesh.bindMode = THREE.DetachedBindMode;
    this.mesh.bind(this.frames, STILL);
    this.mesh.boundingSphere = EVERYWHERE;
    this.mesh.frustumCulled = this.mesh.matrixAutoUpdate = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.customDepthMaterial = SHADOW_MATERIAL;
    this.pieces = plan.joints.map(
      j => j.box && { object: new THREE.Object3D(), fix: new THREE.Matrix4(), gone: false },
    );
  }
  enter(scene) {
    scene.add(this.root, this.mesh);
  }
  leave(scene) {
    scene.remove(this.root, this.mesh);
  }
  /** Back in one piece, as modelled. */
  mend() {
    this.frames.pieces = null;
    this.frames.dull.fill(0);
    for (const j of this.joints) j.reset();
    for (const o of [this.root, this.model]) {
      o.position.set(0, 0, 0);
      o.quaternion.identity();
      o.scale.set(1, 1, 1);
    }
    this.dials.flash.value = 0;
  }
  /** Let go of every part where it is. From here the pieces lead and the joints are forgotten.
      Hands each to `drop(piece, size, name)`, the piece's own middle as its origin. */
  shatter(drop) {
    this.root.updateMatrixWorld(true);
    const scale = new THREE.Vector3(),
      size = new THREE.Vector3();
    this.pieces.forEach((piece, i) => {
      if (!piece) return;
      const { box, name, scale: own = 1 } = this.plan.joints[i],
        { position, quaternion } = piece.object;
      this.joints[i].matrixWorld.decompose(position, quaternion, scale);
      scale.multiplyScalar(own);
      V.copy(box.mid).multiply(scale);
      piece.fix.makeScale(scale.x, scale.y, scale.z).setPosition(-V.x, -V.y, -V.z);
      position.add(V.applyQuaternion(quaternion));
      piece.object.scale.set(1, 1, 1);
      piece.gone = false;
      drop(piece, size.copy(box.size).multiply(scale), name);
    });
    this.frames.pieces = this.pieces;
  }
}

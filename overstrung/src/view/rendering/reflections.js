/** What stands on the lacquer, seen from underneath: the solid things drawn again, small, and blurred as a hand-rubbed finish would. */
import * as THREE from 'three';
import { createTarget } from './postprocessing.js';

const SMALL = 4; // a quarter of the picture each way

export class Reflections {
  /** `blurChain`: the film's own blur, borrowed. */
  constructor(blurChain) {
    this.blurChain = blurChain;
    this.shot = createTarget({ depthBuffer: true });
    this.half = createTarget();
    this.image = createTarget();
    this.eye = new THREE.PerspectiveCamera();
    this.eye.matrixAutoUpdate = this.eye.matrixWorldAutoUpdate = false;
    this.hidden = [];
  }
  get texture() {
    return this.image.texture;
  }
  setSize(w, h) {
    const x = Math.ceil(w / SMALL),
      y = Math.ceil(h / SMALL);
    this.shot.setSize(x, y);
    this.half.setSize(Math.ceil(x / 2), Math.ceil(y / 2));
    this.image.setSize(x, y);
  }
  render(r, scene, camera, set, litter = []) {
    this.under(camera);
    this.hide(scene, set);
    for (let i = 0; i < litter.length; i++) this.skip(litter[i].mesh);
    r.setRenderTarget(this.shot);
    r.render(scene, this.eye);
    for (let i = 0; i < this.hidden.length; i++) this.hidden[i].visible = true;
    this.hidden.length = 0;
    this.blurChain.halve(r, this.shot, this.half);
    this.blurChain.double(r, this.half, this.image);
  }
  /** Turned upside down through the floor. Left and right come out swapped, which whoever reads the picture must undo. */
  under(camera) {
    const { eye } = this,
      e = eye.matrixWorld.copy(camera.matrixWorld).elements;
    // The floor flips every axis's height. Flipping the whole of `across` as well keeps the camera right-handed.
    e[0] = -e[0];
    e[2] = -e[2];
    e[5] = -e[5];
    e[9] = -e[9];
    e[13] = -e[13];
    eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
    eye.projectionMatrix.copy(camera.projectionMatrix);
    eye.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
  }
  /** Only what is solid enough to throw a shadow has a reflection worth drawing, and the litter on the floor is too small to. */
  hide(scene, set) {
    const all = scene.children;
    for (let i = 0; i < all.length; i++) {
      const o = all[i];
      if (o === set || ((o.isMesh || o.isPoints) && !o.castShadow)) this.skip(o);
    }
  }
  skip(o) {
    if (!o.visible) return;
    o.visible = false;
    this.hidden.push(o);
  }
}

/** Turns a picture stored in a curve into plain light, once, so no pixel ever has to again. */
import * as THREE from 'three';
import { PACKED, drawFullScreen, screenMaterial } from './postprocessing.js';

let developer = null; // kept, so that a change of scene compiles nothing
export function develop(renderer, texture, { top, gamma }, width, height, mipmaps = false) {
  const out = new THREE.WebGLRenderTarget(width, height, {
    ...PACKED,
    depthBuffer: false,
    generateMipmaps: mipmaps,
    minFilter: mipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter,
    wrapT: THREE.MirroredRepeatWrapping,
  });
  developer ||= screenMaterial(
    { from: { value: null }, curve: { value: new THREE.Vector2() } },
    'uniform sampler2D from; uniform vec2 curve; varying vec2 vUv; void main(){ gl_FragColor = vec4(pow(texture2D(from, vUv).rgb, vec3(curve.y))*curve.x, 1.); }',
  );
  developer.uniforms.from.value = texture;
  developer.uniforms.curve.value.set(top, gamma);
  drawFullScreen(renderer, developer, out);
  renderer.setRenderTarget(null);
  developer.uniforms.from.value = null;
  return out;
}

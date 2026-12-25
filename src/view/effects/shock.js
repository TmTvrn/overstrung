/** A ring of sound running out across the floor: a bright front and a few ripples after it, as far as the rim or the first wire each part of it meets. */
import * as THREE from 'three';
import { toRim } from '../../shared/arena.js';
import { soundRun } from '../../shared/shelter.js';
import { TAU } from '../../shared/math.js';

const ROUND = 180, // parts of the ring, each stopped somewhere of its own
  WAKE = 2.6, // units the ripples trail behind the front
  AT_ONCE = 2,
  LOW = 0.06; // units off the floor

const VERTEX = /* glsl */ `
  attribute vec3 part; attribute float stop; uniform vec4 ring; varying vec2 vR; varying float vStop;
  void main(){
    float r = max(0., ring.z - part.z*${WAKE.toFixed(2)}); vR = vec2(part.z, r); vStop = stop;
    gl_Position = projectionMatrix*viewMatrix*vec4(ring.x + part.x*r, ${LOW.toFixed(2)}, ring.y + part.y*r, 1.);
  }`;
const FRAGMENT = /* glsl */ `
  uniform vec4 ring; varying vec2 vR; varying float vStop;
  void main(){
    if (vR.y > vStop) discard;
    float back = vR.x, front = smoothstep(0., .035, back)*smoothstep(.16, .05, back), wake = pow(1. - back, 2.)*(.5 + .5*cos(back*19.));
    float k = (front*1.15 + wake*.34)*ring.w*smoothstep(0., 1.2, vR.y);
    if (k < .004) discard;
    gl_FragColor = vec4(mix(vec3(1., .5, .16), vec3(1., .88, .62), front)*k, 0.);
  }`;

export class Shocks {
  constructor(scene) {
    this.used = 0;
    this.rings = Array.from({ length: AT_ONCE }, () => {
      const geometry = new THREE.BufferGeometry(),
        part = new Float32Array((ROUND + 1) * 6),
        index = [];
      for (let i = 0; i <= ROUND; i++) {
        const a = (i / ROUND) * TAU;
        part.set([Math.cos(a), Math.sin(a), 0, Math.cos(a), Math.sin(a), 1], i * 6);
        if (i < ROUND) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      }
      const stop = new THREE.BufferAttribute(new Float32Array((ROUND + 1) * 2), 1).setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute('part', new THREE.BufferAttribute(part, 3));
      geometry.setAttribute('stop', stop);
      geometry.setIndex(index);
      const where = new THREE.Vector4(),
        mesh = new THREE.Mesh(
          geometry,
          new THREE.ShaderMaterial({
            name: 'shock',
            uniforms: { ring: { value: where } },
            vertexShader: VERTEX,
            fragmentShader: FRAGMENT,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.CustomBlending,
            blendSrc: THREE.OneFactor,
            blendDst: THREE.OneMinusSrcAlphaFactor,
          }),
        );
      mesh.frustumCulled = false;
      mesh.renderOrder = 2;
      scene.add(mesh);
      return { mesh, where, stop };
    });
  }
  begin() {
    this.used = 0;
  }
  /** One ring, `r` from (x, z), for this picture. */
  put(x, z, r, k, strings) {
    if (this.used === AT_ONCE) return;
    const { where, stop } = this.rings[this.used++];
    where.set(x, z, r, k);
    for (let i = 0; i <= ROUND; i++) {
      const a = (i / ROUND) * TAU,
        ux = Math.cos(a),
        uz = Math.sin(a);
      stop.array[i * 2] = stop.array[i * 2 + 1] = soundRun(strings, x, z, ux, uz, toRim(x, z, ux, uz));
    }
    stop.needsUpdate = true;
  }
  flush() {
    // An unused one stays in the scene at no strength, so that its shader is made before the curtain and never in play.
    for (let i = 0; i < AT_ONCE; i++) if (i >= this.used) this.rings[i].where.w = 0;
  }
  clear() {
    this.used = 0;
  }
}

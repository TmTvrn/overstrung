/** The sea, let in along one wall and run across the floor: a crest with foam on it, and thin water after that. Every strip of it stops at the first
    wire it meets, so the dry floor you see behind one is the dry floor there is. */
import * as THREE from 'three';
import { FLOOR, toRim } from '../../shared/arena.js';
import { soundRun } from '../../shared/shelter.js';
import { NOISE } from './glsl.js';

const LANES = 64, // strips across the way it runs
  ROWS = 8, // and along it, from the front back
  DEEP = 6; // units from the front to the last of the wet

const VERTEX = /* glsl */ `
  attribute vec2 part; attribute vec4 lane; uniform vec4 sea; varying vec3 vAt; varying float vBack, vHeld;
  void main(){
    // lane: across, where it starts, how far it may go, 1 if a wire is what stops it. sea: how far the front is in, its way, strength, time.
    float ragged = .22*sin(lane.x*2.3 + sea.w*3.) + .13*sin(lane.x*5.1 - sea.w*4.);
    float along = clamp(sea.x + ragged - part.y*${DEEP.toFixed(1)}, lane.y, max(lane.y, lane.z));
    vBack = sea.x + ragged - along; vHeld = lane.w*step(lane.z, sea.x + ragged);
    float crest = exp(-pow((vBack - .45)/.42, 2.))*sea.z;
    vAt = vec3(sea.y*along, .05 + crest*(.62 + .16*sin(lane.x*1.7 + sea.w*5.)), lane.x);
    gl_Position = projectionMatrix*viewMatrix*vec4(vAt, 1.);
  }`;
const FRAGMENT = /* glsl */ `
  uniform vec4 sea; varying vec3 vAt; varying float vBack, vHeld;
  ${NOISE}
  void main(){
    float fade = smoothstep(${DEEP.toFixed(1)}, 2., vBack)*sea.z;
    if (fade < .01) discard;
    vec2 p = vec2(vAt.x - sea.y*sea.w*3., vAt.z*1.4);
    float lace = smoothstep(.1, .0, abs(n2(p*2.1) - .5))*smoothstep(4.6, .6, vBack);
    float foam = clamp(smoothstep(.62, .05, vBack)*(.55 + .7*n2(p*5.)) + lace*.7 + vHeld*.35*n2(p*6.), 0., 1.);
    vec3 water = mix(vec3(.02, .2, .22), vec3(.08, .5, .48), smoothstep(2.4, .3, vBack));
    float a = fade*mix(.62, .96, foam);
    gl_FragColor = vec4(mix(water, vec3(.86, .97, .9), foam)*a, a);
  }`;

export class Tide {
  constructor(scene) {
    const geometry = new THREE.BufferGeometry(),
      part = new Float32Array((LANES + 1) * (ROWS + 1) * 2),
      index = [];
    for (let i = 0, k = 0; i <= LANES; i++)
      for (let j = 0; j <= ROWS; j++, k++) {
        part[k * 2 + 1] = (j / ROWS) ** 1.8; // most of them up at the crest
        if (i < LANES && j < ROWS) index.push(k, k + 1, k + ROWS + 1, k + 1, k + ROWS + 2, k + ROWS + 1);
      }
    this.lane = new THREE.BufferAttribute(new Float32Array(part.length * 2), 4).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array((part.length / 2) * 3), 3));
    geometry.setAttribute('part', new THREE.BufferAttribute(part, 2));
    geometry.setAttribute('lane', this.lane);
    geometry.setIndex(index);
    this.sea = new THREE.Vector4();
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.ShaderMaterial({
        name: 'tide',
        uniforms: { sea: { value: this.sea } },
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
    scene.add(mesh); // at no strength it stays in the scene, so that its shader is made before the curtain
  }
  begin() {
    this.sea.z = 0;
  }
  /** `out` units in from the wall, going `way`: for this picture. */
  put(out, way, t, strings) {
    const { back, near, half } = FLOOR,
      all = this.lane.array;
    this.sea.set(out - half, way, Math.min(1, 0.3 + out * 0.4), t);
    for (let i = 0, k = 0; i <= LANES; i++) {
      const z = back + ((near - back) * (i + 0.02)) / (LANES + 0.04),
        from = -toRim(0, z, -way, 0),
        wall = toRim(0, z, way, 0),
        far = from + soundRun(strings, way * from, z, way, 0, wall - from);
      for (let j = 0; j <= ROWS; j++, k += 4) {
        all[k] = z;
        all[k + 1] = from;
        all[k + 2] = far;
        all[k + 3] = far < wall - 0.05 ? 1 : 0;
      }
    }
    this.lane.needsUpdate = true;
  }
  flush() {}
  clear() {
    this.sea.z = 0;
  }
}

/** Small opaque things, many at once: shot, splinters, flecks of copper, hooks, shards. Every family wears the same one material. */
import * as THREE from 'three';
import { FLIGHT } from './glsl.js';
import { InstancePool } from './instance-pool.js';

const NAMES = ['at', 'go', 'look', 'size', 'turn', 'stuff'];
const G = '32.'; // splinters are light but the room is thumb-high: they drop fast

const PLACE = /* glsl */ `
  attribute vec4 at, go, look, size, turn, stuff; attribute vec3 stain; uniform float now;
  vec3 spun(vec3 v, vec4 q){ return v + 2.*cross(q.xyz, cross(q.xyz, v) + q.w*v); }
  ${FLIGHT}
  vec3 solidAt, solidN;
  void solid(vec3 p, vec3 n){
    vec3 big = size.xyz, c = at.xyz; vec4 q = turn;
    if (look.w > .5) {
      float t = now - at.w, land;
      if (t < 0. || t > go.w) big = vec3(0.);
      c = flight(at.xyz, go.xyz, max(t, 0.), ${G}, size.w, land);
      big *= min(1., (go.w - t)*3.);
      // It tumbles until it lands, then settles on whichever flat side is nearest.
      float a = stuff.z*min(t, land), flat_ = floor(a/3.14159 + .5)*3.14159;
      a = mix(a, flat_, smoothstep(land - .10, land, t)) * .5;
      q = vec4(cos(stuff.w)*sin(a), 0., sin(stuff.w)*sin(a), cos(a)); vec4 y = vec4(0., sin(stuff.w), 0., cos(stuff.w));
      q = vec4(y.w*q.xyz + q.w*y.xyz + cross(y.xyz, q.xyz), y.w*q.w - dot(y.xyz, q.xyz));
    }
    solidAt = c + spun(p*big, q); solidN = spun(n/max(big, 1e-5), q);
  }`;

/** One look for all of them. Colour, metalness and roughness come with each copy; glass is metalness below nothing. */
export function chunkMaterial(clock) {
  const paint = new THREE.MeshStandardMaterial({ metalness: 1, roughness: 1 }),
    shadow = new THREE.MeshDepthMaterial();
  paint.onBeforeCompile = s => {
    s.uniforms.now = clock;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${PLACE}\nvarying vec3 vLook, vStuff;`)
      .replace('#include <uv_vertex>', 'solid(position, normal); vLook = look.rgb*(1. - stain); vStuff = stuff.xyz;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = solidN;')
      .replace('#include <begin_vertex>', 'vec3 transformed = solidAt;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLook, vStuff;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= vLook;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vStuff.y;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = max(vStuff.x, 0.);')
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `
        if (vStuff.x < 0.) { // glass: lamplight goes in on one side and comes out coloured on the other
          vec3 V = normalize(vViewPosition), L = normalize((viewMatrix*vec4(-.42,.83,-.37,0.)).xyz); float nv = max(dot(normal, V), 0.);
          float into = max(dot(normal, L), 0.), through = pow(max(dot(normal, normalize(V*.7 - L)), 0.), 1.6);
          // Mostly you see the lamplit boards through it, stained; its broken edges carry the colour.
          outgoingLight = diffuseColor.rgb*(vec3(.34,.19,.09)*(.35 + .5*into) + vec3(1.,.84,.6)*(.55*through + .75*pow(1. - nv, 2.5))) + 2.6*totalSpecular/(totalSpecular + 1.4);
        }
        #include <opaque_fragment>`,
      );
  };
  shadow.onBeforeCompile = s => {
    s.uniforms.now = clock;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${PLACE}`)
      .replace('#include <begin_vertex>', 'solid(position, vec3(0., 1., 0.)); vec3 transformed = solidAt;');
  };
  paint.customProgramCacheKey = () => 'solid';
  shadow.customProgramCacheKey = () => 'solid shadow';
  return { paint, shadow };
}

/** One shape out of several, each its own colour. What a copy is coloured comes per copy, so this is what is taken away from it: nothing, where a
    shape has no stain at all. `pieces`: [geometry, THREE.Color] */
export function stained(pieces) {
  let n = 0;
  for (const [g] of pieces) n += g.attributes.position.count;
  const at = new Float32Array(n * 3),
    normal = new Float32Array(n * 3),
    stain = new Float32Array(n * 3),
    index = [];
  let v = 0;
  for (const [g, c] of pieces) {
    const { position: p, normal: m } = g.attributes;
    if (g.index) for (const i of g.index.array) index.push(v + i);
    else for (let i = 0; i < p.count; i++) index.push(v + i);
    at.set(p.array, v * 3);
    normal.set(m.array, v * 3);
    for (let i = 0; i < p.count; i++, v++) {
      stain[v * 3] = 1 - c.r;
      stain[v * 3 + 1] = 1 - c.g;
      stain[v * 3 + 2] = 1 - c.b;
    }
  }
  const whole = new THREE.BufferGeometry();
  whole.setAttribute('position', new THREE.BufferAttribute(at, 3));
  whole.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  whole.setAttribute('stain', new THREE.BufferAttribute(stain, 3));
  whole.setIndex(index);
  return whole;
}

export class Chunks {
  constructor(scene, shape, look, room) {
    this.pool = new InstancePool(NAMES, room);
    this.mesh = new THREE.Mesh(this.pool.dress(shape), look.paint);
    this.mesh.customDepthMaterial = look.shadow;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }
  clear() {
    this.pool.clear();
  }
  begin() {
    this.pool.begin();
  }
  /** One standing here for this picture. `turn` is a quaternion, `color` a linear THREE.Color. */
  put(x, y, z, sx, sy, sz, turn, color, metal, rough) {
    const i = this.pool.now(),
      d = this.pool.data;
    if (i < 0) return;
    d[i] = x;
    d[i + 1] = y;
    d[i + 2] = z;
    d[i + 11] = 0;
    this.dress(i, sx, sy, sz, color, metal, rough);
    d[i + 16] = turn.x;
    d[i + 17] = turn.y;
    d[i + 18] = turn.z;
    d[i + 19] = turn.w;
  }
  /** One flung at `born`. `spin` is in radians a second about a level axis picked by `seed`. */
  fling(born, life, x, y, z, vx, vy, vz, sx, sy, sz, color, metal, rough, spin, seed, wall) {
    const i = this.pool.throw(born + life),
      d = this.pool.data;
    d[i] = x;
    d[i + 1] = y;
    d[i + 2] = z;
    d[i + 3] = born;
    d[i + 4] = vx;
    d[i + 5] = vy;
    d[i + 6] = vz;
    d[i + 7] = life;
    d[i + 11] = 1;
    this.dress(i, sx, sy, sz, color, metal, rough);
    d[i + 15] = wall;
    d[i + 22] = spin;
    d[i + 23] = seed;
  }
  dress(i, sx, sy, sz, color, metal, rough) {
    const d = this.pool.data;
    d[i + 8] = color.r;
    d[i + 9] = color.g;
    d[i + 10] = color.b;
    d[i + 12] = sx;
    d[i + 13] = sy;
    d[i + 14] = sz;
    d[i + 20] = metal;
    d[i + 21] = rough;
  }
  flush(time) {
    this.mesh.visible = this.pool.flush(time);
  }
}

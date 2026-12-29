/** The Globe: a plinth with a face, a cabin on top of it with a light in the window, and a glass that comes off. */
import * as T from 'three';
import { DOME } from '../../../sim/enemies/fiddle/globe.js';
import { paintBox } from '../../build/paint.js';
import { ball, block, eyes, ring, tin, turned } from '../../build/shapes.js';

const PAINT = [
  [0x5b2a1c, 70], // the plinth
  [0x7d4128, 85], // its mouldings
  [0xe9b653, 60, 215], // brass
  [0xf3f8fd, 235, 0, 0x1c2a3e], // snow
  [0x6b4024, 190], // logs
  [0x3c2417, 200], // roof boards, door
  [0xffd27a, 90, 0, 0xffa030], // the windows
  [0x1e5a45, 220], // fir
  [0xfff6e2, 50, 0, 0x1c1712],
  [0x120f18, 40],
  [0x20100c, 160], // in its mouth
  [0xb8403a, 120],
];
const [WOOD, MOULD, BRASS, SNOW, LOG, ROOF, LIT, FIR, IVORY, INK, DARK, RED] = PAINT.map((_, i) => i);
const part = paintBox(PAINT);
export const RIM = 1.28; // of the glass, at the bottom

export function snowGlobe() {
  const scene = new T.Group();
  for (const side of [1, -1])
    part(scene, side > 0 ? 'footL' : 'footR', side * 0.72, 0.2, 0.2, add => {
      add(ball(0.32, 0.2, 0.42), BRASS, 0, 0, 0.08);
      add(ball(0.2, 0.2, 0.2), BRASS, 0, 0.14, -0.08);
    });
  part(scene, 'plinth', 0, 0.28, 0, add => {
    add(
      turned(
        [
          [0.2, -0.04],
          [1.5, -0.04],
          [1.62, 0.02],
          [1.6, 0.14],
          [1.42, 0.2],
          [1.3, 0.3],
          [1.24, 0.72],
          [1.3, 0.84],
          [1.44, 0.9],
          [1.44, 1.0],
          [1.36, 1.06],
          [0.2, 1.06],
        ],
        44,
      ),
      WOOD,
    );
    add(ring(1.45, 0.055, 44), BRASS, 0, 0.95);
    add(ring(1.6, 0.06, 44), MOULD, 0, 0.08);
    // Two little curtains of beading, so that you see it turn.
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      if (Math.sin(a) > 0.55) continue; // not over its face
      add(
        ball(0.07, 0.2, 0.05).rotateY(Math.PI / 2 - a),
        i % 2 ? MOULD : BRASS,
        Math.cos(a) * 1.29,
        0.52,
        Math.sin(a) * 1.29,
      );
    }
  });
  const face = part(scene, 'eyes', 0, 0.84, 1.42, add => eyes(add, IVORY, INK, 0.31, 0.36));
  part(face, 'brows', 0, 0.27, 0.12, add => {
    for (const side of [-1, 1]) add(ball(0.27, 0.075, 0.1).rotateZ(side * 0.16), BRASS, side * 0.35);
  });
  // The brass plate that says what it is a souvenir of. It talks with it.
  part(scene, 'mouth', 0, 0.42, 1.52, add => {
    add(ball(0.36, 0.1, 0.09), DARK, 0, 0.02, -0.02);
    add(block(0.8, 0.11, 0.1, 0.04), BRASS, 0, -0.09, 0.05);
  });
  // What is kept in it.
  part(scene, 'scene', 0, 1.32, 0, add => {
    add(ball(1.2, 0.24, 1.2), SNOW, 0, 0.02);
    add(ball(0.62, 0.32, 0.5), SNOW, -0.52, 0.12, -0.35);
    // a cabin, four logs high
    for (let i = 0; i < 4; i++) {
      for (const z of [-0.36, 0.36])
        add(tin(0.075, 1.05, 0.075, 8).rotateZ(Math.PI / 2), LOG, -0.12, 0.33 + i * 0.13, z);
      for (const x of [-0.56, 0.32]) add(tin(0.075, 0.9, 0.075, 8).rotateX(Math.PI / 2), LOG, x, 0.33 + i * 0.13, 0);
    }
    add(block(0.78, 0.5, 0.62, 0.02), LOG, -0.12, 0.52, 0);
    for (const x of [-0.36, 0.14]) add(block(0.17, 0.2, 0.06, 0.01), LIT, x, 0.58, 0.42);
    add(block(0.18, 0.36, 0.06, 0.01), ROOF, -0.11, 0.48, 0.43);
    for (const side of [-1, 1]) {
      add(block(1.24, 0.07, 0.66, 0.02).rotateX(side * 0.72), ROOF, -0.12, 0.98, side * 0.26);
      add(block(1.26, 0.13, 0.62, 0.05).rotateX(side * 0.72), SNOW, -0.12, 1.06, side * 0.26);
    }
    add(block(0.17, 0.42, 0.17, 0.02), RED, 0.22, 1.17, -0.12);
    add(ball(0.13, 0.07, 0.13), SNOW, 0.22, 1.39, -0.12);
    // and firs
    for (const [x, z, k] of [
      [0.7, 0.18, 1],
      [0.62, -0.5, 1.25],
      [-0.84, 0.25, 0.8],
    ])
      for (let i = 0; i < 3; i++) {
        add(new T.ConeGeometry((0.3 - i * 0.07) * k, 0.4 * k, 9), FIR, x, (0.36 + i * 0.21) * k, z);
        add(new T.ConeGeometry((0.22 - i * 0.055) * k, 0.16 * k, 9), SNOW, x, (0.5 + i * 0.21) * k, z);
      }
  });
  // The brass foot the glass stands in, and the knob it is lifted by. Its middle is the middle of that ring.
  part(scene, 'lid', 0, 1.36, 0, add => {
    add(ring(RIM + 0.02, 0.085, 48), BRASS);
    add(ring(RIM - 0.03, 0.05, 48), MOULD, 0, 0.1);
    add(ball(0.17, 0.15, 0.17), BRASS, 0, 1.8);
    add(tin(0.24, 0.07, 0.17), BRASS, 0, 1.68);
  });
  return scene;
}

/** The glass itself. Hardly there: its edge, and the window in it, and somebody else's light running over it. */
const VERTEX = /* glsl */ `
  varying vec3 vN, vV, vAt;
  void main(){ vec4 v = modelViewMatrix*vec4(position, 1.); vAt = position; vN = normalize(normalMatrix*normal); vV = normalize(-v.xyz); gl_Position = projectionMatrix*v; }`;
const FRAGMENT = /* glsl */ `
  varying vec3 vN, vV, vAt; uniform float fog, cracks, now;
  float line(vec2 p, vec2 a, vec2 b){ vec2 d = b - a; float t = clamp(dot(p - a, d)/dot(d, d), 0., 1.); return length(p - a - d*t); }
  void main(){
    vec3 n = normalize(vN); float f = 1. - abs(dot(n, normalize(vV)));
    float rim = pow(f, 2.6), k = .05 + .75*rim;
    vec3 c = mix(vec3(.62, .82, 1.), vec3(1., .97, .9), rim*.5);
    // A window with four panes, high on the left.
    vec2 w = (n.xy - vec2(-.42, .5))*mat2(.96, -.28, .28, .96); vec2 q = abs(w)/vec2(.15, .19);
    float pane = step(max(q.x, q.y), 1.)*step(.14, min(q.x, q.y));
    k += pane*.62; c = mix(c, vec3(1.), pane);
    k += .3*smoothstep(.05, .0, abs(length(n.xy - vec2(.1, -.1)) - .82))*smoothstep(0., .6, n.x)*step(n.y, .2);
    // Breathed on, from inside.
    k = mix(k, .78, fog*smoothstep(1.5, .1, vAt.y)*.8);
    if (cracks > .5) {
      vec2 p = vec2(atan(vAt.x, vAt.z), vAt.y), at = vec2(.5, .95); float d = 9.;
      for (int i = 0; i < 9; i++) { float a = float(i)*.71 + .3, l = .34 + .3*fract(sin(float(i)*7.7)*43.); vec2 m = at + vec2(cos(a), sin(a))*l*.5; d = min(d, line(p, at, m)); d = min(d, line(p, m, at + vec2(cos(a + .5), sin(a + .4))*l)); if (cracks > 1.5) d = min(d, line(p, vec2(-.7, .6), vec2(-.7, .6) + vec2(cos(a), sin(a))*l*1.1)); }
      float s = smoothstep(.022, .004, d); k = mix(k, .95, s); c = mix(c, vec3(1.), s);
    }
    gl_FragColor = vec4(c, clamp(k, 0., 1.));
    #include <colorspace_fragment>
  }`;
export function glassDome() {
  // From the foot, out a little, and over.
  const shape = [];
  for (let i = 0; i <= 26; i++) {
    const a = -0.36 + (i / 26) * (Math.PI / 2 + 0.36);
    shape.push(new T.Vector2(Math.max(0.001, 1.5 * Math.cos(a)), 0.53 + (a < 0 ? 1.5 : 1.33) * Math.sin(a)));
  }
  const mesh = new T.Mesh(
    new T.LatheGeometry(shape, 48),
    new T.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: { fog: { value: 0 }, cracks: { value: 0 }, now: { value: 0 } },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  mesh.frustumCulled = false;
  mesh.scale.setScalar(RIM / 1.4);
  return mesh;
}
export const FOOT = DOME / RIM; // off the plinth it is a good deal bigger than it looked

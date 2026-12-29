/** The charms (sim/charms.js): five signs off a page of music, stamped in brass, standing up on edge so that you can read them from where you
    sit. While one is being played, what it does is shown on whoever it is done to. */
import * as THREE from 'three';
import { smooth } from '../../shared/math.js';
import { col } from '../colours.js';
import { GOING, LIFE } from '../../sim/charms.js';
import { GLEAM } from './sprites.js';

// As the parts of the road are shown too (fittings.js).
export const LEAN = -0.62; // tipped back, to face the camera
export const GOLD = col('#ffc65c');
export const GLOW = new THREE.Color(1.5, 0.86, 0.3);
const COLD = new THREE.Color(0.5, 0.86, 1.4);
const LOUD = new THREE.Color(2.4, 1.35, 0.4);
const turn = new THREE.Quaternion();
const euler = new THREE.Euler();

/** Cut from sheet brass, thick enough to catch the lamp on its edge. */
function stamped(...shapes) {
  return new THREE.ExtrudeGeometry(shapes, {
    depth: 0.13,
    bevelSegments: 2,
    bevelSize: 0.03,
    bevelThickness: 0.035,
    curveSegments: 14,
  }).translate(0, 0, -0.065);
}
const disc = (x, y, r) => {
  const s = new THREE.Shape();
  s.absarc(x, y, r, 0, Math.PI * 2);
  return s;
};
const oval = (path, rx, ry) => path.absellipse(0, 0, rx, ry, 0, Math.PI * 2);
const slab = (x0, y0, x1, y1) =>
  new THREE.Shape([
    new THREE.Vector2(x0, y0),
    new THREE.Vector2(x1, y0),
    new THREE.Vector2(x1, y1),
    new THREE.Vector2(x0, y1),
  ]);
/** A line of a pen that is held at a slant: thick here and thin there. */
function stroke(points, width) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const left = [],
    right = [];
  for (let i = 0; i <= 28; i++) {
    const t = i / 28,
      p = curve.getPoint(t),
      d = curve.getTangent(t),
      w = width(t);
    left.push(new THREE.Vector2(p.x - d.y * w, p.y + d.x * w));
    right.unshift(new THREE.Vector2(p.x + d.y * w, p.y - d.x * w));
  }
  return new THREE.Shape([...left, ...right]);
}

const SIGNS = {
  fermata() {
    const arc = [];
    for (let i = 0; i <= 10; i++)
      arc.push([Math.cos((i / 10) * Math.PI) * 0.62, Math.sin((i / 10) * Math.PI) * 0.62 - 0.22]);
    return stamped(
      stroke(arc, t => 0.035 + 0.1 * Math.sin(t * Math.PI)),
      disc(0, -0.12, 0.145),
    );
  },
  dacapo: () =>
    stamped(
      slab(0.34, -0.55, 0.54, 0.55),
      slab(0.12, -0.55, 0.2, 0.55),
      disc(-0.16, 0.2, 0.12),
      disc(-0.16, -0.2, 0.12),
    ),
  forte: () =>
    stamped(
      stroke(
        [
          [0.44, 0.5],
          [0.26, 0.62],
          [0.12, 0.36],
          [-0.02, -0.3],
          [-0.2, -0.62],
          [-0.4, -0.5],
        ],
        t => 0.045 + 0.085 * Math.sin(t * Math.PI) ** 2,
      ),
      slab(-0.28, 0.1, 0.36, 0.22),
    ),
  marcato: () =>
    stamped(
      new THREE.Shape(
        [
          [-0.5, 0.46],
          [0.56, 0.06],
          [0.56, -0.06],
          [-0.5, -0.46],
          [-0.5, -0.28],
          [0.2, 0],
          [-0.5, 0.28],
        ]
          .reverse()
          .map(([x, y]) => new THREE.Vector2(x, y)),
      ),
    ),
  coda() {
    const ring = oval(new THREE.Shape(), 0.36, 0.48);
    ring.holes.push(oval(new THREE.Path(), 0.2, 0.38)); // an O with a pen's weight in its sides
    return stamped(ring, slab(-0.035, -0.7, 0.035, 0.7), slab(-0.58, -0.035, 0.58, 0.035));
  },
};
export const CHARM_SHAPES = Object.entries(SIGNS);

export function poseCharms(W, effects) {
  const t = W.t;
  for (let i = 0; i < W.charms.length; i++) {
    const c = W.charms[i];
    // It springs up, turns its face from side to side so the light runs over it, and at the end goes in and out like a breath.
    const up = smooth(Math.min(1, c.age * 3.2)),
      over = 1 + 0.5 * Math.sin(Math.min(1, c.age * 2.2) * Math.PI) ** 2,
      left = LIFE - c.age,
      going = left < GOING ? 0.72 + 0.28 * Math.cos((GOING - left) * (5 + 3 * (GOING - left))) : 1,
      k = 1.42 * up * over * going,
      y = 0.95 + 0.14 * Math.sin(t * 3.1) + 1.3 * Math.sin(Math.min(1, c.age * 2) * Math.PI);
    turn.setFromEuler(euler.set(LEAN, 0.5 * Math.sin(t * 2.3 + c.id), 0.08 * Math.sin(t * 1.7), 'XYZ'));
    effects.charms[c.kind].put(c.x, y, c.z, k, k, k, turn, GOLD, 0.85, 0.2);
    effects.shade(c.x, c.z, 0.62 * k);
    effects.air.put(GLEAM, c.x, y, c.z, 0, 0, 0, GLOW, 0.1 * going, 1.7 * up, 1);
    effects.air.put(GLEAM, c.x + 0.34 * Math.sin(t * 2.3 + c.id), y + 0.3, c.z, 0, 0, 0, GLOW, 0.8 * going, 0.15, 1);
  }
  if (W.mode !== 'play' || !W.playing) return;
  const { fermata, forte, dacapo } = W.playing,
    p = W.player;
  if (fermata)
    for (let i = 0; i < W.enemies.length; i++) {
      const f = W.enemies[i];
      if (f.enter > 0) continue;
      const k = Math.min(1, fermata * 1.5) * (0.75 + 0.25 * Math.sin(t * 5 + i));
      effects.air.put(GLEAM, f.x, 0.9, f.z, 0, 0, 0, COLD, 0.34 * k, f.r * 2.3, 1);
    }
  if (forte)
    for (let i = 0; i < W.strings.length; i++) {
      const s = W.strings[i];
      if (s.mode === 'gone' || s.mode === 'hold') continue;
      for (let n = 0; n < 5; n++) {
        const u = (n / 5 + t * 0.16) % 1;
        effects.air.put(
          GLEAM,
          s.a[0] + (s.b[0] - s.a[0]) * u,
          0.8,
          s.a[1] + (s.b[1] - s.a[1]) * u,
          0,
          0,
          0,
          LOUD,
          0.3 * Math.sin(u * Math.PI) * Math.min(1, forte),
          0.55,
          1,
        );
      }
    }
  if (dacapo)
    for (let n = 0; n < 7; n++) {
      const a = t * 3.4 + (n * Math.PI * 2) / 7,
        k = Math.min(1, dacapo * 1.5);
      effects.air.put(GLEAM, p.x + Math.cos(a) * 1.75, 0.8, p.z + Math.sin(a) * 1.75, 0, 0, 0, COLD, 0.6 * k, 0.34, 1);
    }
}
/** What each says as it goes. */
export const CHARM_EFFECTS = {
  charm(effects, e) {
    effects.sparks(e.x, e.z, 9, 5);
  },
  charmPlayed(effects, e) {
    effects.flash(e.x, 1, e.z, 1.5, 0.8, 0.12);
    effects.sparks(e.x, e.z, 26, 9);
    for (let i = 0; i < 6; i++) effects.gust(e.x, e.z, (i * Math.PI) / 3, 0.4, 2, 4, 0.4, 0.07);
  },
  charmTurns(effects, e) {
    effects.flash(e.x, 0.9, e.z, 0.8, 0.6, 0.07);
    effects.fan(e.x, 0.8, e.z, e.dir, 0.4, 7, 12);
  },
  charmLost(effects, e) {
    effects.smoke(e.x, e.z, 3, 0.9, 0.2, 0.3, 0.08);
  },
};

/** What comes down when a night is won: petals, or paper, or gold leaf, out of the dark over the lamp. It takes its time, turns over as it
    falls, and lies where it lands until somebody sweeps up. Worked out afresh every picture from one clock, so nothing is kept. */
import * as THREE from 'three';
import { depthInside } from '../../shared/arena.js';
import { TAU, lerp } from '../../shared/math.js';
import { Chunks } from './chunks.js';

const MANY = 260;
const LONG = 4.6; // seconds from the first of it to the last
const HIGH = [8, 13]; // units up it starts
const of = (...names) => names.map(c => new THREE.Color(c));

/** By instrument. `long` against `wide` makes it a petal or a slip of paper; `falls` in units a second. */
const KINDS = [
  { tones: of('#ffd98a', '#e3b45c', '#a8201c', '#7a1414'), metal: 0.7, rough: 0.34, long: 0.2, wide: 0.1, falls: 3.4 }, // gold leaf, and velvet
  { tones: of('#fff4e2', '#ffd15c', '#ff7f8e', '#fff4e2'), metal: 0, rough: 0.7, long: 0.24, wide: 0.17, falls: 2.7 }, // plumeria
  { tones: of('#ffc4cf', '#ff9fb2', '#fff0ee', '#ffb7c4'), metal: 0, rough: 0.7, long: 0.19, wide: 0.13, falls: 2.3 }, // cherry
  { tones: of('#ff8a2a', '#ff5fa2', '#2fc0b4', '#ffe05c'), metal: 0, rough: 0.6, long: 0.22, wide: 0.16, falls: 3 }, // whatever was in the van
];
const turn = new THREE.Quaternion(),
  way = new THREE.Euler(0, 0, 0, 'YXZ');

export class Confetti {
  constructor(scene, solid, rand) {
    this.rand = rand;
    this.chunks = new Chunks(scene, new THREE.IcosahedronGeometry(1, 1), solid, { each: MANY });
    this.bits = Array.from({ length: MANY }, () => ({
      x: 0,
      z: 0,
      high: 0,
      late: 0,
      sway: 0,
      at: 0,
      big: 1,
      tone: null,
    }));
    this.age = -1;
  }
  clear() {
    this.age = -1;
    this.chunks.clear();
  }
  begin() {
    this.chunks.begin();
  }
  /** Let it come down, on the floor there is now. */
  fall(instrument) {
    const r = this.rand,
      kind = (this.kind = KINDS[instrument] || KINDS[0]);
    this.age = 0;
    this.bits.forEach((b, i) => {
      for (let tries = 0; tries < 6; tries++) {
        b.x = lerp(-12.4, 12.4, r());
        b.z = lerp(-7, 7, r());
        if (depthInside(b.x, b.z) > 0.4) break;
      }
      b.high = lerp(HIGH[0], HIGH[1], r());
      b.late = (i / MANY) * LONG;
      b.sway = 0.3 + r() * 0.7;
      b.at = r() * TAU;
      b.big = 0.75 + r() * 0.6;
      b.tone = kind.tones[Math.floor(r() * kind.tones.length)];
    });
  }
  pose(dt) {
    if (this.age < 0) return;
    this.age += dt;
    const { long, wide, falls, metal, rough } = this.kind;
    for (let i = 0; i < MANY; i++) {
      const b = this.bits[i],
        t = this.age - b.late;
      if (t < 0) continue;
      const y = b.high - falls * (0.8 + 0.4 * b.sway) * t,
        air = Math.min(1, Math.max(0, y) * 0.7), // it steadies as it lands
        a = b.at + t * (1.6 + b.sway * 1.8);
      turn.setFromEuler(
        way.set(air * 1.1 * Math.sin(a * 1.7), b.at + 0.6 * Math.sin(a * 0.4), air * 1.2 * Math.cos(a * 1.3)),
      );
      this.chunks.put(
        b.x + air * b.sway * Math.sin(a),
        Math.max(0.03, y),
        b.z + air * b.sway * 0.6 * Math.cos(a * 0.8),
        long * b.big,
        0.018,
        wide * b.big,
        turn,
        b.tone,
        metal,
        rough,
      );
    }
  }
  flush(time) {
    this.chunks.flush(time);
  }
}

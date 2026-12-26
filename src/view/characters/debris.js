/** Everyone ends as the ordinary object they were: the parts they were made of, and what was inside, thrown on the floor. */
import * as THREE from 'three';
import { SIZE } from '../../shared/arena.js';
import { TAU } from '../../shared/math.js';
import { RigTemplate, Rig } from './rig.js';
import * as abroad from '../instruments/index.js';

/* How each comes apart. out, up: how hard. spill: what falls from inside, [part, how many, scale], and from how high.
   loose: how much of a full throw a part takes, where that isn't 1. */
const BREAKUPS = {
  ...abroad.BREAKUPS,
  /* not a creature: the one gear the open Metronome drops for each quarter of what it has left to lose */
  gear: { out: 4, up: 7, spill: [['gear', 1, 1.5]], from: 2.2, tall: 0, ready: 8 },
  bobbin: { out: 5, up: 7, spill: [['gear', 2, 1.1]], from: 0.85, tall: 0.2 },
  fork: { out: 5, up: 8, spill: [['screwbit', 2, 1.2]], from: 0.6, tall: 0.3 },
  bell: { out: 6, up: 8, spill: [['gear', 4, 1.6]], from: 1, tall: 0.8 },
  thimble: { out: 6, up: 8, spill: [['shot', 3, SIZE.shot]], from: 0.9, tall: 0 },
  scissors: { out: 6, up: 9, spill: [['screwbit', 1, 1.4]], from: 0.8, tall: 0.6 },
  cushion: { out: 5, up: 7, spill: [['chip', 6, 1.2]], from: 0.6, tall: 0.4 },
  bunny: { out: 3, up: 6, spill: [['chip', 1, 0.5]], from: 0.5, tall: 0 },
  moth: { out: 3, up: 7, spill: [['chip', 2, 0.6]], from: 1, tall: 0.3 },
  mother: {
    out: 6,
    up: 10,
    spill: [
      ['chip', 7, 1.2],
      ['screwbit', 2, 1.1],
      ['spring', 1, 0.8],
    ],
    from: 0.8,
    tall: 1.2,
  },
  cymbal: { out: 6, up: 9, spill: [['screwbit', 2, 1.3]], from: 0.8, tall: 0.4 },
  key: { out: 0.6, up: 3, spill: [['chip', 2, 1]], from: 0.5, tall: 0 }, // falls where it was
  metronome: {
    out: 7,
    up: 11,
    spill: [
      ['gear', 7, 1.6],
      ['spring', 3, 1.7],
      ['screwbit', 6, 1.5],
      ['chip', 12, 1.7],
    ],
    from: 0.8,
    tall: 4,
  },
};
const ROUND = { cup: 'y', root: 'y' },
  HEAVY = { case: 0.09, works: 0.09, body: 0.05 }, // too big to be thrown: they drop where they stood
  LEAD_DULL = 0.8, // spilt lead must not be taken for shot in flight
  ROOM = 4.5, // units round the hero that nothing is thrown into
  LIES = {
    scissors: 1.6,
    bobbin: 1.6,
    fork: 1.6,
    bell: 2.3,
    bunny: 0.7,
    moth: 0.9,
    cymbal: 2,
    mother: 3,
    ...abroad.LIES,
  }, // seconds a wreck is left lying, if it could be taken for the living
  AWAY = 0.45; // seconds an old wreck takes to shrink out of the way

export class Debris {
  constructor(scene, bodies, glass, dice, models) {
    this.scene = scene;
    this.bodies = bodies;
    this.glass = glass;
    this.dice = dice;
    this.down = []; // { rig, pieces, bodies, done }
    this.plans = {};
    for (const who of Object.keys(BREAKUPS)) this.plans[who] = RigTemplate.heap(models.bits, BREAKUPS[who].spill);
    this.heaps = {};
    for (const [who, plan] of Object.entries(this.plans))
      this.heaps[who] = Array.from({ length: BREAKUPS[who].ready || 1 }, () => new Rig(plan));
  }
  /** One of every heap, for the stage to draw once before the title. */
  *all() {
    for (const heap of Object.values(this.heaps)) yield* heap;
  }

  /** `character` falls apart where it stands. `back` is called when its last piece has rolled away. */
  breakApart(character, { x, z, dir, by }, hero, back) {
    const who = character.who;
    this.heroX = hero.x - x;
    this.heroZ = hero.z - z;
    if (who === 'marble') {
      back();
      this.glass.shatter(x, z, dir, '#2f7f6a');
      return;
    }
    // Shaken to pieces it goes straight up and comes down where it stood, in the middle of the figure.
    const plan = by === 'chord' ? { ...BREAKUPS[who], out: 1.6, up: BREAKUPS[who].up * 1.25 } : BREAKUPS[who],
      { out, up } = plan;
    this.scatter(who, character.rig, back, name => {
      const k = HEAVY[name];
      return this.fling(dir, k ? 0.8 : out, k ? 2.5 : up * (name.startsWith('leg') ? 1.1 : 0.75), k);
    });
    this.spill(who, x, z, dir, plan);
  }
  /** One gear, out of the open case toward you. */
  dropGear(x, z) {
    this.heroX = this.heroZ = 0;
    this.spill('gear', x, z, Math.PI / 2 + this.dice() - 0.5, BREAKUPS.gear);
  }
  spill(who, x, z, dir, { out, up, from, tall }) {
    const heap = this.heaps[who],
      rig = heap.pop() || new Rig(this.plans[who]),
      r = this.dice;
    rig.enter(this.scene);
    rig.mend();
    for (const j of rig.joints) {
      j.position.set(x + r() - 0.5, from + r() * tall, z + r() - 0.5);
      j.rotation.set(r() * TAU, r() * TAU, r() * TAU);
    }
    this.scatter(
      who,
      rig,
      () => {
        rig.leave(this.scene);
        heap.push(rig);
      },
      () => this.fling(dir, out * 1.2, up),
    );
  }
  scatter(who, rig, back, throwOf) {
    const bodies = [];
    rig.shatter((piece, size, name) => {
      const [vel, spin] = throwOf(name),
        lead = name === 'shot',
        b = this.bodies.add(piece.object, size.clone(), vel, spin, {
          round: lead ? 'ball' : ROUND[name],
          bounce: lead ? 0.35 : 0.32,
        });
      if (lead) b.dull = LEAD_DULL;
      piece.kept = !!piece.object.parent; // some floors keep things in the scene, and let go of them there
      bodies.push(b);
    });
    this.down.push({ who, age: 0, left: 1, leaving: false, rig, back, bodies, pieces: rig.pieces.filter(Boolean) });
  }
  fling(dir, out, up, turning = 1) {
    const r = this.dice,
      a = r() * TAU,
      stray = out * (0.3 + r() * 0.5);
    const v = new THREE.Vector3(
      Math.cos(dir) * out * 0.7 + Math.cos(a) * stray,
      up * (0.5 + r() * 0.7),
      Math.sin(dir) * out * 0.7 + Math.sin(a) * stray,
    );
    this.spare(v);
    return [v, new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(26 * turning)];
  }

  /** Nothing lands on the hero: a throw at someone standing close glances off to the side of them. */
  spare(v) {
    const { heroX: x, heroZ: z } = this,
      d = Math.sqrt(x * x + z * z) || 1,
      at = (v.x * x + v.z * z) / d;
    if (d > ROOM || at <= 0) return;
    v.x -= (1.3 * at * x) / d;
    v.z -= (1.3 * at * z) / d;
  }
  /** Another of the same is coming on where this one fell. */
  makeWay(who) {
    for (const w of this.down) if (w.who === who) w.leaving = true;
  }

  /** Dull what has come to rest; put away what has rolled off. */
  pose(dt) {
    for (let i = this.down.length; i--; ) {
      const w = this.down[i];
      let left = 0;
      w.age += dt;
      if (w.age > LIES[w.who]) w.leaving = true;
      if (w.leaving) w.left = Math.max(0, w.left - dt / AWAY);
      for (let k = 0, j = 0; k < w.rig.pieces.length; k++) {
        const piece = w.rig.pieces[k];
        if (!piece) continue;
        const b = w.bodies[j++];
        if (w.leaving) piece.object.scale.setScalar(Math.max(1e-4, w.left));
        if (!w.left) b.gone = piece.gone = true; // the floor lets go of it when it next looks
        piece.gone ||= !!b.gone || (piece.kept && !piece.object.parent);
        if (piece.gone) continue;
        left++;
        w.rig.frames.dull[k] = LIES[w.who] ? Math.min(1, w.age * 2.5) : b.dull || 0;
      }
      if (!left) {
        this.down.splice(i, 1);
        w.back();
      }
    }
  }
  /** The bodies have been cleared from the floor. */
  clear() {
    for (const w of this.down) w.back();
    this.down.length = 0;
  }
}

/** What the lamp's flashes and the camera do about each thing that happens. Sparks, dust and splinters are the effects' business. */
import * as THREE from 'three';
import { depthInside } from '../shared/arena.js';
import { isBoss } from '../shared/tour.js';
import { STAGE } from './instruments/index.js';

const AMBER = new THREE.Color('#ff9440'),
  GOLD = new THREE.Color('#ffb060'),
  PALE = new THREE.Color('#ffc080'),
  RINGING = new THREE.Color('#ffb25e');
const DOWN = Math.PI / 2; // toward the camera, on the floor

/** Each is given the stage, the event and the world. Flash: x, height, z, power, seconds, colour. */
export const STAGE_REACTIONS = {
  ...STAGE,
  charmPlayed(stage, e) {
    stage.lights.flash(e.x, 1.6, e.z, 5, 0.5, GOLD);
  },
  fire({ camera }, e) {
    camera.shove(e.aim + Math.PI, 0.6);
  },
  bite({ lights }, e) {
    lights.flash(e.x, 1, e.z, 1.6, 0.16, AMBER);
  },
  cut({ lights, camera }, e) {
    lights.flash(e.x, 1, e.z, 2.4, 0.2, AMBER);
    camera.rattle(0.12);
  },
  catch({ camera }, e) {
    if (e.heavy) camera.shove(DOWN, 2.5);
  },
  loose({ lights, camera }, e) {
    // The more was on the wire, the more of the room goes with it.
    camera.shove(e.dir, 1.2 + e.power * (4.5 + Math.min(4, e.count || 0)));
    camera.back.v += e.power * 1.5;
    camera.rattle(e.power * 0.16);
    if (e.power > 0.3 && e.count) lights.flash(e.x, 1, e.z, (1.7 + 0.5 * Math.min(6, e.count)) * e.power, 0.2, AMBER);
  },
  twang({ lights, camera }, e) {
    lights.flash(e.x, 1, e.z, e.parry ? 3 : 1.3, e.parry ? 0.24 : 0.14, AMBER);
    if (!e.parry) return;
    camera.shove(0, 1.5);
    camera.rattle(0.22);
  },
  /** It has shut, and nothing moves: in goes the camera, down goes the room, as long as the breath is held. */
  shut(stage, e) {
    const n = e.enemies.length;
    stage.hush = 1 + e.breath;
    stage.lights.flash(e.x, 2.4, e.z, 1.6 + 0.5 * n, 0.16, GOLD); // it lasts as long as nothing moves
    stage.camera.lean(e.x, e.z, Math.min(1, 0.22 + 0.2 * n + (e.breath > 0.4 ? 0.3 : 0)), e.breath);
  },
  chord(stage, e, W) {
    const { lights, camera } = stage;
    const close = e.cause === 'close' || e.cause === undefined;
    const n = close ? e.enemies.length : 0;
    camera.breath.v += 0.9;
    if (close) stage.hush = 1;
    // One is a knock on the door. Five bring the house down.
    if (n) {
      camera.shove(DOWN, 1 + n * 1.3);
      camera.rattle(0.12 + 0.13 * n);
    }
    const c = W.cells[e.cell];
    if (!c) return;
    let x = 0,
      z = 0;
    for (const p of c.poly) {
      x += p[0] / c.poly.length;
      z += p[1] / c.poly.length;
    }
    lights.flash(x, 1.2, z, 2.6 + n * 1.3, 0.5 + 0.12 * n, RINGING);
  },
  dash({ camera }, e) {
    camera.shove(e.dir, 2);
  },
  crash({ lights, camera }, e) {
    lights.flash(e.x, 1.4, e.z, 5, 0.4, GOLD);
    camera.shove(DOWN, 4);
    camera.rattle(0.5);
  },
  choke({ camera }) {
    camera.shove(DOWN, 3);
    camera.rattle(0.3);
  },
  vault({ camera }) {
    camera.breath.v += 0.7;
    camera.shove(DOWN, 3);
  },
  /** One comes out of another. */
  hatch({ lights, camera }, e) {
    camera.breath.v += 0.5;
    lights.flash(e.x, 1.6, e.z, 4, 0.35, PALE);
  },
  service({ lights, camera }, e) {
    lights.flash(e.x, 2, e.z, 4, 0.5, GOLD);
    camera.rattle(0.35);
  },
  movement({ lights, camera }, e) {
    lights.flash(e.x, 2, e.z, 5, 0.5, AMBER);
    camera.shove(DOWN, 3);
  },
  boing({ camera }) {
    camera.shove(DOWN, 1.6);
  },
  eaten({ camera }) {
    camera.shove(DOWN, 2.5);
  },
  snip({ lights }, e) {
    lights.flash(e.x, 1, e.z, 1.6, 0.14, AMBER);
  },
  bump({ camera }, e) {
    // On the boards it lands; at the rim it hits.
    if (depthInside(e.x, e.z) > 1.4) camera.shove(DOWN, e.heavy ? 1.6 : 0.7);
    else if (e.heavy) camera.shove(0, Math.min(1, e.speed / 14) * 1.4);
  },
  hit({ lights, camera }, e) {
    camera.shove(e.dir, 1 + e.dmg * 0.6);
    camera.rattle(0.1 + e.dmg * 0.05);
    lights.flash(e.x, 1.6, e.z, 2.2, 0.16, PALE);
  },
  die({ lights, camera }, e) {
    const big = isBoss(e.kind);
    camera.shove(e.dir, big ? 8 : 3);
    camera.rattle(big ? 1 : 0.3);
    lights.flash(e.x, 2, e.z, big ? 9 : 4, big ? 0.9 : 0.3, GOLD);
  },
  hurt({ camera }, e, W) {
    camera.shove(Math.atan2(e.z - W.player.z, e.x - W.player.x) + Math.PI, 6);
    camera.rattle(0.6);
  },
  mend({ lights }, e) {
    lights.flash(e.x, 1.4, e.z, 2.5, 0.6, GOLD);
  },
  tick({ camera }, e) {
    camera.shove(0, (e.side || 1) * 0.8);
  },
  open({ lights, camera }, e) {
    lights.flash(e.x, 2, e.z + 2.6, 6, 0.6, GOLD);
    camera.shove(DOWN, 6);
    camera.rattle(0.75);
  },
  jam({ camera }) {
    camera.shove(0, 4);
    camera.rattle(0.4);
  },
  /** The case, all of it, flat on the floor. */
  slam({ lights, camera }, e) {
    camera.shove(DOWN, e.feet ? 6 : 10);
    camera.rattle(e.feet ? 0.7 : 1);
    camera.breath.v -= 1.2;
    lights.flash(e.x, 1.4, e.z, 5, 0.4, GOLD);
  },
  topple({ camera }) {
    camera.breath.v += 1.1;
  },
  phase({ camera }) {
    camera.shove(0, 4);
    camera.rattle(0.35);
  },
};

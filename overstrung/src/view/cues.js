/** What the lamp's flashes and the camera do about each thing that happens. Sparks, dust and splinters are the fx's business. */
import * as THREE from 'three';

const AMBER = new THREE.Color('#ff9440'),
  GOLD = new THREE.Color('#ffb060'),
  PALE = new THREE.Color('#ffc080'),
  RINGING = new THREE.Color('#ffb25e');
const DOWN = Math.PI / 2; // toward the camera, on the floor

/** Each is given the lights, the camera, the event and the world. Flash: x, height, z, power, seconds, colour. */
export const CUES = {
  fire(lights, camera, e) {
    camera.shove(e.aim + Math.PI, 0.6);
  },
  bite(lights, camera, e) {
    lights.flash(e.x, 1, e.z, 1.6, 0.16, AMBER);
  },
  cut(lights, camera, e) {
    lights.flash(e.x, 1, e.z, 2.4, 0.2, AMBER);
    camera.rattle(0.12);
  },
  catch(lights, camera, e) {
    if (e.heavy) camera.shove(DOWN, 2.5);
  },
  loose(lights, camera, e) {
    camera.shove(e.dir, 1.2 + e.power * 4.5);
    camera.back.v += e.power * 1.5;
    camera.rattle(e.power * 0.16);
    if (e.power > 0.3 && e.count) lights.flash(e.x, 1, e.z, 2.2 * e.power, 0.2, AMBER);
  },
  twang(lights, camera, e) {
    lights.flash(e.x, 1, e.z, e.parry ? 3 : 1.3, e.parry ? 0.24 : 0.14, AMBER);
    if (!e.parry) return;
    camera.shove(0, 1.5);
    camera.rattle(0.22);
  },
  chord(lights, camera, e, W) {
    camera.breath.v += 0.9;
    const c = W.cells[e.cell];
    if (!c) return;
    let x = 0,
      z = 0;
    for (const p of c.poly) {
      x += p[0] / c.poly.length;
      z += p[1] / c.poly.length;
    }
    lights.flash(x, 2, z, 5, 0.7, RINGING);
  },
  dash(lights, camera, e) {
    camera.shove(e.dir, 2);
  },
  snip(lights, camera, e) {
    lights.flash(e.x, 1, e.z, 1.6, 0.14, AMBER);
  },
  bump(lights, camera, e) {
    // On the boards it lands; at the rim it hits.
    if (Math.abs(e.x) < 10.6 && Math.abs(e.z) < 5.6) camera.shove(DOWN, e.heavy ? 1.6 : 0.7);
    else if (e.heavy) camera.shove(0, Math.min(1, e.speed / 14) * 1.4);
  },
  hit(lights, camera, e) {
    camera.shove(e.dir, 1 + e.dmg * 0.6);
    camera.rattle(0.1 + e.dmg * 0.05);
    lights.flash(e.x, 1.6, e.z, 2.2, 0.16, PALE);
  },
  die(lights, camera, e) {
    const big = e.kind === 'metronome';
    camera.shove(e.dir, big ? 8 : 3);
    camera.rattle(big ? 1 : 0.3);
    lights.flash(e.x, 2, e.z, big ? 9 : 4, big ? 0.9 : 0.3, GOLD);
  },
  hurt(lights, camera, e, W) {
    camera.shove(Math.atan2(e.z - W.player.z, e.x - W.player.x) + Math.PI, 6);
    camera.rattle(0.6);
  },
  mend(lights, camera, e) {
    lights.flash(e.x, 1.4, e.z, 2.5, 0.6, GOLD);
  },
  tick(lights, camera, e) {
    camera.shove(0, (e.side || 1) * 0.8);
  },
  open(lights, camera, e) {
    lights.flash(e.x, 2, e.z + 2.6, 6, 0.6, GOLD);
    camera.shove(DOWN, 6);
    camera.rattle(0.75);
  },
  jam(lights, camera) {
    camera.shove(0, 4);
    camera.rattle(0.4);
  },
  phase(lights, camera) {
    camera.shove(0, 4);
    camera.rattle(0.35);
  },
};

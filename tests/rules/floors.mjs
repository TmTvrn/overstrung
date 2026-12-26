// Every floor of the tour, no two alike. On every one: strings run rim to rim, the pieces they cut add up to the whole, nobody is ever left in a wall,
// and there is a way to walk from anywhere to anywhere. And what juts in does what it is there for.
import assert from 'node:assert/strict';
import * as arena from '../../src/shared/arena.js';
import { insidePolygon } from '../../src/shared/polygon.js';
import { hyp } from '../../src/shared/math.js';
import { seededRandom } from '../../src/shared/random.js';
import { soundRun } from '../../src/shared/shelter.js';
import { createWorld, step, TUNE } from '../../src/sim/index.js';
import { spawnEnemy } from '../../src/sim/enemies/spawn.js';
import { findSpaces } from '../../src/sim/strings/chords.js';
import { createString } from '../../src/sim/strings/wire.js';
import { TOUR } from '../../src/shared/tour.js';

const { FLOORS, useFloor, depthInside, keepIn, wayTo, sees, onFloor } = arena;
const rand = seededRandom(5);
const spot = (deep = 0.5) => {
  for (;;) {
    const p = { x: rand(-13, 13), z: rand(-8, 8) };
    if (depthInside(p.x, p.z) > deep) return p;
  }
};
const lay = (W, x, z, aim) => {
  const s = createString(W, x, z, aim);
  s.mode = 'set';
  W.strings.push(s);
  return s;
};

const areas = TOUR.map(({ id }) => FLOORS[id].area);
assert.ok(Math.max(...areas) / Math.min(...areas) < 1.2, 'a trap is about as large a share of every floor');

for (const { id } of TOUR) {
  useFloor(id);
  for (const { ax, az, ex, ez, nx, nz } of arena.EDGES)
    assert.ok(onFloor(ax + ex / 2 + nx * 0.02, az + ez / 2 + nz * 0.02), `${id}: in is in`);
  for (let i = 0; i < 600; i++) {
    const W = { id: 1, strings: [] };
    for (let k = 0; k <= i % 4; k++) {
      const { x, z } = spot();
      const s = lay(W, x, z, rand(0, 6.283));
      for (const [ex, ez] of [s.a, s.b]) assert.ok(Math.abs(depthInside(ex, ez)) < 1e-6, `${id}: hooked to the rim`);
      assert.ok(sees(x, z, s.a[0] * 0.999 + x * 0.001, s.a[1] * 0.999 + z * 0.001), `${id}: over nothing but floor`);
    }
    const cells = findSpaces(W);
    const sum = cells.reduce((all, c) => all + c.area, 0);
    assert.ok(Math.abs(sum - arena.FLOOR.area) < 0.3, `${id}: nothing lost and nothing counted twice`);
    const { x, z } = spot(0.05);
    assert.equal(cells.filter(c => insidePolygon(x, z, c.poly)).length, 1, `${id}: always in one space`);
  }
  for (let i = 0; i < 3000; i++) {
    const b = { x: rand(-12, 12), z: rand(-6.6, 6.6), r: rand(0.5, 1.4) };
    if (depthInside(b.x, b.z) < -0.6) continue; // nothing goes that far in one tick
    keepIn(b);
    assert.ok(depthInside(b.x, b.z) > b.r - 0.05, `${id}: clear of every wall`);
  }
  for (let i = 0; i < 150; i++) {
    const a = { ...spot(1), r: 0.9 };
    const b = spot(1);
    let n = 0;
    for (; hyp(a.x - b.x, a.z - b.z) > 0.5; n++) {
      assert.ok(n < 900, `${id}: lost on the way`);
      const way = wayTo(a.x, a.z, b.x, b.z);
      a.x += Math.cos(way) * 0.06;
      a.z += Math.sin(way) * 0.06;
      keepIn(a);
    }
  }
}
console.log('PASS strings, spaces, walls and ways round on every floor');

// One string shuts what a wall makes: [floor, a place inside, where to string from, facing]. Down is toward the camera.
const DOWN = Math.PI / 2;
for (const [id, inside, from, aim] of [
  ['hammers', [-6.9, -4.5], [-6.9, -1.75], DOWN],
  ['hammers', [6.9, -4.5], [6.9, -1.75], DOWN],
  ['keys', [-10.8, -4.5], [-10.8, -3.3], DOWN],
  ['keys', [-5.1, -4.5], [-5.1, -3.3], DOWN],
  ['keys', [2.56, -4.5], [2.56, -3.3], DOWN],
  ['concert', [-11, -3], [-9, -3], 0],
  ['koa', [11, 0], [7.4, 0], 0],
  ['pegs', [-10, -5.9], [-10, -4.7], DOWN],
  ['drum', [10.8, -5], [9, -5], 0],
  ['plectrum', [-11, 0], [-7.8, 0], 0],
  ['path', [-10, 4], [-6.6, 4], 0],
  ['cutaway', [-11, 0], [-8.6, 0], 0],
  ['trapeze', [-9.6, 5.4], [-8, 2.8], DOWN],
  ['shag', [11, 2.5], [9.4, 2.5], 0],
  ['bouts', [-11, 0], [-8.8, 0], 0],
  ['bouts', [7, -6], [7, -3.4], 2.5],
  ['scroll', [3, -5.4], [-0.8, -5], 0],
  ['scroll', [11, -4], [11, -1], DOWN],
  ['case', [9, -4.8], [7.4, -4.8], 0],
  ['case', [9, 0], [7.4, 0], 0],
]) {
  useFloor(id);
  const W = { id: 1, strings: [] };
  lay(W, from[0], from[1], aim);
  const cell = findSpaces(W).find(c => insidePolygon(inside[0], inside[1], c.poly));
  assert.ok(cell.area < TUNE.tuned, `${id}: a corner to be caught in, of ${cell.area.toFixed(0)}`);
}
{
  useFloor('pedals');
  const W = { id: 1, strings: [] };
  const door = lay(W, 0, 0, 0);
  const [left, right] = findSpaces(W);
  assert.ok(door.L < 6.5 && Math.abs(left.area - right.area) < 1, 'a short string shuts the throat of the hourglass');
}
console.log('PASS bays, pens, wings and the throat');

{
  useFloor('hammers');
  assert.ok(!sees(-3, -4, 3, -4) && sees(-3, 3, 3, 3), 'the pillar hides you');
  assert.ok(soundRun([], -3, -4, 1, 0, 6) < 2, '...and stops a crash');
  // Somebody behind it comes round it for you, and doesn't shoot at it meanwhile. A moth goes straight over.
  for (const kind of ['thimble', 'bobbin', 'fork', 'scissors', 'moth']) {
    const W = createWorld({ seed: 3, wave: 4 });
    W.script.wait = 1e9;
    for (let i = 0; i < 5; i++) step(W, { mx: 0, mz: 0, aim: 0 });
    Object.assign(W.player, { x: 5, z: -5, hp: 99, maxHp: 99 });
    const f = spawnEnemy(W, kind, -5, -5);
    let seen = false;
    for (let i = 0; i < 60 * 25 && !seen; i++) {
      step(W, { mx: 0, mz: 0, aim: 0 });
      const blind = !sees(f.x, f.z, W.player.x, W.player.z);
      if (kind !== 'scissors' && blind) assert.ok(!W.events.some(e => e.type === 'spit'), `${kind}: shoots at a wall`);
      seen = !blind && f.x > -4;
    }
    assert.ok(seen, `${kind} finds the way round`);
  }
}
console.log('PASS cover, and getting round it');

// Wire can't be carried from one floor to another, and nobody arrives inside a wall.
for (let seed = 1; seed <= 4; seed++) {
  const W = createWorld({ seed, wave: 4 });
  W.area = 'soundboard'; // as if the last wave of the first stop had just ended
  useFloor('soundboard');
  Object.assign(W.player, { x: 0, z: -5 });
  lay(W, 3, -2, 0.4);
  while (W.wave < 5) step(W, { mx: 0, mz: 0, aim: 0 });
  assert.equal(W.area, 'hammers');
  assert.ok(!W.strings.some(s => s.mode === 'set') && W.cells.length === 1);
  assert.ok(depthInside(W.player.x, W.player.z) > 0.3);
}
console.log('PASS from one floor to the next');

// What every floor does, one after another: node tests/rules/places.mjs
import assert from 'node:assert/strict';
import { createWorld, step } from '../../src/sim/index.js';
import { spawnEnemy } from '../../src/sim/enemies/spawn.js';
import { PLACES } from '../../src/sim/places/index.js';
import { HOLES } from '../../src/sim/places/cutaway.js';
import { shoot } from '../../src/sim/shots.js';
import { createString } from '../../src/sim/strings/wire.js';
import { TOUR } from '../../src/shared/tour.js';

const STILL = { mx: 0, mz: 0, aim: 0, fire: false, dash: false };
/** An empty floor at one of the stops, with these on it, in its third encounter or whichever you say. Nobody new will come. */
function floor(id, who = [], nth = 3) {
  const W = createWorld({ seed: 5, wave: TOUR.findIndex(stop => stop.id === id) * 4 + 1 });
  while (!W.enemies.length) step(W, STILL);
  W.enemies.length = 0;
  W.territory = false;
  W.area = id;
  W.wave = TOUR.findIndex(stop => stop.id === id) * 4 + nth;
  W.finale = nth === 4;
  W.script.fresh = false;
  W.script.group = 2;
  W.script.wait = 1e9;
  W.strings.length = 0;
  W.dirty = true;
  W.strikeAt = 1e9;
  for (const [kind, x, z] of who) Object.assign(spawnEnemy(W, kind, x, z), { enter: 0, ghost: false });
  Object.assign(W.player, { x: 11, z: 3, vx: 0, vz: 0, safe: 0 });
  step(W, STILL);
  return W;
}
function lay(W, x, z, aim) {
  const s = Object.assign(createString(W, x, z, aim), { mode: 'set', la: 1, lb: 1 });
  W.strings.push(s);
  W.dirty = true;
  return s;
}
/** Now, and here. */
function begin(W, where = {}) {
  W.place.mode = 'quiet';
  W.place.wait = 0;
  if (!W.enemies.length) spawnEnemy(W, 'cushion', -11, 5);
  for (const f of W.enemies) if (f.enter) Object.assign(f, { enter: 0, ghost: false });
  step(W, STILL);
  assert.equal(W.place.mode, 'tell', `${W.place.id} warns`);
  Object.assign(W.place, where);
  return W;
}
/** Nobody but the floor makes a move, until it has finished. Everything that was heard on the way. */
function through(W, each = () => {}) {
  const heard = [];
  for (let i = 0; i < 60 * 60; i++) {
    each(W);
    step(W, STILL);
    heard.push(...W.events);
    if (W.place.mode === 'quiet' && W.place.times) return heard;
  }
  return assert.fail(`${W.place.id} never finished`);
}
const hold =
  (...at) =>
  W =>
    W.enemies.forEach((f, i) => {
      if (at[i] && !f.toss) Object.assign(f, { x: at[i][0], z: at[i][1], vx: 0, vz: 0 });
    });
const says = (heard, type) => heard.filter(e => e.type === type);
const hits = heard => says(heard, 'placehit');

// Manners: everybody warns you for a second at least, and is gentle the first time, and quiet on a floor that is being divided.
for (const { id } of TOUR) {
  const what = PLACES[id];
  assert(what && what.tell >= 1 && what.on > 0, `${id} does something`);
  for (const level of ['fierce', 'gentle']) {
    const W = begin(floor(id, [['cushion', 0, 0]]));
    W.rules.tell = level === 'fierce' ? 0.6 : 1.25;
    W.place.mode = 'quiet';
    W.place.wait = 0;
    const heard = [];
    for (let i = 0; i < 60 * 30 && !says(heard, 'placeon').length; i++) {
      Object.assign(W.player, { x: 9, z: 4, safe: 1 });
      step(W, STILL);
      heard.push(...W.events.map(e => ({ ...e, at: W.t })));
    }
    const [on] = says(heard, 'placeon');
    const told = says(heard, 'placetell').at(-1);
    assert(on && on.at - told.at >= 0.99, `${id} is seen coming a clear second ahead`);
  }
  // Stand in the way of it all through the first encounter, and it costs you nothing.
  const W = floor(id, [['cushion', -9, 3]], 1);
  const { hp } = W.player;
  for (let n = 0; n < 3; n++) {
    begin(W);
    for (let i = 0; i < 60 * 14; i++) {
      for (const f of W.enemies) Object.assign(f, { mode: 'reel', modeT: 0, x: -9, z: 3 });
      if (id === 'plectrum') W.player.z = -5;
      if (!W.place.you && W.player.mode === 'free' && id !== 'plectrum')
        Object.assign(W.player, { x: W.place.x, z: W.place.z });
      step(W, STILL);
    }
  }
  assert.equal(W.player.hp, hp, `${id} does you no harm the first time`);
  W.territory = true;
  W.events.length = 0;
  for (let i = 0; i < 60; i++) step(W, STILL);
  assert.equal(W.place.mode, 'quiet', `${id} keeps still while its floor is divided`);
}
// And it shows itself on an empty floor before anybody has landed.
{
  const W = createWorld({ seed: 2, wave: 4 });
  const heard = [];
  while (!W.enemies.length) {
    step(W, STILL);
    heard.push(...W.events);
  }
  assert.equal(says(heard, 'placeon').length, 1);
  assert.equal(says(heard, 'placeoff').length, 1, 'and is done by the time they come');
}

// Lid. The ball bowls somebody over, comes off a wire, and can be kicked.
{
  const W = begin(floor('soundboard', [['thimble', 0, 0]]), { x: -9, z: 0, dir: 0 });
  Object.assign(W.player, { x: 9, z: 6 });
  const wire = lay(W, 5, 0, 0);
  let went = 0;
  const heard = [];
  for (let i = 0; i < 60 * 6; i++) {
    if (W.t < 99 && !went) hold([0, 0])(W);
    step(W, STILL);
    heard.push(...W.events);
    if (hits(W.events).length) went = 1;
    for (const q of W.shots) if (q.ammo === 'castor') assert(q.x < wire.a[0] + 0.3 || q.x < 5.6, 'a wire stops it');
  }
  assert(went && W.enemies[0].hp < 4, 'over it went');
  const ball = W.shots.find(q => q.ammo === 'castor');
  Object.assign(ball, { x: 0, z: 3, vx: 0, vz: 0 });
  Object.assign(W.player, { x: -2, z: 3, cool: 0, safe: 0 });
  step(W, { ...STILL, mx: 1, dash: true });
  for (let i = 0; i < 8; i++) step(W, { ...STILL, mx: 1 });
  assert(ball.mine && ball.vx > 15, 'a dash into it is a kick');
}
// It comes to your wire like anything else that lies about.
{
  const W = begin(floor('soundboard', [['cushion', -11, -6]]), { x: -9, z: 0, dir: 0 });
  Object.assign(W.player, { x: 3, z: 0 });
  const heard = [];
  for (let i = 0; i < 60 * 5; i++) {
    step(W, { ...STILL, aim: Math.PI, fire: true });
    heard.push(...W.events);
  }
  assert(says(heard, 'catch').some(e => e.ammo === 'castor'));
}

// Hammers. Five of them, one after another; one flattens, one rings a trap again, and one of them is as good as a chord to the bell.
{
  const W = begin(floor('hammers', [['bobbin', 6.9, -5]]));
  const under = W.place.falls[2];
  const heard = through(W, hold([under.x, under.z]));
  assert.equal(hits(heard).length, 5);
  assert(W.enemies.length === 0 || W.enemies[0].hp <= 1);
  const due = hits(heard).map(e => e.i);
  assert.deepEqual(due, [0, 1, 2, 3, 4], 'like fingers');
}
{
  const W = floor('hammers', [['cushion', 11, 3]]);
  Object.assign(W.player, { x: 0, z: 3 });
  lay(W, 8.8, 0, 0);
  for (let i = 0; i < 90; i++) {
    hold([10.8, 2])(W);
    step(W, STILL);
  }
  const was = W.enemies[0]?.hp;
  begin(W, {});
  for (const o of W.place.falls) Object.assign(o, { x: 8.8, z: 0 });
  const heard = through(W, hold([10.8, 2]));
  assert(
    says(heard, 'chord').some(e => e.place),
    'the wire was struck, and the trap rang',
  );
  assert(!W.enemies[0] || W.enemies[0].hp < was);
}
{
  const W = begin(floor('hammers', [['bell', 6, -4]], 4));
  const o = W.place.falls[1];
  const { hp } = W.enemies[0];
  through(W, hold([o.x, o.z]));
  assert.equal(W.enemies[0].hp, hp - 1, 'service');
}

// Keys. Off the key, over the wire, and into the trap that was standing open there.
{
  const W = floor('keys', [['cushion', 5, 2]]);
  Object.assign(W.player, { x: 0, z: 5 });
  lay(W, 8.95, 0, 0);
  step(W, STILL);
  begin(W);
  assert.equal(W.place.key, 1, 'the one with somebody on it');
  const heard = through(W, W => W.place.mode === 'tell' && hold([5.6, 2])(W));
  for (let i = 0; i < 60; i++) {
    step(W, STILL);
    heard.push(...W.events);
  }
  assert(says(heard, 'chord').some(e => e.cause === 'close' && e.enemies.length));
}
{
  const W = begin(floor('keys', [['fork', -5, 2]]));
  through(W, W => W.place.mode === 'tell' && hold([-5, 2])(W));
  for (let i = 0; i < 40; i++) step(W, STILL);
  assert(W.enemies[0].stun > 2, 'stuck in the wood by its prongs');
  const { x } = W.player;
  Object.assign(W.player, { x: 0, z: 3 });
  begin(W, { key: 0, x: 0 });
  for (let i = 0; i < 100; i++) step(W, STILL);
  assert(Math.hypot(W.player.x, W.player.z - 3) > 2 && x, 'it throws you too');
  assert.equal(W.player.hp, W.player.maxHp);
}

// Pedals. A trap goes on ringing by itself; lead comes back off the wall; and the Mother chokes.
{
  const W = floor('pedals', [['mother', -9, 0]]);
  Object.assign(W.player, { x: 5, z: 0 });
  lay(W, -6, 0, 0);
  step(W, STILL);
  begin(W);
  let back = 0;
  const heard = through(W, W => {
    if (W.place.mode === 'on' && W.place.t < 0.02) shoot(W, 9, 0, 0, 9, { from: 0 }).tag = true;
    for (const q of W.shots) if (q.tag && q.vx < 0 && !q.mine) back = 1;
    W.player.safe = 1;
    Object.assign(W.enemies[0], { mode: 'aim', modeT: 0.2, wait: 9 });
  });
  assert(back, 'lead comes back for another go');
  assert(says(heard, 'choke').length, 'it gets up her nose');
}
{
  const W = floor('pedals', [['cushion', -9, 0]]);
  Object.assign(W.player, { x: 5, z: 0 });
  lay(W, -8.8, 0, 0);
  W.enemies[0].hp = 99;
  begin(W);
  const heard = through(W, hold([-10.8, 0]));
  assert(says(heard, 'chord').filter(e => e.place).length >= 4, 'nothing dies away');
}
{
  // She has lost a layer and is in the air as it rings again. It must not bring her out of her jump half way: nothing could touch her after that.
  const W = floor('pedals', [['mother', -10.8, 0]]);
  Object.assign(W.player, { x: 5, z: 0 });
  lay(W, -8.8, 0, 0);
  begin(W);
  let jumps = 0;
  through(W, W => {
    const [f] = W.enemies;
    W.player.safe = 1;
    if (f.ghost) jumps++;
    assert(!f.ghost || f.mode === 'vault', 'she comes down again');
    if (W.place.mode !== 'on') return;
    // Shut in until the last tick before a swell, and in that one she goes.
    const next = 0.35 + W.place.swells * 1.15 - W.place.t;
    if (next > 0.06) return;
    Object.assign(f, { x: -10.8, z: 0, hp: 3, stun: 0, mode: 'walk', ghost: false, lost: next < 0.0165 });
    for (const c of W.cells) c.rest = 0;
  });
  assert(jumps, 'and she did jump');
}

// Concert. Twice the pay in the light, and what you throw from it goes through people.
{
  const W = begin(floor('concert', [['thimble', 0, -2]]), { toX: 0, toZ: 0 });
  Object.assign(W.player, { x: 0, z: 2, safe: 1 });
  let paid = 0;
  let through_ = false;
  through(W, W => {
    W.player.safe = 1;
    hold([0, -2])(W);
    if (W.place.mode !== 'on') return;
    if (W.place.t > 1 && W.place.t < 1.02) {
      const s = lay(W, 0, 1, -Math.PI / 2);
      Object.assign(s, { mode: 'hold', loads: 1, pull: 1, bend: [0, 2], square: -Math.PI / 2, dir: [0, -1] });
      Object.assign(W.player, { mode: 'hold', string: s.id });
      shoot(W, 0, 2, 0, 0, { held: s.id, tag: true });
    }
    for (const q of W.shots) if (q.tag && q.charged) through_ = true;
    if (W.place.t > 3 && W.place.t < 3.02) W.enemies[0].hp = 1;
    if (W.place.t > 3.02 && W.enemies[0]) shoot(W, W.enemies[0].x, W.enemies[0].z + 1, -1.57, 20, { mine: true });
    for (const e of W.events) if (e.type === 'die') paid = e.points;
  });
  assert(through_, 'everything behind it');
  assert.equal(paid, 200);
}

// Koa. Up the wood with the surf and back with it, unless there is a wire in the way; and it leaves something behind.
{
  const W = begin(floor('koa', [['cushion', 8, -4]]));
  let [far, back] = [-9, 9];
  const heard = through(W, W => {
    const f = W.enemies[0];
    if (W.place.mode === 'tell') return hold([8, -4])(W);
    f.stun = 1;
    far = Math.max(far, f.z);
    if (W.place.t > 1.8) back = Math.min(back, f.z);
  });
  assert(far > -1, `up it goes, to ${far.toFixed(1)}`);
  assert(back < far - 3, 'and home again');
  assert(
    W.shots.some(q => q.ammo === 'shell' && q.lies),
    'the sea leaves a shell',
  );
  assert(hits(heard).length);
}
{
  const W = floor('koa', [['cushion', 8, -4.4]]);
  lay(W, 8, -1.8, Math.PI / 2);
  begin(W);
  through(W, W => {
    if (W.place.mode === 'tell') return hold([8, -4.4])(W);
    W.enemies[0].stun = 1;
    assert(W.enemies[0].z < -1.8, 'wire holds');
  });
}
{
  const W = begin(floor('koa', [['puffer', 8, -3]], 4));
  const heard = through(
    W,
    W => W.place.t < 0.6 && Object.assign(W.enemies[0], { x: 8, z: -3, air: 1, mode: 'tight', modeT: 0 }),
  );
  assert(says(heard, 'pufferpop').length, 'full of air, it floats, and off it goes');
}

// Pegs. The wire sings, and whoever leant on it is on the other side.
{
  const W = floor('pegs', [['thimble', 2.6, 0]]);
  const s = lay(W, 3.4, 0, 0);
  begin(W, { peg: 1, x: 5.1, z: -5.9 });
  through(W, W => W.place.mode === 'tell' && hold([2.75, 0])(W));
  assert(s.buzz > 4, 'tight');
  for (let i = 0; i < 40; i++) step(W, STILL);
  assert(!W.enemies[0] || W.enemies[0].x > 3.4, 'over the top');
  for (let i = 0; i < 60 * 8; i++) {
    W.player.safe = 1;
    step(W, STILL);
  }
  assert(!W.strings.some(o => o.id === s.id && o.mode === 'set'), 'and then it parts');
}
{
  const W = begin(floor('pegs', [['octopus', 5, -3]], 4), { peg: 1, x: 5.1, z: -5.9 });
  const heard = through(
    W,
    W =>
      W.place.mode === 'tell' && Object.assign(W.enemies[0], { x: 5.1, z: -2.6, ghost: false, mode: 'walk', modeT: 0 }),
  );
  assert(heard && W.enemies[0].mode === 'reel', 'all eight suckers');
}

// Soundhole. Out, and in, and up; and a wire keeps the wind off.
{
  const W = floor('soundhole', [
    ['cushion', -4, 0],
    ['cushion', 6, 0],
  ]);
  Object.assign(W.player, { x: 0, z: 6 });
  lay(W, 3, 0, 0);
  begin(W);
  let far = 0;
  let thrown = false;
  through(W, W => {
    const [f, o] = W.enemies;
    if (W.place.mode === 'tell') return hold([-4, 0], [6, 0])(W);
    f.stun = o.stun = 1;
    far = Math.min(far, f.x);
    assert(Math.abs(o.x - 6) < 0.5, 'nothing gets past a wire');
    if (W.place.k > 0.9 && Math.hypot(f.x, f.z) < 2.6) thrown = true;
  });
  assert(far < -7, 'out');
  assert(thrown && W.enemies[0].toss, 'and in, and up');
}

// Drum. Everybody the ring passes is in the air, wire or no wire; the acorn is yours.
{
  const W = floor('drum', [['thimble', 1.6, 0]]);
  Object.assign(W.player, { x: 9, z: 5 });
  lay(W, 2.6, 0, 0);
  begin(W, { x: -1, z: 0 });
  let up = false;
  const heard = through(W, W => {
    if (W.place.mode === 'tell') hold([1.6, 0])(W);
    if (W.enemies[0]?.toss) up = true;
  });
  for (let i = 0; i < 30; i++) step(W, STILL);
  assert(up && W.enemies[0].x > 2.6, 'over the wire');
  assert(W.shots.some(q => q.ammo === 'acorn' && q.lies));
  assert(says(heard, 'pluck').length, 'and the wire heard it');
}
{
  const W = begin(floor('drum', [['daruma', 3, 0]], 4), { x: -1, z: 0 });
  const heard = through(
    W,
    W => W.place.mode === 'tell' && Object.assign(W.enemies[0], { x: 3, z: 0, mode: 'walk', wait: 9 }),
  );
  assert(says(heard, 'darumaDown').some(e => e.tripped));
}

// Plectrum. Along the edge it goes, with everybody before it, and your wires answer.
{
  const W = floor('plectrum', [
    ['bobbin', 2, -5],
    ['cushion', 5, 4],
  ]);
  Object.assign(W.player, { x: 8, z: 3 });
  lay(W, -4, 0, 0);
  begin(W, { edge: -1, way: 1, x: -14 });
  const heard = through(W, W => W.enemies.length > 1 && W.place.x < 0 && hold([2, -5], [5, 4])(W));
  assert(
    hits(heard).some(e => e.string),
    'the wire is played',
  );
  assert(says(heard, 'strum').length);
  assert(!W.enemies.some(f => f.kind === 'bobbin' && f.hp > 2), 'nobody stands in the way of a plectrum');
}
{
  const W = begin(floor('plectrum', [['kasa', 4, -5]], 4), { edge: -1, way: 1, x: -14 });
  const heard = through(W, W => W.place.x < 2 && Object.assign(W.enemies[0], { x: 4, z: -5, mode: 'aim', modeT: 0 }));
  assert(says(heard, 'kasaFlip').length, 'inside out');
}

// Flower Path. Down with whoever steps on it, and up with them; you too, and not empty-handed; and the lion has a foot in it.
{
  const W = begin(floor('path', [['cushion', -9, 3.5]]), { lift: 0, x: -9, z: 3.5 });
  let gone = false;
  through(W, W => {
    const f = W.enemies[0];
    if (!f) return;
    if (!f.toss) hold([-9, 3.5])(W);
    if (f.ghost) gone = true;
    // while it is away, string the hatch
    if (gone && !W.strings.length) lay(W, -7, 3.5, 0);
  });
  assert(gone);
  assert(
    W.cells.some(c => c.sprung),
    'up it comes, into a trap',
  );
}
{
  const W = begin(floor('path', [['cushion', 9, -5]]), { lift: 1, x: 2.2, z: 0 });
  const heard = through(W, W => {
    if (!W.place.rider && W.place.part !== 'down') Object.assign(W.player, { x: 2.2, z: 0 });
    if (W.place.rider) assert(W.player.safe > 0.4, 'nobody gets at you under there');
  });
  assert(hits(heard).some(e => e.up));
  assert(W.marcato >= 3);
}
{
  const W = begin(floor('path', [['lion', 2.2, 0]], 4), { lift: 1, x: 2.2, z: 0 });
  through(W, W => W.place.part !== 'down' && Object.assign(W.enemies[0], { x: 2.2, z: 0 }));
  assert.equal(W.enemies[0].mode, 'down');
}

// Cutaway. In at one and out at the other: a body, a shot and you.
{
  const [north, south] = HOLES;
  const W = begin(floor('cutaway', [['thimble', north[0], north[1] + 1]]));
  Object.assign(W.player, { x: 8, z: 0 });
  let fast = 0;
  const heard = through(W, W => {
    if (W.place.mode === 'tell') hold([north[0], north[1] + 1])(W);
    if (W.place.mode === 'on' && W.place.t > 3 && W.place.t < 3.02)
      shoot(W, south[0] + 0.9, south[1] - 1.6, Math.PI / 2, 15, { mine: true, tag: true });
    for (const q of W.shots) if (q.tag && q.z < -1) fast = Math.max(fast, Math.hypot(q.vx, q.vz));
    if (W.place.t > 2 && W.enemies[0]) hold([-10, 0])(W);
    if (W.place.t > 4 && W.place.t < 4.02) Object.assign(W.player, { x: north[0], z: north[1] });
  });
  assert(
    hits(heard).some(e => e.enemy),
    'somebody has gone down it',
  );
  assert(fast > 19, 'it comes out louder than it went in');
  assert(hits(heard).some(e => e.you && e.out));
  assert(W.player.z > 0, 'and you are on the other side of the room');
}
{
  const W = begin(
    floor(
      'cutaway',
      [
        ['dice', -0.4, -4.6],
        ['dice', 3, 0],
      ],
      4,
    ),
  );
  through(W, W => W.place.mode === 'tell' && hold([-0.4, -4.5], [3, 0])(W));
  assert(
    W.enemies.every(f => f.free > 0),
    'the cord is over the edge',
  );
}

// Trapeze. Everything slides, and what it slides into hurts; not if there is a wire in your hands.
{
  const W = begin(floor('trapeze', [['thimble', 7, -3]]), { way: 1 });
  Object.assign(W.player, { x: 0, z: -4 });
  let most = 0;
  const heard = through(W, W => {
    if (W.place.mode === 'tell') hold([7, -3])(W);
    W.player.safe = 1;
    if (W.enemies[0]) W.enemies[0].stun = 1;
    most = Math.max(most, W.player.x);
  });
  assert(
    hits(heard).some(e => e.enemy),
    'up against the wall',
  );
  assert(most > 4, `you slid ${most}`);
}
{
  const W = begin(floor('trapeze', [['wah', 6, -2]], 4), { way: 1 });
  const heard = through(W, W => W.place.t < 0.7 && Object.assign(W.enemies[0], { mode: 'waa', modeT: 0 }));
  assert(says(heard, 'wahchoke').length);
}

// Shag. Into the nearest wire, which bites who leans on it; a throw through it goes on as lightning; and the Amp gets it all back up its lead.
{
  const W = floor('shag', [['cushion', 2, 0]]);
  const s = lay(W, 3, 0, 0);
  begin(W, { x: 1, z: 0 });
  let shock = false;
  const heard = through(W, W => {
    hold([2.1, 0])(W);
    if (W.place.mode === 'on' && s.live > W.t && !W.shots.some(q => q.tag))
      shoot(W, 0, 4, 0, 14, { mine: true, tag: true });
    for (const q of W.shots) if (q.tag && q.charged) shock = true;
  });
  assert(says(heard, 'discharge').length, 'it bites');
  assert(shock, 'lightning');
}
{
  const W = floor('shag', [['amp', 0, -3]], 4);
  const s = lay(W, 4, 0, 0);
  begin(W, { x: 3, z: 0 });
  Object.assign(W.player, { x: 10, z: 0 });
  const heard = through(W, W => {
    W.player.safe = 1;
    const f = W.enemies.find(o => o.kind === 'amp');
    if (W.place.mode === 'tell') Object.assign(f, { mode: 'wired', modeT: 0, lead: s.id, leadX: 4, leadZ: 0 });
  });
  assert(says(heard, 'ampopen').length, 'its lid falls open');
}
{
  const W = begin(floor('shag', [['cushion', -11, 0]]), { x: 5, z: 0 });
  Object.assign(W.player, { x: 5.5, z: 0 });
  through(W);
  assert.equal(W.player.hp, W.player.maxHp - 1, 'with no wire near, it takes the nearest body');
}

// Bouts. It takes them along as far as the rim, and plays what it lies across, on both strokes: whoever is shut in behind that hears it twice.
{
  const W = begin(floor('bouts', [['cushion', 5, 2]]), { x: 5, from: 5, way: 1, creep: 1 });
  Object.assign(W.player, { x: -10, z: 3 });
  let far = 0;
  const heard = through(W, W => {
    if (W.place.mode === 'tell') hold([5, 2])(W);
    if (W.enemies[0]) far = Math.max(far, W.enemies[0].z);
  });
  assert(far > 4, 'along it goes');
  assert(
    hits(heard).some(e => e.enemy > 0),
    'and comes up against the rim',
  );
}
{
  const W = floor('bouts', [['thimble', -11, 0]]);
  const s = lay(W, 0, 3, Math.PI / 2);
  begin(W, { x: 5, from: 5, way: 1, creep: 1 });
  Object.assign(W.player, { x: -4, z: -3 });
  const heard = through(W, hold([-11, 0]));
  assert.equal(hits(heard).filter(e => e.string === s.id).length, 2, 'once down, once up');
}
{
  const W = begin(floor('bouts', [['cushion', -11, 0]]), { x: 5, from: 5, way: 1, creep: 1 });
  through(W, W => {
    hold([-11, 0])(W);
    if (W.place.mode === 'tell') Object.assign(W.player, { x: 5, z: 3 });
  });
  assert.equal(W.player.hp, W.player.maxHp - 1, 'the same goes for you');
}

// Scroll. Off its feet and into the wall; you go on going; and lead gets faster the further it runs.
{
  const W = begin(floor('scroll', [['cushion', -6, 3]]), { x: -6 });
  Object.assign(W.player, { x: 11, z: 5 });
  let pushed = false;
  const heard = through(W, W => {
    const f = W.enemies[0];
    if (W.place.mode === 'tell') hold([-6, 3])(W);
    if (W.place.mode === 'on' && W.place.t > 1 && !pushed) {
      pushed = true;
      Object.assign(f, { vx: 0, vz: 14 });
    }
  });
  assert(
    hits(heard).some(e => e.enemy > 0),
    'into the wall',
  );
}
{
  const W = begin(floor('scroll', [['cushion', -11, 5]]), { x: 0 });
  const p = W.player;
  const RUN = { mx: 1, mz: 0, aim: 0, fire: false, dash: false };
  while (W.place.mode !== 'on' || W.place.t < 1) step(W, STILL);
  Object.assign(p, { x: -8, z: 5, vx: 0, vz: 0 });
  for (let i = 0; i < 60; i++) step(W, RUN);
  const at = p.x;
  shoot(W, p.x, 2, 0, 14, { mine: true, tag: true });
  let best = 0;
  for (let i = 0; i < 30; i++) {
    step(W, STILL);
    for (const q of W.shots) if (q.tag) best = Math.max(best, Math.hypot(q.vx, q.vz));
  }
  assert(p.x > at + 1.2, 'no stopping');
  assert(best > 15, 'and lead that gathers way');
}

// Case. The snow comes down along the back, on whoever is there. Then the lights go over, ring what is wired, and charge what goes through them.
{
  const W = floor('case', [['cushion', -4, -5]]);
  const s = lay(W, 0, 2, 0);
  begin(W);
  Object.assign(W.player, { x: 8, z: 6 });
  let bolts = false;
  const heard = through(W, W => {
    if (W.place.mode === 'tell') hold([-4, -5])(W);
    if (W.place.mode === 'on' && W.place.lit > 0.9 && !W.shots.some(q => q.tag))
      shoot(W, -9, W.place.z - 4, Math.PI / 2, 16, { mine: true, tag: true });
    for (const q of W.shots) if (q.tag && q.charged) bolts = true;
  });
  assert(
    hits(heard).some(e => e.enemy > 0),
    'under it',
  );
  assert.equal(hits(heard).filter(e => e.string === s.id).length, 1, 'a wire hums once as they pass');
  assert(bolts, 'lightning');
}
{
  const W = begin(floor('case', [['cushion', -11, 3]]));
  through(W, W => W.place.mode === 'tell' && Object.assign(W.player, { x: 2, z: -5 }));
  assert.equal(W.player.hp, W.player.maxHp - 1, 'not where to be standing');
}
console.log('ok   what every floor does');

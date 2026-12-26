/* The loop, the blending and the settings, without a browser: node tests/rules/loop.mjs */
import { createWorld, step, DT } from '../../src/sim/index.js';
import { createBot } from '../../src/dev/bot/index.js';
import { Interpolation } from '../../src/game/interpolation.js';
import { GameLoop } from '../../src/game/loop.js';

let failed = 0;
const ok = (name, pass, note = '') => {
  if (!pass) failed++;
  console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}${note ? `  (${note})` : ''}`);
};

// A fight, seen between ticks.
{
  const W = createWorld({ seed: 185 });
  const bot = createBot({ skill: 0.85, seed: 185 });
  const blend = new Interpolation();
  const first = new Map();
  const near = (a, b) => Math.abs(a - b) < 1e-9;
  let off = 0;
  let swapped = 0;
  let emitted = 0;
  let heard = 0;
  blend.take(W);
  for (let i = 0; i < 4000; i++) {
    const { x } = W.player;
    step(W, bot(W));
    emitted += W.events.length;
    blend.take(W);
    if (!near(blend.show(W, 0).player.x, x) || !near(blend.show(W, 0.5).player.x, (x + W.player.x) / 2)) off++;
    const F = blend.show(W, 1);
    heard += F.heard.length;
    F.enemies.forEach((f, n) => {
      if (!near(f.x, W.enemies[n].x) || !near(f.z, W.enemies[n].z)) off++;
      if (first.has(f.id) && first.get(f.id) !== f) swapped++;
      first.set(f.id, f);
    });
    blend.done();
  }
  ok('a blended world lands exactly on the ticks', off === 0);
  ok('things keep their identity', swapped === 0, `${first.size} creatures`);
  const q = { id: 1, x: 0, z: 0, mine: false, held: 0, spent: 0 };
  const only = { ...W, enemies: [], strings: [], shots: [q], events: [] };
  blend.take(only);
  Object.assign(q, { x: 5, mine: true });
  blend.take(only);
  ok('a batted shot leaves from the string, not from before it', blend.show(only, 0.5).shots[0].x === 5);
  ok('no event is lost or told twice', heard === emitted, `${heard}`);
}

// Ten seconds on different screens.
for (const [name, frame] of [
  ['60', () => 1 / 60],
  ['60, with a jittery clock', i => 1 / 60 + Math.sin(i * 7) * 0.0003],
  ['144', () => 1 / 144],
  ['30', () => 1 / 30],
]) {
  let ticks = 0;
  let uneven = 0;
  let clock = 0;
  let now = 0;
  let before = 0;
  globalThis.requestAnimationFrame = () => {};
  const loop = new GameLoop(
    () => ticks++,
    (k, dt) => {
      const seen = (ticks - 1 + k) * DT; // the moment on screen
      if (now > 0.2 && Math.abs(seen - before - dt) > 1e-6) uneven++;
      before = seen;
      clock += dt;
    },
  );
  for (let i = 0; now < 10; i++) loop.next((now += frame(i)) * 1000);
  ok(`motion is even at ${name} Hz`, uneven === 0 && Math.abs(ticks * DT - clock) < 0.02, `${ticks} ticks`);
}

// Settings survive nonsense.
{
  const store = { 'overstrung.settings': '{"quality":"low","shake":7,"keys":{"up":[]},"music":0.25,"ghost":1}' };
  globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => (store[k] = v) };
  const { Settings, defaults } = await import('../../src/game/settings.js');
  const s = new Settings();
  ok('good choices are kept', s.now.quality === 'low' && s.now.music === 0.25);
  ok('bad ones fall back', s.now.shake === defaults().shake && s.now.keys.up.length === 2 && !('ghost' in s.now));
  let told = 0;
  s.tell(() => told++);
  ok('a change is told and saved', s.set('shake', 0.5) && told === 2 && new Settings().now.shake === 0.5);
  ok('a wrong change is refused', !s.set('shake', 'lots') && !s.set('nothing', 1) && s.now.shake === 0.5);
  store['overstrung.settings'] = '{{{';
  ok('a broken save is survived', new Settings().now.quality === defaults().quality);
}
console.log(failed ? `${failed} FAILED` : 'PASS');
process.exit(failed ? 1 : 0);

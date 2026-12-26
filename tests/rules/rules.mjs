/* The promises the rules make to a player's hands, each tried on its own.   node tests/rules/rules.mjs */
import { segmentCrossing } from '../../src/sim/geometry.js';
import { createWorld, step, shoot, DT, TUNE } from '../../src/sim/index.js';
import { spawnEnemy } from '../../src/sim/enemies/spawn.js';
import { nearestOnSegment } from '../../src/sim/geometry.js';
import { createBot } from '../../src/dev/bot/index.js';
import { depthInside } from '../../src/shared/arena.js';
import { TrapPlan } from '../../src/view/effects/trap-plan.js';

let failed = 0;
const ok = (name, pass, note = '') => {
  if (!pass) failed++;
  console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}${note === '' ? '' : `  (${note})`}`);
};
const UP = -Math.PI / 2;
const hands = (o = {}) => ({ mx: 0, mz: 0, aim: UP, fire: false, dash: false, ...o });
/** An empty floor with you at (x,z), and nobody coming. */
function alone(x = 0, z = 3, o = {}) {
  const W = createWorld({ seed: 1, ...o });
  W.script.wait = 1e9;
  Object.assign(W.player, { x, z, safe: 0 });
  W.tally.chords = 1; // not the first trap of the night, which is given longer
  return W;
}
/** Steps until `when` or the ticks run out, and returns every event on the way. */
function run(W, ticks, input = {}, when = () => false) {
  const heard = [];
  for (let i = 0; i < ticks && !when(); i++) {
    step(W, hands(typeof input === 'function' ? input(i) : input));
    heard.push(...W.events);
  }
  return heard;
}
const has = (events, type) => events.some(e => e.type === type);
/** A string across the floor in front of you, standing or in your hands. */
function strung(W, hold = false) {
  run(W, 60, { fire: true }, () => W.player.mode === 'hold');
  if (!hold) run(W, 2);
  for (const s of W.strings) s.age = 9;
  return W.strings.at(-1);
}
/** A creature already on the floor. */
function put(W, kind, x, z, o = {}) {
  spawnEnemy(W, kind, x, z);
  return Object.assign(W.enemies.at(-1), { ghost: false, enter: 0, wait: 99 }, o);
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const toLine = (x, z, { a, b, L }) => Math.abs((b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0])) / L;

// ── Hands ───────────────────────────────────────────────────────────────────
{
  const W = alone();
  run(W, 1, { dash: true, mx: 1 });
  const heard = run(W, 20, i => ({ fire: i === 6 })); // a tap, four ticks before the dash is over
  ok('a tap of fire just before a dash ends still fires', has(heard, 'fire'));
}
{
  const W = alone();
  const heard = run(W, 90, i => ({ dash: i === 0 || i === 20, mx: 1 }));
  ok('one far too early is forgotten', heard.filter(e => e.type === 'dash').length === 1);
}
{
  const W = alone();
  run(W, 1, { dash: true, mx: 1 });
  run(W, 99, {}, () => W.player.cool < 0.1);
  ok(
    'a dash asked for a moment early comes when it can',
    has(
      run(W, 9, i => ({ dash: i === 0, mx: -1 })),
      'dash',
    ),
  );
}
{
  const W = alone();
  W.hitstop = 0.1;
  ok(
    'a tap while the world is stopped is not lost',
    has(
      run(W, 12, i => ({ fire: i === 1 })),
      'fire',
    ),
  );
}
{
  const W = alone();
  const s = strung(W);
  run(W, 60, { mz: 1 }, () => toLine(W.player.x, W.player.z, s) > TUNE.grab + 0.1);
  const heard = run(W, 2, { mz: 1, fire: true });
  ok('a string you have only just left can still be taken', has(heard, 'pluck') && W.player.string === s.id);
}
{
  const W = alone();
  strung(W);
  run(W, 30, { mz: 1 });
  ok('one you left a while ago cannot', has(run(W, 1, { fire: true }), 'fire'));
}
{
  const W = alone();
  run(W, 3, { fire: true });
  const heard = run(W, 1, { fire: true, dash: true, mx: 1 });
  const mode = W.player.mode;
  run(W, 30);
  ok('a dash breaks out of stringing', has(heard, 'dash') && mode === 'dash');
  ok('and the string lands without you', W.strings[0]?.mode === 'set');
}
{
  const W = alone();
  strung(W, true);
  const x0 = W.player.z;
  run(W, 10, { fire: true, dash: true });
  ok('a dash with a slack string in hand goes where you look', x0 - W.player.z > 2);
}
{
  const off = (level, wide) => {
    const W = alone(0, 1.5, { level });
    const s = strung(W, true);
    run(W, 90, { fire: true, mz: 1 });
    shoot(W, s.bend[0], s.bend[1], 0, 0, { held: s.id });
    const x = s.bend[0];
    put(W, 'thimble', x + wide, -3, { mode: 'reel', stun: 9 });
    const e = run(W, 1).find(e => e.type === 'loose');
    return Math.abs(e.dir - UP);
  };
  const near = off('true', 1.25);
  ok('a throw that would barely miss is nudged, a little', near > 0.005 && near <= 0.06, near.toFixed(3));
  ok('one that would hit, or miss by far, is left alone', off('true', 0.3) < 1e-6 && off('true', 4) < 1e-6);
  ok('and none are on fierce', off('fierce', 1.25) < 1e-6);
}

// ── Things that move ────────────────────────────────────────────────────────
{
  let through = 0;
  for (const speed of [9, 40, 90, 200, 500])
    for (let k = 0; k < 10; k++) {
      for (const hold of [false, true]) {
        const W = alone(0, 5.5);
        strung(W, hold);
        W.player.safe = 99;
        shoot(W, 0.3, -6 + k * 0.07, Math.PI / 2, speed);
        const heard = run(W, 90, { fire: hold });
        if (!has(heard, 'twang') && !has(heard, 'catch')) through++;
      }
      const W = alone(0, 5.5);
      put(W, 'thimble', 0, -1 + k * 0.21, { mode: 'reel', stun: 9 });
      shoot(W, 0, -6, Math.PI / 2, speed, { mine: true });
      if (!has(run(W, 90), 'hit')) through++;
    }
  ok('no shot is too fast for a string or an enemy', through === 0, `${through} of 150 got through`);
}
{
  let out = 0;
  let old = 0;
  for (let k = 0; k < 40; k++) {
    const W = alone();
    const q = shoot(W, 0, 0, k * 0.157, 300, { mine: true, heavy: k % 2 === 0 });
    run(W, 420, {}, () => {
      if (Math.abs(q.x) > 12 || Math.abs(q.z) > 7) out++;
      return !W.shots.length;
    });
    old += W.shots.length;
  }
  ok('no shot leaves the floor, or stays on it for ever', !out && !old);
}
{
  const W = alone(0, 5.5);
  put(W, 'thimble', 0, -2, { mode: 'reel', stun: 9 });
  const q = shoot(W, 0.4, -6, Math.PI / 2, 30, { mine: true });
  run(W, 60, {}, () => q.spent > 0);
  const seen = q.spent > 0 && q.vz < 0;
  run(W, 60);
  ok('lead glances off what it hits, and is soon gone', seen && !W.shots.length);
}
{
  const W = alone(0, 6);
  const [a, b] = [put(W, 'marble', -3, 0, { vx: 12, vz: 0 }), put(W, 'marble', 3, 0.5, { vx: -6, vz: 0 })];
  let least = 9;
  run(W, 40, {}, () => {
    least = Math.min(least, dist(a, b));
    return false;
  });
  ok('marbles knock each other back', a.vx < 0 && b.vx > 0 && least > 1.6, `closest ${least.toFixed(2)} of 1.9`);
}
{
  const W = alone(0, 6);
  put(W, 'metronome', 0, 0, { mode: 'sweep', x: -0.8, z: -4.7, late: true, arm: 1.5, lift: 0, rest: -99 });
  const q = shoot(W, -0.6, 0, UP, 30, { mine: true, heavy: true, r: 0.95 });
  run(W, 30, {}, () => q.vz > 0);
  ok('a marble thrown at the Metronome comes back off it', q.vz > 5 && q.z > -3);
}
{
  const W = alone(-8, 5);
  put(W, 'marble', -4, 0, { vx: 13, vz: 0 });
  const t = put(W, 'thimble', 0, 0.2);
  run(W, 30, {}, () => t.mode === 'reel');
  ok('a charging marble bowls a thimble over', t.mode === 'reel' && t.vx > 3);
}
{
  const W = alone(0, 3);
  const s = strung(W);
  const m = put(W, 'marble', -3, s.a[1] - 2, { vx: 6, vz: 6 });
  run(W, 60, {}, () => m.vz < 0);
  ok('one that glances off a string comes away turning', m.vz < 0 && Math.abs(m.twist) > 0.5, m.twist.toFixed(1));
}
{
  // Whole fights, and a madman's hands: is anything ever where it can't be?
  let ticks = 0;
  let deepest = 0;
  const bad = {};
  const since = new Map();
  /** Something wrong for a moment is a collision. For a quarter of a second, it is a bug. */
  const watch = (what, key, wrong) => {
    if (!wrong) return since.delete(what + key);
    const n = (since.get(what + key) || 0) + 1;
    since.set(what + key, n);
    if (n > 15) bad[what] ??= key;
  };
  for (let seed = 1; seed <= 40; seed++) {
    const encore = seed % 4 === 0;
    const W = createWorld({ seed, wave: encore ? 6 : seed % 4, encore });
    const bot = createBot({ skill: [0.85, 0.5, 0.15][seed % 3], seed });
    let r = seed;
    const chance = () => (r = (r * 16807) % 2147483647) / 2147483647;
    let I = hands();
    since.clear();
    const rest = new Map();
    for (let i = 0; i < 3000 && W.mode === 'play'; i++, ticks++) {
      if (seed % 2) I = bot(W);
      else {
        if (chance() < 0.08)
          I = hands({ mx: chance() * 2 - 1, mz: chance() * 2 - 1, aim: chance() * 7, fire: chance() < 0.5 });
        I.dash = chance() < 0.02;
      }
      W.player.hp = 5;
      step(W, I);
      // A caught marble may return to the same spot after a long flight.
      // Only consecutive ticks on the floor can be a jam.
      for (const f of W.enemies) if (f.ghost) rest.delete(f.id);
      if (W.hitstop > 0) continue; // held, nobody can get out of anybody's way
      const enemies = W.enemies.filter(f => !f.ghost);
      for (const f of enemies) {
        const at = `${f.kind} ${f.id}, seed ${seed}`;
        for (const o of enemies)
          if (o.id > f.id) {
            const deep = f.r + o.r - dist(f, o);
            deepest = Math.max(deepest, deep);
            watch('enemies inside each other', `${at} ${o.id}`, deep > 0.15);
          }
        if (f.kind === 'metronome') continue;
        watch('an enemy out of the rim', at, depthInside(f.x, f.z) < f.r - 0.03);
        // A moth at its meal has hold of the wire. Nothing else may be in one.
        for (const s of W.strings)
          if (s.mode === 'set' && f.mode !== 'snip' && f.mode !== 'chew')
            watch('an enemy standing in a string', `${at} ${s.id}`, nearestOnSegment(f.x, f.z, s.a, s.b).d < f.r * 0.5);
        // Behind wires of yours it can only wait at them. That is what they are for.
        const { x, z } = W.player;
        if (W.strings.some(s => s.mode !== 'gone' && segmentCrossing([f.x, f.z], [x, z], s.a, s.b))) rest.delete(f.id);
        const h = rest.get(f.id);
        if (!h || dist(f, h) > 0.4 || h.mode !== f.mode || f.stun > 0) rest.set(f.id, { ...f, at: W.t });
        else if (W.t - h.at > 5) bad['an enemy going nowhere'] ??= at;
      }
      for (const q of W.shots)
        watch(
          'a shot going nowhere',
          `${q.id}, seed ${seed}`,
          !q.held && !q.lies && !q.spent && Math.hypot(q.vx, q.vz) < 1,
        );
    }
  }
  const all = Object.entries(bad).map(([what, where]) => `${what}: ${where}`);
  ok('nothing overlaps, jams or escapes', !all.length, all[0] || `${ticks} ticks, deepest ${deepest.toFixed(2)}`);
}

// ── The trap ────────────────────────────────────────────────────────────────
{
  const W = createWorld({ seed: 2 });
  run(W, 240, {}, () => W.t > 3);
  const heard = run(W, 60, { fire: true });
  const chord = heard.find(e => e.type === 'chord');
  ok('the first string of the night can close a trap', chord?.cause === 'close' && has(heard, 'die'));
  run(W, 120);
  ok('and the old string goes after it', !W.strings.some(s => s.old && s.mode === 'set'));
}
{
  const W = alone(-7, 2);
  const aim = Math.PI * 0.75; // the near left corner
  put(W, 'thimble', -10, 5, { mode: 'reel', stun: 99 });
  run(W, 40, i => ({ fire: i < 2, aim }));
  ok('shut in by one string, a thimble is done for', !W.enemies.length, W.cells.map(c => c.area | 0).join());
}
{
  const W = alone(-7, 2);
  const aim = Math.PI * 0.75;
  run(W, 40, i => ({ fire: i < 2, aim }));
  Object.assign(W.player, { x: -9.5, z: 3.5 });
  put(W, 'thimble', -10.8, 5.8, { mode: 'reel', stun: 99 });
  const inside = run(W, 30);
  const held = W.cells.some(c => c.held);
  const out = run(W, 60, { mx: 1, mz: -1 });
  ok('shut in with it, nothing rings until you step out', !has(inside, 'chord') && held && has(out, 'chord'));
}
{
  const W = alone(-6.4, 1.4);
  const aim = Math.PI * 0.75;
  put(W, 'scissors', -10, 5, { stun: 99, mode: 'reel' });
  const first = run(W, 40, { fire: true, aim });
  run(W, 60, { fire: true, aim, mx: 1, mz: -1 });
  const open = W.strings.some(s => s.drawn) && !W.cells.some(c => c.enemies.length && c.area < TUNE.tuned);
  const again = run(W, 14, { aim });
  ok('drawn, a string is open; let go, it shuts', has(first, 'chord') && open && has(again, 'chord'));
}
{
  const W = alone(-7, 2);
  const aim = Math.PI * 0.75;
  put(W, 'scissors', -10, 5, { stun: 99, mode: 'reel' });
  run(W, 40, i => ({ fire: i < 2, aim }));
  W.player.x = 0;
  shoot(W, 0, -5, Math.PI * 0.75, 30, { mine: true });
  ok('a passing shot rings nothing', !has(run(W, 60), 'chord'));
}
{
  const W = alone(-6.4, 1.4);
  const f = put(W, 'cushion', -9.6, 4.6);
  shoot(W, -6, 1, Math.PI * 0.75, 30, { mine: true });
  const lead = run(W, 20);
  const stuck = has(lead, 'stick') && f.stuck === 1 && !f.dead;
  run(
    W,
    60,
    i => ({ fire: i < 2, aim: Math.PI * 0.75 }),
    () => f.dead,
  );
  ok(
    'lead only sticks in a pincushion; a trap bursts it, and the pins are yours',
    stuck && f.dead && W.shots.some(q => q.pin && q.mine),
  );
}

{
  // the room helps: whatever only a trap can beat, left loose, ends in a lane that one more string finishes
  let fell = 0;
  let rang = 0;
  let closed = 0;
  for (const kind of ['cushion', 'key'])
    for (let k = 0; k < 10; k++) {
      const W = alone(k - 5, 4);
      W.strings.length = 0; // without the one the night begins with
      W.dirty = true;
      const f = put(W, kind, k * 1.6 - 8, -3);
      const hush = () => ((W.player.safe = 9), (W.shots.length = 0), {});
      const old = () => W.strings.some(s => s.old && s.mode === 'set');
      if (has(run(W, 60 * 34, hush), 'bite')) rang++;
      const heard = run(W, 60 * 4, hush, old);
      if (old()) fell++;
      if (has(heard, 'chord')) rang++;
      const p = W.player;
      run(
        W,
        40,
        i => ({ ...hush(), fire: i < 2, aim: Math.atan2(f.z - p.z, f.x - p.x) }),
        () => f.dead,
      );
      if (f.dead && kind === 'cushion') closed++;
    }
  ok('left loose too long, it is given a lane, which does not ring by itself', fell === 20 && !rang, `${fell} of 20`);
  ok('and one string aimed at a pincushion nearly always finishes it', closed >= 8, `${closed} of 10`);
}
{
  const W = alone(-7, 2);
  run(W, 40, i => ({ fire: i < 2, aim: Math.PI * 0.75 }));
  W.player.x = 0;
  const f = put(W, 'metronome', -10, 5, { mode: 'open', modeT: -99, burst: 9 });
  ok('nothing rings for the Metronome', !has(run(W, 20), 'chord') && f.hp === f.maxHp);
}
// The chalk says so beforehand: a press that will close a trap is marked.
{
  const chalk = (W, aim) => {
    const plan = new TrapPlan();
    W.player.aim = aim;
    plan.look(W);
    return plan.on === 1;
  };
  const lay = (W, x, z, aim) => {
    Object.assign(W.player, { x, z, byT: 0 });
    run(W, 40, i => ({ fire: i < 2, aim }));
  };
  const closes = (W, aim) =>
    run(W, 40, i => ({ fire: i < 2, aim })).some(e => e.type === 'chord' && e.cause === 'close');
  const DOWN = Math.PI / 2;
  {
    const W = alone();
    lay(W, -6, 0, 0); // one string upright, and you just past its reach, still remembering it
    put(W, 'thimble', -9, 5, { mode: 'reel', stun: 99 });
    Object.assign(W.player, { x: -7.5, z: 3, byT: TUNE.late, by: W.strings.at(-1).id });
    const along = chalk(W, 0);
    const across = chalk(W, DOWN);
    ok('across a string just left, the chalk marks the trap the press will close', across && !along && closes(W, DOWN));
  }
  {
    const W = alone();
    lay(W, 3, 5, DOWN); // the oldest, which runs through the corner to come
    lay(W, -6, 0, 0);
    lay(W, 3, -5, DOWN);
    put(W, 'thimble', -9, 4, { mode: 'reel', stun: 99 });
    Object.assign(W.player, { x: -7.5, z: 2, byT: 0 });
    ok('it marks a trap that only closes once the oldest string lets go', chalk(W, DOWN) && closes(W, DOWN));
  }
}

// ── Fairness ────────────────────────────────────────────────────────────────
{
  let hurts = 0;
  for (const kind of ['thimble', 'marble', 'scissors']) {
    const W = alone(0, 0);
    spawnEnemy(W, kind, 0.2, 0);
    if (has(run(W, 72), 'hurt')) hurts++;
  }
  ok('nothing hurts you by landing on you', hurts === 0);
}
{
  const W = alone(0, 0);
  const at = [];
  run(W, 400, () => {
    put(W, 'marble', W.player.x + 1.8, W.player.z, { vx: -13, vz: 0, calm: 0 });
    if (W.enemies.length > 1) W.enemies.shift();
    shoot(W, W.player.x, W.player.z - 1.2, Math.PI / 2, 8);
    if (has(W.events, 'hurt')) at.push(W.t);
    return {};
  });
  const gaps = at.slice(1).map((t, i) => t - at[i]);
  ok('mercy holds, whatever comes', at.length > 1 && Math.min(...gaps) >= 1.5 - DT, gaps.map(g => g.toFixed(2)).join());
}
{
  const W = alone(0, 0);
  const q = shoot(W, 0, -0.5, Math.PI / 2, 0.6);
  W.player.safe = 0.1;
  run(W, 30);
  ok('a shot that went through you in that time stays gone by', W.player.hp === 5 && q.past);
}
{
  const warned = {};
  // Compare ordinary attacks. Champions have their own longer tells.
  const solo = [0, 1, 4, 6, 7, 8, 13];
  for (let seed = 1; seed <= solo.length * 2; seed++) {
    const W = createWorld({ seed, wave: solo[seed % solo.length] });
    const began = new Map();
    run(W, 2400, () => {
      W.player.hp = 5;
      for (const f of W.enemies) {
        const was = began.get(f.id);
        if (was?.mode === f.mode) continue;
        const struck = { aim: 'spit', wind: 'roll', squash: 'puff', open: 'snip' }[was?.mode];
        if (struck === f.mode) (warned[f.kind] ??= []).push(W.t - was.t);
        began.set(f.id, { mode: f.mode, t: W.t });
      }
      return {};
    });
  }
  const spread = Object.values(warned).map(a => Math.max(...a) - Math.min(...a));
  const least = Math.min(...Object.values(warned).flat());
  ok(
    'every attack warns you, for the same time every time',
    spread.length === 7 && Math.max(...spread) < 3 * DT && least > 0.6,
    Object.entries(warned)
      .map(([kind, a]) => `${kind} ${a[0].toFixed(2)} s`)
      .join(', '),
  );
}

// ── Levels, the tally, the encore ───────────────────────────────────────────
{
  const hp = level => createWorld({ level }).player.maxHp;
  ok(
    'three levels, and the true one is the default',
    hp('gentle') > hp('true') && hp('true') > hp('fierce') && hp() === 5,
  );
}
{
  const W = createWorld({ seed: 3 });
  const bot = createBot({ skill: 0.85, seed: 3 });
  const n = {};
  while (W.mode === 'play') {
    step(W, bot(W));
    for (const e of W.events) n[e.type] = (n[e.type] || 0) + 1;
  }
  const T = W.tally;
  ok(
    'the tally adds up',
    T.chords === n.chord && T.catches === n.catch && T.hurts === (n.hurt || 0) && T.best > 0 && T.time > 30,
    JSON.stringify(T),
  );
}
{
  const waves = seed => {
    const W = createWorld({ seed, encore: true });
    const names = [];
    const bot = createBot({ skill: 0.85, seed });
    let won = false;
    for (let i = 0; i < 60 * 330 && names.length < 9; i++) {
      W.player.hp = 5;
      step(W, bot(W));
      for (const e of W.events)
        if (e.type === 'wave') names.push(e.name);
        else won ||= e.type === 'won';
    }
    return !won && names.length > 5 && names[3] === names[7 % names.length] ? names.length : 0;
  };
  ok('an encore goes on, and the Metronome with it', waves(1) > 7, `${waves(1)} waves`);
}
console.log(failed ? `${failed} FAILED` : 'PASS');
process.exit(failed ? 1 : 0);

import { TOUR_TICKS } from '../tools/tour-limit.mjs';
import { FLOOR, depthInside } from '../src/shared/arena.js';
import { BOSS_START } from '../src/shared/tour.js';
/* Does it hold together? Rules first, in the dark; then a real page with a real mouse.
   node tests/game.mjs [rules] [guard] [balance] [page] [wires] [--quick]   Name parts to run them side by side. */
import { createWorld, step, shoot, TUNE } from '../src/sim/index.js';
import { createBot } from '../src/dev/bot/index.js';
import { openGame } from '../tools/browser.mjs';
const parts = process.argv.slice(2).filter(a => !a.startsWith('--'));
const want = part => !parts.length || parts.includes(part);
let failed = 0;
const ok = (name, pass, note = '') => {
  if (!pass) failed++;
  console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}${note ? `  (${note})` : ''}`);
};
const idle = (o = {}) => ({ mx: 0, mz: 0, aim: -Math.PI / 2, fire: false, dash: false, ...o });

// 1. Hammer it with nonsense.
if (want('rules')) {
  let bad = '',
    n = 0;
  for (let seed = 1; seed <= 80 && !bad; seed++) {
    const W = createWorld({ seed, wave: seed % (BOSS_START + 1) });
    let r = seed,
      I = idle();
    const R = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 1500 && !bad; i++, n++) {
      if (R() < 0.08) I = { mx: R() * 2 - 1, mz: R() * 2 - 1, aim: R() * 7 - 3.5, fire: R() < 0.55 };
      I.dash = R() < 0.02;
      W.player.hp = 5;
      try {
        step(W, I);
      } catch (e) {
        bad = `seed ${seed} tick ${i}: ${e.message}`;
        break;
      }
      const p = W.player,
        tile = W.cells.reduce((s, c) => s + c.area, 0);
      if (![p.x, p.z].every(Number.isFinite) || depthInside(p.x, p.z) < 0.4) bad = `player out at seed ${seed}`;
      if (W.strings.filter(s => !s.old && (s.mode === 'set' || s.mode === 'hold')).length > TUNE.most)
        bad = 'too many strings';
      if (Math.abs(tile - FLOOR.area) > 0.3) bad = `spaces do not tile: ${tile}`;
    }
  }
  ok('random hands never break the rules', !bad, bad || `${n} ticks`);
}

// 2. A string protects you from its far side only.
if (want('guard')) {
  const alone = () => {
    const W = createWorld({ seed: 1 });
    step(W, idle());
    W.enemies = [];
    Object.assign(W.player, { x: 0, z: 0, vx: 0, vz: 0, safe: 0 });
    return W;
  };
  const run = (z, strung) => {
    const W = alone();
    if (z !== null)
      W.strings.push({
        id: 900,
        a: [-12, z],
        b: [12, z],
        o: [0, z],
        mode: 'set',
        la: 1,
        lb: 1,
        A: 12,
        B: 12,
        L: 24,
        bend: [0, z],
        at: 0.5,
        pull: 0,
        dir: [0, -1],
        amp: 0,
        note: 38,
        loads: 0,
        wear: 0,
        age: 9,
        gone: 0,
      });
    shoot(W, 0, -4, Math.PI / 2, 9.5);
    const hp = W.player.hp;
    let parry = false;
    for (let i = 0; i < 50; i++) {
      W.enemies = [];
      const q = W.shots[0];
      step(W, idle({ fire: !!strung && !!q && Math.hypot(q.x, q.z) < strung }));
      parry ||= W.events.some(e => e.type === 'twang' && e.parry);
    }
    return [hp - W.player.hp, parry];
  };
  ok('shot hits you in the open', run(null)[0] === 1);
  ok('a string in front saves you', run(-0.7)[0] === 0);
  ok('a string at your back does not', run(0.7)[0] === 1);
  ok('stringing at the last instant parries', run(null, 1.2)[0] === 0 && run(null, 1.2)[1]);
}

// 3. A good player wins, a poor one struggles, and nobody wins by standing still.
if (want('balance')) {
  const N = process.argv.includes('--quick') ? 12 : 40,
    play = (skill, tweak = I => I) => {
      let won = 0,
        T = 0;
      for (let seed = 1; seed <= N; seed++) {
        const W = createWorld({ seed }),
          P = createBot({ skill, seed });
        let i = 0;
        while (W.mode === 'play' && i++ < TOUR_TICKS) step(W, tweak(P(W)));
        if (W.mode === 'won') {
          won++;
          T += W.t;
        }
      }
      return [won / N, won ? T / won : 0];
    };
  const good = play(0.85),
    poor = play(0.15),
    still = play(0.85, I => ({ ...I, mx: 0, mz: 0, dash: false }));
  ok('a good player usually wins', good[0] >= 0.8, `${(good[0] * 100) | 0}%, ${good[1].toFixed(0)} s`);
  ok('a beginner sometimes does', poor[0] > 0.1 && poor[0] < 0.65, `${(poor[0] * 100) | 0}%`);
  ok('standing still never does', still[0] === 0);
}

// 4. The page, with a real keyboard and mouse.
if (want('page')) {
  const L = await openGame(),
    p = await L.open('?test&dpr=1', { width: 640, height: 360 }),
    until = (f, ms = 60000) =>
      p.waitForFunction(f, null, { timeout: ms, polling: 50 }).then(
        () => true,
        () => false,
      );
  ok('opens on the title', (await p.evaluate('game.W.mode')) === 'title');
  await p.mouse.move(320, 90);
  await p.keyboard.press('Enter');
  ok('a key starts it', await until('game.W.mode === "play" && game.W.t > 0.2'));
  await p.evaluate(() => {
    const g = window.game;
    setInterval(() => {
      g.W.player.hp = 5;
    }, 20);
  });
  const x0 = await p.evaluate('game.W.player.x');
  await p.keyboard.down('d');
  ok('D walks right', await until(`game.W.player.x > ${x0} + 1`));
  await p.keyboard.up('d');
  await p.keyboard.down('w');
  await p.keyboard.up('w');
  await p.mouse.move(320, 20);
  await p.mouse.down();
  ok('holding the button strings and takes hold', await until('game.W.player.mode === "hold"'));
  await p.keyboard.down('s');
  ok('walking back draws it', await until('game.W.player.draw > 0.5'));
  await p.keyboard.up('s');
  await p.mouse.up();
  ok(
    'letting go leaves it standing',
    await until('game.W.player.mode === "free" && game.W.strings.some(s => s.mode === "set")'),
  );
  const spot = await p.evaluate(() => {
    const { x, z } = game.W.player;
    return [x, z];
  });
  await p.keyboard.press('Space');
  ok('space dashes', await until(`Math.hypot(game.W.player.x - ${spot[0]}, game.W.player.z - ${spot[1]}) > 1.5`));
  // An ending: a press only brings the report up, and only the report starts another fight.
  await p.evaluate(wave => game.session.start({ seed: 1, wave }), BOSS_START);
  await until('game.W.enemies.length > 0');
  await p.evaluate(() => Object.assign(game.W.enemies[0], { mode: 'dying', modeT: 60 }));
  await until('game.ui.over > 0.7');
  await p.evaluate('window.fight = game.W');
  await p.keyboard.down('Enter');
  ok(
    'a press after the win brings the report',
    await p.evaluate('game.ui.screen === "results" && game.W === window.fight'),
  );
  await p.keyboard.down('Enter'); // a second keydown of a held key, as the browser repeats it
  await p.evaluate(() => game.input.button('pick', 'fire')); // a gamepad's A, at once
  await p.keyboard.up('Enter');
  ok('neither a held key nor a hasty second press starts one', await p.evaluate('game.W === window.fight'));
  await until('game.ui.over > 2.4');
  await p.keyboard.press('Enter');
  ok('a choice on the report does', await until('game.W !== window.fight && game.W.mode === "play"'));
  ok('nothing went wrong on the page', !L.problems.length, L.problems[0]);
  await L.close();
}

// 5. The wires, on a real audio thread.
if (want('wires')) {
  const L = await openGame(),
    p = await L.open('?test&dpr=1&quality=low', { width: 480, height: 270 }),
    until = (f, ms = 30000) =>
      p.waitForFunction(f, null, { timeout: ms, polling: 20 }).then(
        () => true,
        () => false,
      );
  await p.mouse.move(240, 60);
  await p.keyboard.press('Enter');
  ok(
    'they rehearse and take over',
    await until('game.session.sound?.wires.active'),
    `${await p.evaluate('game.W.t.toFixed(1)')} s in`,
  );
  // An ear on what they alone are saying.
  await p.evaluate(() => {
    const { sound } = game.session;
    const { out } = sound.wires.route;
    const ear = new AnalyserNode(sound.ctx, { fftSize: 2048 });
    const x = new Float32Array(2048);
    out.connect(ear);
    window.loud = () => {
      ear.getFloatTimeDomainData(x);
      return Math.sqrt(x.reduce((sum, v) => sum + v * v, 0) / x.length);
    };
    setInterval(() => {
      game.W.player.hp = 5;
      game.W.enemies.length = 0;
    }, 20);
  });
  await until('loud() < 1e-4');
  await p.mouse.down();
  await until('game.W.player.mode === "hold"');
  await p.keyboard.down('s');
  ok('drawing one is heard', (await until('game.W.player.draw > 0.3')) && (await until('loud() > 2e-4')));
  await p.keyboard.up('s');
  await until('game.W.player.draw === 1 || Math.abs(game.W.player.vz) < 0.01');
  await p.mouse.up();
  ok('letting it go is louder', await until('loud() > 0.02'));
  await p.evaluate(() => game.session.restart());
  ok('a new game lets the old wires go', await until('loud() < 1e-3', 2500));
  // A real failure, on the audio thread.
  await p.evaluate(() => {
    const { sound } = game.session;
    sound.wires.route.node.port.postMessage([null]);
    sound.wires.route.node.port.postMessage([{ type: 'loose', id: 99, note: 50, u: 0.5, power: 1 }]);
  });
  ok('a bad message does not stop them', await until('loud() > 0.02'));
  await p.evaluate(() => game.session.restart());
  await until('game.session.sound.wires.active && loud() < 1e-4');
  await p.evaluate(() => {
    const { sound } = game.session;
    sound.note('wire', 57, { vol: 0.6, lane: 'wire' });
    sound.wires.tell();
  });
  ok('they sing what is asked of them', await until('loud() > 5e-3', 3000));
  await p.evaluate(() => game.settings.set('strings', 'classic'));
  ok('turned off, the other speaks', await p.evaluate('!game.session.sound.wires.active'));
  await p.evaluate(() => game.settings.set('strings', 'live'));
  ok('and back on, they do', await until('game.session.sound.wires.active'));
  ok('nothing went wrong on the page', !L.problems.length, L.problems[0]);
  await L.close();
}
console.log(failed ? `${failed} FAILED` : 'PASS');
process.exit(failed ? 1 : 0);

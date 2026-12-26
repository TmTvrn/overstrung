/** The page, with a real keyboard and mouse. */
import { report } from '../kit/report.mjs';
import { BOSS_START } from '../../src/shared/tour.js';
import { openGame } from '../../tools/browser.mjs';

const { ok, end } = report();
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
end();

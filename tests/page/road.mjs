/* The road on the page: out of the title by the keys, three tags on the floor, one part taken, the report, and round again. */
import assert from 'node:assert/strict';
import { openGame } from '../../tools/browser.mjs';

const g = await openGame();
try {
  const page = await g.open('?test&film&dpr=1', { width: 960, height: 540 });
  const labels = () => page.evaluate(() => game.ui.menu.rows.map(r => r.label.textContent));
  assert(!(await labels()).includes('The Road'), 'not before the piano is won');
  await page.evaluate(() => {
    game.ui.records.reach(5);
    game.session.quit();
    game.ui.titles.build();
    game.ui.menu = game.ui.titles.menu;
    game.ui.menu.named('The Road').pick();
  });
  assert.deepEqual(await labels(), ['Set out', 'Today’s road', 'Parts   0 / 18']);
  assert.equal(await page.evaluate(() => document.querySelectorAll('.ov-shelf .is-unknown').length), 18);

  // By way of a real choice: up to the first one, then a walk to the left.
  const first = await page.evaluate(async () => {
    game.ui.menu.rows[0].pick();
    const { W } = game;
    await game.stage.areas.follow(W.road);
    W.enemies.length = 0;
    W.script.groups = [];
    W.wave = 1;
    W.road.chosen = false;
    W.road.bill = W.road.bill.filter((w, i) => i === 0 || w.stop > 0);
    W.script.fresh = true;
    const run = (n, input = { mx: 0, mz: 0, aim: 0, fire: false, dash: false }) => {
      for (let i = 0; i < n; i++) {
        game.session.tick(input);
        game.session.pose(1, 1 / 60);
      }
    };
    run(150);
    const tags = [...document.querySelectorAll('.ov-tag')].map(t => t.querySelector('b').textContent);
    const shown = game.ui.tags.fade.shown;
    const [c] = W.road.parts;
    W.player.x = c.x + 3;
    W.player.z = c.z;
    run(40, { mx: -1, mz: 0, aim: Math.PI, fire: false, dash: false });
    return {
      tags,
      shown,
      took: W.road.order,
      kind: c.kind,
      found: game.ui.records.found,
      belt: game.stage.effects.fittings.worn,
    };
  });
  assert.equal(new Set(first.tags).size, 3);
  assert.equal(first.shown, 1);
  assert.deepEqual(first.took, [first.kind]);
  assert.deepEqual(first.found, [first.kind], 'and it is on the shelf for good');
  assert.equal(first.belt, first.kind, 'and on the reel');

  const after = await page.evaluate(() => {
    const { W } = game;
    const seed = W.road.seed;
    W.road.stop = 8;
    W.tally.score = 4321;
    W.mode = 'won';
    W.events.length = 0;
    W.events.push({ type: 'won' });
    game.session.interpolation.take(W);
    game.session.pose(1, 1 / 60);
    for (let i = 0; i < 60 * 6; i++) {
      game.session.tick();
      game.session.pose(1, 1 / 60);
    }
    const { ui } = game;
    const report = [
      ui.screen,
      ui.menu.rows.map(r => r.label.textContent),
      document.querySelectorAll('.ov-wore .ov-part').length,
    ];
    const kept = ui.records.best('road.true');
    ui.menu.rows[0].pick();
    return {
      report,
      kept,
      reach: ui.records.farthest,
      again: [game.W.road.lap, game.W.road.seed === seed, game.W.tally.score],
    };
  });
  assert.deepEqual(after.report, ['results', ['Round again, harder', 'Set out again'], 1]);
  assert.deepEqual([after.kept.stops, after.kept.score], [9, 4321]);
  assert.equal(after.reach, 5, 'the tour is no further on');
  assert.deepEqual(after.again, [1, true, 4321]);
  assert.deepEqual(g.problems, []);
  console.log('ok   the road, on the page');
} finally {
  await g.close();
}

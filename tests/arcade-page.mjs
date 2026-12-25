import assert from 'node:assert/strict';
import { openGame } from '../tools/browser.mjs';
const g = await openGame();
try {
  const page = await g.open('?test&film&dpr=1', { width: 960, height: 540 });
  const taught = async hold =>
    page.evaluate(hold => {
      film.start({ seed: 2 });
      for (let n = 0; n < 40; n++) {
        game.session.tick({ mx: 0, mz: 0, fire: hold || n === 0, aim: -Math.PI / 2, dash: false });
        if (n % 2) film.pose(1 / 30);
      }
      return [game.W.player.mode, game.ui.records.taught('hold')];
    }, hold);
  assert.deepEqual(await taught(false), ['free', false]);
  await page.reload();
  await page.waitForFunction('window.ready');
  assert.equal(await page.evaluate(() => game.ui.records.taught('hold')), false);
  assert.deepEqual(await taught(true), ['hold', true]);
  const result = await page.evaluate(() => {
    film.start({ seed: 2, wave: 9 });
    for (let n = 0; n < 165; n++) {
      film.tick();
      if (n % 3 === 2) film.pose(1 / 20);
    }
    const task = game.ui.arcade.task.textContent;
    // Exercise the actual loss and menu path without waiting for a fatal hit.
    game.W.player.hp = 1;
    game.W.player.safe = 0;
    return task;
  });
  assert.match(result, /Floor.*70%/);
  await page.evaluate(async () => {
    const { hurtPlayer } = await import('/src/sim/combat.js');
    game.W.events.length = 0;
    hurtPlayer(game.W, 0, 0);
    game.session.interpolation.take(game.W);
    for (let n = 0; n < 180; n++) {
      film.tick();
      if (n % 3 === 2) film.pose(1 / 20);
    }
    film.show();
  });
  assert.equal(await page.evaluate(() => game.ui.screen), 'results');
  assert.equal(await page.evaluate(() => game.ui.menu.row.label.textContent), 'Retry Keys');
  await page.evaluate(() => game.ui.input('pick'));
  assert.deepEqual(await page.evaluate(() => [game.W.mode, game.W.startWave, game.W.area, game.W.tally.score]), [
    'play',
    8,
    'keys',
    0,
  ]);
  await page.reload();
  await page.waitForFunction('window.ready');
  const stageNames = await page.evaluate(() => {
    game.ui.menu.named('Stages').pick();
    return game.ui.menu.rows.map(r => r.label.textContent);
  });
  assert.deepEqual(stageNames, ['1–1   Soundboard', '1–2   Hammers', '1–3   Keys']);
  await page.evaluate(() => game.ui.menu.rows[1].pick());
  assert.equal(await page.evaluate(() => game.W.area), 'hammers');
  const hints = await page.evaluate(() => {
    film.start({ seed: 7, skill: 0.15, wave: 16 });
    for (let n = 0; n < 304; n++) {
      film.tick();
      if (n % 3 === 2) film.pose(1 / 20);
    }
    film.pose(1 / 60);
    const { hint } = game.ui;
    const y = () => hint.element.getBoundingClientRect().top / innerHeight;
    const atFoot = y();
    hint.makeRoom({ x: 0, z: 0 });
    const inMiddle = y();
    hint.makeRoom({ x: 0, z: -4 });
    return [hint.words, atFoot, inMiddle, y()];
  });
  assert.match(hints[0], /divide the floor/);
  assert(hints[1] < 0.5 && hints[1] === hints[2] && hints[3] > 0.5, 'hint stays clear of the reel');
  // Both finales relight the current set. Test the actual wave transition,
  // then retry the same room and make sure its normal lighting returns.
  await page.evaluate(() => film.stage.areas.fetchAll());
  for (const [wave, room] of [
    [10, 'keys'],
    [18, 'concert'],
  ]) {
    const lighting = await page.evaluate(wave => {
      const { stage } = film;
      const tick = () => {
        for (let n = 0; n < 3; n++) film.tick();
        film.pose(1 / 20);
      };
      const start = () => {
        film.start({ seed: 2, wave });
        for (let i = 0; i < 60; i++) tick();
        return stage.areas.shown;
      };
      const first = start();
      const before = stage.photos;
      for (let i = 0; i < 2400 && film.W.wave < wave + 2; i++) tick();
      for (let i = 0; i < 32; i++) tick();
      film.show();
      const after = stage.photos;
      return [
        first,
        stage.areas.shown,
        stage.areas.lit,
        before.set === after.set,
        before.photo !== after.photo,
        start(),
      ];
    }, wave);
    assert.deepEqual(lighting, [room, room + '-finale', 1, true, true, room]);
  }
  assert.deepEqual(g.problems, []);
  console.log('PASS tap, reload, hold, territory HUD, Keys checkpoint and both finale lighting changes');
} finally {
  await g.close();
}

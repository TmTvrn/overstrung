/* The way in and out of what goes on around the fights, on a real page: the living title, the card between instruments, and the curtain
   call, from the title and at the end of the last night. The rules of it all are in show.mjs. */
import assert from 'node:assert/strict';
import { openGame } from '../../tools/browser.mjs';

const g = await openGame();
try {
  const page = await g.open('?test&film&cards&instrument=4', { width: 640, height: 360 });
  const seen = await page.evaluate(async () => {
    const { ui, session, stage } = game;
    const { records } = ui;
    const idle = { mx: 0, mz: 0, fire: false, aim: 0, dash: false };
    const advance = seconds => {
      for (let n = 0; n < seconds * 60; n++) {
        session.tick(idle);
        if (n % 3 === 2) session.pose(1, 1 / 20);
      }
    };
    const rows = () => ui.titles.menu.rows.map(row => row.label.textContent);
    const out = {};
    records.persistent = false;
    records.reach(16);
    session.quit();
    out.title = [game.W.area, game.W.enemies.length, rows().includes('Curtain call')];

    session.start({ wave: 20, instrument: 1 });
    out.card = [ui.away, game.W.t];
    advance(0.6);
    out.waits = [ui.away, game.W.t];
    session.onWord('any');
    advance(1.5);
    await stage.areas.fetch('koa');
    advance(0.5);
    out.gone = [ui.away, game.W.t > 0];
    session.restart();
    out.again = ui.away;

    // The end of the last night.
    session.start({ wave: 67, instrument: 4 });
    session.onWord('any');
    await stage.areas.fetch(game.W.area);
    advance(1.5);
    game.W.mode = 'won';
    game.W.events.push({ type: 'won' });
    session.interpolation.take(game.W);
    advance(7);
    const { report } = ui;
    out.bows = [ui.screen, !!game.W.bows, records.bowed];
    await stage.areas.fetch('concert');
    advance(4);
    session.onWord('pick');
    out.report = [ui.screen, ui.page.stamp?.textContent.length > 0, report === null];
    ui.input('back');
    advance(1);

    out.offered = rows().includes('Curtain call');
    ui.titles.menu.rows.find(row => row.label.textContent === 'Curtain call').pick();
    out.asked = ui.screen;
    await stage.areas.fetch('concert');
    advance(95); // five companies take a while
    out.over = [ui.screen, !!game.W.bows];
    return out;
  });
  assert.deepEqual(seen, {
    title: ['case', 2, false],
    card: [true, 0],
    waits: [true, 0],
    gone: [false, true],
    again: false,
    bows: ['bows', true, true],
    report: ['results', true, true],
    offered: true,
    asked: 'bows',
    over: ['title', false],
  });
  assert.deepEqual(g.problems, []);
  console.log('PASS the title, the card for the road, and the curtain call both ways in');
} finally {
  await g.close();
}

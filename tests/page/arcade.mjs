import assert from 'node:assert/strict';
import { openGame } from '../../tools/browser.mjs';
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
  assert.match(result, /Floor 1\/3.*70%/);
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
  await page.evaluate(() => film.stage.areas.fetchAll());
  const hints = await page.evaluate(() => {
    game.ui.records.forget();
    film.start({ seed: 7, skill: 0.15, wave: 16 });
    // Keep the first round live until the coaching line arrives.
    for (let n = 0; n < 252; n++) {
      game.session.tick({ mx: 0, mz: 0, fire: false, dash: false, aim: 0 });
      if (n % 3 === 2) film.pose(1 / 20);
    }
    const { hint } = game.ui;
    const y = () => hint.element.getBoundingClientRect().top / innerHeight;
    const reel = { x: 0, z: 5 };
    const corners = [
      { x: -6, z: 4 },
      { x: 6, z: 4 },
    ];
    hint.makeRoom(reel, corners);
    const atFoot = y();
    hint.makeRoom({ x: 0, z: 0 }, []);
    const inMiddle = y();
    hint.makeRoom(reel, [...corners, { x: 0, z: -4 }]);
    const crowded = !hint.span.getBoundingClientRect().width;
    hint.makeRoom({ x: 0, z: -4 }, []);
    const returned = y() > 0.5 && hint.span.getBoundingClientRect().width > 0;
    return { words: hint.words, atFoot, inMiddle, crowded, returned };
  });
  assert.match(hints.words, /divide the floor/);
  assert(hints.atFoot < 0.5 && hints.atFoot === hints.inMiddle, 'hint stays clear of the reel without hopping back');
  assert(hints.crowded && hints.returned, 'hint yields to a crowd, then returns when clear');
  // Both rims in use. Check the actual lettering against the actors it used to cover.
  for (const [wave, seed, ticks] of [
    [11, 1, 270],
    [17, 1, 360],
    [17, 3, 300],
  ]) {
    const coaching = await page.evaluate(
      async ([wave, seed, ticks]) => {
        const { seenAtRest, TALL } = await import('/src/ui/hud/perspective.js');
        game.ui.records.forget();
        film.start({ wave, seed, skill: 0.85 });
        const { hint } = game.ui;
        let titleAlone = false;
        for (let n = 0; n < ticks; n++) {
          film.tick();
          if (n % 3 === 2) film.pose(1 / 20);
          if (n === 107) titleAlone = !!game.ui.wave.shown && !hint.shown;
        }
        film.pose(1 / 60);
        const box = hint.span.getBoundingClientRect();
        const clear = [film.W.player, ...film.W.enemies].every(f => {
          const [x, y] = seenAtRest(f.x, 0.7, f.z);
          const px = (x * innerHeight) / TALL + innerWidth / 2;
          const py = (y * innerHeight) / TALL + innerHeight / 2;
          const pad = innerHeight * 0.06;
          return px < box.left - pad || px > box.right + pad || py < box.top - pad || py > box.bottom + pad;
        });
        return { titleAlone, visible: !!hint.shown && box.width > 0, clear };
      },
      [wave, seed, ticks],
    );
    assert.deepEqual(coaching, { titleAlone: true, visible: true, clear: true }, `wave ${wave + 1} seed ${seed}`);
  }
  // Play a complete challenge. See the next lesson, empty floor and
  // fresh inlay without changing rooms or loading another ground texture.
  const contest = await page.evaluate(() => {
    game.ui.records.forget();
    film.start({ seed: 3, wave: 16, skill: 0.85 });
    const { ground } = film.stage;
    const texture = ground.texture;
    const wins = [];
    let lesson = false,
      cleared = false,
      inlaid = false;
    for (let i = 0; i < 1800 && wins.length < 3; i++) {
      for (let j = 0; j < 3; j++) film.tick();
      film.pose(1 / 20);
      const w = film.W;
      if (w.round > 1 && game.ui.hint.shown && /marbles together/.test(game.ui.hint.words)) lesson = true;
      if (w.round > 1 && !w.percent && !ground.wanted.some(Boolean)) cleared = true;
      if (w.percent > 0 && ground.now.some(v => v > 0.8)) inlaid = true;
      if (w.secured && wins.length < w.round) wins.push([game.ui.wave.gold.textContent, w.shield]);
    }
    // Let every trace of the last real claim fade before a fresh cut.
    // Old panel depths would leave a stray gold line on the open floor.
    const bare = { claimed: [], territory: true, player: film.W.player };
    for (let i = 0; i < 60; i++) ground.pose(bare, 1 / 20);
    const clean = !ground.bytes.some(Boolean);
    return { wins, lesson, cleared, inlaid, clean, reused: texture === ground.texture };
  });
  assert.deepEqual(contest, {
    wins: [
      ['Round won', false],
      ['Round won', false],
      ['Floor won', true],
    ],
    lesson: true,
    cleared: true,
    inlaid: true,
    clean: true,
    reused: true,
  });
  // Both finales relight the current set. Test the actual wave transition,
  // then retry the same room and make sure its normal lighting returns.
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
  const before = await page.evaluate(() => localStorage.getItem('overstrung.records'));
  assert(before, 'a tour save exists before practice');
  await page.goto(g.url + '?test&film&practice&dpr=1');
  await page.waitForFunction('window.ready');
  const practice = await page.evaluate(async () => {
    const { ui, session } = game;
    const idle = { mx: 0, mz: 0, fire: false, aim: 0, dash: false };
    const advance = frames => {
      for (let n = 0; n < frames; n++) {
        session.tick(idle);
        if (n % 3 === 2) session.pose(1, 1 / 20);
      }
    };
    const stages = [];
    const { hurtPlayer } = await import('/src/sim/combat.js');
    for (const name of ['Split the Keys', 'Curtain Call']) {
      ui.menu.named(name).pick();
      advance(90);
      stages.push([game.W.wave, game.W.rounds, game.W.territory]);
      game.W.player.hp = 1;
      game.W.player.safe = 0;
      hurtPlayer(game.W, 0, 0);
      session.interpolation.take(game.W);
      advance(180);
      ui.menu.row.pick();
      stages.push([game.W.startWave, game.W.tally.score]);
      session.quit();
    }
    return { stages, save: localStorage.getItem('overstrung.records') };
  });
  assert.deepEqual(practice, {
    stages: [
      [10, 3, true],
      [9, 0],
      [17, 3, true],
      [16, 0],
    ],
    save: before,
  });
  // A gamepad that goes dead with its trigger down: nothing stays held, and the fight waits.
  const unplugged = await page.evaluate(() => {
    const { session, input } = game;
    const pad = { connected: true, id: '', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({})) };
    const real = navigator.getGamepads;
    navigator.getGamepads = () => [pad];
    session.start({ seed: 2 });
    input.poll(0);
    pad.buttons[7].pressed = true;
    input.poll(20);
    const held = input.trigger.down;
    pad.connected = false;
    input.poll(40);
    const found = [held, input.trigger.down, session.paused];
    navigator.getGamepads = real;
    session.quit();
    return found;
  });
  assert.deepEqual(unplugged, [true, false, true]);
  assert.deepEqual(g.problems, []);
  console.log(
    'PASS tap, reload, hold, territory HUD, coaching clearance, Keys checkpoint, finale lighting and isolated practice',
  );
} finally {
  await g.close();
}

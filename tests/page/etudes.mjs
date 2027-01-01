/* The études on the page: into the book by the title, a piece begun, lost, and begun again on one key with the music still going; won, with its stars
   kept and its reel given; listened to; and out again. */
import assert from 'node:assert/strict';
import { openGame } from '../../tools/browser.mjs';

const g = await openGame();
try {
  const page = await g.open('?test&film&dpr=1', { width: 960, height: 540 });
  await page.evaluate(() => {
    window.still = { mx: 0, mz: 0, aim: 0, fire: false, dash: false };
    window.run = (n, given) => {
      for (let i = 0; i < n; i++) {
        if (!game.session.paused) game.session.tick(typeof given === 'function' ? given(i) : given);
        game.session.pose(1, 1 / 60);
      }
    };
    window.labels = () => game.ui.menu?.rows.map(r => r.label.textContent);
    window.press = code => {
      dispatchEvent(new KeyboardEvent('keydown', { code, cancelable: true }));
      dispatchEvent(new KeyboardEvent('keyup', { code }));
    };
  });
  assert(!(await page.evaluate(() => labels())).includes('Études'), 'not before you have been anywhere');

  // ── in ────────────────────────────────────────────────────────────────────
  const book = await page.evaluate(() => {
    game.ui.records.reach(1);
    game.session.quit();
    game.ui.titles.build();
    game.ui.menu = game.ui.titles.menu;
    game.ui.menu.named('Études').pick();
    run(30);
    return { screen: game.ui.screen, labels: labels(), asked: document.querySelector('.ov-asked').textContent };
  });
  assert.equal(book.screen, 'etudes');
  assert.equal(book.labels.length, 9, 'eight pieces and the reel; no other instrument has been reached');
  assert.equal(book.labels[0], 'Pizzicato');
  assert.match(book.asked, /Shut all three in/);

  // ── lost, and again ───────────────────────────────────────────────────────
  const lost = await page.evaluate(() => {
    const { ui, session } = game;
    let resets = 0;
    let agains = 0;
    session.sound = {
      reset: () => resets++,
      again: () => agains++,
      pause() {},
      hear() {},
      expect() {},
      ui() {},
    };
    press('Enter');
    run(50, still);
    const began = {
      mode: game.W.mode,
      strip: ui.etude.strip.hidden,
      task: ui.etude.task.textContent,
      left: ui.etude.left.textContent,
    };
    // One wire too many.
    run(120, i => ({ ...still, mx: -1, aim: 2, fire: i % 40 < 4 }));
    const over = {
      mode: game.W.mode,
      why: ui.etude.why.gold.textContent,
      hint: ui.hint.words,
      card: ui.card.up,
      out: document.querySelectorAll('.ov-etude .is-out').length,
    };
    resets = 0;
    const from = performance.now();
    press('KeyR');
    run(1, still);
    const took = performance.now() - from;
    const again = { mode: game.W.mode, tries: game.W.etude.tries, t: game.W.t, resets, agains, screen: ui.screen };
    run(28, still);
    again.landed = game.W.enemies.every(f => !f.enter);
    again.why = ui.etude.why.want;
    return { began, over, again, took };
  });
  assert.deepEqual(lost.began, { mode: 'play', strip: false, task: 'Shut in   0 / 3', left: '1 wire left' });
  assert.equal(lost.over.mode, 'lost');
  assert.equal(lost.over.why, 'Out of wires');
  assert.match(lost.over.hint, /R for another go/);
  assert.equal(lost.over.card, false, 'no card comes down');
  assert.equal(lost.over.out, 3);
  assert.equal(lost.again.mode, 'play');
  assert.equal(lost.again.tries, 1);
  assert.equal(lost.again.resets, 0, 'the music goes on');
  assert.equal(lost.again.agains, 1);
  assert.equal(lost.again.screen, 'play');
  assert.equal(lost.again.why, 0);
  assert(lost.again.landed, 'everybody is down within half a second');
  assert(lost.took < 250, `another go took ${lost.took} ms`);

  // ── won ───────────────────────────────────────────────────────────────────
  const won = await page.evaluate(async () => {
    const { ui, session } = game;
    const { COMPOSER, Hands } = await import('/src/game/composer/index.js');
    const play = () => {
      const hands = new Hands(game.W, COMPOSER[game.W.etude.id]);
      for (let i = 0; i < 1800 && game.W.mode === 'play'; i++) run(1, hands.read());
      run(130, still);
    };
    session.restart();
    play();
    const first = {
      screen: ui.screen,
      kept: ui.records.etude('pizzicato'),
      labels: labels(),
      given: document.querySelectorAll('.ov-given .ov-pip:not(.is-out)').length,
      title: document.querySelector('.ov-head').textContent,
    };
    ui.records.star('staccato', 3);
    ui.menu.rows[0].pick();
    const next = game.W.etude.id;
    ui.act.start({ etude: 'volante' });
    play();
    const gift = { stars: ui.records.stars, labels: labels() };
    ui.menu.rows.find(r => r.label.textContent.includes('Silver')).pick();
    gift.reel = ui.records.reel;
    gift.coat = game.stage.characters.tuner.rig.dials.coat.value.w;
    return { first, next, gift };
  });
  assert.equal(won.first.screen, 'results');
  assert.equal(won.first.title, 'Pizzicato');
  assert.equal(won.first.kept, 7);
  assert.equal(won.first.given, 3);
  assert.deepEqual(won.first.labels, ['Next: Staccato', 'Again', 'The book']);
  assert.equal(won.next, 'staccato');
  assert.equal(won.gift.stars, 8);
  assert(won.gift.labels.includes('New for your reel: Silver'));
  assert.equal(won.gift.reel, 'silver');
  assert(won.gift.coat > 0, 'and he is wearing it');

  // ── listened to, and out ──────────────────────────────────────────────────
  const heard = await page.evaluate(async () => {
    const { ui, session } = game;
    ui.records.all.etudes.rubato = 0;
    await session.hear('rubato');
    run(2);
    const playing = { heard: game.W.etude.heard, hint: ui.hint.words };
    for (let i = 0; i < 1800 && game.W.mode === 'play'; i++) run(1);
    playing.won = game.W.mode;
    run(150);
    const after = { heard: game.W.etude.heard, screen: ui.screen, kept: ui.records.etude('rubato') };
    session.onWord('pause');
    const pause = labels();
    ui.menu.named('The book').pick();
    const out = { screen: ui.screen, on: ui.menu.row.label.textContent, etude: !!game.W.etude };
    session.onWord('back');
    out.then = ui.screen;
    run(1);
    out.strip = ui.etude.strip.hidden;
    // The night is what it was.
    ui.act.start({ wave: 0 });
    run(5, still);
    out.night = [game.W.wave, !!game.W.etude, ui.etude.strip.hidden];
    return { playing, after, pause, out };
  });
  assert.equal(heard.playing.heard, true);
  assert.match(heard.playing.hint, /composer/);
  assert.equal(heard.playing.won, 'won');
  assert.deepEqual(
    heard.after,
    { heard: false, screen: 'play', kept: 0 },
    'and then it is your turn, and nobody gave you a star for it',
  );
  assert(heard.pause.includes('Start again') && heard.pause.includes('The book'));
  assert.deepEqual(heard.out, {
    screen: 'etudes',
    on: 'Rubato',
    etude: false,
    then: 'title',
    strip: true,
    night: [0, false, true],
  });
  // Asked for, and then you go away before the composer is at the keys: nothing may begin behind your back.
  const gone = await page.evaluate(async () => {
    const { session } = game;
    session.start({ etude: 'rubato' });
    const coming = session.hear('rubato');
    session.quit();
    await coming;
    return [session.W.mode, !!session.W.etude];
  });
  assert.deepEqual(gone, ['title', false]);
  // Nor if all you did was shut the book; and of two asked for, it is the second.
  const shut = await page.evaluate(async () => {
    const { session, ui } = game;
    ui.book('rubato');
    const coming = session.hear('rubato');
    ui.show('title');
    await coming;
    const after = session.W.mode;
    ui.book('rubato');
    await Promise.all([session.hear('rubato'), session.hear('spiccato')]);
    const played = session.W.etude?.id;
    session.quit();
    return [after, played];
  });
  assert.deepEqual(shut, ['title', 'spiccato']);

  assert.deepEqual(g.problems, []);
  console.log(`ok   the études on the page; another go in ${lost.took.toFixed(0)} ms`);
} finally {
  await g.close();
}

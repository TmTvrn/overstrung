/* A place whose photograph never comes: it is played on bare boards with that place's own walls, and not on somebody else's photograph. When it
   can be had again, the next game has it. With a folder to put them in, it leaves pictures: node tests/page/missing.mjs FOLDER */
import assert from 'node:assert/strict';
import { openGame } from '../../tools/browser.mjs';

const [folder] = process.argv.slice(2);
const g = await openGame();
try {
  const page = await g.open('?test&film&open&dpr=1', { width: 1280, height: 720 });
  await page.evaluate(() => film.stage.areas.travel(2)); // the film had them all ready: somewhere else, and they are let go
  let gone = true;
  await page.route(/assets\/(hammers|concert-finale)/, route => (gone ? route.abort() : route.continue()));
  const visit = (instrument, place, finale = false) =>
    page.evaluate(
      async ([instrument, place, finale]) => {
        const { stage } = film;
        const { areas } = stage;
        film.start({ seed: 1, instrument });
        const { W } = film;
        W.area = place;
        W.finale = finale;
        for (let i = 0; i < 4; i++) await areas.fetch(finale ? `${place}-finale` : place);
        for (let i = 0; i < 90; i++) film.pose(1 / 60);
        film.show();
        return {
          shown: areas.shown,
          bare: !!areas.up.bare,
          lit: areas.lit,
          floor: areas.up.info.floor,
          wide: Math.max(...areas.up.info.floor.map(p => p[0])),
        };
      },
      [instrument, place, finale],
    );
  const keep = name => folder && page.screenshot({ path: `${folder}/${name}.png` });

  const hammers = await visit(0, 'hammers');
  await keep('missing-hammers');
  assert.equal(hammers.shown, 'hammers');
  assert(hammers.bare && hammers.lit === 1);
  const { outline } = await page.evaluate(async () => (await import('/src/shared/arena.js')).FLOORS.hammers);
  assert.deepEqual(hammers.floor, outline, 'its own walls');

  // The same place by another light will do for a finale.
  const concert = await visit(0, 'concert', true);
  await keep('missing-finale');
  assert.equal(concert.shown, 'concert');
  assert(!concert.bare);

  const before = await page.evaluate(() => film.stage.backdrop.set.children.length);
  gone = false;
  const again = await visit(0, 'hammers');
  await keep('found-hammers');
  assert(!again.bare && again.shown === 'hammers', 'asked for again in the next game');
  const after = await page.evaluate(() => film.stage.backdrop.set.children.length);
  assert(after <= before + 2, 'and the boards are taken away');
  g.problems.length = 0; // the browser says that what we kept from it didn't come
  console.log('PASS');
} finally {
  await g.close();
}

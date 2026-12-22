// Plays the opening through real mouse, keyboard and touch events, in the
// real-time loop. Waits on game state, never on the clock.   node qa/input.mjs
import { lab } from './lib.mjs';

const L = await lab(), failed = []; let passed = 0;
const ok = (name, v) => { if (v) passed++; else failed.push(name); };
const get = (p, f) => p.evaluate(`(() => (${f}))()`);
const until = (p, f, what = f) => p.waitForFunction(f, null, { timeout: 12000, polling: 16 }).then(() => passed++, () => { failed.push(`never happened: ${what}`); });
const spot = async p => { const b = await p.locator('#game').boundingBox(); return (x, y) => [b.x + x / 800 * b.width, b.y + y / 600 * b.height]; };
// park the creatures out of the way, so a wall always finishes
const park = p => p.evaluate(() => G.enemies.forEach((e, i) => { e.x = 720; e.y = 420 + i * 30; e.vx = e.vy = 3; e.cruise = 4; }));

async function mouse() {
  const p = await L.open({ query: '', width: 800, height: 600 }), at = await spot(p);
  await until(p, 'G.state === "title" && G.demo && G.menu.items[0].rect', 'title with its demo');
  const [rx, ry] = await get(p, 'G.menu.items[0].rect'); await p.mouse.move(...at(rx + 40, ry + 20)); ok('pointer over Play', await get(p, 'canvas.style.cursor') === 'pointer');
  await p.mouse.down(); await p.mouse.up(); await until(p, 'G.state === "play" && !G.demo', 'Play begins');
  ok('the lesson starts and no stray wall does', await get(p, 'G.lesson === 1 && !G.arms.length')); ok('sound wakes', await get(p, '!!Sound.ctx'));
  await p.mouse.move(...at(300, 300)); ok('the aim follows', await get(p, 'G.cursor.cx === 17 && G.cursor.cy === 14'));
  await p.mouse.click(...at(300, 300), { button: 'right' }); ok('right-click turns', await get(p, 'G.cursor.orient') === 'h');
  await p.mouse.wheel(0, 100); await until(p, 'G.cursor.orient === "v"', 'wheel turns');
  await park(p); await p.mouse.click(...at(300, 300)); ok('click raises a wall', await get(p, 'G.arms.length === 2 && G.lesson >= 2'));
  await until(p, 'G.arms.length && G.arms.every(a => a.done || (a.reach - 0.5 - a.len) * CELL < TUNE.wallSpeed * 0.16)', 'wall nearly closed');
  await p.mouse.click(...at(560, 200)); await until(p, 'G.grid.frac() > 0.3 && G.arms.length && G.arms[0].ox === 34', 'an early click is held, then raised');
  await p.keyboard.press('Escape'); ok('Esc pauses', await get(p, 'G.state') === 'paused'); await p.keyboard.press('ArrowDown'); ok('arrows walk the menu', await get(p, 'G.menu.sel') === 1);
  await p.keyboard.press('Escape'); ok('Esc resumes', await get(p, 'G.state') === 'play');
  await p.evaluate(() => dispatchEvent(new Event('blur'))); ok('looking away pauses', await get(p, 'G.state') === 'paused'); await p.keyboard.press('Escape');
  await p.evaluate(() => G.win(300, 200)); await p.mouse.click(...at(400, 300)); ok('an eager click does not skip the painting', await get(p, 'G.state === "clear" && !G.next'));
  await until(p, 'G.stateT > 1.7'); await p.mouse.click(...at(400, 300)); await until(p, 'G.state === "play" && G.index === 1', 'a click goes on');
  await p.evaluate(() => { G.lives = 1; Object.assign(G.enemies[0], { x: 420, y: 264, born: 1, vx: 3, vy: 3, cruise: 4 }); Object.assign(G.cursor, { cx: 22, cy: 16, orient: 'h' }); G.launch(); });
  await until(p, 'G.state === "over"', 'the last flame ends the run'); await p.keyboard.press('Space'); await until(p, 'G.state === "play" && G.lives === 3', 'Space tries again');
  await p.reload(); await until(p, 'G.menu && G.menu.items[1].label === "Continue to Gilded Falls"', 'progress is kept');
}
async function keys() {
  const p = await L.open({ query: '', width: 800, height: 600 }); await p.keyboard.press('Enter'); await until(p, 'G.state === "play" && !G.demo', 'Enter plays');
  await p.keyboard.press('KeyD'); ok('D moves one cell', await get(p, 'G.cursor.cx') === 25);
  await p.keyboard.down('ArrowLeft'); await until(p, 'G.cursor.cx < 18', 'holding a key repeats'); await p.keyboard.up('ArrowLeft');
  await p.keyboard.press('KeyQ'); ok('Q turns', await get(p, 'G.cursor.orient') === 'h'); await park(p); await p.keyboard.press('Space'); ok('Space raises a wall', await get(p, 'G.arms.length') === 2);
  await p.keyboard.press('KeyM'); ok('M toggles music', await get(p, 'Save.data.music') === false);
}
async function touch() {
  const p = await L.open({ query: '', width: 844, height: 390, hasTouch: true, isMobile: true }), at = await spot(p), c = await p.context().newCDPSession(p);
  await until(p, 'G.menu && G.menu.items[0].rect'); const [rx, ry] = await get(p, 'G.menu.items[0].rect'); await p.touchscreen.tap(...at(rx + 40, ry + 20)); await until(p, 'G.state === "play" && !G.demo', 'tap plays'); await park(p);
  const send = (type, x, y) => { const [X, Y] = at(x, y); return c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: X, y: Y }] }); };
  const swipe = async (x0, y0, x1, y1) => { await send('touchStart', x0, y0); for (let i = 1; i < 5; i++) await send('touchMove', x0 + (x1 - x0) * i / 4, y0 + (y1 - y0) * i / 4); await send('touchEnd'); };
  await swipe(300, 300, 400, 310); ok('a sideways swipe raises a wall across, from where it began', await get(p, 'G.arms.length === 2 && G.cursor.orient === "h" && G.cursor.cx === 17'));
  await until(p, '!G.arms.length'); await swipe(300, 480, 305, 400); ok('an upward swipe raises one upright', await get(p, 'G.arms.length === 2 && G.cursor.orient === "v"'));
  await p.touchscreen.tap(...at(778, 36)); ok('the pause button pauses', await get(p, 'G.state') === 'paused');
}
for (const run of [mouse, keys, touch]) await run().catch(e => failed.push(`${run.name}: ${e.message.split('\n')[0]}`));
await L.close();
failed.push(...L.problems);
console.log(failed.length ? `FAIL\n  ${failed.join('\n  ')}` : `PASS (${passed} checks)`);
process.exit(failed.length ? 1 : 0);

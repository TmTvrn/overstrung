/** The wires, on a real audio thread. */
import { report } from '../kit/report.mjs';
import { openGame } from '../../tools/browser.mjs';

const { ok, end } = report();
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
ok('and it is Blood that works them out', await p.evaluate('game.session.sound.wires.route.blood'));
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
// Blood itself comes apart, with a wire in your hands. It is the same wires after that, from the other side.
await p.mouse.down();
await until('game.W.player.mode === "hold"');
await p.evaluate(() => {
  const { route } = game.session.sound.wires;
  window.broken = route;
  route.node.port.postMessage([{ type: 'open', id: 77, note: 1e308, pan: NaN }]);
  route.node.onprocessorerror();
});
ok('if Blood breaks, the recordings speak at once', await p.evaluate('!game.session.sound.wires.active'));
await p.mouse.up();
ok(
  'and then the same wires without it',
  (await until('game.session.sound.wires.active')) &&
    (await p.evaluate('game.session.sound.wires.route !== broken && !game.session.sound.wires.route.blood')),
);
ok('nothing went wrong on the page', !L.problems.length, L.problems[0]);
await L.close();
end();

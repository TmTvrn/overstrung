/** A string protects you from its far side only. */
import { report } from '../kit/report.mjs';
import { createWorld, step, shoot } from '../../src/sim/index.js';
import { idle } from '../kit/hands.mjs';

const { ok, end } = report();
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
end();

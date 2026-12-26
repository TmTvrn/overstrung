/** A floor with one encounter on it, and a player who can't be beaten. How long it takes. */
import assert from 'node:assert/strict';
import { createBot } from '../../../src/dev/bot/index.js';
import { useFloor } from '../../../src/shared/arena.js';
import { TOUR } from '../../../src/shared/tour.js';
import { createWorld, step } from '../../../src/sim/index.js';

const MOST = 400; // seconds

export default function meet({ id, group }) {
  const W = createWorld({ seed: 11, road: true });
  const stop = TOUR.find(s => s.id === id);
  W.road.stops[0] = { ...stop, wave: 0, n: 1 };
  W.road.bill = [
    { name: 'test', groups: [group], stop: 0 },
    { name: 'test', groups: [['thimble']], stop: 0 },
  ];
  useFloor(id);
  W.area = id;
  const bot = createBot({ skill: 0.95, seed: 3 });
  for (let i = 0; i < MOST * 60; i++) {
    W.player.hp = W.player.maxHp;
    step(W, bot(W));
    for (const f of W.enemies) assert(Number.isFinite(f.x + f.z + f.vx + f.vz), `${f.kind} on ${id}`);
    if (W.wave > 1) return i / 60;
  }
  throw new Error(`${group} on ${id} is never over: ${W.enemies.map(f => `${f.kind} ${f.mode}`)}`);
}

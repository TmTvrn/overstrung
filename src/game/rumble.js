/** What a gamepad feels: [strong motor, weak motor, milliseconds]. Drawing a string hums; everything else is a knock. */
const KNOCKS = {
  bite: [0, 0.25, 40],
  catch: [0.1, 0.35, 50],
  twang: [0.25, 0.5, 70],
  slam: [1, 0.6, 260],
  shut: [0, 0.35, 70],
  chord: [0.5, 0.5, 220],
  dash: [0.2, 0.3, 60],
  hurt: [1, 0.8, 260],
  open: [0.6, 0.6, 300],
  // What the later nights do to each other, and to the floor.
  valveburst: [0.5, 0.4, 130],
  geckotail: [0.2, 0.6, 120],
  hermitout: [0.2, 0.5, 80],
  conchcrack: [0.7, 0.4, 200],
  kasaFlip: [0.3, 0.6, 140],
  lionBite: [0.5, 0.3, 120],
  lionPop: [0.6, 0.7, 180],
  ampopen: [0.6, 0.5, 200],
  fuzzstamp: [0.5, 0.1, 110],
  mittenclap: [0.6, 0.3, 140],
  icicleice: [0.1, 0.6, 220],
  globetip: [0.6, 0.4, 180],
  skatesover: [0.6, 0.4, 180],
  cuckoostop: [0.6, 0.6, 220],
  cuckoostrike: [0.35, 0.1, 110],
  placeon: [0.25, 0.3, 110],
  placehit: [0.45, 0.35, 90],
  won: [0.5, 0.8, 700],
  lost: [0.9, 0.4, 600],
};

export class Rumble {
  constructor(input) {
    this.input = input;
    this.on = true;
    this.busy = 0;
  }
  configure({ rumble }) {
    this.on = rumble;
  }
  hear(events, player) {
    const pad = this.input.pad.now;
    if (!this.on || !pad?.vibrationActuator || this.input.device !== 'pad') return;
    let strong = 0;
    let weak = 0;
    let ms = 0;
    for (let i = 0; i < events.length; i++) {
      const e = events[i];
      const k = e.type === 'loose' ? [0.8 * e.power, 0.5 * e.power, 60 + 90 * e.power] : KNOCKS[e.type];
      if (e.type === 'chord' && e.enemies.length > 1) ms = Math.min(520, 220 + 75 * e.enemies.length);
      if (!k || (e.type === 'twang' && !e.parry && e.speed < 6)) continue;
      strong = Math.max(strong, k[0]);
      weak = Math.max(weak, k[1]);
      ms = Math.max(ms, k[2]);
    }
    if (!ms && player.mode === 'hold' && player.draw > 0.15) {
      weak = 0.06 + player.draw * 0.16;
      ms = 60;
    }
    const now = performance.now();
    if (!ms || (now < this.busy && ms <= 60)) return;
    this.busy = now + ms * 0.8;
    pad.vibrationActuator
      .playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak })
      ?.catch?.(() => {});
  }
}

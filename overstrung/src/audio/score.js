// The score: the same piano, played by nobody. Low felted notes, knocks on the case, a coin dragged up a bass string.
// It counts its own beats through the waves; once the Metronome is on the floor, its tick is the only clock there is.
import '../sim/core.js'; // first, or its circle of imports with boss.js starts at the wrong end
import { BEAT } from '../sim/boss.js';

const ROOTS = [26, 26, 34, 34, 31, 31, 33, 33]; // D, B flat, G, A: all of them sit under D minor pentatonic
const RUN = [38, 45, 50, 45, 53, 45, 50, 48]; // the muted figure that joins as things get worse
const STRAY = [62, 65, 67];
const TEMPO = [63, 76, 92];

export class Score {
  constructor(play) {
    this.play = play;
    this.reset();
  }
  reset() {
    this.n = 0;
    this.left = 0.8;
    this.off = false;
    this.heat = 0;
  }
  wave(n) {
    this.heat = Math.max(0, Math.min(2, n));
    this.left = 1.9;
    this.n = 0;
  }
  update(W, dt, now) {
    if (this.off || (W.mode !== 'play' && W.mode !== 'title')) return;
    const boss = W.foes.find(f => f.kind === 'metronome'),
      weak = W.mode === 'play' && W.player.hp === 1 && W.player.maxHp > 1;
    if (boss) {
      // One tick is one bar of four. The arm keeps the time: a tick always lands on the one, early or late. Jam the arm and time stops;
      // while its front hangs open the beat runs on by itself, faster, because now you are the one attacking.
      const { rest, swing } = BEAT[boss.phase] || BEAT[1],
        phase = 1 + boss.phase,
        tick = W.events.some(e => e.type === 'tick'),
        open = boss.mode === 'open',
        len = ((rest + swing) / 4) * (open ? 0.75 : 1);
      if (boss.mode === 'dying' || boss.mode === 'jammed' || (boss.mode === 'enter' && !tick)) {
        this.n = Math.ceil(this.n / 4) * 4;
        this.left = 0;
        return;
      }
      if (tick) {
        this.n = Math.ceil(this.n / 4) * 4;
        this.left = 0;
      } else {
        this.left -= dt;
        if (this.left > 0 || (!open && this.n % 4 === 0 && this.left > -len * 0.5)) return;
      }
      this.beat(now, len, phase, weak, true);
      this.left = len;
      return;
    }
    const len = W.mode === 'title' ? 1.25 : 60 / TEMPO[this.heat];
    this.left -= dt;
    if (this.left <= 0) {
      this.beat(now + Math.max(0, this.left + dt), len, W.foes.length ? this.heat : -1, weak, false);
      this.left += len;
    }
  }
  // heat: -1 nobody about, 0..2 the waves, 2..4 the boss's phases
  beat(t, len, heat, weak, boss) {
    const i = this.n++,
      bar = i >> 2,
      at = i % 4,
      root = ROOTS[bar % ROOTS.length],
      { felt, one } = this.play;
    if (weak) {
      one('thump', t, 0.62);
      one('thump', t + Math.min(0.24, len * 0.33), 0.36);
      return;
    }
    if (at === 0) {
      felt(root, t, boss ? 0.5 : 0.42, 900);
      if (heat > 0) felt(root + 12, t + 0.012, 0.2, 900);
    }
    if (heat < 1 && i % 8 === 5) felt(STRAY[bar % 3], t, 0.13, 1600); // a stray treble note from somewhere up the case
    if (heat < 0) return;
    if (boss) {
      const fast = heat > 2 ? 2 : 1;
      one('thump', t, i % 2 ? 0.3 : 0.45);
      if (at === 2) felt(root + (bar % 2 ? 7 : 12), t, 0.3, 800);
      for (let k = 0; k < fast; k++)
        felt(RUN[(i * fast + k) % 8] + (heat > 3 ? 12 : 0), t + (fast > 1 ? k * 0.5 : 0.5) * len, 0.17, 1100, 0.3);
      if (heat > 3) one('knock', t + len * 0.75, 0.16);
      if (i % 16 === 14) one('scrape', t, 0.2);
      return;
    }
    if (at === 2 && bar % 2) one('knock', t, 0.26);
    if (heat > 0) {
      if (at === 3) one('knock', t + len * 0.5, 0.18);
      felt(RUN[i % 8], t + len * 0.5, 0.12, 1000, 0.3);
      if (i % 16 === 13) felt(STRAY[bar % 3], t, 0.13, 1600);
    }
    if (heat > 1) {
      felt(RUN[(i + 3) % 8], t, 0.1, 1000, 0.3);
      if (at % 2 === 0) one('thump', t, 0.3);
    }
    if (i % 32 === 22) one('scrape', t, 0.22);
  }
}

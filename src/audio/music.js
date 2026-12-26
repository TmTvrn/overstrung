/** The score: the same piano, played by nobody. Low felted notes, knocks on the case, a bowed bass string, a coin dragged along a winding,
    and one small tune. It counts its own beats through the waves; once the Metronome is on the floor, its tick is the only clock there
    is. The more there is going on the more of it plays, and when you ring a chord it answers with the same notes. */
import { BEAT } from '../sim/tuning.js';
import { clamp } from '../shared/math.js';
import { above, LOWEST } from './scale.js';
import { SCORES } from './instruments/index.js';
import { isBoss } from '../shared/tour.js';

/** What is played where. `roots`: the bass, a bar each, from 26 up. `run`: the muted figure that joins as things get worse, eight notes.
    `tune`: a note a beat over eight bars, 0 for a rest; the title plays the piano's slowly, all through, and a fight remembers bits of it.
    `reel`, where there is one: the tune for when things are bad, two notes a beat. `drone`: the open strings that go with either.
    `tempo`: beats a minute, for easy, busy and hard, and for a boss that keeps no time of its own. Everything belongs to its scale. */
const PIANO = {
  roots: [26, 26, 34, 34, 31, 31, 33, 33], // D, B flat, G, A: all of them sit under D minor pentatonic
  run: [38, 45, 50, 45, 53, 45, 50, 48],
  tune: [
    62, 0, 65, 0, 69, 0, 67, 0, 65, 0, 62, 60, 62, 0, 0, 0, 74, 0, 69, 0, 72, 0, 69, 67, 65, 0, 67, 65, 62, 0, 0, 0,
  ],
  tempo: [63, 76, 92, 104],
};
const TITLE = 0.95; // seconds a beat
const BOWS = 0.5; // the same, while the company takes its bow: BEAT in game/theatre.js
const CARRIES = [1, 1, 2.6, 1, 1]; // by instrument: a shamisen on its own in a big room has to be asked to speak up
const CALM = 7; // seconds for excitement to fall to a third
const lane = 'score';

export class Music {
  constructor(audio, drone) {
    this.audio = audio;
    this.drone = drone;
    this.part = PIANO;
    this.reset();
  }
  reset() {
    this.n = 0; // beats so far
    this.left = 0.8; // seconds to the next
    this.off = false;
    this.heat = 0; // how hard the waves press: 0..2
    this.press = 0; // 0..1, how busy it is this minute
    this.replies = []; // notes owed to the player, one an eighth
    this.home = 0; // the root the player chose, and for how many bars it holds
    this.stay = 0;
    this.drone.volume(0, this.audio.now, 0.3);
  }
  /** n: waves before this one. The first two are played alike. */
  wave(n) {
    this.heat = Math.max(0, Math.min(2, n - 1));
    this.left = 1.9;
    this.n = 0;
    this.stay = 0;
  }

  // ── what the player does to it ────────────────────────────────────────────
  stir(k) {
    this.press = Math.min(1, this.press + k);
  }
  /** You rang a chord: the bass moves under it, and the hammers say it back an octave up. */
  answer(notes) {
    if (!notes.length) return;
    this.stir(0.35);
    let root = notes[0];
    while (root > 37) root -= 12;
    while (root < LOWEST) root += 12;
    this.home = root;
    this.stay = 2;
    this.replies.length = 0;
    // One string across a nook is a whole trap: what it can't say, the scale over it says for it.
    const n = notes.length;
    for (let i = 0; i < 3; i++) this.replies.push(high(above(notes[i % n] + 12, 2 * Math.floor(i / n))));
    this.replies.push(high(above(notes[0] + 12, 1)));
  }
  /** A parry gets one note back. */
  echo(note) {
    this.stir(0.25);
    if (this.replies.length < 3) this.replies.push(high(note));
  }

  // ── keeping time ──────────────────────────────────────────────────────────
  hear(W, dt) {
    if (this.off || (W.mode !== 'play' && W.mode !== 'title' && !W.etude)) {
      this.drone.volume(0, this.audio.now, 0.1);
      return;
    }
    this.press *= Math.exp(-dt / CALM);
    this.part = SCORES[W.instrument] || PIANO;
    let boss = null;
    let chief = false;
    // Taking their bow they are nobody's trouble, and the tune is everyone's.
    for (let i = 0; i < W.enemies.length && !W.bows; i++) {
      const { kind } = W.enemies[i];
      if (kind === 'metronome') boss = W.enemies[i];
      else if (isBoss(kind)) chief = true;
    }
    if (boss) return this.keptBy(boss, W, dt);
    const title = W.mode === 'title';
    const bows = W.bows;
    this.bow(title ? 0.05 : W.enemies.length ? 0.05 + 0.045 * this.heat + 0.09 * this.press : 0.02);
    const len = bows ? BOWS : title ? TITLE : 60 / this.part.tempo[chief ? 3 : this.heat];
    this.left -= dt;
    if (this.left > 0) return;
    this.beat(
      this.audio.now + Math.max(0, this.left + dt),
      len,
      bows ? 1 : title ? -1 : chief ? 3 : W.enemies.length ? this.heat : 0,
      W,
      chief,
    );
    this.left += len;
  }
  /** One tick is one bar of four. The arm keeps the time: a tick always lands on the one, early or late. Jam the arm and time stops;
      while its front hangs open the beat runs on by itself, faster, because now you are the one attacking. */
  keptBy(boss, W, dt) {
    const { rest, swing } = BEAT[boss.phase] || BEAT[1];
    const open = boss.mode === 'open';
    const len = ((rest + swing) / 4) * (open ? 0.75 : 1);
    let tick = false;
    for (let i = 0; i < W.events.length; i++) if (W.events[i].type === 'tick') tick = true;
    // Held still, all that is left is the bow, leaning harder.
    const held = boss.mode === 'jammed' || boss.mode === 'rundown' || boss.mode === 'tear' || boss.down > 0;
    this.bow(
      boss.mode === 'dying'
        ? 0
        : held
          ? 0.3
          : boss.mode === 'enter'
            ? 0.2
            : 0.1 + boss.phase * 0.03 + 0.05 * this.press,
    );
    const stopped = held || boss.mode === 'dying' || (boss.mode === 'enter' && !tick);
    if (stopped || tick) {
      this.n = Math.ceil(this.n / 4) * 4;
      this.left = 0;
      if (stopped) return;
    } else {
      this.left -= dt;
      const waiting = !open && this.n % 4 === 0 && this.left > -len * 0.5; // for the arm, which is late
      if (this.left > 0 || waiting) return;
    }
    this.beat(this.audio.now, len, 1 + boss.phase, W, true);
    this.left = len;
  }
  bow(vol) {
    const now = this.audio.now;
    const root = this.stay > 0 ? this.home : this.part.roots[(this.n >> 2) % this.part.roots.length];
    this.drone.volume(vol, now, 0.5);
    this.drone.rate.to(2 ** ((root - 26) / 12), now, 0.12);
    this.drone.tone.to(260 + 1300 * vol + 420 * this.press, now, 0.4);
  }

  // ── what it plays ─────────────────────────────────────────────────────────
  felt(note, at, vol, lp, hold = 0) {
    const grit = note < 45 ? 0.7 : 0; // so a small speaker says something too
    const swing = this.audio.vary(0.1);
    this.audio.note('felt', note, {
      at,
      vol: vol * swing,
      lp,
      hold,
      lane,
      grit,
      rank: note < 45 ? 2 : 1,
      x: (note - 50) / 5,
    });
  }
  one(name, at, vol) {
    this.audio.one(name, { at, vol: vol * this.audio.vary(0.12), rate: this.audio.vary(0.03), lane });
  }
  /** heat: -1 the title, 0..2 the waves, 2..4 the boss's phases */
  beat(t, len, heat, W, boss = false) {
    const i = this.n++;
    const at = i % 4;
    if (at === 0 && this.stay) this.stay--;
    const root = this.stay ? this.home : this.part.roots[(i >> 2) % this.part.roots.length];
    const p = W.player;
    if (W.mode === 'play' && p.hp === 1 && p.maxHp > 1) {
      // One turn of wire left. All it can hear is its own heart.
      this.one('thump', t, 0.62);
      this.one('thump', t + Math.min(0.24, len * 0.33), 0.36);
      return;
    }
    if (at === 0) {
      this.felt(root, t, boss ? 0.5 : 0.42, 900);
      if (heat > 0) this.felt(root + 12, t + 0.012, 0.2, 900);
    }
    const replied = this.reply(t, len);
    if (heat < 0) return this.sing(i, t, 0.2);
    // The tune in full, and everybody keeping time.
    if (W.bows) {
      const up = CARRIES[W.instrument];
      if (this.part.reel) this.dance(i, t, len, 0.24 * up);
      else this.sing(i, t, 0.24 * up);
      if (up > 1) this.felt(this.part.run[i % 8] + 12, t + len * 0.5, 0.12 * up, 1700);
      if (at % 2) this.one('knock', t, 0.2);
    }
    if (boss) return this.march(i, t, len, heat, root);
    if (heat < 1 && !replied) this.sing(i, t, 0.12);
    if (at === 2 && (i >> 2) % 2) this.one('knock', t, 0.26);
    if (heat > 0) {
      if (at === 3) this.one('knock', t + len * 0.5, 0.18);
      this.felt(this.part.run[i % 8], t + len * 0.5, 0.11 + 0.06 * this.press, 1000, 0.3);
      const wild = this.part.reel && (heat > 1 || this.press > 0.6);
      if (!replied && wild) this.dance(i, t, len, 0.1 + 0.04 * this.press);
      else if (!replied && (i >> 4) % 2) this.sing(i, t, 0.12);
    }
    if (heat > 1 || this.press > 0.6) {
      this.felt(this.part.run[(i + 3) % 8], t, 0.1 + 0.05 * this.press, 1000, 0.3);
      if (at % 2 === 0) this.one('thump', t, 0.24 + 0.14 * this.press);
    }
    if (i % 32 === 22) this.one('scrape', t, 0.22);
  }
  sing(i, t, vol) {
    const note = this.part.tune[i % this.part.tune.length];
    if (note) this.felt(note, t, vol, 1700);
    this.under(i, t, vol);
  }
  dance(i, t, len, vol) {
    const { reel } = this.part;
    for (let k = 0; k < 2; k++) {
      const note = reel[(i * 2 + k) % reel.length];
      if (note) this.felt(note, t + k * 0.5 * len, vol * (k ? 0.75 : 1), 2200, len * 0.5);
    }
    this.under(i, t, vol);
  }
  /** The bow is wide enough for two strings, and the other one is open. */
  under(i, t, vol) {
    const { drone } = this.part;
    if (drone && i % 2 === 0) this.felt(drone[(i >> 1) % 2], t, vol * 0.5, 900);
  }
  /** Say back what the player played, two notes a beat. True if there was anything to say. */
  reply(t, len) {
    if (!this.replies.length) return false;
    for (let k = 0; k < 2 && this.replies.length; k++) this.felt(this.replies.shift(), t + k * 0.5 * len, 0.24, 2400);
    return true;
  }
  march(i, t, len, heat, root) {
    const at = i % 4;
    const fast = heat > 2 ? 2 : 1;
    this.one('thump', t, at ? 0.3 : 0.22); // on the one, the tick is the thump
    if (at === 2) this.felt(root + ((i >> 2) % 2 ? 7 : 12), t, 0.3, 800);
    for (let k = 0; k < fast; k++) {
      const note = this.part.run[(i * fast + k) % 8] + (heat > 3 ? 12 : 0);
      this.felt(note, t + (fast > 1 ? k * 0.5 : 0.5) * len, 0.15 + 0.05 * this.press, 1100, 0.3);
    }
    if (heat > 3) this.one('knock', t + len * 0.75, 0.16);
    if (this.part.reel) this.dance(i, t, len, 0.11 + 0.05 * this.press);
    else if (heat > 2 && this.press > 0.3) this.sing(i, t, 0.13);
    if (i % 16 === 14) this.one('scrape', t, 0.2);
  }
}
/** Fold a note into the hammers' top octave. */
function high(note) {
  while (note > 76) note -= 12;
  while (note < 62) note += 12;
  return Math.round(clamp(note, 26, 76));
}

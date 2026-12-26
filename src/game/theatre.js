/** What goes on when nobody is playing: two creatures chasing each other round behind the title, and the whole company taking its bow. No rules
    are run here. Everybody is made as the rules make them and then simply led about by the hand, a tick at a time, so that the picture, the
    sound and the lettering can follow it as they follow a fight. */
import { FLOOR, depthInside } from '../shared/arena.js';
import { LINES, PLAYMATES } from '../shared/cast.js';
import { STOP_LENGTH, TOUR } from '../shared/tour.js';
import { TAU, clamp, dampAngle, hyp, smooth } from '../shared/math.js';
import { DT, createWorld } from '../sim/index.js';
import { spawnEnemy } from '../sim/enemies/spawn.js';

const TO_US = Math.PI / 2;
const ease = (v, to, k) => v + (to - v) * (1 - Math.exp(-k * DT));

function empty(stop) {
  const W = createWorld({ seed: 1, wave: stop * STOP_LENGTH });
  W.mode = 'title';
  W.finale = false;
  W.enemies.length = 0;
  return W;
}
/** Set down on the floor, not dropped, and with no intentions. */
function bring(W, kind, x, z) {
  const f = spawnEnemy(W, kind, x, z);
  f.enter = 0;
  f.wait = Infinity;
  f.ghost = false;
  return f;
}
/** Somewhere new, a tick later: the walk is worked out from it. */
function lead(f, x, z, facing) {
  f.vx = (x - f.x) / DT;
  f.vz = (z - f.z) / DT;
  f.x = x;
  f.z = z;
  f.modeT += DT;
  if (facing !== undefined) f.face = dampAngle(f.face, facing, 9, DT);
  else if (hyp(f.vx, f.vz) > 0.3) f.face = dampAngle(f.face, Math.atan2(f.vz, f.vx), 11, DT);
}

// ── behind the title ────────────────────────────────────────────────────────
const LEFT = -Math.PI + 0.25; // how far round the floor they run, as an angle from the middle of it: from its left end
const RIGHT = 0.42; // along the back, and down past the end of the list
const RUN = 3.4; // seconds from one end to the other
const REST = 2.1; // to get their breath, and look at each other
const BEHIND = 0.42; // seconds between the one who runs and the one who is after it
const GAP = 0.3; // how far apart they stop, as an angle
const STEEP = 0.24; // units, from one two-degree step to the next
const AWAY = 1.9; // units they keep from the rim

export class Title {
  constructor(stop) {
    const W = (this.W = empty(stop));
    // Behind the old string, or wherever there is room on the left, out of the way of what is written.
    if (!W.strings.length) aside(W.player);
    this.pair = PLAYMATES[TOUR[stop].id].map((kind, i) => {
      const [x, z] = round(RIGHT - (1 - i) * GAP);
      return bring(W, kind, x, z);
    });
    this.t = -1.2;
  }
  step() {
    const { W, pair } = this;
    W.t += DT;
    this.t += DT;
    const lap = Math.floor(this.t / (RUN + REST));
    const t = this.t - lap * (RUN + REST);
    // Whoever was chased does the chasing on the way back.
    const back = lap % 2 !== 0;
    const from = back ? LEFT : RIGHT;
    const to = back ? RIGHT : LEFT;
    const gap = back ? GAP : -GAP;
    for (let i = 0; i < 2; i++) {
      const f = pair[i];
      const chased = (i === 0) !== back;
      const u = smooth((t - (chased ? 0 : BEHIND)) / RUN);
      const start = chased ? from + gap : from;
      const stop = chased ? to : to - gap;
      const [x, z] = round(start + (stop - start) * u);
      const other = pair[1 - i];
      const resting = t < 0 || t > RUN + BEHIND;
      lead(f, x, z, resting ? Math.atan2(other.z - f.z + 1.2, other.x - f.x) : undefined);
    }
  }
}
function aside(p) {
  let best = Infinity;
  for (let x = -12; x <= -6; x += 0.25)
    for (let z = -2; z <= 5; z += 0.25) {
      const d = hyp(x + 8.6, z - 2);
      if (d >= best || depthInside(x, z) < 1.7) continue;
      best = d;
      p.x = x;
      p.z = z;
    }
}
const at = [0, 0];
/** The furthest you can go from the middle in some direction, and still be `away` from the rim. */
function spot(a, away) {
  const x = Math.cos(a);
  const z = Math.sin(a);
  let far = 3;
  while (far < 16 && depthInside(x * (far + 0.1), z * (far + 0.1)) > away) far += 0.1;
  return [x * far, z * far];
}
const rounds = new Map();
/** The same, looked up: the path along the rim is worked out once for each floor. */
function round(a) {
  let path = rounds.get(FLOOR);
  const MANY = 180;
  if (!path) {
    path = Array.from({ length: MANY }, (_, i) => hyp(...spot((i / MANY) * TAU, AWAY)));
    // Corners cut, as anybody running would: it never comes in or goes out faster than this.
    for (let lap = 0; lap < 2; lap++) {
      for (let i = 0; i < MANY; i++) path[i] = Math.min(path[i], path[(i || MANY) - 1] + STEEP);
      for (let i = MANY - 1; i >= 0; i--) path[i] = Math.min(path[i], path[(i + 1) % MANY] + STEEP);
    }
    rounds.set(FLOOR, path);
  }
  const k = (((a / TAU) % 1) + 1) % 1;
  const i = Math.floor(k * MANY);
  const far = path[i] + (path[(i + 1) % MANY] - path[i]) * (k * MANY - i);
  at[0] = Math.cos(a) * far;
  at[1] = Math.sin(a) * far;
  return at;
}

// ── the company takes its bow ───────────────────────────────────────────────
export const BEAT = 0.5; // seconds
const STAGE = TOUR.findIndex(stop => stop.id === 'concert');
const BAR = 8; // beats a line is on for
const MARK = -1.6; // units, how far down the stage they stand
const APART = 4.5;
const FALL = 0.8; // seconds, as the rules have it
const FIRST = 2; // beats before anybody comes on
// beats into a line's turn
const LANDS = 1.5; // the first of them, and the others half a beat apart
const BOWS = [4, 5.6];
const LEAVES = 6.5;
// beats after the last line
const COMES = 1; // the Tuner, to the middle
const THERE = 4;
const LOW = [4.6, 7]; // and its bow
const WORD = 6;
const THANKS = 9;
const DONE = 26;

export class Bows {
  constructor() {
    const W = (this.W = empty(STAGE));
    W.finale = true; // the curtain, and the good lights
    [W.player.x, W.player.z] = [-9.8, -4.2];
    /** For the lettering: whose names, and how far along we are. */
    W.bows = { line: -1, named: 0, you: false, word: false, thanks: false, over: false };
    W.lime = { x: 0, z: MARK, dark: 0, on: 1, wide: 8.4 };
    this.t = 0;
    this.line = -1;
    this.on = [];
    this.home = [W.player.x, W.player.z];
  }
  step() {
    const { W } = this;
    W.events.length = 0;
    W.t += DT;
    W.tick++;
    this.t += DT;
    const beats = this.t / BEAT - FIRST;
    W.lime.dark = ease(W.lime.dark, beats > LINES.length * BAR + LOW[1] ? 0 : 0.92, 2.6);
    const n = Math.floor(beats / BAR);
    if (n >= 0 && n < LINES.length) this.turn(n, beats - n * BAR);
    else if (n >= LINES.length) this.last(beats - LINES.length * BAR);
  }
  turn(n, beat) {
    const { W } = this;
    if (n !== this.line) this.enter(n);
    const { who } = LINES[n];
    let up = 0;
    for (const f of this.on) {
      const land = LANDS + f.place * 0.5;
      const was = f.enter;
      if (beat < LEAVES) {
        f.enter = Math.max(0, (land - beat) * BEAT);
        if (f.enter > FALL) f.enter = FALL;
      } else f.enter = clamp((beat - LEAVES - f.place * 0.12) * BEAT * 1.15, 0, FALL); // and up they go again
      if (was > 0 && !f.enter && beat < LEAVES) {
        W.events.push({ type: 'bump', x: f.x, z: f.z, speed: 6, heavy: f.r > 1.4 });
        W.events.push({ type: 'hello', enemy: f.id });
      }
      const u = clamp((beat - BOWS[0]) / (BOWS[1] - BOWS[0]));
      f.bow = Math.sin(u * Math.PI) ** 0.8;
      if (!f.enter) up++;
      lead(f, f.x, f.z, f.front);
    }
    W.bows.line = n;
    W.bows.named = beat < LEAVES ? up : 0;
    if (up === who.length && !this.said && beat > BOWS[0]) {
      this.said = true;
      W.events.push({ type: 'bows' });
    }
  }
  enter(n) {
    const { W } = this;
    this.line = n;
    this.said = false;
    W.enemies.length = 0;
    const { who, instrument } = LINES[n];
    W.instrument = instrument; // whose tune it is, and in whose voice
    this.on = who.map((kind, i) => {
      const f = bring(W, kind, 0, 0);
      // Some would sooner choose their own mark.
      f.x = (i - (who.length - 1) / 2) * APART;
      f.z = MARK - (kind === 'metronome' ? 2.6 : 0);
      f.enter = FALL;
      f.place = i;
      f.bow = 0;
      f.face = f.front = TO_US + (kind === 'scissors' ? 0.95 : 0); // edge on, nobody would know there was anybody there
      return f;
    });
  }
  /** And you. */
  last(beat) {
    const { W, home } = this;
    const { bows, player: p } = W;
    W.enemies.length = 0;
    W.instrument = 0;
    bows.named = 0;
    const u = smooth((beat - COMES) / (THERE - COMES));
    const x = home[0] * (1 - u);
    const z = home[1] + (1.4 - home[1]) * u;
    p.vx = (x - p.x) / DT;
    p.vz = (z - p.z) / DT;
    p.x = x;
    p.z = z;
    if (u < 1) p.aim = Math.atan2(p.vz, p.vx) || TO_US;
    else p.aim = TO_US;
    p.bow = clamp((beat - LOW[0]) / (LOW[1] - LOW[0]));
    const was = bows.word;
    bows.line = LINES.length;
    bows.you = beat > LOW[0] && beat < WORD + 1.5;
    bows.word = beat > WORD;
    bows.thanks = beat > THANKS;
    bows.over = beat > DONE;
    if (bows.word && !was) W.events.push({ type: 'bows', last: true });
  }
}

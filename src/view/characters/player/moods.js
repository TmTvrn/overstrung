/** The Tuner off duty: what it does when you do nothing, when you win, and when you lose. Each writes over what is asked. */
import { clamp, lerp, smooth, turn } from '../../../shared/math.js';

const TO_US = Math.PI / 2, // facing the camera
  hump = u => Math.sin(clamp(u) * Math.PI);

/* Idle habits: how long each lasts, and what it asks for, u running 0..1. */
const HABITS = [
  [
    1.8, // looks left, looks right, as if it heard something
    (t, u) => {
      t.eyes.x = Math.sin(u * Math.PI * 2) > 0 ? 0.9 : -0.9;
      t.nod.to = 0.1 * hump(u);
      t.roll.to += Math.sin(u * Math.PI * 2) * 0.05;
    },
  ],
  [
    1.1, // takes up its slack: three clicks of the reel
    (t, u) => {
      t.spin = u * 3 - Math.floor(u * 3) < 0.35 ? 9 : 0;
      t.eyes.look = 'keen';
      t.eyes.y = -0.8;
      t.nod.to = 0.25 * hump(u);
    },
  ],
  [
    1.5, // stretches its arms, and lets them drop
    (t, u) => {
      t.liftL.to += 0.8 * hump(u * 1.25);
      t.liftR.to += 0.8 * hump(u * 1.25 - 0.12);
      t.squash.to += 0.45 * hump(u);
      t.eyes.look = u > 0.2 && u < 0.7 ? 'weary' : 'calm';
    },
  ],
  [
    0.9, // two little hops on the spot
    (t, u) => {
      t.hop = Math.abs(Math.sin(u * Math.PI * 2)) * 0.12;
      t.squash.to += 0.3 * Math.sin(u * Math.PI * 4);
      t.liftL.to = t.liftR.to = 0.25 * hump(u);
    },
  ],
  [
    2.4, // plays itself a tune on nothing at all, eyes shut for the good bit
    (t, u) => {
      const on = smooth(u * 6) * smooth((1 - u) * 6);
      t.liftL.to = lerp(t.liftL.to, 0.55, on);
      t.liftR.to = lerp(t.liftR.to, 0.1 + 0.3 * Math.sin(u * 44), on);
      t.yawL.to = -0.35 * on;
      t.yawR.to = 0.5 * on;
      t.roll.to += 0.13 * Math.sin(u * 15) * on;
      t.nod.to = 0.16 * Math.sin(u * 30) * on;
      t.eyes.look = u > 0.3 && u < 0.75 ? 'proud' : 'keen';
    },
  ],
  [
    1.7, // something in the dust: it is coming, it is coming, and out it goes
    (t, u) => {
      const sneeze = clamp((u - 0.62) * 9);
      t.eyes.look = u < 0.62 ? 'weary' : 'alarmed';
      t.pitch.to += u < 0.62 ? -0.32 * smooth(u * 2) : 0.4 * (1 - smooth((u - 0.7) * 4));
      t.squash.to += u < 0.62 ? 0.3 * smooth(u * 1.8) : -0.5 * hump(sneeze);
      t.hop = 0.2 * hump(sneeze);
      t.spin = sneeze > 0 && sneeze < 1 ? -20 : 0;
    },
  ],
];

/** Pleased with itself, in the middle of everything: `k` from a small nod to beside itself, `x`, `z` where it happened. It never turns
    you round, since where you face is where you aim; the eye, the arms and a hop have to say it all. */
export function delight(t, k, x, z, wait = 0) {
  if (t.gladT < t.gladFor && t.glad > k) return;
  t.glad = k;
  t.gladX = x;
  t.gladZ = z;
  t.gladT = -wait;
  t.gladFor = 0.75 + 0.75 * k;
}
export function glad(t, w, dt) {
  t.gladT += dt;
  if (t.gladT >= t.gladFor || w.mode === 'dash') return void (t.cheer = 0);
  const { eyes, glad: k } = t,
    dx = t.gladX - t.x,
    dz = t.gladZ - t.z,
    l = Math.sqrt(dx * dx + dz * dz) || 1,
    c = Math.cos(t.face),
    s = Math.sin(t.face);
  if (t.afraid > 0.5) return void (t.gladT = t.gladFor); // no time for that now
  if (t.gladT < 0) {
    // It holds its breath with everybody else, and stares.
    eyes.look = 'keen';
    eyes.x = clamp((dx * s - dz * c) / l, -1, 1);
    t.squash.to = -0.3;
    t.liftL.to = t.liftR.to = -0.35;
    return;
  }
  const u = t.gladT / t.gladFor,
    up = smooth(u * 7) * smooth((1 - u) * 4),
    hands = w.mode === 'free';
  eyes.look = 'proud';
  eyes.x = t.gladT < 0.3 ? clamp((dx * s - dz * c) / l, -1, 1) : 0;
  eyes.y = 0.1;
  t.squash.to += 0.22 * up;
  t.nod.to = 0.14 * Math.sin(t.gladT * 16) * up;
  if (!hands) return; // they are full
  // One arm for something good, both for something better, and off the ground for the best.
  const pump = 0.12 * Math.sin(t.gladT * 19);
  t.liftR.to = lerp(t.liftR.to, 0.35 + 0.55 * k + pump, up);
  if (k > 0.45) t.liftL.to = lerp(t.liftL.to, 0.3 + 0.55 * k - pump, up);
  if (k > 0.3) t.cheer = Math.abs(Math.sin(u * Math.PI * (k > 0.7 ? 3 : 2))) * 0.42 * k * (1 - u);
  if (k > 0.7) t.spin = 14 * up;
}

export function idle(t, W, v, dt) {
  const title = W.mode === 'title';
  t.hop = 0;
  t.idle = v > 0.3 || t.wince > 0 ? 0 : t.idle + dt;
  if (title) {
    t.want = TO_US - 0.35 + Math.sin(W.t * 0.23) * 0.3;
    t.lead = 0;
    t.eyes.x = Math.sin(W.t * 0.7) * 0.6;
    t.eyes.y = Math.sin(W.t * 0.43) * 0.3 + 0.2;
  }
  if (W.bows) {
    // Off to one side while the others have their turn, it only has eyes for them.
    t.want = W.player.aim;
    if (W.player.bow === undefined) t.want = 0.35;
    else if (W.player.bow > 0) bow(t, W.player.bow);
    else if (v < 0.3) t.want = TO_US;
    return;
  }
  if (t.idle < 2 || t.afraid > 0.2) {
    t.habit = null;
    t.wait = title ? 0.8 : 1.2;
    return;
  }
  if (t.habit) {
    t.habitT += dt;
    const [length, move] = t.habit;
    if (t.habitT < length) return move(t, t.habitT / length);
    t.habit = null;
    t.wait = 1.4 + t.dice() * 2.6;
  } else if (dt > 0 && (t.wait -= dt) <= 0) {
    t.habit = HABITS[Math.floor(t.dice() * HABITS.length)];
    t.habitT = 0;
  }
}

/** It stops and stares at what it has done; it gathers itself; it leaps, spinning; and it stands there, enormous. */
export function win(t, w, effects) {
  const k = t.over,
    { eyes } = t,
    LEAP = 1.5,
    AIR = 0.62;
  eyes.lively = 1;
  t.lead = 0;
  t.hop = 0;
  if (k < LEAP) {
    const crouch = smooth((k - LEAP + 0.45) / 0.3);
    eyes.look = 'alarmed';
    eyes.x = eyes.y = 0;
    t.want = t.from = t.face;
    t.squash.to = -0.65 * crouch;
    t.liftL.to = t.liftR.to = -0.1 - 0.5 * crouch;
    return;
  }
  const u = (k - LEAP) / AIR,
    up = smooth((k - LEAP) * 5);
  eyes.look = 'proud';
  eyes.x = eyes.y = 0;
  if (u < 1) {
    t.want = t.face = t.from + (turn(t.from, TO_US) + Math.PI * 2) * smooth(u);
    t.hop = 4 * u * (1 - u) * 0.95;
    t.spin = 26;
  } else {
    if (!t.proud) {
      t.squash.v -= 11;
      t.nod.v += 5;
      effects.smoke(w.x, w.z, 6, 2.2, 0.08, 0.4, 0.08);
    }
    t.want = TO_US;
    // A slow swell of the chest, and now and then a hop it can't keep in.
    const beat = (k - LEAP - AIR) % 2.6;
    if (beat > 2.1) t.hop = Math.abs(Math.sin(((beat - 2.1) / 0.5) * Math.PI)) * 0.16;
    t.squash.to = 0.22 + Math.sin(k * 2.2) * 0.1;
    t.pitch.to = -0.1;
    t.roll.to = Math.sin(k * 1.6) * 0.05;
  }
  t.proud = u >= 1;
  t.liftL.to = lerp(-0.1, 0.82 + Math.sin(k * 6.3) * 0.07, up);
  t.liftR.to = lerp(-0.1, 0.82 + Math.sin(k * 6.3 + 1) * 0.07, up);
  t.yawL.to = t.yawR.to = 0;
  bow(t, (k - BOWS) / 1.15);
}
const BOWS = 3.35; // seconds after the last blow: as the word is written on the floor
/** Thank you, thank you. One arm across, the other thrown out behind, and down as far as a reel can go. `u` 0..1 through it. */
export function bow(t, u) {
  if (u <= 0 || u >= 1) return;
  const low = smooth(u * 4) * smooth((1 - u) * 3.4);
  t.hop *= 1 - low;
  t.pitch.to = lerp(t.pitch.to, 0.95, low);
  t.squash.to = lerp(t.squash.to, -0.35, low);
  t.liftL.to = lerp(t.liftL.to, -0.25, low);
  t.liftR.to = lerp(t.liftR.to, 1.05, low);
  t.yawL.to = 0.7 * low;
  t.yawR.to = -0.5 * low;
}

/** Knocked upright and rigid, it teeters once each way, goes over on its side facing us, and the light goes out of it. */
export function lose(t, w, effects) {
  const k = t.over,
    { eyes } = t,
    TEETER = 1.05,
    DOWN = 0.42,
    FLAT = 1.36; // radians: as far as its reel lets it lie
  t.lead = 0;
  t.hop = 0;
  t.want = TO_US - 0.25;
  eyes.lively = 0;
  eyes.x = eyes.y = 0;
  t.pitch.to = 0;
  if (k < TEETER) {
    t.roll.to = Math.sin((k / TEETER) * Math.PI * 2) * 0.8 * smooth(k * 3);
    t.liftL.to = 0.5 * Math.sin(k * 15) * smooth(k * 4);
    t.liftR.to = -t.liftL.to;
    eyes.look = k < 0.3 ? 'hurt' : 'alarmed';
    return;
  }
  const f = (k - TEETER) / DOWN;
  if (f >= 1 && t.fallen < 1) {
    t.jolt.v += 7;
    t.squash.v -= 6;
    t.spin = -11; // a few turns run off the reel, and it ticks to a stop
    effects.smoke(w.x, w.z, 7, 1.8, 0.1, 0.4, 0.08);
  }
  t.fallen = f < 1 ? f * f : 1;
  const since = k - TEETER - DOWN,
    bounce = since > 0 ? Math.abs(Math.sin(since * 9)) * 0.2 * Math.exp(-since * 5) : 0;
  t.roll.to = 0;
  t.tilt = t.fallen * FLAT - bounce;
  t.hop = Math.sin(t.tilt) * 0.42;
  // One arm stays in the air a moment, and then that goes too.
  t.liftL.to = -0.3;
  t.liftR.to = since < 1.5 ? 0.35 : -0.5;
  t.yawL.to = t.yawR.to = -0.15;
  t.squash.to = 0;
  t.nod.to = 0.25 * smooth(since - 1);
  eyes.look = since < 0.25 ? 'hurt' : since < 2.4 ? 'failing' : 'shut';
  eyes.x = since > 0.8 ? 0.5 : 0;
}

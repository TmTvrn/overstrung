// The Lion: a red lacquer head, a long green cloth, and nobody under it. It clacks its jaws three times, and on the third it comes. All it
// wants is to play, and it can only be put to bed: by a trap.
//   three left   It bites whatever wire is in its way, and holds on. Take hold of the wire yourself and haul. It pulls, you pull harder, and it lets
//                go head over heels.
//   two left     It has learnt, and leaps over wire. But the cloth comes after it along the floor: string that, and it is pinned by its own tail.
//                And it chases its tail: round and round and over towards you, bells flying off it. A wire in the way of that and it falls over.
//   one left     It does both, one after another, and one trap no longer sends it off. Shut in, it only nods. Dash through the wire and ring it
//                again, and again, before it has bitten its way out. That is the lullaby.
import { curtain, hurtPlayer, killEnemy } from '../../combat.js';
import { keepIn, sees, wayTo } from '../../../shared/arena.js';
import { clamp, hyp, turn } from '../../../shared/math.js';
import { nearestOnSegment, segmentCrossing } from '../../geometry.js';
import { shoot } from '../../shots.js';
import { dropString, isTaut, nearestOnString, stringOf } from '../../strings/wire.js';
import { DT } from '../../tuning.js';
import { TELL, become, face, go, mayStrike, lands } from '../behaviour.js';
import { leapTo, leaping } from '../leap.js';
import { spawnEnemy } from '../spawn.js';

export const CLOTH = { nodes: 7, apart: 0.95, neck: 1.25 }; // how many places along it, how far apart, and how far behind its nose it begins
const PROWL = [0, 6.4, 6.9, 5]; // units a second, by how many traps it has left in it
const CLACKS = 3;
const WIND = 1.35; // its warning is this many times the usual one: long enough for three clacks
const LUNGE = { speed: 20, for: 0.66 };
const POUNCE = { for: 0.62, far: 9, under: 2.3 }; // seconds in the air, units at most, and how near its landing hurts
const SKID = [1.1, 0.42]; // seconds to pick itself up when there was nothing there, and when it means to go straight on
const BITE = { through: 2.4, held: 5.4, haul: 2.2, tug: 3.4 };
//    through  seconds to bite through a wire nobody is holding
//    held     ...and one that somebody is
//    haul     seconds at full draw to have its feet from under it
//    tug      units a second it pulls you, when it pulls
const DOWN = { hauled: 2.6, dizzy: 1.7 }; // seconds on its back: pulled off its feet, and round one time too many
const PINNED = 3.1; // seconds before the cloth tears free
const SNEEZE = 1.5; // seconds with something up its nose
const BELLS = { many: 9, gap: 1.05, speed: 8.6, tell: 1.05, after: 0.42 }; // the second ring of them comes so long after the first, once it has been trapped
const CHASE = { tell: 1, for: 3.4, round: 1.5, spin: 7.2, speed: 5, every: 0.2, bells: 6.6 }; // units to its middle, radians and units a second, seconds between two bells
const NOD = { close: 0.3, ring: 0.2, wears: 0.012, wakes: 6.5 }; // how sleepy each makes it, how fast that wears off, and seconds before it is out
const REST = [0.35, 0.75];
const LOW = ['down', 'pinned', 'sneeze', 'reel']; // where a trap has it for good
const LEAP = 1;
const DOZE = 2.1; // seconds from its last yawn to the end

export const lion = {
  r: 1.75,
  hp: 3,
  weight: 5,
  trapOnly: true,
  flies: f => f.mode === 'vault' || f.mode === 'pounce',
  /** Nobody else is to spoil a tug of war, or it by itself is enough. */
  alone: f => f.mode !== 'down' && f.mode !== 'prowl',
  init(W, f) {
    f.jaw = 0; // 0..1, how far open
    f.clacks = 0;
    f.leap = 0;
    f.fromX = f.toX = f.x;
    f.fromZ = f.toZ = f.z;
    f.prey = 0; // the wire in its teeth
    f.haul = 0; // 0..1, how nearly you have it
    f.chew = 0; // 0..1, how nearly it is through
    f.tug = 0; // 0..1, pulling now
    f.pin = 0; // the wire across its cloth
    f.pinAt = 0; // and which place along it that is
    f.drowse = 0; // 0..1
    f.lost = false;
    f.lie = DOWN.hauled;
    f.turn = W.rand() < 0.5 ? -1 : 1;
    f.lunges = 0; // since it last shook its bells
    f.chased = false; // its tail, the last time it did something else
    f.midX = f.midZ = f.about = 0; // ...where the middle of that is, and which way it is from there
    f.more = 0; // to come before it rests
    f.wait = 1.8;
    f.cloth = new Float64Array(CLOTH.nodes * 2);
    for (let i = 0; i < CLOTH.nodes; i++) {
      f.cloth[i * 2] = f.x;
      f.cloth[i * 2 + 1] = f.z - CLOTH.neck - i * CLOTH.apart;
    }
    become(f, 'prowl');
  },
  hit(W, f, dmg, dir, by) {
    if (f.ghost || f.lost || f.keep) return 0;
    if (by === 'chord') {
      f.pin = 0;
      if (f.hp > 1) {
        // Awake, no wall of wire will hold it: up and out. It has to be on its back, or stretched out on its own tail.
        if (!LOW.includes(f.mode)) {
          f.stun = 0;
          f.more = 0;
          leapTo(W, f, f.x > 2 ? -1 : 8.5, W.rand(-2.5, 2.5), 'lionOut');
          return 0;
        }
        f.lost = true;
        return 1;
      }
      f.drowse = Math.min(1, f.drowse + (dmg > 1 ? NOD.close : NOD.ring));
      f.stun = 0; // it is not dazed, only drowsy
      f.prey = 0;
      become(f, 'nod');
      W.events.push({ type: 'lionNod', enemy: f.id, x: f.x, z: f.z, drowse: f.drowse });
      if (f.drowse >= 1) {
        f.keep = f.ghost = true; // nothing may wake it now
        become(f, 'doze');
      }
      return 0;
    }
    // Straight up its nose.
    if ((f.mode === 'clack' || f.mode === 'shake') && by === 'shot') {
      become(f, 'sneeze');
      W.events.push({ type: 'lionSneeze', enemy: f.id, x: f.x, z: f.z, dir: f.face });
      return 0;
    }
    f.vx += Math.cos(dir) * 2.5;
    f.vz += Math.sin(dir) * 2.5;
    W.events.push({ type: 'lionPat', enemy: f.id, x: f.x, z: f.z, dir });
    return 0;
  },
  step(W, f) {
    if (f.mode !== 'bite') f.haul = f.chew = f.tug = 0;
    if (f.mode !== 'nod' && f.mode !== 'doze') f.drowse = Math.max(0, f.drowse - NOD.wears * DT);
    if (f.lost) {
      f.lost = false;
      leapTo(W, f, f.x > 2 ? -1 : 8.5, W.rand(-2.5, 2.5));
      W.events.push({ type: 'lionWiser', enemy: f.id, x: f.x, z: f.z, hp: f.hp });
      company(W, f);
      return;
    }
    MIND[f.mode]?.(W, f);
  },
  after(W, f) {
    trail(W, f);
    if (f.mode === 'lunge') snap(W, f);
    else if (f.mode === 'chase') tangle(W, f);
    else if (f.hp < 3 && f.mode !== 'pinned' && f.mode !== 'nod' && !f.ghost && !f.stun) underWire(W, f);
  },
};

const [FROM, TO] = [
  [0.5, 0.5],
  [0.5, 0.5],
];
/** Somebody from the wings each time, so that there is always something about to throw. */
function company(W, f) {
  const spot = { x: -f.x * 0.6, z: 4, r: 1.2 };
  keepIn(spot);
  spawnEnemy(W, f.hp === 2 ? 'top' : 'lantern', spot.x, spot.z);
}

const towards = (W, f) => Math.atan2(W.player.z - f.z, W.player.x - f.x);
const rested = (W, f) => (f.wait = W.rand(REST[0], REST[1]) * W.rules.rest * (f.hp === 1 ? 0.8 : 1));
function prowlAgain(W, f) {
  if (f.more > 0) {
    f.more--;
    f.clacks = 1; // no time for three
    return become(f, 'clack');
  }
  rested(W, f);
  become(f, 'prowl');
}

const MIND = {
  /** Round and round you, weaving. */
  prowl(W, f) {
    const p = W.player,
      at = towards(W, f),
      d = hyp(p.x - f.x, p.z - f.z),
      seen = sees(f.x, f.z, p.x, p.z);
    f.jaw = Math.max(0, f.jaw - DT * 5);
    const way = seen ? at + f.turn * (d > 8.5 ? 0.6 : d < 5.5 ? 2.2 : 1.45) : wayTo(f.x, f.z, p.x, p.z);
    go(f, way + 0.55 * Math.sin(f.modeT * 4), PROWL[f.hp] * (0.75 + 0.25 * Math.sin(f.modeT * 8)), 0.1);
    face(f, f.wait < 0.6 ? at : Math.atan2(f.vz, f.vx) + turn(Math.atan2(f.vz, f.vx), at) * 0.5, 5);
    f.wait -= DT;
    if (f.wait > 0 || !seen || !mayStrike(W, 1.2)) return;
    f.turn *= -1;
    f.clacks = 0;
    if (f.lunges > 0) {
      f.lunges = 0;
      f.chased = f.hp < 3 && !f.chased;
      return become(f, f.chased ? 'spy' : 'shake');
    }
    f.lunges++;
    f.more = f.hp === 3 ? 1 : 2;
    become(f, 'clack');
  },
  /** Clack, clack, CLACK. */
  clack(W, f) {
    const beat = (TELL * WIND * W.rules.tell) / CLACKS;
    go(f, towards(W, f) + Math.PI, 1.1, 0.15);
    const left = (CLACKS - f.clacks) * beat - (f.modeT % beat);
    if (left > 0.17) face(f, towards(W, f), 5.5);
    const t = f.modeT / beat;
    f.jaw = clamp(1.25 * Math.sin((t % 1) * Math.PI) ** 0.7);
    if (f.modeT < beat) return;
    f.modeT -= beat;
    f.clacks++;
    W.events.push({ type: 'lionClack', enemy: f.id, x: f.x, z: f.z, n: f.clacks });
    if (f.clacks < CLACKS) return;
    // It leaps when it has learnt to; at the last it does the one and then the other.
    if (f.hp === 2 || (f.hp === 1 && f.more !== 1)) return pounce(W, f);
    become(f, 'lunge');
    f.jaw = 1;
    W.events.push({ type: 'lionLunge', enemy: f.id, x: f.x, z: f.z, dir: f.face });
  },
  lunge(W, f) {
    const p = W.player,
      v = LUNGE.speed * W.rules.shot ** 0.5;
    face(f, towards(W, f), 0.9); // it can bend its run a little, and no more
    f.vx = Math.cos(f.face) * v;
    f.vz = Math.sin(f.face) * v;
    if (p.mode !== 'dash' && !between(W, f) && hyp(p.x - f.x, p.z - f.z) < f.r * 0.8 + p.r && hurtPlayer(W, f.x, f.z))
      return become(f, 'skid');
    if (f.modeT >= LUNGE.for) become(f, 'skid');
  },
  pounce(W, f) {
    const p = W.player;
    f.leap = Math.min(1, f.modeT / POUNCE.for);
    if (f.leap < 1) {
      f.vx = (f.toX - f.fromX) / POUNCE.for;
      f.vz = (f.toZ - f.fromZ) / POUNCE.for;
      return;
    }
    f.leap = 0;
    f.ghost = false;
    f.vx *= 0.25;
    f.vz *= 0.25;
    become(f, 'skid');
    W.events.push({ type: 'bump', x: f.x, z: f.z, speed: 14, heavy: true });
    if (p.mode !== 'dash' && hyp(p.x - f.x, p.z - f.z) < POUNCE.under) hurtPlayer(W, f.x, f.z);
  },
  skid(W, f) {
    f.jaw = Math.max(0, f.jaw - DT * 3);
    go(f, 0, 0, 0.09);
    if (f.modeT >= SKID[f.more > 0 ? 1 : 0]) prowlAgain(W, f);
  },
  /** Its teeth in a wire. If nobody has the other side of it, it is soon through. If you have, it is a question of who gives first. */
  bite(W, f) {
    const s = stringOf(W, f.prey),
      p = W.player;
    f.jaw = 0.12;
    f.vx = f.vz = 0;
    if (!isTaut(s)) {
      f.more = 0;
      return become(f, 'skid');
    }
    const held = s.mode === 'hold';
    f.chew += DT / ((held ? BITE.held : BITE.through) * W.rules.tell);
    // It pulls in heaves: one, and a breath, and another.
    f.tug = clamp(Math.sin(f.modeT * 5.2) * 1.6);
    if (held) {
      const ux = s.dir[0],
        uz = s.dir[1];
      if (s.pull > 0.08) {
        f.x += (s.bend[0] + ux * f.r * 0.8 - f.x) * 0.25;
        f.z += (s.bend[1] + uz * f.r * 0.8 - f.z) * 0.25;
        f.face += turn(f.face, Math.atan2(-uz, -ux)) * 0.2;
      }
      const pull = BITE.tug * f.tug * (1 - 0.5 * f.haul) * DT;
      p.x += ux * pull;
      p.z += uz * pull;
      keepIn(p);
      f.haul = clamp(f.haul + (DT / BITE.haul) * (s.pull > 0.25 ? s.pull : -0.4));
    } else {
      f.haul = Math.max(0, f.haul - DT * 0.5);
      const n = nearestOnString(f.x, f.z, s);
      if (n.d > f.r + 0.6) return become(f, 'skid');
      s.at = n.t;
      if (W.tick % 9 === 0) {
        s.amp = Math.max(s.amp, 0.3 + 0.4 * f.chew);
        W.events.push({ type: 'pluck', string: s.id, x: n.x, z: n.z, amp: 0.3 });
      }
    }
    if (f.haul >= 1) {
      f.vx = Math.cos(f.face) * -3;
      f.vz = Math.sin(f.face) * -3;
      f.more = 0;
      f.lie = DOWN.hauled;
      become(f, 'down');
      lands(W, 0.09);
      W.events.push({ type: 'lionPop', enemy: f.id, x: f.x, z: f.z });
    } else if (f.chew >= 1) {
      const n = nearestOnString(f.x, f.z, s);
      if (s.old) return become(f, 'skid');
      dropString(W, s, n.x, n.z);
      // Through it, and there you are.
      f.face = towards(W, f);
      f.jaw = 1;
      become(f, 'lunge');
    }
  },
  down(W, f) {
    f.jaw = 0.5;
    go(f, 0, 0, 0.05);
    if (f.modeT >= f.lie) prowlAgain(W, f);
  },
  /** Shaken by a trap, before it is off over the wire. */
  reel(W, f) {
    prowlAgain(W, f);
  },
  sneeze(W, f) {
    f.jaw = 0.8;
    f.more = 0;
    go(f, 0, 0, 0.1);
    if (f.modeT >= SNEEZE) prowlAgain(W, f);
  },
  /** Its cloth is under your wire. It goes as far as that lets it, and no farther. */
  pinned(W, f) {
    const s = stringOf(W, f.pin);
    f.jaw = 0.35 + 0.3 * Math.sin(f.modeT * 13);
    if (!isTaut(s) || f.modeT >= PINNED) {
      if (isTaut(s) && !s.old) dropString(W, s, f.cloth[f.pinAt * 2], f.cloth[f.pinAt * 2 + 1]);
      f.pin = 0;
      return prowlAgain(W, f);
    }
    const x = f.cloth[f.pinAt * 2],
      z = f.cloth[f.pinAt * 2 + 1],
      a = Math.atan2(f.z - z, f.x - x);
    // It leans out on the end of it and paddles.
    go(f, a + 0.9 * Math.sin(f.modeT * 3), 2.6, 0.2);
    face(f, a + 0.5 * Math.sin(f.modeT * 5), 6);
    const d = hyp(f.x - x, f.z - z),
      far = CLOTH.neck + (f.pinAt + 0.6) * CLOTH.apart;
    if (d > far) {
      f.x = x + ((f.x - x) / d) * far;
      f.z = z + ((f.z - z) / d) * far;
      s.amp = Math.max(s.amp, 0.25);
    }
  },
  /** What is that, back there? */
  spy(W, f) {
    const wind = TELL * CHASE.tell * W.rules.tell,
      c = f.cloth,
      last = CLOTH.nodes * 2 - 2;
    go(f, 0, 0, 0.2);
    f.jaw = 0.5 + 0.4 * Math.sin(f.modeT * 16);
    face(f, Math.atan2(c[last + 1] - f.z, c[last] - f.x), 6);
    if (f.modeT < wind) return;
    f.about = f.face - (f.turn * Math.PI) / 2;
    f.midX = f.x - Math.cos(f.about) * CHASE.round;
    f.midZ = f.z - Math.sin(f.about) * CHASE.round;
    f.clacks = 0;
    f.jaw = 0.9;
    become(f, 'chase');
    W.events.push({ type: 'lionChase', enemy: f.id, x: f.x, z: f.z });
  },
  /** After it! The whole business rolls across the floor at you like a hoop. */
  chase(W, f) {
    const p = W.player,
      dx = p.x - f.midX,
      dz = p.z - f.midZ,
      d = hyp(dx, dz) || 1,
      far = Math.min(1, f.modeT * 2) * CHASE.speed * DT;
    f.midX += (dx / d) * far;
    f.midZ += (dz / d) * far;
    f.about += f.turn * CHASE.spin * DT;
    const x = f.midX + Math.cos(f.about) * CHASE.round,
      z = f.midZ + Math.sin(f.about) * CHASE.round;
    f.vx = clamp((x - f.x) / DT, -22, 22);
    f.vz = clamp((z - f.z) / DT, -22, 22);
    f.face = f.about + (f.turn * Math.PI) / 2;
    if (f.modeT > (f.clacks + 1) * CHASE.every) {
      f.clacks++;
      // Off the outside of the bend, every one of them, so there is always a side of it to be on.
      shoot(W, f.x, f.z, f.about, CHASE.bells * W.rules.shot, { from: f.id, ammo: 'jingle' });
    }
    if (p.mode !== 'dash' && hyp(p.x - f.x, p.z - f.z) < f.r * 0.8 + p.r) hurtPlayer(W, f.x, f.z);
    if (f.modeT < CHASE.for) return;
    f.jaw = 0.4;
    become(f, 'skid');
  },
  /** A squat, a shimmy, and bells everywhere but where you can go. */
  shake(W, f) {
    const wind = TELL * BELLS.tell * W.rules.tell;
    go(f, 0, 0, 0.2);
    face(f, towards(W, f), 4);
    f.jaw = 0.25;
    if (f.modeT < wind) return;
    const rings = f.hp < 3 ? 2 : 1;
    if (f.clacks < rings && f.modeT >= wind + f.clacks * BELLS.after) {
      f.clacks++;
      const open = f.face + W.rand(-0.5, 0.5); // the way out is near you, but not quite where you stand
      for (let i = 0; i < BELLS.many; i++) {
        const a = open + BELLS.gap / 2 + (i / (BELLS.many - 1)) * (Math.PI * 2 - BELLS.gap);
        shoot(W, f.x + Math.cos(a) * f.r, f.z + Math.sin(a) * f.r, a, BELLS.speed * W.rules.shot, {
          from: f.id,
          ammo: 'jingle',
        });
      }
      W.events.push({ type: 'lionShake', enemy: f.id, x: f.x, z: f.z });
    }
    if (f.modeT >= wind + rings * BELLS.after) prowlAgain(W, f);
  },
  vault(W, f) {
    if (!leaping(W, f, LEAP)) return;
    rested(W, f);
    become(f, 'prowl');
  },
  /** Shut in, and its head is getting heavy. It will be out in a while, unless it is rung to sleep. */
  nod(W, f) {
    f.jaw = 0.1 + 0.5 * Math.max(0, Math.sin(f.modeT * 2.2));
    go(f, 0, 0, 0.1);
    f.drowse = Math.max(0, f.drowse - NOD.wears * DT);
    let shut = null;
    for (const c of W.cells) if (!shut && c.enemies.includes(f.id)) shut = c;
    if (f.modeT < NOD.wakes && shut && (shut.tuned || shut.held)) return;
    if (shut?.tuned) {
      let best = null,
        least = Infinity;
      for (const id of shut.strings) {
        const s = stringOf(W, id);
        if (!isTaut(s) || s.old) continue;
        const n = nearestOnSegment(f.x, f.z, s.a, s.b);
        if (n.d < least) [best, least] = [s, n.d];
      }
      if (best) {
        const n = nearestOnString(f.x, f.z, best);
        dropString(W, best, n.x, n.z);
      } else return leapTo(W, f, f.x > 2 ? -1 : 8.5, 0);
    }
    rested(W, f);
    become(f, 'prowl');
  },
  doze(W, f) {
    go(f, 0, 0, 0.1);
    f.jaw = Math.max(0, Math.sin(clamp(f.modeT / 1.1) * Math.PI));
    if (f.modeT < DOZE) return;
    killEnemy(W, f, Math.PI / 2, 'chord');
    curtain(W, f);
  },
};

/** Is there a wire for it to bite before it gets to you? */
function between(W, f) {
  FROM[0] = f.x - Math.cos(f.face) * f.r;
  FROM[1] = f.z - Math.sin(f.face) * f.r;
  TO[0] = W.player.x;
  TO[1] = W.player.z;
  for (const s of W.strings) if (isTaut(s) && segmentCrossing(FROM, TO, s.a, s.b)) return true;
  return false;
}

function pounce(W, f) {
  const p = W.player,
    d = clamp(hyp(p.x - f.x, p.z - f.z), 3, POUNCE.far),
    spot = { x: f.x + Math.cos(f.face) * d, z: f.z + Math.sin(f.face) * d, r: f.r };
  keepIn(spot);
  f.fromX = f.x;
  f.fromZ = f.z;
  f.toX = spot.x;
  f.toZ = spot.z;
  f.ghost = true;
  become(f, 'pounce');
  W.events.push({ type: 'lionPounce', enemy: f.id, x: f.x, z: f.z, toX: f.toX, toZ: f.toZ });
}

/** Is there a wire in the way of its teeth? Then that is what it bites. */
function snap(W, f) {
  for (const s of W.strings) {
    if (!isTaut(s)) continue;
    const n = nearestOnString(f.x + Math.cos(f.face) * 0.6, f.z + Math.sin(f.face) * 0.6, s);
    if (n.d > f.r * 0.7 && f.leans !== s.id) continue;
    f.prey = s.id;
    f.haul = f.chew = 0;
    f.vx = f.vz = 0;
    s.amp = 1;
    s.at = n.t;
    become(f, 'bite');
    lands(W, 0.04);
    W.events.push({ type: 'lionBite', enemy: f.id, string: s.id, x: n.x, z: n.z });
    return;
  }
}

/** Round and round, and into a wire: over it goes, with the room still turning. */
function tangle(W, f) {
  const s = f.leans && stringOf(W, f.leans);
  if (!s) return;
  s.amp = 1;
  if (!s.old) s.wear += 0.34;
  f.vx *= -0.2;
  f.vz *= -0.2;
  f.more = 0;
  f.lie = DOWN.dizzy;
  become(f, 'down');
  lands(W, 0.09);
  W.events.push({ type: 'lionPop', enemy: f.id, x: f.x, z: f.z });
}

/** The cloth comes after it, each place at arm's length from the last. */
function trail(W, f) {
  const c = f.cloth;
  let x = f.x - Math.cos(f.face) * CLOTH.neck,
    z = f.z - Math.sin(f.face) * CLOTH.neck;
  for (let i = 0; i < CLOTH.nodes; i++) {
    const k = i * 2,
      far = i ? CLOTH.apart : 0,
      dx = c[k] - x,
      dz = c[k + 1] - z,
      d = hyp(dx, dz);
    if (f.mode === 'pinned' && i === f.pinAt) {
      // This one stays where the wire has it.
    } else if (d > far) {
      const g = d > 0 ? far / d : 0;
      c[k] = x + dx * g;
      c[k + 1] = z + dz * g;
    }
    x = c[k];
    z = c[k + 1];
  }
}
const [HERE, NEXT] = [
  [0.5, 0.5],
  [0.5, 0.5],
];
/** A wire that has just gone up across the cloth has it. One that was there already it was dragged over, and will be again. */
function underWire(W, f) {
  const c = f.cloth;
  for (const s of W.strings) {
    if (!isTaut(s) || s.old || s.pinned === f.id || s.age > 1.2) continue;
    for (let i = 1; i < CLOTH.nodes; i++) {
      HERE[0] = c[i * 2 - 2];
      HERE[1] = c[i * 2 - 1];
      NEXT[0] = c[i * 2];
      NEXT[1] = c[i * 2 + 1];
      if (!segmentCrossing(HERE, NEXT, s.a, s.b)) continue;
      s.pinned = f.id;
      s.amp = 1;
      f.pin = s.id;
      f.pinAt = i;
      f.more = 0;
      f.jaw = 1;
      become(f, 'pinned');
      lands(W, 0.09);
      W.events.push({ type: 'lionPinned', enemy: f.id, string: s.id, x: c[i * 2], z: c[i * 2 + 1] });
      return;
    }
  }
}

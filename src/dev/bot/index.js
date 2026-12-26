// Plays Overstrung the way a good person does: sees late, aims by hand, changes its mind. Reads W, never writes it.
//   const bot = createBot({ skill: 0..1, seed }); step(W, bot(W));
// `habits` switches things off, which is how the balance is checked: { draw, move, catch, arrow, corner, attack }: false.
import { clamp, hyp, lerp, turn } from '../../shared/math.js';
import { divide } from './territory.js';
import { perceive } from './perception.js';
import { decideDrawing } from './drawing.js';
import { mindTheFloor } from './places.js';
import { decideRoaming } from './roaming.js';
import { DT } from '../../sim/tuning.js';
import { seededRandom } from '../../shared/random.js';

export function createBot({ skill = 0.8, seed = 1, habits = {} } = {}) {
  const rnd = seededRandom(seed * 7919);
  const slop = lerp(0.28, 0.05, skill); // radians it aims wide by
  const sharp = lerp(6, 17, skill); // how briskly it turns
  const M = {
    skill,
    rnd,
    can: habit => habits[habit] !== false,
    react: lerp(0.42, 0.16, skill), // seconds before it has seen a thing
    lapse: lerp(0.6, 0.03, skill), // how often something is simply not noticed in time
    seen: new Map(), // shot id -> when it was first there to be seen
    // hands
    mx: 0,
    mz: 0,
    aim: -Math.PI / 2,
    spin: 0,
    err: 0,
    errTo: 0,
    errT: 0,
    fire: false,
    snap: false, // move the stick at once, this once
    rest: 0,
    // what it has in mind
    orbit: 1,
    orbitT: 1,
    thinkT: 0,
    mark: 0,
    plan: null,
    why: null,
    tap: false, // means to parry this volley, not catch it
    volT: 0,
    lead: 0,
    box: null,
    boxT: 0,
    mood: false,
    moodT: 0,
    // the string in its hands
    held: 0,
    want: 0.8,
    stay: 1,
    bold: false,
  };

  return function bot(W) {
    const E = perceive(W, M);
    const { p, mark } = E;
    drift();
    const G = {
      gx: 0,
      gz: 0,
      look: mark ? Math.atan2(mark.z - p.z, mark.x - p.x) : M.aim,
      fire: false,
      dash: false,
    };
    if (W.territory && !W.road?.parts.length) divide(E, M, G);
    else if (p.mode === 'free') decideRoaming(E, M, G);
    else if (p.mode === 'fire') {
      G.fire = M.why !== 'corner' && M.why !== 'tap';
      G.look = M.aim;
    } else if (p.mode === 'hold' && E.S) decideDrawing(E, M, G);
    E.ways?.hands?.(E, M, G);
    if (!W.territory) mindTheFloor(E, M, G);
    if (!M.can('move') && p.mode !== 'hold') G.gx = G.gz = 0;
    return hands(G);
  };

  /** The hand wanders, and so does the mind. */
  function drift() {
    if ((M.errT -= DT) < 0) {
      M.errT = rnd(0.25, 0.7);
      M.errTo = rnd(-slop, slop);
    }
    M.err += (M.errTo - M.err) * 0.08;
    if ((M.orbitT -= DT) < 0) {
      M.orbitT = rnd(1.2, 3);
      M.orbit *= rnd() < 0.7 ? -1 : 1;
    }
    M.rest = Math.max(0, M.rest - DT);
    M.thinkT -= DT;
  }

  /** Hands are not instant. */
  function hands({ gx, gz, look, fire, dash }) {
    const g = hyp(gx, gz);
    const cap = g > 1 ? 1 / g : 1;
    const k = M.snap ? 1 : 0.2;
    M.snap = false;
    M.mx += (gx * cap - M.mx) * k;
    M.mz += (gz * cap - M.mz) * k;
    const e = turn(M.aim, look + M.err);
    M.spin += (e * sharp * sharp - M.spin * sharp * 1.7) * DT;
    M.spin = clamp(M.spin, -14, 14);
    M.aim = turn(0, M.aim + M.spin * DT);
    M.fire = fire;
    const still = hyp(M.mx, M.mz) < 0.12;
    return { mx: still ? 0 : M.mx, mz: still ? 0 : M.mz, aim: M.aim, fire, dash };
  }
}

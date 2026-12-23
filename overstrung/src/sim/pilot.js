// Plays Overstrung the way a good person does: sees late, aims by hand, changes its mind. Reads W, never writes it.
//   const pilot = createPilot({ skill: 0..1, seed }); step(W, pilot(W));
// `habits` switches things off, which is how the balance is checked: { draw, move, catch, arrow, corner, attack }: false.
import { DT, TUNE, toRim, near, inside, area, clamp, lerp, hyp, stringOf } from './core.js';
import { ARENA } from './arena.js';
import { turn, nearest } from './foes.js';
import { BEAT } from './boss.js';

/** What is left of a space beyond a line through (x,z), on the side `aim` points to. */
function beyond(x, z, aim, poly = ARENA) {
  const c = Math.cos(aim),
    n = Math.sin(aim),
    d = poly.map(v => (v[0] - x) * c + (v[1] - z) * n),
    out = [];
  poly.forEach((v, i) => {
    const j = (i + 1) % poly.length,
      w = poly[j];
    if (d[i] > 0) out.push(v);
    if (d[i] > 0 !== d[j] > 0) {
      const t = d[i] / (d[i] - d[j]);
      out.push([lerp(v[0], w[0], t), lerp(v[1], w[1], t)]);
    }
  });
  return out;
}

export function createPilot({ skill = 0.8, seed = 1, habits = {} } = {}) {
  let s = (seed * 7919) | 0;
  const rnd = (a = 0, b = 1) => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return a + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (b - a);
  };
  const can = k => habits[k] !== false,
    react = lerp(0.42, 0.16, skill),
    slop = lerp(0.28, 0.05, skill),
    sharp = lerp(6, 17, skill);
  const lapse = lerp(0.6, 0.03, skill); // how often something is simply not noticed in time
  const M = {
    mx: 0,
    mz: 0,
    aim: -Math.PI / 2,
    spin: 0,
    err: 0,
    errTo: 0,
    errT: 0,
    orbit: 1,
    orbitT: 1,
    fire: false,
    plan: null,
    idle: 0,
    thinkT: 0,
    wasMode: 'free',
    want: 0.8,
    held: 0,
    rest: 0,
    seen: new Map(),
  };

  /** Where will this shot pass me, and when? */
  const coming = (p, q, pad = 0.5) => {
    const v2 = q.vx * q.vx + q.vz * q.vz;
    if (v2 < 1) return null;
    const rx = p.x - q.x,
      rz = p.z - q.z,
      t = (rx * q.vx + rz * q.vz) / v2;
    if (t < 0) return null;
    const mx = q.x + q.vx * t - p.x,
      mz = q.z + q.vz * t - p.z,
      miss = hyp(mx, mz);
    return miss < q.r + p.r * 0.75 + pad ? { t, miss, mx, mz, q } : null;
  };
  /** Would string laid here, now, be cut by a body before it lands? */
  const clear = (W, p, aim) => {
    const ux = -Math.sin(aim),
      uz = Math.cos(aim),
      A = toRim(p.x, p.z, -ux, -uz),
      B = toRim(p.x, p.z, ux, uz),
      a = [p.x - ux * A, p.z - uz * A],
      b = [p.x + ux * B, p.z + uz * B];
    return !W.foes.some(
      f => !f.ghost && [0, 0.15, 0.3].some(t => near(f.x + f.vx * t, f.z + f.vz * t, a, b)[0] < f.r * 0.6 + 0.35),
    );
  };

  /** How many this cut would shut in a space small enough to ring. Zero if it is no good. */
  const shuts = (W, x, z, aim, margin = 0.93) => {
    let n = 0;
    for (const f of W.foes) {
      if (f.ghost || f.kind === 'metronome') continue;
      const c = W.cells.find(c => inside(f.x, f.z, c.poly));
      if (!c) continue;
      const P = beyond(x, z, aim, c.poly);
      if (P.length > 2 && P.length && area(P) < TUNE.tuned * margin && inside(f.x + f.vx * 0.2, f.z + f.vz * 0.2, P))
        n += f.kind === 'marble' ? 0.7 : 1;
    }
    return n;
  };
  /** Look about for somewhere close to stand and close one off. */
  const box = (W, p) => {
    let best = null;
    for (let i = 0; i < 17; i++) {
      const R = i === 0 ? 0 : i < 9 ? 1.6 : 3.4,
        a = (i * Math.PI) / 4 + (i > 8 ? 0.39 : 0),
        x = p.x + Math.cos(a) * R,
        z = p.z + Math.sin(a) * R;
      if (!inside(x, z, ARENA)) continue;
      for (let k = 0; k < 20; k++) {
        const aim = (k * Math.PI) / 10,
          n = shuts(W, x, z, aim, 0.85);
        if (!n || !clear(W, { x, z }, aim)) continue;
        const cost = n * 3 - R * 0.6 - Math.abs(turn(M.aim, aim)) * 0.5;
        if (!best || cost > best.cost) best = { x, z, aim, cost };
      }
    }
    return best;
  };
  /** On the far side of my string from me? */
  const inFront = (S, f, p) => (f.x - S.bend[0]) * S.dir[0] + (f.z - S.bend[1]) * S.dir[1] > 0;

  return function pilot(W) {
    const p = W.player,
      S = p.string && stringOf(W, p.string),
      foes = W.foes.filter(f => !f.dead && !f.ghost),
      boss = foes.find(f => f.kind === 'metronome'),
      I = { mx: 0, mz: 0, aim: M.aim, fire: false, dash: false };
    // eyes: a thing exists once it has been in view for a reaction time
    for (const q of W.shots) if (!M.seen.has(q.id)) M.seen.set(q.id, W.t + (rnd() < lapse ? 0.45 : 0));
    if (M.seen.size > 400) M.seen.clear();
    const known = q => W.t - (M.seen.get(q.id) ?? W.t) >= react;
    const shots = W.shots.filter(q => !q.mine && !q.held && known(q)),
      hot = shots
        .map(q => coming(p, q))
        .filter(Boolean)
        .sort((a, b) => a.t - b.t);
    const charge = foes.find(
        f =>
          f.kind === 'marble' &&
          !(Math.floor(f.born * 7 + W.t / 3) % 10 < lapse * 10) &&
          ((f.mode === 'wind' && f.modeT > react) ||
            (f.mode === 'roll' && hyp(f.vx, f.vz) > 8 && coming(p, { ...f, r: f.r }, 0.8))),
      ),
      roller = foes
        .filter(f => f.kind === 'marble' && f.mode === 'roll')
        .map(f => coming(p, f, 0.35))
        .filter(Boolean)[0];
    const blade = foes.find(f => f.kind === 'scissors'),
      spitter = foes
        .filter(f => (f.mode === 'aim' && f.modeT > react) || (f.mode === 'spit' && f.modeT < 0.3))
        .sort((a, b) => b.modeT - a.modeT)[0];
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

    // who is worth throwing at
    const load = S ? W.shots.filter(q => q.held === S.id) : [],
      heavy = load.some(q => q.heavy);
    const value = f => {
      if (f.kind === 'metronome') return f.mode === 'open' ? 30 : -30;
      if (f.kind === 'scissors')
        return (heavy ? 14 : 5) + (f.mode === 'open' || f.mode === 'stuck' || f.mode === 'reel' ? 6 : -2);
      if (f.kind === 'marble') return heavy ? -5 : 1;
      return 5 + (f.mode === 'aim' || f.mode === 'spit' ? 3 : 0) + (4 - f.hp);
    };
    const pick = () =>
      foes
        .map(f => [
          value(f) -
            hyp(f.x - p.x, f.z - p.z) * 0.25 +
            (S ? -Math.abs(turn(Math.atan2(S.dir[1], S.dir[0]), Math.atan2(f.z - p.z, f.x - p.x))) * 4 : 0) +
            (f.id === M.mark ? 2 : 0),
          f,
        ])
        .sort((a, b) => b[0] - a[0])[0]?.[1];
    const mark = pick();
    M.mark = mark?.id;
    const lead = (f, v) => {
      const x = S ? S.bend[0] : p.x,
        z = S ? S.bend[1] : p.z,
        t = hyp(f.x - x, f.z - z) / v;
      return Math.atan2(f.z + f.vz * t * 0.9 - z, f.x + f.vx * t * 0.9 - x);
    };

    let look = mark ? Math.atan2(mark.z - p.z, mark.x - p.x) : M.aim,
      gx = 0,
      gz = 0;
    const push = (x, z, k) => {
      const L = hyp(x, z) || 1;
      gx += (x / L) * k;
      gz += (z / L) * k;
    };
    // the arm: how long until it is on me, in seconds
    let arm = 9,
      sweeping = false;
    if (boss && boss.reach > 1 && boss.mode === 'sweep' && !boss.late) {
      const B = BEAT[boss.phase],
        at = Math.atan2(p.z - boss.z, p.x - boss.x),
        D = hyp(p.x - boss.x, p.z - boss.z);
      if (D < boss.reach + 1) {
        if (boss.resting) {
          const need = boss.hurry ? 0.5 : B.rest,
            share = Math.acos(clamp(1 - (2 * Math.abs(at - boss.arm)) / 2.9, -1, 1)) / Math.PI;
          arm = need - boss.rest + share * B.swing;
        } else {
          sweeping = true;
          const left = (at - boss.arm) * Math.sign(boss.armV || 1);
          arm = left > -0.05 ? Math.max(0, left / Math.max(1.2, Math.abs(boss.armV))) : 9;
        }
      }
    }

    if (p.mode === 'free') {
      M.held = 0;
      M.plan = null;
      // ── feet ──
      const near1 = foes.slice().sort((a, b) => hyp(a.x - p.x, a.z - p.z) - hyp(b.x - p.x, b.z - p.z))[0];
      if (near1) {
        const f = mark || near1,
          d = hyp(f.x - p.x, f.z - p.z),
          a = Math.atan2(f.z - p.z, f.x - p.x),
          far = f.kind === 'metronome' ? 8 : 7;
        push(Math.cos(a), Math.sin(a), clamp((d - far) * 0.35, -1, 1));
        push(-Math.sin(a) * M.orbit, Math.cos(a) * M.orbit, 0.75);
        push(-p.x, (boss ? 2.4 : 0.6) - p.z, clamp(hyp(p.x * 0.6, p.z - (boss ? 2.4 : 0.6)) * 0.3, 0, 1.2));
      } // room behind you is what a draw is made of
      else push(-p.x, 2 - p.z, clamp(hyp(p.x, p.z - 2) * 0.2, 0, 0.7));
      for (const f of foes) {
        const d = hyp(f.x - p.x, f.z - p.z),
          room = f.kind === 'scissors' ? 5 : f.kind === 'metronome' ? 4.5 : 3.4;
        if (d < room) push(p.x - f.x, p.z - f.z, (room - d) * 1.1);
      }
      for (const [nx, nz, d] of [
        [1, 0, p.x + 12],
        [-1, 0, 12 - p.x],
        [0, 1, p.z + 7],
        [0, -1, 7 - p.z],
      ])
        if (d < 4) push(nx, nz, (4 - d) * 0.6);
      if (Math.abs(p.x) > 8 || Math.abs(p.z) > 5) if (rnd() < 0.02) M.orbit *= -1;
      if (!M.tap || boss)
        for (const h of hot) if (h.t < 0.9 && h.t > 0.02) push(-h.mx || -h.q.vz, -h.mz || h.q.vx, (0.9 - h.t) * 1.6);
      if (roller && roller.t < 0.9) push(-roller.mx || -roller.q.vz, -roller.mz || roller.q.vx, 2.4);

      // ── hands ──
      if (hot[0]) look = Math.atan2(-hot[0].q.vz, -hot[0].q.vx);
      else if (charge) look = Math.atan2(charge.z - p.z, charge.x - p.x);
      else if (roller) look = Math.atan2(roller.q.z - p.z, roller.q.x - p.x);
      else if (spitter) look = Math.atan2(spitter.z - p.z, spitter.x - p.x);
      else if (boss && arm < 1.6) look = Math.atan2(boss.z - p.z, boss.x - p.x);
      // a string already standing in the way is quicker to take hold of than to lay
      const src = hot[0]?.q || charge || (spitter && { x: spitter.x, z: spitter.z });
      let have = null;
      if (src)
        for (const s of W.strings)
          if (s.mode === 'set') {
            const n = nearest(p.x, p.z, s),
              side = near(src.x, src.z, s.a, s.b)[4] !== n[4];
            if (side && n[1] > 0.1 && n[1] < 0.9 && (!have || n[0] < have[0])) have = [n[0], n];
          }
      if (have && have[0] < 3.5 && can('catch')) push(have[1][2] - p.x, have[1][3] - p.z, 3.5);
      const reach = have && have[0] < TUNE.grab - 0.1,
        wall = have && !reach;
      const steady = reach || M.box || Math.abs(turn(M.aim, look)) < 0.3,
        ok = !M.fire && M.rest <= 0 && p.stagger <= 0 && steady;
      let fire = false;
      if (ok && can('catch')) {
        const h = hot[0];
        if (h || spitter) {
          if (W.t > (M.volT || 0)) {
            M.tap = rnd() < (boss ? 0.4 : lerp(0.25, 0.6, skill)) && boss?.mode !== 'open';
            M.lead = M.tap ? rnd(0.08, 0.2) : rnd(0.32, 0.55);
          }
          M.volT = W.t + 0.4;
        }
        if (have && have[0] < 3.5) M.tap = false;
        if (h && ((reach && !M.tap) || (h.t < M.lead && !wall && clear(W, p, M.aim)))) {
          fire = true;
          if (M.tap) M.plan = 'tap';
        } // late for a parry, early for the lot
        else if (
          charge &&
          (reach || (!wall && clear(W, p, M.aim))) &&
          (charge.mode === 'wind' ? charge.modeT > 0.36 : true)
        )
          fire = true;
        else if (
          roller &&
          roller.t > 0.32 &&
          roller.t < 0.75 &&
          (reach || clear(W, p, M.aim)) &&
          Math.abs(turn(M.aim, Math.atan2(roller.q.z - p.z, roller.q.x - p.x))) < 0.5
        )
          fire = true;
        else if (boss && arm < 1.05 && arm > 0.3 && clear(W, p, M.aim))
          fire = true; // be holding when the arm comes round
        else if (boss?.mode === 'open' && boss.modeT > 0.3 && clear(W, p, M.aim)) fire = true;
        else if (spitter && reach) fire = true;
        else if (spitter && !wall && !M.tap && !M.box && spitter.modeT > 0.45 && clear(W, p, M.aim) && rnd() < 0.12)
          fire = true;
      }
      if (ok && !fire && M.thinkT <= 0 && can('attack')) {
        M.thinkT = rnd(0.35, 0.9);
        if (M.box) {
          /* on my way */
        } else if (
          can('arrow') &&
          mark &&
          (mark.mode === 'spit' ||
            mark.mode === 'reel' ||
            mark.mode === 'stuck' ||
            mark.mode === 'open' ||
            mark.stun > 0.3 ||
            rnd() < 0.25) &&
          value(mark) > 2 &&
          !hot.length &&
          !spitter &&
          !charge &&
          hyp(mark.x - p.x, mark.z - p.z) < 9.5 &&
          clear(W, p, M.aim) &&
          rnd() < 0.7
        ) {
          fire = true;
          M.plan = 'arrow';
        }
      }
      // boxing in: pick the place, go there, square up, cut
      if (can('corner') && (M.boxT = (M.boxT || 0) - DT) < 0) {
        M.boxT = 0.18;
        if ((M.moodT = (M.moodT || 0) - DT) < 0) {
          M.moodT = rnd(2, 5);
          M.mood = rnd() < 0.3;
        }
        const ripe =
          M.mood || !can('catch') || foes.some(f => f.kind !== 'metronome' && (f.hp < f.maxHp || f.stun > 0));
        M.box = (ripe && !charge && !(hot[0]?.t < 0.7) && box(W, p)) || null;
      } // hurt things first
      if (M.box && !fire && !(M.tap && hot.length)) {
        const b = M.box,
          d = hyp(b.x - p.x, b.z - p.z);
        if (d > 0.25) push(b.x - p.x, b.z - p.z, 5);
        look = b.aim;
        if (
          !M.fire &&
          M.rest <= 0 &&
          p.stagger <= 0 &&
          shuts(W, p.x, p.z, M.aim) &&
          clear(W, p, M.aim) &&
          !W.strings.some(s => s.mode === 'set' && nearest(p.x, p.z, s)[0] < TUNE.grab)
        ) {
          fire = true;
          M.plan = 'corner';
          M.box = null;
          M.rest = 0.3;
        }
      }
      // something still shut in: strike a string beside it on the way past
      const cage = can('corner') && p.cool <= 0 && W.cells.find(c => c.tuned && c.rest <= 0 && c.foes.length);
      if (cage && !fire && !hot.length)
        for (const id of cage.strings) {
          const s = stringOf(W, id);
          if (!s || s.mode !== 'set') continue;
          const n = nearest(p.x, p.z, s);
          if (n[0] < 3 && n[0] > 0.2 && n[1] > 0.05 && n[1] < 0.95 && rnd() < 0.06) {
            I.dash = true;
            M.snap = true;
            gx = n[2] - p.x;
            gz = n[3] - p.z;
            break;
          }
        }
      // feet, when hands are no answer
      if (p.cool <= 0 && can('move')) {
        if (arm < 0.13 && !((boss.beat * 7) % 10 < lapse * 9)) {
          const a = Math.atan2(p.z - boss.z, p.x - boss.x),
            k = -Math.sign(boss.armV || 1);
          I.dash = true;
          gx = -Math.sin(a) * k;
          gz = Math.cos(a) * k;
          M.snap = true;
        } else if (
          !fire &&
          ((hot[0] && !M.tap && hot[0].miss < 0.7 && hot[0].t < 0.2) || (roller && roller.t < 0.22)) &&
          rnd() < lerp(0.08, 0.4, skill)
        ) {
          const h = hot[0] || roller;
          I.dash = true;
          const sd = Math.sign(-h.q.vz * gx + h.q.vx * gz) || 1;
          gx = -h.q.vz * sd;
          gz = h.q.vx * sd;
          M.snap = true;
        }
      }
      if (blade && blade.mode === 'open' && hyp(blade.x - p.x, blade.z - p.z) < 3.6) {
        push(p.x - blade.x, p.z - blade.z, 4);
        if (blade.modeT > 0.75 && p.cool <= 0 && rnd() < 0.3) {
          I.dash = true;
          M.snap = true;
        }
      }
      if (fire && rnd() < lapse) {
        fire = false;
        M.rest = 0.45;
      } // thumbs
      I.fire = fire;
      if (fire) M.why = M.plan || 'catch';
    } else if (p.mode === 'fire') {
      I.fire = M.why !== 'corner' && M.why !== 'tap';
      look = M.aim;
    } else if (p.mode === 'hold' && S) {
      // ── drawing ──
      if (!M.held) {
        M.want = rnd(0.72, 0.97);
        M.stay = rnd(1.1, 1.9);
        M.bold = rnd() < 0.3;
      }
      M.held += DT;
      I.fire = true;
      const jam = boss?.mode === 'jammed' && boss.snag === S.id,
        open = boss?.mode === 'open',
        v = lerp(...TUNE.throw, S.pull),
        aimAt = mark ? lead(mark, v) + M.err * 0.5 : Math.atan2(S.dir[1], S.dir[0]),
        dirNow = Math.atan2(S.dir[1], S.dir[0]);
      const due =
        (spitter && inFront(S, spitter, p) && hyp(spitter.x - p.x, spitter.z - p.z) < 14 ? 1 : 0) +
        shots.filter(q => {
          const n = nearest(q.x, q.z, S),
            n2 = nearest(q.x + q.vx * 0.1, q.z + q.vz * 0.1, S);
          return n2[0] < n[0] && n[0] / hyp(q.vx, q.vz) < 0.7;
        }).length +
        (charge && nearest(charge.x, charge.z, S)[0] < 9 ? 1 : 0);
      const ex = (S.b[0] - S.a[0]) / S.L,
        ez = (S.b[1] - S.a[1]) / S.L;
      let best = null;
      // try a step each way in the head: which draws it further, and points it better?
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2,
          x = p.x + Math.cos(a) * 0.7,
          z = p.z + Math.sin(a) * 0.7,
          off = (x - S.a[0]) * -ez + (z - S.a[1]) * ex,
          now = (p.x - S.a[0]) * -ez + (p.z - S.a[1]) * ex,
          da = hyp(S.a[0] - x, S.a[1] - z) || 1,
          db = hyp(S.b[0] - x, S.b[1] - z) || 1,
          square = S.square ?? Math.atan2((S.a[1] - z) / da + (S.b[1] - z) / db, (S.a[0] - x) / da + (S.b[0] - x) / db),
          miss = mark && !jam ? Math.max(0, Math.abs(turn(square, aimAt)) - (S.square === undefined ? 0 : 0.6)) : 0;
        if (toRim(x, z, 1, 0) > 100 || !inside(x, z, ARENA)) continue;
        let score =
          (Math.abs(off) - Math.abs(now)) * (jam || S.pull < M.want ? 2.2 : 0.2) -
          miss * (S.pull > 0.25 ? 3 : 1) +
          (Math.cos(a) * M.mx + Math.sin(a) * M.mz) * 0.25;
        if (mark && Math.abs(turn(Math.atan2(z - S.bend[1], x - S.bend[0]), aimAt)) < 1.2) score -= 1.5;
        for (const f of foes) {
          const d = hyp(f.x - x, f.z - z);
          if (d < f.r + 1.8) score -= (f.r + 1.8 - d) * 1.5;
        }
        for (const q of hot)
          if (q.t < 0.5) {
            const d = hyp(q.q.x + q.q.vx * 0.2 - x, q.q.z + q.q.vz * 0.2 - z);
            if (d < 1.4) score -= 0.6;
          }
        if (!best || score > best[0]) best = [score, a];
      }
      if (best && can('draw')) {
        gx = Math.cos(best[1]);
        gz = Math.sin(best[1]);
      }
      const off = mark ? Math.abs(turn(dirNow, aimAt)) : 9,
        far = mark ? hyp(mark.x - p.x, mark.z - p.z) : 9,
        good = off < Math.max(0.07, Math.atan2(mark ? mark.r * 0.9 : 1, far)),
        n = load.length;
      look = S.square === undefined || !mark ? dirNow : aimAt - M.err;
      const wrong =
        boss &&
        !jam &&
        !n &&
        S.pull > 0.1 &&
        Math.cos(S.square - Math.atan2(boss.z - p.z, boss.x - p.x)) < 0.2 &&
        !(sweeping && arm < 0.4);
      if (jam) {
        /* hang on */
      } else if (wrong)
        I.fire = false; // it is on my side of the wire
      else if (M.held > 4.5)
        I.fire = false; // nothing is coming; stand somewhere better
      else if (!can('draw')) {
        if (M.held > 0.25 && !due) I.fire = false;
      } else if (open && !n && boss.modeT < 3.2 && M.held < 4) {
        if (M.bold && S.pull > 0.7 && good && p.cool <= 0) {
          I.dash = true;
          I.fire = false;
        }
      } else if (open && n) {
        if ((S.pull > 0.75 && good && !due) || M.held > 4) I.fire = false;
      } else if (boss && !open && (arm < 1.5 || sweeping) && M.held < 4.5) {
        /* wait for the arm */
      } else if (n && S.pull >= M.want * 0.95 && good && !due) I.fire = false;
      else if (n && M.held > M.stay + 0.8 && S.pull > 0.5 && !due) I.fire = false;
      else if (
        !n &&
        !due &&
        S.pull > 0.62 &&
        good &&
        far < (open ? 11 : 10) &&
        p.cool <= 0 &&
        can('arrow') &&
        mark &&
        value(mark) > 0
      ) {
        I.dash = true;
        I.fire = false;
      } else if (!n && !due && M.held > M.stay) I.fire = false;
      if (blade && blade.mode === 'open' && blade.modeT > 0.6 && hyp(blade.x - p.x, blade.z - p.z) < 3.8 && !jam) {
        I.fire = false;
        if (p.cool <= 0 && S.pull > 0.3 && good) I.dash = true;
      }
      if (!I.fire) M.rest = rnd(0.08, 0.25);
    }

    // ── hands are not instant ──
    if (!can('move') && p.mode !== 'hold') gx = gz = 0;
    const g = hyp(gx, gz),
      cap = g > 1 ? 1 / g : 1;
    gx *= cap;
    gz *= cap;
    const k = M.snap ? 1 : 0.2;
    M.snap = false;
    M.mx += (gx - M.mx) * k;
    M.mz += (gz - M.mz) * k;
    const e = turn(M.aim, look + M.err);
    M.spin += (e * sharp * sharp - M.spin * sharp * 1.7) * DT;
    M.spin = clamp(M.spin, -14, 14);
    M.aim = turn(0, M.aim + M.spin * DT);
    I.mx = hyp(M.mx, M.mz) < 0.12 ? 0 : M.mx;
    I.mz = I.mx === 0 && hyp(M.mx, M.mz) < 0.12 ? 0 : M.mz;
    I.aim = M.aim;
    M.fire = I.fire;
    return I;
  };
}

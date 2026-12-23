/** Recordings made from arithmetic: the tools. Nearly everything is modal synthesis: a struck or plucked object is a set of damped
    sine modes, and what tells the ear "steel", "walnut" or "wire" is how those modes are spaced and how fast each one dies. */

export function chance(seed) {
  // small seeded generator, so a film renders the same twice
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Add one damped mode: amp * sin(2 pi f t + ph) * e^(-6.91 t / t60), by a two-multiply recursion, stopped once inaudible.
export function mode(out, sr, f, amp, t60, at = 0, ph = 0) {
  if (f > sr * 0.45 || f < 15 || Math.abs(amp) < 1e-6) return;
  const w = (2 * Math.PI * f) / sr,
    r = Math.exp(-6.91 / (t60 * sr)),
    c = 2 * r * Math.cos(w),
    r2 = r * r,
    i0 = Math.floor(at * sr);
  const last = Math.min(
    out.length,
    i0 + Math.floor(t60 * sr * Math.min(1.4, Math.max(0.1, Math.log10(Math.abs(amp) / 2e-6) / 3))),
  );
  let a = (amp * Math.sin(ph - w)) / r,
    b = (amp * Math.sin(ph - 2 * w)) / r2;
  for (let i = i0; i < last; i++) {
    const y = c * a - r2 * b;
    out[i] += y;
    b = a;
    a = y;
  }
}
export function noise(out, sr, rnd, { at = 0, len, amp, lo = 20, hi = 20000, attack = 0.0005, curve = 3 }) {
  const i0 = Math.floor(at * sr),
    n = Math.min(out.length - i0, Math.floor(len * sr)),
    kl = 1 - Math.exp((-2 * Math.PI * hi) / sr),
    kh = 1 - Math.exp((-2 * Math.PI * lo) / sr);
  let l = 0,
    l2 = 0,
    h = 0;
  for (let i = 0; i < n; i++) {
    l += (rnd() * 2 - 1 - l) * kl;
    l2 += (l - l2) * kl;
    h += (l2 - h) * kh;
    const t = i / n;
    out[i0 + i] += (l2 - h) * amp * Math.min(1, i / (attack * sr)) * (1 - t) ** curve;
  }
}
export function level(out, peak) {
  let m = 0;
  for (const v of out) m = Math.max(m, Math.abs(v));
  if (m) for (let i = 0; i < out.length; i++) out[i] *= peak / m;
  return out;
}
export function tidy(out, sr, fade = 0.02) {
  const n = Math.min(out.length, Math.floor(fade * sr));
  for (let i = 0; i < n; i++) out[out.length - 1 - i] *= i / n;
  return out;
}

/** What the desk would otherwise do to every sound, live, for ever: no rumble, and a little more air, because the room swallows some of
    what makes wire sound like wire. */
const RUMBLE = 12; // Hz
const AIR = { above: 3200, by: 1.41 }; // three decibels
export function voiced(out, sr) {
  const deep = 1 - Math.exp((-2 * Math.PI * RUMBLE) / sr);
  const high = 1 - Math.exp((-2 * Math.PI * AIR.above) / sr);
  let a = 0;
  let b = 0;
  for (let i = 0; i < out.length; i++) {
    a += (out[i] - a) * deep;
    const x = out[i] - a;
    b += (x - b) * high;
    out[i] = b + (x - b) * AIR.by;
  }
  return out;
}

// A struck thing: modes as [ratio, amount, T60] over a base pitch, plus the tick of contact.
export function struck(sr, seconds, seed, parts) {
  const rnd = chance(seed),
    out = new Float32Array(Math.floor(seconds * sr));
  for (const p of parts) {
    const { at = 0, amp = 1, f, modes, hit } = p;
    for (const [r, a, t] of modes) mode(out, sr, f * r * (0.99 + rnd() * 0.02), a * amp, t, at, rnd() * 0.6);
    if (hit) noise(out, sr, rnd, { at, amp: hit[0] * amp, len: hit[1], lo: hit[2], hi: hit[3] });
  }
  return tidy(level(out, 0.9), sr);
}
export const MODES = {
  spruce: [
    [1, 1, 0.13],
    [1.62, 0.8, 0.1],
    [2.41, 0.6, 0.075],
    [3.3, 0.42, 0.05],
    [4.9, 0.25, 0.03],
    [7.3, 0.12, 0.02],
  ],
  walnut: [
    [1, 1, 0.09],
    [2.2, 0.7, 0.06],
    [3.7, 0.5, 0.045],
    [5.9, 0.3, 0.03],
    [8.8, 0.2, 0.02],
  ],
  iron: [
    [1, 0.7, 0.5],
    [2.76, 1, 0.42],
    [4.1, 0.5, 0.36],
    [5.4, 0.7, 0.26],
    [8.93, 0.4, 0.15],
    [11.2, 0.2, 0.1],
  ],
  steel: [
    [1, 0.8, 0.9],
    [2.76, 1, 0.75],
    [5.4, 0.7, 0.5],
    [8.93, 0.5, 0.3],
    [13.3, 0.25, 0.16],
  ],
  silver: [
    [1, 1, 0.34],
    [1.52, 0.5, 0.3],
    [2.7, 0.8, 0.22],
    [4.3, 0.45, 0.14],
    [6.1, 0.25, 0.09],
  ],
  glass: [
    [1, 1, 0.16],
    [1.47, 0.55, 0.12],
    [2.31, 0.6, 0.08],
    [3.4, 0.3, 0.05],
  ],
  pin: [
    [1, 1, 0.12],
    [2.76, 0.7, 0.08],
    [5.4, 0.3, 0.04],
  ],
};

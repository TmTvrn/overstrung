// What every part of the bot does with its feet and its eyes, on whatever floor and against whoever it is.
import { hyp } from '../../shared/math.js';

/** Now and then a thing is simply not noticed in time: not for these three seconds, though perhaps for the next. */
export const noticed = (W, M, f) => Math.floor(f.born * 7 + W.t / 3) % 10 >= M.lapse * 10;

/** Would rather be further that way, by `k`. What it does in the end is all of those together. */
export function push(G, x, z, k) {
  const L = hyp(x, z) || 1;
  G.gx += (x / L) * k;
  G.gz += (z / L) * k;
}
/** That way, now, and never mind the rest. */
export function dash(G, M, x = G.gx, z = G.gz) {
  G.dash = M.snap = true;
  G.gx = x;
  G.gz = z;
}

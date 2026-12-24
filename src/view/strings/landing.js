/** A weight arrives on a held wire, and the wire gives: a dent where it lands, and the swing that follows. */
const GIVE = 0.22, // how far lead puts it out,
  HEAVY = 0.45; // and a marble

/** `q` is the string's Motion, its corners as last laid; (nx, nz) is straight across the string. */
export function land(q, s, e, W, nx, nz) {
  const c = q.last;
  // the dent is placed by how far along the drawn wire it is, so find the nearest point of that
  let at = 0,
    length = 0,
    best = 1e9;
  for (let i = 0; i < 9; i += 3) {
    const ex = c[i + 3] - c[i],
      ez = c[i + 5] - c[i + 2],
      l = Math.sqrt(ex * ex + ez * ez),
      t = l > 0 ? Math.min(1, Math.max(0, ((e.x - c[i]) * ex + (e.z - c[i + 2]) * ez) / (l * l))) : 0,
      d = (e.x - c[i] - ex * t) ** 2 + (e.z - c[i + 2] - ez * t) ** 2;
    if (d < best) {
      best = d;
      at = length + l * t;
    }
    length += l;
  }
  if (!(length > 0)) return;
  // it pushes the way it was going. What has no way of its own to tell came from where it will be thrown.
  const came = e.heavy ? marble(W, e.string) : lead(W, e);
  let into = came ? came.vx * nx + came.vz * nz : 0;
  if (Math.abs(into) < 0.5) into = -(s.dir[0] * nx + s.dir[1] * nz);
  const give = (e.heavy ? HEAVY : GIVE) * (into < 0 ? -1 : 1);
  q.hit(at / length, give);
  q.strike(at / length, give / 2);
}
/** The one just caught is the one still nearest to where it was caught. */
function lead(W, e) {
  let near = null,
    best = 1e9;
  for (let i = 0; i < W.shots.length; i++) {
    const q = W.shots[i];
    if (q.held !== e.string || q.heavy) continue;
    const d = (q.x - e.x) ** 2 + (q.z - e.z) ** 2;
    if (d < best) {
      best = d;
      near = q;
    }
  }
  return near;
}
function marble(W, string) {
  for (let i = 0; i < W.enemies.length; i++) if (W.enemies[i].held === string) return W.enemies[i];
  return null;
}

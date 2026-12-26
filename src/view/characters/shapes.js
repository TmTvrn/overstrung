/** Shapes that toys are made of and three.js has no word for. All are indexed, as `join` in rig.js wants them. */
import * as T from 'three';

/** A surface from a grid of points: at(u, v), both 0..1, gives [x, y, z]. Seen from both sides if `both`. */
export function sheet(at, us, vs, both = false) {
  const points = [],
    index = [];
  for (let i = 0; i <= us; i++) for (let k = 0; k <= vs; k++) points.push(...at(i / us, k / vs));
  const flat = points.length / 3;
  for (let i = 0; i < us; i++)
    for (let k = 0; k < vs; k++) {
      const a = i * (vs + 1) + k,
        b = a + vs + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  if (both) {
    const front = index.slice();
    points.push(...points);
    for (let i = 0; i < front.length; i += 3) index.push(flat + front[i], flat + front[i + 2], flat + front[i + 1]);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((points.length / 3) * 2), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
/** Turned on a lathe: [radius, height][] from the bottom up. `from` and `round` take a slice of it, radians. */
export const turned = (line, parts = 40, from = 0, round = Math.PI * 2) =>
  new T.LatheGeometry(
    line.map(([r, y]) => new T.Vector2(Math.max(r, 0.001), y)),
    parts,
    from,
    round,
  );
export const rod = (r0, r1, long, sides = 12) => new T.CylinderGeometry(r1, r0, long, sides);
export const hoop = (r, thick, sides = 32) => new T.TorusGeometry(r, thick, 8, sides);
/** A thick line through some points. */
export const cord = (points, thick, sides = 7, parts = points.length * 6) =>
  new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p))), parts, thick, sides);
/** A bar with softened edges is only a ball with its corners pushed out: good enough for a wooden sandal or a tooth. */
export function block(x, y, z, soft = 0.35) {
  // Something the size of a tooth, or as thin as a rib, needs its corners and nothing between them.
  const few = Math.max(x, y, z) < 0.2 || Math.min(x, y, z) < 0.05,
    g = few ? new T.SphereGeometry(1, 8, 6) : new T.SphereGeometry(1, 16, 12),
    p = g.attributes.position,
    square = v => Math.sign(v) * Math.abs(v) ** soft;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, square(p.getX(i)) * x, square(p.getY(i)) * y, square(p.getZ(i)) * z);
  g.computeVertexNormals();
  return g;
}

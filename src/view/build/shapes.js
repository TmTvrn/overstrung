/** Shapes that toys, creatures and places are made of. All but `cut` are indexed, as `join` in rig.js wants them. */
import * as T from 'three';

const ACROSS = Math.PI / 2;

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
/** Finer the bigger it is, unless you say how many `sides`. */
export const ball = (x, y = x, z = x, sides = 0) =>
  (sides
    ? new T.SphereGeometry(1, sides, Math.round(sides * 0.7))
    : x < 0.21
      ? new T.SphereGeometry(1, 14, 9)
      : new T.SphereGeometry(1, 20, 13)
  ).scale(x, y, z);
/** Turned on a lathe: [radius, height][], from the bottom up; from the top down it is seen from inside. `from` and `round` take a slice of
    it, radians. */
export const turned = (line, sides = 28, from = 0, round = Math.PI * 2) =>
  new T.LatheGeometry(
    line.map(([r, y]) => new T.Vector2(Math.max(r, 0.001), y)),
    sides,
    from,
    round,
  );
/** Upright, unless it is turned: a rod is long, and a tin is wide. */
export const rod = (r0, r1, long, sides = 12) => new T.CylinderGeometry(r1, r0, long, sides);
export const tin = (r, h, r1 = r, sides = 20) => new T.CylinderGeometry(r1, r, h, sides);
/** Lying along z. */
export const pipe = (r, h, r1 = r, sides = 20) => tin(r, h, r1, sides).rotateX(ACROSS);
/** Standing up, to be looked through. */
export const hoop = (r, thick, sides = 32) => new T.TorusGeometry(r, thick, 8, sides);
/** Flat on the floor. */
export const ring = (r, thick, sides = 28) => hoop(r, thick, sides).rotateX(ACROSS);
/** A thick line through some points. */
export const cord = (points, thick, sides = 7, parts = points.length * 6) =>
  new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p))), parts, thick, sides);
/** A bar with softened edges is only a ball with its corners pushed out: good enough for a wooden sandal or a tooth. */
export function bar(x, y, z, soft = 0.35) {
  // Something the size of a tooth, or as thin as a rib, needs its corners and nothing between them.
  const few = Math.max(x, y, z) < 0.2 || Math.min(x, y, z) < 0.05,
    g = few ? new T.SphereGeometry(1, 8, 6) : new T.SphereGeometry(1, 16, 12),
    p = g.attributes.position,
    square = v => Math.sign(v) * Math.abs(v) ** soft;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, square(p.getX(i)) * x, square(p.getY(i)) * y, square(p.getZ(i)) * z);
  g.computeVertexNormals();
  return g;
}

/** A box with its corners taken off. */
export function block(w, h, d, soft = 0.12) {
  const x = w / 2 - soft,
    z = d / 2 - soft,
    shape = new T.Shape();
  shape.moveTo(-x, -z - soft);
  shape.lineTo(x, -z - soft);
  shape.absarc(x, -z, soft, -ACROSS, 0);
  shape.lineTo(x + soft, z);
  shape.absarc(x, z, soft, 0, ACROSS);
  shape.lineTo(-x, z + soft);
  shape.absarc(-x, z, soft, ACROSS, Math.PI);
  shape.lineTo(-x - soft, -z);
  shape.absarc(-x, -z, soft, Math.PI, Math.PI * 1.5);
  const lip = Math.min(soft * 0.7, h / 3),
    g = new T.ExtrudeGeometry(shape, {
      depth: h - lip * 2,
      bevelSize: lip,
      bevelOffset: -lip,
      bevelThickness: lip,
      bevelSegments: 2,
      curveSegments: 4,
    });
  g.translate(0, 0, -(h - lip * 2) / 2).rotateX(ACROSS);
  return indexed(g);
}
/** Cut from sheet with a soft edge: `line` is its outline, x and y. */
export function cut(line, thick, soft = 0.05) {
  const g = new T.ExtrudeGeometry(new T.Shape(line.map(([x, y]) => new T.Vector2(x, y))), {
    depth: thick - soft * 2,
    bevelSegments: 3,
    bevelSize: soft,
    bevelThickness: soft,
    bevelOffset: -soft,
    curveSegments: 8,
  });
  return g.translate(0, 0, -(thick - soft * 2) / 2);
}
/** The rig joins indexed geometry only. */
export function indexed(g) {
  if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
  return g;
}
const UP = new T.Vector3(0, 1, 0);
/** A round thing that bends and tapers. `at(t)` gives [x, y, z] and `thick(t)` how thick it is there, t from `from` to `to`. */
export function horn(at, thick, { from = 0, to = 1, steps = 16, sides = 12, flat = 1, level = false } = {}) {
  const place = [],
    normal = [],
    uv = [],
    index = [];
  const here = new T.Vector3(),
    ahead = new T.Vector3(),
    along = new T.Vector3(),
    side = new T.Vector3(),
    up = new T.Vector3(),
    out = new T.Vector3();
  let last = null;
  for (let i = 0; i <= steps; i++) {
    const t = from + ((to - from) * i) / steps;
    here.set(...at(t));
    ahead.set(...at(t + 1e-3));
    along.subVectors(ahead, here).normalize();
    // Carry the last ring's sideways along, so that nothing twists.
    // `level`: from the upright each time, so that two lengths of the same horn meet.
    side.copy((!level && last) || (Math.abs(along.y) < 0.9 ? UP : new T.Vector3(1, 0, 0)));
    side.addScaledVector(along, -side.dot(along)).normalize();
    last ||= new T.Vector3();
    last.copy(side);
    up.crossVectors(along, side);
    const r = Math.max(1e-3, thick(t));
    for (let k = 0; k <= sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      out
        .set(0, 0, 0)
        .addScaledVector(side, Math.cos(a) * flat)
        .addScaledVector(up, Math.sin(a));
      place.push(here.x + out.x * r, here.y + out.y * r, here.z + out.z * r);
      out.normalize();
      normal.push(out.x, out.y, out.z);
      uv.push(0, 0);
    }
    if (!i) continue;
    const row = sides + 1,
      n = i * row;
    for (let k = 0; k < sides; k++) index.push(n + k - row, n + k + 1 - row, n + k, n + k, n + k + 1 - row, n + k + 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(place, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

/** A pair of eyes looking a little up, as everybody down here does. `at`: half the way between them. */
export function eyes(add, white, black, r, at, y = 0, z = 0) {
  for (const side of [-1, 1]) {
    const x = side * at;
    add(ball(r), white, x, y, z);
    add(ball(r * 0.6, r * 0.62, r * 0.5), black, x * 0.93, y + r * 0.34, z + r * 0.56);
    add(ball(r * 0.2), white, x * 0.93 - r * 0.2, y + r * 0.72, z + r * 0.86);
  }
}

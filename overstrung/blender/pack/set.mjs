/** The set is only ever seen from near where it was photographed, so everything that can't be seen from there goes. */
import { View, cross, dot, sub, unit } from './raster.mjs';
import { compact } from './mesh.mjs';

const WIDTH = 2200,
  HEIGHT = 1238;
/** How far the game's camera strays from the photograph's, with a little to spare. */
const STRAY = [];
for (const x of [-2.2, 0, 2.2]) for (const y of [-0.3, 1.2]) for (const z of [-1.4, 0.8, 3]) STRAY.push([x, y, z]);

export function cull(mesh, camera, fov) {
  const { position, index } = mesh,
    view = new View(WIDTH, HEIGHT),
    faces = index.length / 3,
    seen = new Uint8Array(faces),
    point = i => position.subarray(i * 3, i * 3 + 3),
    lens = HEIGHT / 2 / Math.tan((fov * Math.PI) / 360),
    back = unit(sub(camera.at, camera.to)),
    right = unit(cross([0, 1, 0], back)),
    up = cross(back, right);
  for (const o of STRAY) {
    const eye = camera.at.map((v, k) => v + o[k]);
    view.clear();
    for (let f = 0; f < faces; f++) {
      const P = [0, 1, 2].map(k => point(index[f * 3 + k]));
      if (dot(cross(sub(P[1], P[0]), sub(P[2], P[0])), sub(eye, P[0])) <= 0) continue;
      const T = P.map(p => {
        const v = sub(p, eye),
          far = -dot(v, back);
        return far < 1 ? null : [WIDTH / 2 + (dot(v, right) * lens) / far, HEIGHT / 2 - (dot(v, up) * lens) / far, far];
      });
      // Nothing of the set comes as near as the lens; if it ever does, keep it rather than guess.
      if (T.includes(null)) seen[f] = 1;
      else view.triangle(...T, f);
    }
    for (const f of view.id) if (f >= 0) seen[f] = 1;
  }
  // Slivers can slip between pixels: keep the neighbours of whatever was seen.
  const edge = (a, b) => `${[...point(a)].join()}|${[...point(b)].join()}`,
    kept = new Set();
  for (let f = 0; f < faces; f++)
    if (seen[f]) for (let k = 0; k < 3; k++) kept.add(edge(index[f * 3 + k], index[f * 3 + ((k + 1) % 3)]));
  const out = [];
  for (let f = 0; f < faces; f++) {
    const T = [0, 1, 2].map(k => index[f * 3 + k]);
    if (seen[f] || T.some((v, k) => kept.has(edge(T[(k + 1) % 3], v)))) out.push(...T);
  }
  return compact({ ...mesh, index: out });
}

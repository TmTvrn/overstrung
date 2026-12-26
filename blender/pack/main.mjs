/**
 * Rebuilds the game's assets from the masters:  cd blender && npm install && npm run assets [-- tuner set ...]
 * masters/<who>.glb, <who>-base.webp, -orm.webp, -normal.webp  ->  ../assets/models.json and ../assets/<who>-*.webp
 */
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import { TOUR } from '../../src/shared/tour.js';
import path from 'node:path';
import { readGlb } from './glb.mjs';
import { simplify, triangles } from './mesh.mjs';
import { islands, look, pack } from './atlas.mjs';
import { load, owners, resample, save, straighten } from './texture.mjs';
import { polish } from './polish.mjs';
import { encode } from './shapes.mjs';
import { cull } from './set.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)),
  MASTERS = path.join(HERE, '../masters'),
  ASSETS = path.join(HERE, '../../assets'),
  round = n => Array.from({ length: n }, (_, i) => (i * 2 * Math.PI) / n);

/**
 * `error`: how far, in the model's units, a surface may move when triangles go. At 1080p a unit of the cast is 70 to 110
 * pixels, so 0.006 is about half a pixel there. `finer`: parts with a tolerance of their own; the view finds the hero's
 * iris by the exact shape of the lens, so that has none. `laid`: the picture the layout is made for; each map may be made
 * at another size. `yaws`, `tilts`: from where to ask what can be seen. `poses`: doors that open.
 */
const CAST = {
  tuner: {
    error: 0.005,
    finer: { lens: 0 },
    laid: 1024,
    sizes: { base: 1024, orm: 1024, normal: 1024 },
    yaws: round(12),
    tilts: [0.6, 0.87, 1.2],
  },
  thimble: {
    error: 0.007,
    laid: 512,
    sizes: { base: 512, orm: 512, normal: 512 },
    yaws: round(12),
    tilts: [0.4, 0.87, 1.4],
  },
  cushion: {
    error: 0.007,
    laid: 512,
    sizes: { base: 512, orm: 512, normal: 512 },
    yaws: round(12),
    tilts: [0.4, 0.87, 1.4],
  },
  marble: { error: 0.004, laid: 512, sizes: { base: 512, orm: 256, normal: 256 }, yaws: round(6), tilts: [-1, 0, 1] },
  scissors: {
    error: 0.006,
    laid: 512,
    sizes: { base: 512, orm: 512, normal: 512 },
    yaws: round(12),
    tilts: [-0.3, 0.4, 0.87, 1.4],
  },
  metronome: {
    error: 0.008,
    finer: { door: 0.002 },
    laid: 1024,
    sizes: { base: 1536, orm: 1024, normal: 1536, glow: 256 },
    yaws: [-0.5, 0, 0.5],
    tilts: [0.7, 0.87, 1],
    poses: [{}, { door: [[0, 1, 0], -2.05] }],
  },
  bits: { error: 0.008, laid: 512, sizes: { base: 384, orm: 384, normal: 384 }, yaws: round(6), tilts: [-1, 0, 0.87] },
};
const QUALITY = { base: 93, orm: 92, normal: 94, glow: 100 };
const STEP = 0.0004; // positions of the cast, in units: a twentieth of a pixel
const SET = { error: 0.02, normals: 0.6, step: 0.0015 }; // its shading is in the photograph, so its normals hardly matter

const kb = v => `${(v / 1024).toFixed(0)} KB`;

async function character(who, how) {
  const parts = readGlb(path.join(MASTERS, `${who}.glb`)),
    before = parts.reduce((a, p) => a + (p.mesh ? triangles(p.mesh) : 0), 0);
  for (const p of parts) if (p.mesh) p.mesh = simplify(p.mesh, how.finer?.[p.name] ?? how.error);
  const isles = islands(parts);
  look(parts, isles, how);
  const fit = pack(isles, how.laid),
    order = fit.order;
  let bytes = 0;
  const from = {};
  for (const kind of Object.keys(how.sizes)) from[kind] = await load(path.join(MASTERS, `${who}-${kind}.webp`), kind);
  const own = Object.fromEntries([...new Set(Object.values(from).map(f => f.size))].map(s => [s, owners(order, s)]));
  const made = {};
  for (const [kind, size] of Object.entries(how.sizes))
    made[kind] = resample(from[kind], own[from[kind].size], order, how.laid, size);
  polish(made.orm, how.sizes.orm, made.normal, how.sizes.normal);
  straighten(made.normal);
  for (const [kind, size] of Object.entries(how.sizes)) {
    const data = made[kind];
    bytes += await save(data, size, kind, path.join(ASSETS, `${who}-${kind}.webp`), QUALITY[kind]);
  }
  const shapes = parts.map(p => ({
    name: p.name,
    parent: p.parent,
    t: p.t.map(v => Number(v.toFixed(6))),
    r: p.r.map(v => Number(v.toFixed(7))),
    ...(p.mesh && { mesh: encode(p.mesh, STEP) }),
  }));
  const after = parts.reduce((a, p) => a + (p.mesh ? triangles(p.mesh) : 0), 0);
  console.log(
    `${who.padEnd(10)} triangles ${before} -> ${after}   ${isles.length} islands, ${(fit.used * 100).toFixed(0)}% of the picture used   pictures ${kb(bytes)}   shape ${kb(JSON.stringify(shapes).length)}`,
  );
  return shapes;
}

function room(name, info) {
  const parts = readGlb(path.join(MASTERS, `${name}.glb`));
  return parts.map(p => {
    const before = triangles(p.mesh),
      floor = p.name.startsWith('floor'),
      mesh = floor ? p.mesh : cull(simplify(p.mesh, SET.error, SET.normals), info.camera, info.photoFov);
    console.log(`${p.name.padEnd(10)} triangles ${before} -> ${triangles(mesh)}`);
    return { name: p.name.split('.')[0], parent: null, t: p.t, r: p.r, mesh: encode(mesh, SET.step) };
  });
}

const only = process.argv.slice(2),
  file = path.join(ASSETS, 'models.json'),
  info = JSON.parse(fs.readFileSync(path.join(MASTERS, 'set.json'))),
  old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : {},
  models = { info, characters: {}, set: null };
for (const [who, how] of Object.entries(CAST))
  models.characters[who] = only.length && !only.includes(who) && old.characters?.[who] ? old.characters[who] : await character(who, how);
models.set = only.length && !only.includes('set') && old.set ? old.set : room('set', info);
fs.writeFileSync(file, JSON.stringify(models));
// The last fight of a stop is in the same place by another light: its shapes are packed already.
for (const area of TOUR.flatMap(({ id }) => [id, `${id}-finale`])) {
  if (only.length && !only.includes(area)) continue;
  if (!fs.existsSync(path.join(MASTERS, `${area}.json`))) continue; // the first stop was packed by hand above, and few have a second light
  const info = JSON.parse(fs.readFileSync(path.join(MASTERS, `${area}.json`)));
  const to = path.join(ASSETS, `${area}.json`);
  fs.writeFileSync(to, JSON.stringify(area.endsWith('-finale') ? { info } : { info, set: room(area, info) }));
  console.log(`${area}.json ${kb(fs.statSync(to).size)}`);
}
const all = fs.readdirSync(ASSETS).map(f => fs.statSync(path.join(ASSETS, f)).size);
console.log(`models.json ${kb(fs.statSync(file).size)}; all the assets ${kb(all.reduce((a, b) => a + b, 0))}`);

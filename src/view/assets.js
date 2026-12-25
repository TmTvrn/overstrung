/**
 * Fetches everything the picture is made of: the photograph, what its surfaces are made of, and the cast.
 *
 * Only .json and .webp are asked for, read as plain bytes, because some places the game is hosted hand out nothing else
 * and forbid `blob:` addresses. Shapes therefore travel as text inside models.json, written by blender/pack/shapes.mjs.
 */
import * as THREE from 'three';

const ASSETS = new URL('../../assets/', import.meta.url).href;
const SURFACE = ['base', 'orm', 'normal'];
const SKINS = {
  tuner: SURFACE,
  thimble: SURFACE,
  marble: SURFACE,
  scissors: SURFACE,
  cushion: SURFACE,
  metronome: [...SURFACE, 'glow'],
  bits: SURFACE,
};
const TEXELS = 8192; // how finely UVs were rounded, across the picture
const ANISOTROPY = 4;

/** Once more after a stumble; twice in a row is a real fault and the caller hears of it. */
async function twice(attempt) {
  try {
    return await attempt(false);
  } catch {
    return attempt(true);
  }
}
async function get(file, again) {
  const r = await fetch(ASSETS + file, again ? { cache: 'reload' } : undefined);
  if (!r.ok) throw new Error(`${file}: ${r.status}`);
  return r;
}

/** Decodes off the main thread. The second try is an ordinary <img>, which even the strictest page allows. */
async function decode(file, again, flip) {
  if (!again && typeof createImageBitmap === 'function')
    return createImageBitmap(await (await get(file)).blob(), {
      imageOrientation: flip ? 'flipY' : 'none',
      premultiplyAlpha: 'none',
      colorSpaceConversion: 'none',
    });
  const image = new Image();
  image.src = ASSETS + file;
  await image.decode();
  return image;
}

/**
 * One picture, ready to use. `srgb` for colours, not for numbers; `flip` when its first row is the top of the screen
 * and not the start of a glTF surface.
 */
export async function picture(file, { srgb = false, flip = true, mips = false, format = THREE.RGBAFormat } = {}) {
  const image = await twice(again => decode(file, again, flip)),
    t = new THREE.Texture(image);
  t.name = file;
  t.flipY = flip && image instanceof HTMLImageElement; // a bitmap was turned over as it was decoded
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.format = format;
  t.generateMipmaps = mips;
  t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.anisotropy = ANISOTROPY;
  t.needsUpdate = true;
  return t;
}
/** The photograph in twice the detail, for screens past 1440 lines. It fits the same place as the usual one. */
export const largePhoto = () => picture('set-4k.webp', { mips: true });

const kindOf = {
  base: { srgb: true },
  glow: { srgb: true },
  orm: {},
  // Two channels are enough: three.js works out the third. Half the memory.
  normal: { format: THREE.RGFormat },
};
async function loadSkin(who, tick) {
  const kinds = SKINS[who],
    maps = await Promise.all(
      kinds.map(kind => picture(`${who}-${kind}.webp`, { flip: false, mips: true, ...kindOf[kind] }).then(tick)),
    ),
    { base, orm, normal, glow = null } = Object.fromEntries(kinds.map((kind, i) => [kind, maps[i]])),
    m = new THREE.MeshStandardMaterial({
      name: who,
      map: base,
      normalMap: normal,
      aoMap: orm,
      roughnessMap: orm,
      metalnessMap: orm,
      roughness: 1,
      metalness: 1,
      emissiveMap: glow,
      emissive: glow ? 0xffffff : 0,
      side: THREE.DoubleSide,
    });
  m.normalScale.y = -1; // glTF pictures run downward
  return m;
}

// ── Shapes ──────────────────────────────────────────────────────────────────
function fromBase64(text) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(text);
  const raw = atob(text),
    bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}
/** Undoes `encode` in blender/pack/shapes.mjs, step for step. */
async function shape({ vertices: n, indices, at, step, uv, data }) {
  const inflated = new Blob([fromBase64(data)]).stream().pipeThrough(new DecompressionStream('deflate-raw')),
    bytes = new Uint8Array(await new Response(inflated).arrayBuffer());
  let read = 0;
  /** One column: low bytes, then high bytes, of zigzagged differences. */
  const column = (count, width, k, put) => {
    let v = 0;
    for (let i = 0; i < count; i++) {
      const d = bytes[read + i] | (bytes[read + count + i] << 8);
      v = (v + ((d >> 1) ^ -(d & 1))) & 0xffff;
      put(i * width + k, v);
    }
    read += 2 * count;
  };
  const position = new Float32Array(n * 3),
    folded = new Int8Array(n * 2),
    index = new Uint16Array(indices);
  for (let k = 0; k < 3; k++) column(n, 3, k, (i, v) => (position[i] = at[k] + v * step));
  for (let k = 0; k < 2; k++) column(n, 2, k, (i, v) => (folded[i] = v));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(unfold(folded), 3));
  if (uv) {
    const uvs = new Float32Array(n * 2);
    for (let k = 0; k < 2; k++) column(n, 2, k, (i, v) => (uvs[i] = v / TEXELS));
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  }
  column(indices, 1, 0, (i, v) => (index[i] = v));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}
/** From the octahedron laid flat back to directions. */
function unfold(folded) {
  const normal = new Float32Array((folded.length / 2) * 3);
  for (let i = 0, j = 0; i < folded.length; i += 2, j += 3) {
    let x = folded[i] / 127,
      y = folded[i + 1] / 127;
    const z = 1 - Math.abs(x) - Math.abs(y);
    if (z < 0) {
      const was = x;
      x = (1 - Math.abs(y)) * (x < 0 ? -1 : 1);
      y = (1 - Math.abs(was)) * (y < 0 ? -1 : 1);
    }
    const l = 1 / Math.sqrt(x * x + y * y + z * z);
    normal[j] = x * l;
    normal[j + 1] = y * l;
    normal[j + 2] = z * l;
  }
  return normal;
}
/** Parts by name on their pivots, standing as they were modelled. */
async function build(parts, material) {
  const shapes = await Promise.all(parts.map(p => p.mesh && shape(p.mesh))),
    nodes = parts.map((p, i) => {
      const o = shapes[i] ? new THREE.Mesh(shapes[i], material) : new THREE.Object3D();
      o.name = p.name;
      o.position.fromArray(p.t);
      o.quaternion.fromArray(p.r);
      return o;
    }),
    whole = new THREE.Group();
  parts.forEach((p, i) => (p.parent === null ? whole : nodes[p.parent]).add(nodes[i]));
  return whole;
}

/** Another place in the piano: as much of `loadAssets` as belongs to one, and nothing of the cast. `same`: the place this is, when only
    its light is different. */
export async function loadArea(id, same) {
  if (same) {
    const [{ info }, photo, env] = await Promise.all([
      twice(async again => (await get(`${id}.json`, again)).json()),
      picture(`${id}.webp`, { mips: true }),
      picture(`${id}-env.webp`),
    ]);
    return { ...same, info, photo, env };
  }
  const [{ info, set }, photo, paint, env] = await Promise.all([
    twice(async again => (await get(`${id}.json`, again)).json()),
    picture(`${id}.webp`, { mips: true }),
    picture(`${id}-paint.webp`, { srgb: true }),
    picture(`${id}-env.webp`),
  ]);
  return { info, photo, paint, env, set: await build(set) };
}

/**
 * Everything at once. `progress` is told how much is in, 0 to 1, a step for each file fetched and decoded.
 * @returns {Promise<{ info, photo, paint, env, set: THREE.Group, characters: Object<string, THREE.Group> }>}
 *   `info` is where the camera and the lamps stood; `set` holds `floor` and `piano`.
 */
export async function loadAssets(progress = () => {}) {
  const steps = 4 + Object.values(SKINS).flat().length;
  let done = 0;
  const tick = v => (progress(++done / steps), v),
    who = Object.keys(SKINS);
  const [models, photo, paint, env, ...skins] = await Promise.all([
    twice(async again => (await get('models.json', again)).json()).then(tick),
    picture('set.webp', { mips: true }).then(tick),
    picture('set-paint.webp', { srgb: true }).then(tick),
    picture('env.webp').then(tick),
    ...who.map(w => loadSkin(w, tick)),
  ]);
  const [set, ...characters] = await Promise.all([
    build(models.set),
    ...who.map((w, i) => build(models.characters[w], skins[i])),
  ]);
  return {
    info: models.info,
    photo,
    paint,
    env,
    set,
    characters: Object.fromEntries(who.map((w, i) => [w, characters[i]])),
  };
}

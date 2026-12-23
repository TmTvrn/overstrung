/**
 * Geometry as text. Numbers are rounded to steps nobody can see, stored as differences from the one before, split into
 * low and high bytes, deflated and written in base64, so it can travel inside .json. `src/view/assets.js` reads it back.
 */
import zlib from 'node:zlib';

const STEPS = 65535; // positions, across the longest side of the mesh
const TEXELS = 8192; // UVs, across the picture

const zigzag = v => ((v << 1) ^ (v >> 31)) & 0xffff;

class Bytes {
  constructor() {
    this.list = [];
  }
  /** `width` numbers a row; each column runs on its own, low bytes first and then high, which deflates best. */
  add(rows, width) {
    const count = rows.length / width;
    for (let k = 0; k < width; k++) {
      const low = new Uint8Array(count),
        high = new Uint8Array(count);
      let last = 0;
      for (let i = 0; i < count; i++) {
        const d = zigzag(((rows[i * width + k] - last) << 16) >> 16);
        last = rows[i * width + k];
        low[i] = d & 255;
        high[i] = d >> 8;
      }
      this.list.push(low, high);
    }
  }
  text() {
    return zlib.deflateRawSync(Buffer.concat(this.list), { level: 9 }).toString('base64');
  }
}

/** A direction as two numbers from -127 to 127: the octahedron folded flat. */
function fold(x, y, z) {
  const l = Math.abs(x) + Math.abs(y) + Math.abs(z);
  let u = x / l,
    v = y / l;
  if (z < 0) [u, v] = [(1 - Math.abs(v)) * (u < 0 ? -1 : 1), (1 - Math.abs(u)) * (v < 0 ? -1 : 1)];
  return [Math.round(u * 127), Math.round(v * 127)];
}

/** `precision` is the step, in units, that positions are rounded to. */
export function encode(mesh, precision) {
  const { position, normal, index } = mesh,
    uv = mesh.moved || mesh.uv,
    n = position.length / 3,
    lo = [0, 1, 2].map(k => position.reduce((a, v, i) => (i % 3 === k ? Math.min(a, v) : a), Infinity)),
    hi = [0, 1, 2].map(k => position.reduce((a, v, i) => (i % 3 === k ? Math.max(a, v) : a), -Infinity)),
    step = Math.max(precision, Math.max(...hi.map((h, k) => h - lo[k])) / STEPS),
    bytes = new Bytes();
  bytes.add(
    position.map((v, i) => Math.round((v - lo[i % 3]) / step)),
    3,
  );
  const folded = [];
  for (let i = 0; i < n; i++) folded.push(...fold(...normal.subarray(i * 3, i * 3 + 3)));
  bytes.add(folded, 2);
  if (uv)
    bytes.add(
      uv.map(v => Math.round(v * TEXELS)),
      2,
    );
  if (n > 65535) throw new Error('too many vertices for 16-bit indices');
  bytes.add(index, 1);
  const tidy = v => Number(v.toFixed(5));
  return {
    vertices: n,
    indices: index.length,
    at: lo.map(tidy),
    step: Number(step.toPrecision(6)),
    uv: !!uv,
    data: bytes.text(),
  };
}

/** Moves the baked surface into the new layout, once, with a sharp filter, in the units the light works in. */
import sharp from 'sharp';
import { CELL } from './atlas.mjs';

const BLEED = 3; // texels of the bake's own margin that may be read past an island's edge
const toLinear = Float32Array.from({ length: 256 }, (_, i) => {
  const v = i / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
});
const toSrgb = v => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const clamp = v => Math.min(1, Math.max(0, v));

export const HOW = {
  base: { read: v => toLinear[v], write: toSrgb },
  glow: { read: v => toLinear[v], write: toSrgb },
  orm: { read: v => v / 255, write: v => v },
  normal: { read: v => v / 127.5 - 1, write: v => v * 0.5 + 0.5 },
};

export async function load(path, kind) {
  const { data, info } = await sharp(path).removeAlpha().raw().toBuffer({ resolveWithObject: true }),
    { read } = HOW[kind];
  return { size: info.width, data: Float32Array.from(data, read) };
}

/** Which island each texel of the old picture belongs to, so that no filter ever reaches into a neighbour. */
export function owners(order, size) {
  const own = new Int16Array(size * size).fill(-1);
  order.forEach(({ isle }, n) => {
    const { uv, index } = isle.part.mesh;
    for (const f of isle.faces) {
      const T = [0, 1, 2].map(k => [uv[index[f + k] * 2] * size - 0.5, uv[index[f + k] * 2 + 1] * size - 0.5]),
        area = (T[1][0] - T[0][0]) * (T[2][1] - T[0][1]) - (T[1][1] - T[0][1]) * (T[2][0] - T[0][0]);
      if (!area) continue;
      const x1 = Math.min(size - 1, Math.floor(Math.max(...T.map(t => t[0])))),
        y1 = Math.min(size - 1, Math.floor(Math.max(...T.map(t => t[1]))));
      for (let y = Math.max(0, Math.ceil(Math.min(...T.map(t => t[1])))); y <= y1; y++)
        for (let x = Math.max(0, Math.ceil(Math.min(...T.map(t => t[0])))); x <= x1; x++) {
          const u = ((T[1][0] - x) * (T[2][1] - y) - (T[1][1] - y) * (T[2][0] - x)) / area,
            v = ((T[2][0] - x) * (T[0][1] - y) - (T[2][1] - y) * (T[0][0] - x)) / area;
          if (u >= 0 && v >= 0 && u + v <= 1) own[y * size + x] = n;
        }
    }
  });
  for (let pass = 0; pass < BLEED; pass++) {
    const was = own.slice();
    for (let y = 1; y < size - 1; y++)
      for (let x = 1; x < size - 1; x++) {
        const i = y * size + x;
        if (was[i] < 0) own[i] = Math.max(was[i - 1], was[i + 1], was[i - size], was[i + size]);
      }
  }
  return own;
}

const sinc = x => (x ? Math.sin(Math.PI * x) / (Math.PI * x) : 1);
const lanczos = x => (Math.abs(x) < 2 ? sinc(x) * sinc(x / 2) : 0);

/**
 * `order` comes from the packer, laid out for a picture of `laid` texels; `size` is what this one is made at.
 * Returns three floats a texel, plus how much of each texel is real.
 */
export function resample(from, own, order, laid, size) {
  const out = new Float32Array(size * size * 3),
    real = new Float32Array(size * size),
    fit = size / laid;
  order.forEach(({ isle, scale, x: ox, y: oy, print, cell }, n) => {
    const step = from.size / (scale * fit), // old texels to each new one
      reach = Math.max(1, step),
      x0 = Math.floor(cell[0] * CELL * fit),
      y0 = Math.floor(cell[1] * CELL * fit),
      x1 = Math.min(size, Math.ceil((cell[0] + print.w) * CELL * fit)),
      y1 = Math.min(size, Math.ceil((cell[1] + print.h) * CELL * fit));
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        const cx = Math.min(print.w - 1, Math.floor((x + 0.5) / fit / CELL - cell[0])),
          cy = Math.min(print.h - 1, Math.floor((y + 0.5) / fit / CELL - cell[1]));
        if (cx < 0 || cy < 0 || !print.on[cy * print.w + cx]) continue;
        const sx = isle.lo[0] * from.size + ((x + 0.5) / fit - ox) * (from.size / scale) - 0.5,
          sy = isle.lo[1] * from.size + ((y + 0.5) / fit - oy) * (from.size / scale) - 0.5,
          sum = [0, 0, 0];
        let weight = 0;
        for (let v = Math.max(0, Math.ceil(sy - 2 * reach)); v <= Math.min(from.size - 1, sy + 2 * reach); v++) {
          const wy = lanczos((v - sy) / reach);
          for (let u = Math.max(0, Math.ceil(sx - 2 * reach)); u <= Math.min(from.size - 1, sx + 2 * reach); u++) {
            const i = v * from.size + u;
            if (own[i] !== n) continue;
            const w = wy * lanczos((u - sx) / reach);
            weight += w;
            for (let k = 0; k < 3; k++) sum[k] += from.data[i * 3 + k] * w;
          }
        }
        // Near the end of the bleed there is too little left to filter: leave it for `fill`.
        if (weight < 0.35 * reach * reach) continue;
        const i = y * size + x;
        for (let k = 0; k < 3; k++) out[i * 3 + k] = sum[k] / weight;
        real[i] = 1;
      }
  });
  fill(out, real, size);
  return out;
}

/** Spreads colour into the empty places from ever coarser copies, so that far mip levels never pick up black. */
function fill(data, real, size) {
  if (size < 2) return;
  const half = Math.floor(size / 2),
    small = new Float32Array(half * half * 3),
    got = new Float32Array(half * half);
  for (let y = 0; y < half; y++)
    for (let x = 0; x < half; x++) {
      const j = y * half + x;
      for (const [dx, dy] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ]) {
        const i = (y * 2 + dy) * size + x * 2 + dx;
        if (!real[i]) continue;
        got[j]++;
        for (let k = 0; k < 3; k++) small[j * 3 + k] += data[i * 3 + k];
      }
      if (got[j]) for (let k = 0; k < 3; k++) small[j * 3 + k] /= got[j];
    }
  fill(small, got, half);
  for (let i = 0; i < size * size; i++) {
    if (real[i]) continue;
    const j = Math.min(half - 1, Math.floor(i / size / 2)) * half + Math.min(half - 1, (i % size) >> 1);
    for (let k = 0; k < 3; k++) data[i * 3 + k] = small[j * 3 + k];
  }
}

/** Averaged normals come out short where the surface is busy. Put them back to length. */
export function straighten(data) {
  for (let i = 0; i < data.length; i += 3) {
    const l = 1 / (Math.hypot(data[i], data[i + 1], data[i + 2]) || 1);
    for (let k = 0; k < 3; k++) data[i + k] *= l;
  }
}

export async function save(data, size, kind, path, quality) {
  const { write } = HOW[kind],
    bytes = Buffer.from(Uint8Array.from(data, v => Math.round(clamp(write(v)) * 255)));
  // Only x and y of a normal are kept on the card; a flat third channel leaves the coder more for the other two.
  if (kind === 'normal') for (let i = 2; i < bytes.length; i += 3) bytes[i] = 128;
  const info = await sharp(bytes, { raw: { width: size, height: size, channels: 3 } })
    .webp(quality === 100 ? { lossless: true, effort: 6 } : { quality, smartSubsample: true, effort: 6 })
    .toFile(path);
  return info.size;
}

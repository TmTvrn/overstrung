/**
 * What handling does to metal, at the finest scale the picture can hold: hairlines that catch the lamp, and a polish that
 * is never quite even. The bake could not hold it. It is drawn in texels, not on the model, because every island has the
 * same number of texels a unit and nobody can follow a hairline across a seam.
 */
const HAIRLINES = 5200, // in a whole picture
  SMEAR = 0.16, // how much duller or brighter the polish may be, as a share
  TILT = 0.16, // how far a hairline turns the light, as a slope
  DULL = 0.08; // and how much it roughens

/** Seeded, so that packing twice gives the same bytes. */
function dice(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth noise about zero: `cells` lumps across the picture. */
function lumps(size, cells, rand) {
  const grid = Float32Array.from({ length: (cells + 1) ** 2 }, () => rand() * 2 - 1),
    ease = t => t * t * (3 - 2 * t);
  return (x, y) => {
    const u = (x / size) * cells,
      v = (y / size) * cells,
      i = Math.floor(u),
      j = Math.floor(v),
      a = ease(u - i),
      b = ease(v - j),
      at = (p, q) => grid[(j + q) * (cells + 1) + i + p];
    return (at(0, 0) * (1 - a) + at(1, 0) * a) * (1 - b) + (at(0, 1) * (1 - a) + at(1, 1) * a) * b;
  };
}

/** Changes `orm` and `normal` in place. Both cover the same surface but may differ in size. */
export function polish(orm, ormSize, normal, normalSize, seed = 5) {
  const rand = dice(seed),
    fine = lumps(ormSize, 230, rand),
    broad = lumps(ormSize, 60, rand),
    metal = (u, v) => orm[(Math.floor(v * ormSize) * ormSize + Math.floor(u * ormSize)) * 3 + 2];
  for (let y = 0; y < ormSize; y++)
    for (let x = 0; x < ormSize; x++) {
      const i = (y * ormSize + x) * 3;
      if (orm[i + 2] > 0.5) orm[i + 1] *= 1 + SMEAR * (fine(x, y) + broad(x, y)) * orm[i + 2];
    }
  for (let n = 0; n < HAIRLINES; n++) {
    let u = rand(),
      v = rand(),
      angle = rand() * Math.PI * 2;
    const long = 0.006 + 0.05 * rand() ** 2,
      deep = 0.3 + 0.7 * rand() ** 2,
      bend = (rand() - 0.5) * 9,
      side = rand() < 0.5 ? -1 : 1,
      steps = Math.ceil(long * normalSize * 1.5);
    for (let s = 0; s < steps; s++) {
      u += (Math.cos(angle) * long) / steps;
      v += (Math.sin(angle) * long) / steps;
      angle += (bend * long) / steps;
      if (u <= 0 || v <= 0 || u >= 1 || v >= 1 || metal(u, v) < 0.6) continue;
      const k = deep * Math.sin((Math.PI * (s + 0.5)) / steps),
        i = (Math.floor(v * normalSize) * normalSize + Math.floor(u * normalSize)) * 3,
        j = (Math.floor(v * ormSize) * ormSize + Math.floor(u * ormSize)) * 3;
      normal[i] -= Math.sin(angle) * TILT * k * side;
      normal[i + 1] -= Math.cos(angle) * TILT * k * side; // the picture runs down, the normal's y up
      orm[j + 1] += DULL * k;
    }
  }
}

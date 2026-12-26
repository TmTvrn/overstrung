// Flat polygons of [x, z] points: the two questions the rules, the view and the bot all ask of one.

export function polygonArea(poly) {
  let sum = 0;
  let v = poly[0];
  for (let i = 1; i <= poly.length; i++) {
    const w = i === poly.length ? poly[0] : poly[i];
    sum = sum + v[0] * w[1] - w[0] * v[1];
    v = w;
  }
  return Math.abs(sum) / 2;
}

export function insidePolygon(x, z, poly) {
  let odd = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const v = poly[i];
    const w = poly[j];
    if (v[1] > z !== w[1] > z && x < ((w[0] - v[0]) * (z - v[1])) / (w[1] - v[1]) + v[0]) odd = !odd;
  }
  return odd;
}

/** The nearest of an outline to (x, z), wound clockwise on screen: where it is, which edge (i), how deep inside the point lies (d; less than
    nothing outside) and the way in from there (nx, nz). Written into `out`. */
export function nearestOnRing(x, z, poly, out) {
  let least = Infinity;
  let odd = false;
  for (let i = 0; i < poly.length; i++) {
    const v = poly[i];
    const w = poly[i + 1 === poly.length ? 0 : i + 1];
    const ex = w[0] - v[0];
    const ez = w[1] - v[1];
    if (v[1] > z !== w[1] > z && x < (ex * (z - v[1])) / ez + v[0]) odd = !odd;
    const t = Math.min(1, Math.max(0, ((x - v[0]) * ex + (z - v[1]) * ez) / (ex * ex + ez * ez || 1)));
    const px = v[0] + ex * t;
    const pz = v[1] + ez * t;
    const d2 = (x - px) * (x - px) + (z - pz) * (z - pz);
    if (d2 >= least) continue;
    least = d2;
    out.i = i;
    out.x = px;
    out.z = pz;
  }
  const v = poly[out.i];
  const w = poly[out.i + 1 === poly.length ? 0 : out.i + 1];
  const d = Math.sqrt(least);
  const long = Math.sqrt((w[0] - v[0]) ** 2 + (w[1] - v[1]) ** 2) || 1;
  out.d = odd ? d : -d;
  // straight off the place itself, unless it is too near to tell which way that is
  const near = d < 1e-4;
  out.nx = near ? (w[1] - v[1]) / long : (x - out.x) / out.d;
  out.nz = near ? (v[0] - w[0]) / long : (z - out.z) / out.d;
  return out;
}

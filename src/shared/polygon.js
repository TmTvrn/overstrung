// Flat polygons of [x, z] points: the two questions the rules, the view and the bot all ask of one.

export function polygonArea(poly) {
  let sum = 0;
  for (let i = 0; i < poly.length; i++) {
    const v = poly[i];
    const w = poly[(i + 1) % poly.length];
    sum = sum + v[0] * w[1] - w[0] * v[1];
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

/** A small z-buffer: enough to ask which triangles a camera can see. */

export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = a => {
  const l = Math.hypot(...a) || 1;
  return a.map(v => v / l);
};

export class View {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.depth = new Float32Array(width * height);
    this.id = new Int32Array(width * height);
  }
  clear() {
    this.depth.fill(Infinity);
    this.id.fill(-1);
  }
  /** Draws one triangle given as [x, y, depth] in pixels. */
  triangle(a, b, c, id) {
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (!area) return;
    const { width, height, depth } = this,
      x0 = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]))),
      x1 = Math.min(width - 1, Math.floor(Math.max(a[0], b[0], c[0]))),
      y0 = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]))),
      y1 = Math.min(height - 1, Math.floor(Math.max(a[1], b[1], c[1])));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const u = ((b[0] - x) * (c[1] - y) - (b[1] - y) * (c[0] - x)) / area,
          v = ((c[0] - x) * (a[1] - y) - (c[1] - y) * (a[0] - x)) / area,
          w = 1 - u - v;
        if (u < 0 || v < 0 || w < 0) continue;
        const z = u * a[2] + v * b[2] + w * c[2],
          i = y * width + x;
        if (z < depth[i]) {
          depth[i] = z;
          this.id[i] = id;
        }
      }
  }
}

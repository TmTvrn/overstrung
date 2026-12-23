/** The camera at rest, asked both ways: which spot on the floor is under the pointer, and where in the picture is a spot in the world.
    At rest, so that your aim never swims and lettering never slides when the picture shakes. */
import { CAMERA, HEIGHT } from './arena.js';

const unit = ([x, y, z]) => {
  const l = Math.sqrt(x * x + y * y + z * z);
  return [x / l, y / l, z / l];
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const along = (axis, x, y, z) => axis[0] * x + axis[1] * y + axis[2] * z;

const { at, to, fov, aspect } = CAMERA;
const ahead = unit([to[0] - at[0], to[1] - at[1], to[2] - at[2]]);
const right = unit(cross(ahead, [0, 1, 0]));
const up = cross(right, ahead);
const half = Math.tan((fov * Math.PI) / 360);

/** Picture coordinates (-1..1, up positive) to a spot at string height. Writes and returns `out`. */
export function pictureToFloor(nx, ny, out) {
  const r = nx * half * aspect;
  const u = ny * half;
  const t = (HEIGHT - at[1]) / (ahead[1] + right[1] * r + up[1] * u);
  out.x = at[0] + (ahead[0] + right[0] * r + up[0] * u) * t;
  out.z = at[2] + (ahead[2] + right[2] * r + up[2] * u) * t;
  return out;
}

/** A spot in the world to the picture, in halves of its height from the middle, down positive. */
export function worldToPicture(x, y, z) {
  const dx = x - at[0];
  const dy = y - at[1];
  const dz = z - at[2];
  const k = 1 / (along(ahead, dx, dy, dz) * half);
  return [along(right, dx, dy, dz) * k, -along(up, dx, dy, dz) * k];
}

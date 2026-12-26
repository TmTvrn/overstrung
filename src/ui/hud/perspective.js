/** The floor's own perspective, worked out once from the camera, so that lettering lies on the wood. Lengths are in em:
    1em is a 45th of the picture's height, and the middle of the picture is 0, 0. */
import { CAMERA } from '../../shared/arena.js';
import { worldToPicture } from '../../shared/projection.js';

export const TALL = 45;
export const WIDE = TALL * CAMERA.aspect;
const [cx, cy, cz] = CAMERA.at;
const [tx, ty, tz] = CAMERA.to;
const DISTANCE = Math.sqrt((cx - tx) ** 2 + (cy - ty) ** 2 + (cz - tz) ** 2);
/** How far off the eye is. */
export const EYE = TALL / 2 / Math.tan((CAMERA.fov * Math.PI) / 360);
/** One world unit, where the camera looks. */
const UNIT = EYE / DISTANCE;
/** How far the floor leans away, in degrees. */
export const LEAN = 90 - (Math.atan2(cy - ty, cz - tz) * 180) / Math.PI;

/** Depth on the floor (z in the world) to a distance down the leaning plane. */
export const down = z => (z - tz) * UNIT;
export const across = x => (x - tx) * UNIT;

/** Where a point is seen by the camera at rest. */
export const seenAtRest = (x, y, z) => worldToPicture(x, y, z).map(v => (v * TALL) / 2);

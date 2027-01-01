/** What a place looks like when its photograph never came: bare boards, and a brass rail where its walls are. The rules go on with the walls of
    that place whatever there is to see, and over somebody else's photograph you would be walking into nothing and out through the rim. */
import * as THREE from 'three';
import { FLOORS } from '../../shared/arena.js';

const SIZE = [1280, 720];
const RAIL = 0.95; // units, how wide the rail is, all of it outside the walls
const BOARD = 1.35; // and a board
const SHADES = [1, 0.93, 1.05, 0.97, 0.9, 1.02];
// As bright as the floors of the photographs are, in the curve those are kept in.
const DARK = [13, 11, 10];
const WOOD = [84, 62, 43];
const SEAM = [38, 24, 14];
const BRASS = [92, 72, 46];
const EDGE = [132, 108, 72];
const PAINT = 1.7; // the same things by full light, which a flash sees them by

/** `like`: a place that did come. This one borrows its lamps and its air. */
export function bareBoards(id, like) {
  const { outline } = FLOORS[id];
  const { at, to, aspect } = like.info.camera;
  const lens = new THREE.PerspectiveCamera(like.info.photoFov, aspect, 1, 200);
  lens.position.set(...at);
  lens.lookAt(...to);
  lens.updateMatrixWorld();
  const spot = new THREE.Vector3();
  const seen = ([x, z]) => {
    spot.set(x, 0, z).project(lens);
    return [(spot.x * 0.5 + 0.5) * SIZE[0], (0.5 - spot.y * 0.5) * SIZE[1]];
  };
  const sheet = light => {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = SIZE;
    draw(canvas.getContext('2d'), outline, seen, light);
    const texture = new THREE.CanvasTexture(canvas);
    texture.generateMipmaps = light === 1;
    texture.minFilter = light === 1 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
    return texture;
  };
  const photo = sheet(1);
  const paint = sheet(PAINT);
  paint.colorSpace = THREE.SRGBColorSpace;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 70).rotateX(-Math.PI / 2));
  floor.name = 'floor';
  const set = new THREE.Group().add(floor);
  return { ...like, info: { ...like.info, floor: outline }, photo, paint, set, large: false, bare: true };
}

function draw(c, outline, seen, light) {
  const ink = (rgb, k = light) => `rgb(${rgb.map(v => Math.min(255, Math.round(v * k))).join()})`;
  const trace = points => {
    c.beginPath();
    for (const p of points) c.lineTo(...seen(p));
    c.closePath();
  };
  c.fillStyle = ink(DARK);
  c.fillRect(0, 0, ...SIZE);
  c.lineJoin = 'round';
  // A pen is as wide at the back as at the front, which at this slant is near enough.
  const unit = seen([0.5, 0])[0] - seen([-0.5, 0])[0];
  trace(outline);
  for (const [wide, rgb] of [
    [2 * RAIL + 0.16, SEAM],
    [2 * RAIL, BRASS],
    [RAIL * 1.3, EDGE],
    [RAIL * 0.9, BRASS],
    [0.3, SEAM],
  ]) {
    c.lineWidth = wide * unit;
    c.strokeStyle = ink(rgb);
    c.stroke();
  }
  c.save();
  c.clip();
  for (let z = -12, i = 0; z < 12; z += BOARD, i++) {
    trace([
      [-20, z],
      [20, z],
      [20, z + BOARD],
      [-20, z + BOARD],
    ]);
    c.fillStyle = ink(WOOD, light * SHADES[i % SHADES.length]);
    c.fill();
    c.lineWidth = 0.05 * unit;
    c.strokeStyle = ink(SEAM);
    c.stroke();
  }
  c.restore();
}

// The fighting floor, seen from above. 1 unit is about a centimetre. x runs right, z runs toward the camera, y is up.
// Convex, wound clockwise on screen. The Blender set is built to this same outline.
export const ARENA = [
  [-11.2, 7],
  [11.2, 7],
  [12, 6.2],
  [12, 1.4],
  [11.5, -0.9],
  [10.2, -3],
  [8, -4.9],
  [5.2, -6.3],
  [2.2, -7],
  [-11.2, -7],
  [-12, -6.2],
  [-12, 6.2],
];
export const HEIGHT = 0.7; // strings and shots all live at this height
// How much larger than their .glb the cast stand on this floor, so they read from the camera.
export const SIZE = { tuner: 1.35, thimble: 1.3, marble: 1.3, scissors: 1.3, metronome: 1.2, shot: 1.35 };
// The game camera. Blender photographs the set from exactly here. Angles in degrees; fov is vertical.
export const CAMERA = { at: [0, 29.04, 24.13], to: [0, 0.7, 0.35], fov: 26, aspect: 16 / 9 };

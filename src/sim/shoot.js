// How anything comes to be in the air: lead, a gear, or somebody a wire has just caught. What becomes of it there is in shots.js.
/** `o`: whatever is different about this one. */
export function shoot(W, x, z, dir, speed, o) {
  const q = {
    id: W.id++,
    x,
    z,
    vx: Math.cos(dir) * speed,
    vz: Math.sin(dir) * speed,
    r: 0.27,
    mine: false,
    held: 0,
    heavy: false,
    pin: false, // out of a pincushion: lead to the rules, steel to the eye
    fierce: false, // parried: it does double whatever its speed
    age: 0,
    bounced: 0,
    banked: false, // and off a wall since you threw it
    lies: false, // on the floor, for anybody to pick up: it hurts nobody
    volley: null, // what it was thrown with: { hits }
    struck: null, // enemies already struck by a piercing or skipping shot
    past: false, // it went by you while nothing could touch you, and so it always will have
    chip: false, // a small piece: however hard it is thrown it does no more than one
    spent: 0, // seconds since it hit something: harmless, and on its way out
    dead: false,
    ...o,
  };
  W.shots.push(q);
  return q;
}

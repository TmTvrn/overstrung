// What else can be caught and thrown besides lead, by the `ammo` a shot has. Filled in by whoever throws it first, and read by shots.js.
// All of it is optional:
//   power       harm it does, before how hard it is thrown (1, if left out)
//   rolls       goes on through whoever it hits
//   bounces     times it comes back off a wall
//   rim         what it does at a wall while it is still theirs, (W, q, wall, how fast into it), instead of stopping there
//   hit(W, q, f, dir)   a thrown one has struck f
//   land(W, q, f)       a thrown one has met f, or the rim if f is null, and is spent: instead of `hit`, and of coming back off a wall
//   held(W, q)          one tick of sitting on your wire
//   lie(W, q)           one tick of one that lies on the floor (q.lies). Without it, it waits there for anybody's string to pick up
export const AMMO = {};

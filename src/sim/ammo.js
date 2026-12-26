// What else can be caught and thrown besides lead, by the `ammo` a shot has. Filled in by whoever throws it first, and read by shots.js.
// All of it is optional:
//   power       harm it does, before how hard it is thrown (1, if left out)
//   rolls       goes on through whoever it hits
//   bounces     times it comes back off a wall
//   hit(W, q, f, dir)   a thrown one has struck f
//   lie(W, q)           one tick of one that lies on the floor (q.lies). Without it, it waits there for anybody's string to pick up
export const AMMO = {};

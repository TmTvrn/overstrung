// Every kind of creature by name. Filled in by enemies.js; kept apart so that the rules of a blow need not know who they land on.
//   r, hp       its size and how much it takes
//   weight      for when two of them meet
//   init(W, f)  what only this kind has
//   step(W, f)  one tick of its mind, as velocities
//   hit(W, f, dmg, dir, by) -> dmg   what a blow comes to   (if left out, all of it)
//   fall(W, f, by)     as it comes apart                    (optional)
//   trapOnly    nothing but a trap will finish it, so in time the room helps (strings/old.js)
//   soaks       lead sticks in it
//   after(W, f, rim)   once it has moved                    (optional)
//   alone(f)    is this a moment when nobody else may begin an attack?  (a boss's, optional)
//   fixed, rolls       it does its own moving; it rolls
//   caught(W, f, s)    a held string has it, and it isn't simply carried like a marble      (optional)
//   settled(W, f, thrown)   carried like one, it is on the floor again                      (optional)
export const ENEMIES = {};

// What else can be caught and thrown, by the `ammo` a shot has. Filled in by whoever throws it first.
//   power       harm it does, before how hard it is thrown (1, if left out)
//   rolls       goes on through whoever it hits
//   bounces     times it comes back off a wall
//   struck(W, q, f)    as it lands on somebody                                                (optional)
export const AMMO = {};

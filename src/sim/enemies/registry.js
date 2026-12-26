// Every kind of creature by name. Filled in by index.js; kept apart so that the rules of a blow need not know who they land on.
//   r, hp       its size and how much it takes
//   weight      for when two of them meet
//   init(W, f)  what only this kind has
//   step(W, f)  one tick of its mind, as velocities
//   hit(W, f, dmg, dir, by) -> dmg   what a blow comes to   (if left out, all of it)
//   fall(W, f, by)     as it comes apart                    (optional)
//   trapOnly    nothing but a trap will finish it, so in time the room helps (strings/old.js)
//   soaks       lead sticks in it
//   after(W, f, rim)   once it has moved                    (optional)
//   shaken(f)          a tick of being knocked silly        (optional)
//   crown(W, f)        it has come as a champion            (optional)
//   chill(W, f, long)  somebody has put it on ice, and it has an answer of its own to that   (optional)
//   alone(f)    is this a moment when nobody else may begin an attack?  (a boss's, optional)
//   shut(f)     is this a moment when there is no use throwing anything at it?               (optional)
//   flies(f)    is it off the floor just now, and over walls and wires?                      (optional)
//   steady      too much of it to be knocked over, whoever throws what at it
//   rooted      it has its own ways of being moved, however little it weighs
//   tied        its tail is made fast to the rim: a floor can't throw it (places/bodies.js)
//   fixed, rolls       it does its own moving; it rolls
//   cold        ice is nothing to it
//   big         half a coconut won't hold it for long
//   tinny       it lands with a tick and not with a thud
//   part        it came out of somebody else, and is not counted for itself
//   caught(W, f, s)    a held string has it, and it isn't simply carried like a marble      (optional)
//   settled(W, f, thrown)   carried like one, it is on the floor again                      (optional)
export const ENEMIES = {};

/** Small enough to be thrown about. */
export const isLight = f => ENEMIES[f.kind].weight <= 2 && !ENEMIES[f.kind].rooted;

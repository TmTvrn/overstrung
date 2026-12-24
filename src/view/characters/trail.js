/** Where a creature has been: how far it came since the last picture, and how fast it is going.
    One class for all of them, so the engine keeps these numbers as numbers; read off five kinds of character they would each be boxed. */
export class Trail {
  constructor() {
    // Any fraction will do: begun as whole numbers they would have to change kind later.
    this.x = this.z = this.dx = this.dz = this.moved = this.walked = this.pace = this.vx = this.vz = 0.5;
  }
  begin(x, z) {
    this.x = x;
    this.z = z;
    this.dx = this.dz = this.moved = this.walked = this.pace = this.vx = this.vz = 0;
  }
  follow(f, dt) {
    let dx = f.x - this.x,
      dz = f.z - this.z,
      moved = Math.sqrt(dx * dx + dz * dz);
    if (moved > 2) moved = dx = dz = 0; // put somewhere else, not walked there
    this.x = f.x;
    this.z = f.z;
    this.dx = dx;
    this.dz = dz;
    this.moved = moved;
    this.walked += moved;
    if (dt <= 0) return;
    // The rules move sixty times a second, whatever the screen does, so speed has to be an average over a few pictures.
    const k = 1 - Math.exp(-14 * dt);
    this.pace += (moved / dt - this.pace) * k;
    this.vx += (dx / dt - this.vx) * k;
    this.vz += (dz / dt - this.vz) * k;
  }
}

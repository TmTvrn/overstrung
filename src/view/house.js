/** The house, which likes what it sees. Trap something and light runs out from you through whatever shines around the floor: bulbs, gilding,
    candle, window. Hammers, keys and pins hop as it passes under them. It never touches the floor you fight on. The backdrop's shader draws
    all of it from four numbers. */
const BREATH = 0.22; // seconds the room holds after a trap, while the dust leaps
const LONGEST = 6; // seconds, by when it is long over

export class House {
  constructor() {
    /** Where it began (x, z), seconds since, how loud. A fresh start and a slow fade both come out of the same clock. */
    this.applause = { x: 0, y: 0, z: 0, w: 0 };
    this.reset();
  }
  reset() {
    Object.assign(this.applause, { x: 0, y: 0, z: LONGEST, w: 0 });
  }
  /** `how`: 1 for the best there is. A small cheer doesn't talk over a big one. */
  cheer(how, x, z, wait = 0) {
    const a = this.applause;
    if (a.w * Math.exp(-Math.max(0, a.z)) > how) return;
    a.x = x;
    a.y = z;
    a.z = -wait;
    a.w = how;
  }
  on(e, { player }) {
    if (e.type === 'chord') {
      // Closing a trap is what they cheer, not brushing past one that is already shut.
      const n = e.cause === 'close' ? e.enemies.length : 0;
      if (n) this.cheer(Math.min(1.4, 0.15 + 0.3 * n), player.x, player.z, BREATH);
    } else if (e.type === 'claimed') this.cheer(e.round === e.rounds ? 1.3 : 0.9, e.x, e.z, BREATH);
    else if (e.type === 'die' && e.champion) this.cheer(1.2, e.x, e.z, BREATH);
    // A night won is cheered when the show says so (show.js): first they hold their breath.
  }
  pose(dt) {
    const a = this.applause;
    if (!a.w) return;
    a.z += dt;
    if (a.z > LONGEST) a.w = 0;
  }
}

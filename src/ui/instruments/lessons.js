/** What the instruments' lessons are made of. Each of these gives back a question to ask of every picture (F), or of what has just
    happened (e). */

/** Somebody of this kind is about, `is`: if there is something more to it. */
export const some = (kind, is) => F => {
  for (let i = 0; i < F.enemies.length; i++) {
    const f = F.enemies[i];
    if (f.kind === kind && (!is || is(f, F))) return true;
  }
  return false;
};
/** ...or is up to one of these. */
export const at = (kind, ...modes) => some(kind, f => modes.includes(f.mode));
export const champion = kind => some(kind, f => f.champion);
/** One of these is caught on your wire, */
export const holds = ammo => F => {
  for (let i = 0; i < F.shots.length; i++) if (F.shots[i].ammo === ammo && F.shots[i].held) return true;
  return false;
};
/** and here it is out of your hands. */
export const loose = ammo => F => {
  for (let i = 0; i < F.shots.length; i++) if (F.shots[i].ammo === ammo && !F.shots[i].held) return true;
  return false;
};
export const heard = type => e => e.type === type;
export const beaten = kind => e => e.type === 'die' && e.kind === kind;
/** A space has been shut, with them in it. */
export const closes = e => e.type === 'chord' && e.cause === 'close';

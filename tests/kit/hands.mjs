/** A player's hands, doing nothing but what `o` says. */
export const idle = (o = {}) => ({ mx: 0, mz: 0, aim: -Math.PI / 2, fire: false, dash: false, ...o });

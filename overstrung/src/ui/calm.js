/** Whether the player's computer has been asked for less motion. Read `motion.calm` whenever something is about to move for show:
    what tells you something still happens, but at once, and nothing swings, twangs or glints. */
const asked = matchMedia('(prefers-reduced-motion: reduce)');
export const motion = { calm: asked.matches };
asked.addEventListener('change', () => (motion.calm = asked.matches));

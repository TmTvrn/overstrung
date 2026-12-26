/* Fingerprints of thirty whole games at the piano. Change the code and not the game, and this line does not change.
   node tests/replay/replay.mjs            compare with replay.txt
   node tests/replay/replay.mjs --keep     the game changed on purpose: remember the new one */
import { BOSS_START } from '../../src/shared/tour.js';
import { compare, fingerprint } from '../kit/fingerprint.mjs';

const games = Array.from({ length: 30 }, (_, i) => {
  const seed = i + 1;
  return [{ seed, wave: seed % (BOSS_START + 1) }, [0.85, 0.5, 0.15][seed % 3]];
});
compare('replay', fingerprint(games));

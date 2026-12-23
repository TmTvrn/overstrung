/** What to call the thing in the player's hands: which device, which pad, which keys, printed how. */
import { WORDS } from './words.js';

const MAKERS = [
  [/054c|playstation|dualsense|dualshock/i, 'sony'],
  [/057e|nintendo|switch/i, 'nintendo'],
];
let printed = null; // what this keyboard has printed on it, where the browser will say
navigator.keyboard?.getLayoutMap?.().then(
  map => {
    printed = map;
  },
  () => {},
);

export function keyName(code) {
  if (!code) return '';
  if (WORDS.keys[code]) return WORDS.keys[code];
  const letter = printed?.get(code);
  if (letter) return letter.toUpperCase();
  return code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
}

/** The words that go in the braces. */
export function names(device, keys) {
  if (device === 'pad') {
    const pads = navigator.getGamepads?.() || [];
    const id = [...pads].find(p => p?.connected)?.id || '';
    const maker = MAKERS.find(([pattern]) => pattern.test(id))?.[1] || 'xbox';
    const [pick, back, fire] = WORDS.hands.pad[maker];
    return { fire, pick, back, dash: back, move: WORDS.hands.stick };
  }
  const { fire, pick, back } = WORDS.hands.keys;
  return {
    fire,
    pick,
    back,
    dash: keyName(keys.dash[0]),
    move: [keys.up, keys.left, keys.down, keys.right].map(k => keyName(k[0])).join(' '),
  };
}

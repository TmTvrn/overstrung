/** What to call the thing in the player's hands: which device, which pad, which keys, printed how. */
import { TEXT } from './index.js';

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
  if (TEXT.keys[code]) return TEXT.keys[code];
  const letter = printed?.get(code);
  if (letter) return letter.toUpperCase();
  return code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
}

/** The words that go in the braces, and on the keys at the foot of a card. `turn` is a pair: back a page, on a page. */
export function inputNames(device, keys) {
  if (device === 'pad') {
    const pads = navigator.getGamepads?.() || [];
    const id = [...pads].find(p => p?.connected)?.id || '';
    const maker = MAKERS.find(([pattern]) => pattern.test(id))?.[1] || 'xbox';
    const [pick, back, fire] = TEXT.hands.pad[maker];
    return {
      fire,
      pick,
      back,
      dash: back,
      again: pick,
      hear: TEXT.hands.hear[maker],
      move: TEXT.hands.stick,
      turn: TEXT.hands.shoulders[maker],
    };
  }
  const { fire, pick, back } = TEXT.hands.keys;
  return {
    fire,
    pick,
    back,
    dash: keyName(keys.dash[0]),
    again: 'R',
    hear: 'H',
    move: [keys.up, keys.left, keys.down, keys.right].map(k => keyName(k[0])).join(' '),
    turn: ['KeyQ', 'KeyE'].map(keyName),
  };
}

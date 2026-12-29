/** The foot of the card: which button does what, by the names of whatever is in hand. Each can be pressed as well. */
import { createElement } from '../dom.js';

/** `foot`: [[word, what it does], ...], words as ../index.js takes them in `input`. */
export function printFoot(element, foot, names, input) {
  element.replaceChildren(
    ...foot.map(([word, what]) => {
      const prompt = createElement('span', 'ov-prompt');
      prompt.setAttribute('role', 'button');
      const caps = [names[word]].flat().map(key => createElement('kbd', '', prompt, key));
      prompt.append(what);
      prompt.addEventListener('click', ({ clientX }) => {
        if (word !== 'turn') return input(word);
        // two keys, one prompt: whichever is nearer
        const [one, other] = caps.map(cap => cap.getBoundingClientRect());
        input(clientX < (one.right + other.left) / 2 ? 'previous' : 'next');
      });
      return prompt;
    }),
  );
}

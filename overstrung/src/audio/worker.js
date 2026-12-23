/** Makes the piano's sounds on another thread, one part at a time, so nothing on the page waits for them. */
import { RECIPE } from './recipe.js';

onmessage = ({ data: sampleRate }) => {
  for (let i = 0; i < RECIPE.length; i++) {
    const channels = RECIPE[i].make(sampleRate);
    postMessage(
      { i, channels },
      channels.map(c => c.buffer),
    );
  }
};

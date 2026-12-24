/** Makes the piano's sounds on another thread, one part at a time, so nothing on the page waits for them. */
import { MANIFEST } from './manifest.js';

onmessage = ({ data: sampleRate }) => {
  for (let i = 0; i < MANIFEST.length; i++) {
    const channels = MANIFEST[i].make(sampleRate);
    postMessage(
      { i, channels },
      channels.map(c => c.buffer),
    );
  }
};

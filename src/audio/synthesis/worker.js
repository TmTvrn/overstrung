/** Makes the sounds on another thread, one part at a time, so nothing on the page waits for them. `away`: which instrument's, if not
    everything the first night needs. */
import { ABROAD, MANIFEST } from './manifest.js';

onmessage = ({ data: { sampleRate, away } }) => {
  const parts = away ? ABROAD[away] : MANIFEST;
  for (let i = 0; i < parts.length; i++) {
    const channels = parts[i].make(sampleRate);
    postMessage(
      { i, channels },
      channels.map(c => c.buffer),
    );
  }
};

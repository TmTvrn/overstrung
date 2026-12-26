/** A sound card made of paper: it plays nothing, and writes down everything it is asked. Enough of Web Audio for AudioEngine to run without a browser.
    `log` has one line for each thing done to it; its clock says what it is told. */
export function createSoundCard({ live = false, worklet = null } = {}) {
  const log = [];
  let nodes = 0;
  const say = v => (v && v.name ? v.name : typeof v === 'number' ? Math.round(v * 1e9) / 1e9 : typeof v);
  const thing = (name, own = {}) =>
    new Proxy(own, {
      get(target, key) {
        if (key === 'name') return name;
        if (key in target || typeof key === 'symbol') return target[key];
        if (key === 'onended' || key === 'cancelAndHoldAtTime') return undefined;
        if (METHODS.has(key))
          return (...args) => {
            log.push(`${name}.${key}(${args.map(say).join(' ')})`);
            return args[0];
          };
        return (target[key] = thing(`${name}.${key}`, { value: 0 }));
      },
      set(target, key, value) {
        target[key] = value;
        if (typeof value === 'number') log.push(`${name}.${key}=${say(value)}`);
        return true;
      },
    });
  class Buffer {
    constructor({ numberOfChannels, length, sampleRate }) {
      Object.assign(this, {
        numberOfChannels,
        length,
        sampleRate,
        duration: length / sampleRate,
        name: `buffer${length}`,
      });
      this.channels = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
    }
    copyToChannel(from, i) {
      this.channels[i].set(from);
    }
    getChannelData(i) {
      return this.channels[i];
    }
  }
  class Offline {}
  globalThis.AudioBuffer = Buffer;
  globalThis.OfflineAudioContext = Offline;
  const card = live ? {} : new Offline();
  Object.assign(card, { currentTime: 0, sampleRate: RATE, state: 'running', destination: thing('out'), log });
  if (worklet) card.audioWorklet = worklet;
  for (const kind of [
    'Gain',
    'BiquadFilter',
    'StereoPanner',
    'BufferSource',
    'Convolver',
    'Delay',
    'ChannelMerger',
    'WaveShaper',
    'DynamicsCompressor',
    'Oscillator',
    'ConstantSource',
  ])
    card[`create${kind}`] = () => thing(`${kind}${nodes++}`);
  return card;
}
const RATE = 8000; // coarse: nobody hears it, and the recordings are made in a moment
const METHODS = new Set([
  'connect',
  'disconnect',
  'start',
  'stop',
  'setTargetAtTime',
  'setValueAtTime',
  'linearRampToValueAtTime',
  'exponentialRampToValueAtTime',
  'setValueCurveAtTime',
  'cancelScheduledValues',
]);

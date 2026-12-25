import { audition, SR } from './render.js';
import { trials } from './trials.js';
const $ = id => document.getElementById(id);
const choices = ['a', 'b', 'both'];
for (const i of [13, 16, 12, 14, 10]) {
  const t = trials[i];
  $('gesture').add(new Option(t.group + ' · ' + t.title, i));
}
let sample,
  result,
  serial = 0,
  ctx,
  playback = 0;
const active = new Set();
function stop() {
  playback++;
  for (const node of active) node.stop();
  active.clear();
  $('stop').disabled = true;
}
async function refresh(read) {
  stop();
  const token = ++serial;
  const trial = trials[Number($('gesture').value)];
  $('hint').textContent = trial.hint;
  for (const id of choices) $(id).disabled = true;
  result = null;
  try {
    if (read) {
      sample = null;
      $('status').textContent = 'Reading upright…';
      const decoded = await new OfflineAudioContext(2, 1, SR).decodeAudioData(await read());
      if (token !== serial) return;
      if (decoded.numberOfChannels !== 2 || decoded.duration < 7.99) throw Error('Expected the stereo Knight excerpt.');
      sample = decoded;
    }
    if (!sample) {
      $('status').textContent = 'Load the prepared sample or choose knight.wav.';
      return;
    }
    $('status').textContent = 'Rendering both versions…';
    const next = await audition(trial, sample, $('path').value === 'instant');
    if (token !== serial) return;
    result = next;
    for (const id of choices) $(id).disabled = false;
    $('status').textContent = 'Ready · ' + next.target.toFixed(1) + ' LUFS · ' + trial.seconds + ' s per take';
  } catch (e) {
    if (token === serial) $('status').textContent = e.message;
  }
}
$('file').onchange = () => {
  const file = $('file').files[0];
  if (file) refresh(() => file.arrayBuffer());
};
$('load').onclick = () =>
  refresh(async () => {
    const response = await fetch('./knight.wav');
    if (!response.ok) throw Error('Missing knight.wav. Prepare it first or choose the local file.');
    return response.arrayBuffer();
  });
$('gesture').onchange = $('path').onchange = () => refresh();
$('stop').onclick = stop;
for (const [i, id] of choices.entries())
  $(id).onclick = async () => {
    stop();
    const token = playback;
    $('stop').disabled = false;
    ctx ??= new AudioContext();
    await ctx.resume();
    if (token !== playback) return;
    let at = ctx.currentTime + 0.03;
    for (const n of i === 2 ? [0, 1] : [i]) {
      const pair = result.pair[n];
      const source = ctx.createBufferSource();
      source.buffer = ctx.createBuffer(2, pair[0].length, SR);
      pair.forEach((x, c) => source.buffer.copyToChannel(x, c));
      source.connect(ctx.destination);
      source.onended = () => {
        active.delete(source);
        if (!active.size) $('stop').disabled = true;
      };
      active.add(source);
      source.start(at);
      at += source.buffer.duration + 0.3;
    }
  };
refresh();

import { comparison, physical, SR } from './render.js';
import { BOARD, SURFACE, AXIAL } from '../../src/audio/physical/frame.js';
import { trials } from './trials.js';
import { hz } from '../../src/audio/scale.js';

const $ = id => document.getElementById(id);
const canvas = document.querySelector('canvas');
const brush = canvas.getContext('2d');
const controls = ['a', 'b', 'both'];
const parts = ['solo', 'wood', 'surface', 'along'];
const solos = [2, BOARD, SURFACE, AXIAL];
const votes = new Map();
const cache = new Map();
const buttons = [];
let index,
  context,
  current,
  pair,
  target,
  batch = 0;
let group, parent;
const number = n => String(n + 1).padStart(2, '0');

for (const [i, t] of trials.entries()) {
  if (group !== t.group) {
    group = t.group;
    const label = document.createElement('small');
    label.textContent = group;
    $('trials').append(label);
    parent = $('trials');
    if (i < 9) {
      parent = document.createElement('div');
      parent.className = 'row';
      $('trials').append(parent);
    }
  }
  const button = document.createElement('button');
  button.textContent = i < 9 ? t.title.replace(' draw', '') : t.title;
  button.setAttribute('aria-label', group + ' ' + t.title);
  button.onclick = () => {
    select(i);
    if (matchMedia('(max-width:710px)').matches) document.querySelector('section').scrollIntoView();
  };
  parent.append(button);
  buttons.push(button);
}

function diagram(t, seconds = 0) {
  let event = t.events[0];
  for (const e of t.events) if (e.time <= seconds) event = e;
  const x = 54 + event.u * 592;
  const depth =
    seconds === 0 && event.type === 'hold'
      ? Math.max(...t.events.map(e => e.draw || 0))
      : (event.draw ?? event.power ?? 0);
  const elapsed = Math.max(seconds - event.time, 0);
  const part = event.type === 'cut';
  const fall = event.type === 'loose' ? Math.max(0, 1 - 10 * elapsed) : 1;
  const y = 62 + 58 * depth * fall;
  const d = part ? `M54 62L${x - 12} 75 M${x + 12} 100L646 62` : `M54 62L${x} ${y}L646 62`;
  for (const id of ['wire', 'shade']) $(id).setAttribute('d', d);
  $('touch').setAttribute('cx', x);
  $('touch').setAttribute('cy', part ? 88 : y);
  $('other').setAttribute('visibility', t.neighbor ? 'visible' : 'hidden');
  $('position').textContent = Math.round(100 * event.u) + '% along wire';
}
$('marks').setAttribute(
  'd',
  Array.from({ length: 19 }, (_, i) => `M${54 + 29.6 * (i + 1)} 12v${i % 5 === 4 ? 14 : 6}`).join(''),
);
$('other').setAttribute('transform', 'translate(0 35)');

function waveform(channels, n) {
  const [l, r] = channels;
  const { width, height } = canvas;
  brush.clearRect(0, 0, width, height);
  brush.fillStyle = n === 0 ? '#deaf70' : '#e18b64';
  const stride = l.length / width;
  for (let x = 0; x < width; x += 3) {
    let peak = 0;
    for (let j = Math.floor(x * stride); j < Math.min((x + 3) * stride, l.length); j++) {
      peak = Math.max(peak, Math.abs(l[j]), Math.abs(r[j]));
    }
    const h = Math.max(1, Math.sqrt(peak) * height * 0.55);
    brush.fillRect(x, height / 2 - h, 2, h * 2);
  }
}

function stop() {
  batch++;
  if (current) {
    const { gain, source } = current;
    gain.gain.setTargetAtTime(0, context.currentTime, 0.005);
    source.stop(context.currentTime + 0.04);
    current = null;
  }
  $('cursor').style.left = '0';
  $('stop').disabled = true;
  for (const id of [...controls, ...parts]) $(id).classList.remove('on');
  if (pair) {
    $('status').textContent = 'Matched · ' + target.toFixed(1) + ' LUFS';
    diagram(trials[index]);
    waveform(pair[1], 1);
  }
}

async function play(n, follow = false) {
  if (!pair) return;
  stop();
  const request = batch;
  context ||= new AudioContext();
  await context.resume();
  if (request !== batch) return;
  const trial = trials[index];
  const solo = n >= 2;
  const channels = solo ? physical(trial, solos[n - 2]) : pair[n];
  if (solo) {
    let peak = 0;
    for (const c of channels) for (const x of c) peak = Math.max(peak, Math.abs(x));
    for (const c of channels) for (let i = 0; i < c.length; i++) c[i] *= 0.23 / Math.max(peak, 1e-5);
  }
  waveform(channels, n);
  const source = context.createBufferSource();
  source.buffer = context.createBuffer(2, channels[0].length, SR);
  channels.forEach((c, i) => source.buffer.copyToChannel(c, i));
  const gain = context.createGain();
  source.connect(gain).connect(context.destination);
  const start = context.currentTime + 0.04;
  gain.gain.setValueAtTime(0.82, start + trial.seconds - 0.06);
  gain.gain.linearRampToValueAtTime(0, start + trial.seconds);
  source.start(start);
  current = { source, gain };
  $('stop').disabled = false;
  const button = $(solo ? parts[n - 2] : controls[n]);
  button.classList.add('on');
  const label = solo ? 'Solo · ' + button.textContent : ['A · Classic', 'B · Live'][n];
  function tick() {
    if (batch !== request) return;
    const t = Math.max(0, Math.min(trial.seconds, context.currentTime - start));
    $('cursor').style.left = (100 * t) / trial.seconds + '%';
    $('status').textContent = label + '  /  ' + t.toFixed(2) + ' s';
    diagram(trial, t);
    requestAnimationFrame(tick);
  }
  tick();
  source.onended = () => {
    if (request !== batch) return;
    current = null;
    stop();
    if (follow) play(1);
  };
}

function showVotes() {
  document
    .querySelectorAll('[data-vote]')
    .forEach(b => b.setAttribute('aria-pressed', votes.get(index) === b.dataset.vote));
  buttons[index].classList.toggle('picked', votes.has(index));
  $('save').textContent = 'Save picks (' + votes.size + ')';
  $('save').disabled = !votes.size;
}

async function select(i) {
  stop();
  pair = null;
  index = (i + trials.length) % trials.length;
  const t = trials[index];
  buttons.forEach((b, j) => b.setAttribute('aria-pressed', j === index));
  $('group').textContent = t.group;
  $('number').textContent = number(index) + ' / ' + trials.length;
  $('title').textContent = index < 9 ? t.group + ' · ' + t.title : t.title;
  $('pitch').textContent =
    hz(t.note).toFixed(1) + ' Hz' + (t.neighbor ? ' + ' + hz(t.neighbor).toFixed(1) + ' Hz' : '');
  $('hint').textContent = t.hint;
  $('duration').textContent = t.seconds.toFixed(2) + ' s';
  $('status').textContent = 'Rendering both wires…';
  for (const id of parts) $(id).hidden = true;
  for (const id of controls) $(id).disabled = true;
  diagram(t);
  showVotes();
  brush.clearRect(0, 0, canvas.width, canvas.height);
  try {
    await new Promise(r => setTimeout(r, 30));
    if (t !== trials[index]) return;
    if (!cache.has(t)) cache.set(t, comparison(t));
    const result = await cache.get(t);
    if (trials[index] !== t) return;
    ({ pair, target } = result);
    waveform(pair[1], 1);
    $('status').textContent = 'Matched · ' + target.toFixed(1) + ' LUFS';
    $('solo').hidden = !t.neighbor;
    $('wood').hidden = false;
    $('surface').hidden = !t.events.some(e => e.type === 'hold' && e.draw > 0);
    $('along').hidden = !t.events.some(e => ['cut', 'twang', 'catch', 'loose'].includes(e.type));
    for (const id of controls) $(id).disabled = false;
  } catch (error) {
    cache.delete(t);
    if (t === trials[index]) $('status').textContent = 'Render failed. Try recent Chrome.';
    console.error(error);
  }
}

$('a').onclick = () => play(0);
$('b').onclick = () => play(1);
$('both').onclick = () => play(0, true);
parts.forEach((id, i) => ($(id).onclick = () => play(i + 2)));
$('stop').onclick = stop;
$('next').onclick = () => select(index + 1);
document.querySelectorAll('[data-vote]').forEach(
  b =>
    (b.onclick = () => {
      if (votes.get(index) === b.dataset.vote) votes.delete(index);
      else votes.set(index, b.dataset.vote);
      showVotes();
    }),
);
$('save').onclick = () => {
  const rows = ['Overstrung · Wire studies', 'A = Classic     B = Live', ''];
  trials.forEach((t, i) => {
    if (votes.has(i)) rows.push([number(i), t.group, t.title, votes.get(i)].join('  /  '));
  });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([rows.join('\n')], { type: 'text/plain' }));
  link.download = 'overstrung-picks.txt';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
window.addEventListener('keydown', e => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key.toLowerCase() === 'a') play(0);
  else if (e.key.toLowerCase() === 'b') play(1);
  else if (e.key === 'ArrowLeft') select(index - 1);
  else if (e.key === 'ArrowRight') select(index + 1);
  else if (e.code === 'Space' && current) {
    e.preventDefault();
    stop();
  }
});
select(13);

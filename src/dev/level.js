// BS.1770 stereo integrated loudness. Fixed 48 kHz coefficients, 400 ms gates with 75% overlap.
function weight(input) {
  const out = new Float64Array(input.length);
  let x1 = 0,
    x2 = 0,
    a1 = 0,
    a2 = 0,
    b1 = 0,
    b2 = 0;
  for (let i = 0; i < input.length; i++) {
    const x = input[i];
    const a =
      1.53512485958697 * x -
      2.69169618940638 * x1 +
      1.19839281085285 * x2 +
      1.69065929318241 * a1 -
      0.73248077421585 * a2;
    const b = a - 2 * a1 + a2 + 1.99004745483398 * b1 - 0.99007225036621 * b2;
    out[i] = b * b;
    x2 = x1;
    x1 = x;
    a2 = a1;
    a1 = a;
    b2 = b1;
    b1 = b;
  }
  return out;
}

export function measure(channels) {
  const [l, r] = channels.map(weight);
  const hop = 4800;
  const windows = [];
  let peak = 0;
  for (let i = 0; i < l.length; i++) peak = Math.max(peak, Math.abs(channels[0][i]), Math.abs(channels[1][i]));
  for (let i = 0; i + 4 * hop <= l.length; i += hop) {
    let e = 0;
    for (let j = i; j < i + 4 * hop; j++) e += l[j] + r[j];
    const mean = e / (4 * hop);
    if (-0.691 + 10 * Math.log10(mean) >= -70) windows.push(mean);
  }
  if (!windows.length || !Number.isFinite(peak)) throw Error('Silent or invalid trial');
  const average = a => a.reduce((sum, x) => sum + x, 0) / a.length;
  const threshold = average(windows) / 10;
  const lufs = -0.691 + 10 * Math.log10(average(windows.filter(x => x >= threshold)));
  return { peak, lufs };
}

export function match(pair) {
  const levels = pair.map(measure);
  let target = Math.min(-20, ...levels.map(m => m.lufs + 20 * Math.log10(0.72 / m.peak)));
  pair.forEach((channels, n) => {
    const gain = 10 ** ((target - levels[n].lufs) / 20);
    for (const c of channels) for (let i = 0; i < c.length; i++) c[i] *= gain;
  });
  // A gain change can move a piece of the tail across the absolute gate.
  // Measure again and turn down only the louder side, preserving peak headroom.
  for (let pass = 0; pass < 3; pass++) {
    const [a, b] = pair.map(channels => measure(channels).lufs);
    target = Math.min(a, b);
    if (Math.abs(a - b) < 0.02) break;
    const gain = 10 ** (-Math.abs(a - b) / 20);
    for (const c of pair[a > b ? 0 : 1]) for (let i = 0; i < c.length; i++) c[i] *= gain;
  }
  return { pair, levels, target };
}

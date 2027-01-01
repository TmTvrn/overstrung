/** The way to the wires on the audio thread: one node, and what the game's state means to them. controller.js looks after both. */
import { clamp } from '../../shared/math.js';

/** The wires as Blood has them (../blood), fetched once. Null if they can't be had, and then they are worked out in JavaScript. */
let bytes = null;
const strings = () =>
  (bytes ??= Promise.resolve()
    .then(() => fetch(new URL('../blood/strings.wasm', import.meta.url)))
    .then(found => (found.ok ? found.arrayBuffer() : null))
    .catch(() => null)
    .then(got => {
      if (!got) bytes = null; // so that it is asked for again next time
      return got;
    }));

export async function connectStrings(ctx, wireInput, options = {}) {
  if (!ctx.audioWorklet || !globalThis.AudioWorkletNode) return null;
  try {
    const [wasm] = await Promise.all([
      options.blood ? strings() : null,
      ctx.audioWorklet.addModule(new URL('./processor.js', import.meta.url)),
    ]);
    const node = new AudioWorkletNode(ctx, 'physical-strings', {
      numberOfInputs: 0,
      numberOfOutputs: 1,
      outputChannelCount: [2],
      processorOptions: {
        quality: options.quality,
        seed: options.seed,
        timeline: options.timeline,
        first: options.first,
        live: options.live,
        wasm,
      },
    });
    node.port.onmessage = ({ data }) => options.onWord?.(data);
    node.onprocessorerror = () => {
      node.disconnect();
      options.onFailure?.();
    };
    node.connect(wireInput);
    return node;
  } catch {
    return null;
  }
}

// Project onto the straight span. For a loaded segment project onto its own leg of the V.
function contact(s, e) {
  if (e.type === 'bite') return e.end === 'a' ? 0.025 : 0.975;
  if (e.type === 'loose') return s.at;
  let best = Infinity;
  let at = s.at;
  const bent = s.mode === 'hold' || (s.cut && s.pull > 0);
  for (let leg = 0; leg < (bent ? 2 : 1); leg++) {
    const a = leg ? s.bend : s.a;
    const b = leg || !bent ? s.b : s.bend;
    const dx = b[0] - a[0],
      dz = b[1] - a[1];
    const x = e.x - a[0],
      z = e.z - a[1];
    const u = clamp((x * dx + z * dz) / (dx * dx + dz * dz || 1));
    const d = (x - dx * u) ** 2 + (z - dz * u) ** 2;
    if (d >= best) continue;
    best = d;
    at = !bent ? u : leg ? s.at + (1 - s.at) * u : s.at * u;
  }
  return at;
}

/** How fast something was going that has just been caught at (x, z): it is still written on it. Whatever else lies in the sling has been there
    longer and lies further off. 0 for what isn't a shot. */
function caught(W, { string, ammo, x, z }) {
  let near = Infinity;
  let v = 0;
  for (const s of W.shots ?? []) {
    const d = (s.x - x) ** 2 + (s.z - z) ** 2;
    if (s.held !== string || s.ammo !== ammo || d > near) continue;
    near = d;
    v = Math.sqrt(s.vx ** 2 + s.vz ** 2);
  }
  return v;
}

const CLICK = 0.055; // seconds from when the blades are told to shut until they meet: the wire goes then and not before
const RUSH = 0.95; // and going through one at full tilt is no mere brush
const actions = new Set(['bite', 'loose', 'catch', 'pluck', 'twang', 'cut', 'gone']);
const SHAKEN = 0.7; // how hard a trap closing shakes the wires round it,
const ROLLED = 0.034; // and how long after one another they feel it
/** Snapshot only values the processor needs, onto the end of `out`. The caller owns the array and can reuse it after postMessage. */
export function commands(W, out) {
  let snipped = false;
  for (const e of W.events) snipped ||= e.type === 'snip' && e.string > 0; // 0: they shut on nothing
  for (const s of W.strings) {
    const pan = clamp((s.a[0] + s.b[0]) / 36, -0.6, 0.6);
    const span = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]); // a long one and a short one are not drawn alike (blood/strings/wire.blood)
    const opening = s.age <= 1 / 60 && s.mode !== 'gone';
    if (s.mode === 'hold' || opening) {
      out.push({ id: s.id, type: s.mode === 'hold' ? 'hold' : 'open', note: s.note, u: s.at, draw: s.pull, pan, span });
    }
    for (const e of W.events) {
      if (e.string !== s.id || !actions.has(e.type)) continue;
      const c = { ...e, id: s.id, note: s.note, pan, span, u: contact(s, e), wear: s.old ? 0 : s.wear };
      if (e.type === 'catch') c.speed = caught(W, e);
      else if (e.type === 'cut' && snipped) c.after = CLICK;
      else if (e.type === 'pluck' && W.player.mode === 'dash' && e.amp >= 0.6) c.amp = Math.max(e.amp, RUSH);
      out.push(c);
    }
  }
  for (const e of W.events) {
    if (e.type !== 'chord') continue;
    const round = W.cells[e.cell]?.strings || [];
    round.forEach((id, i) =>
      out.push({ type: 'strum', id, u: 0.31, amp: e.cause === 'dash' ? SHAKEN / 2 : SHAKEN, after: i * ROLLED }),
    );
  }
  return out;
}

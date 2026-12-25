// Which standing string a press would take hold of, instead of firing a new one. The rules act on it and the chalk has to know it.
import { clamp, hyp } from './math.js';

const STRETCH = 1.2; // how much further than your reach a string you have just left can be taken from

/** The string you are at, or have only just left; or null, and a press fires. `p`, `strings`: as in W. Just out of reach, you meant the
    old string only if a new one would lie along it. Across it, you are closing off a corner. */
export function stringMeant(p, strings, grab) {
  if (!(p.byT > 0)) return null;
  for (let i = 0; i < strings.length; i++) {
    const s = strings[i];
    if (s.id !== p.by) continue;
    if (s.mode !== 'set' || s.old) return null;
    const ex = s.b[0] - s.a[0];
    const ez = s.b[1] - s.a[1];
    const t = clamp(((p.x - s.a[0]) * ex + (p.z - s.a[1]) * ez) / (ex * ex + ez * ez || 1e-9), 0, 1);
    const d = hyp(p.x - (s.a[0] + ex * t), p.z - (s.a[1] + ez * t));
    if (d <= grab) return s;
    const along = (ez * Math.cos(p.aim) - ex * Math.sin(p.aim)) / s.L;
    return d <= grab + STRETCH && Math.abs(along) > 0.85 ? s : null;
  }
  return null;
}

# MIDImancy · What to use and what to leave off

These are engineering extracts from [TmTvrn/MIDImancy at d9002ff](https://github.com/TmTvrn/MIDImancy/tree/d9002ff5b77bfad73f45a9e68fa1961350de5c6b), used with the owner's explicit CC0 permission for the MIDImancy code. This note records provenance for maintainers. No workstation installation, songs, scores, banks or third-party recordings from that repo are needed.

| Transfer | Material here | First engineering decision |
| --- | --- | --- |
| Cedar | [Contact, pick, body and delay code](instruments.md#cedar-and-sitara) | Use motion to set the duration and hardness of the final contact. Keep actual hand position. |
| Velour | [Per-partial stereo pairs and lifetimes](instruments.md#velour) | Test faster initial loss followed by a quieter ring. Do not add another hammer knock over the upright. |
| Sampler | [Working sampler core](sampler.js) and [wire binding](../study.js) | Try Immediate response. Calibrate level per gesture and add nearby roots before adding extra takes. |
| Spectrum | [Standalone Python analyzer](spectrum.py) | Compare early peaks, pitch stability and later loss at matched levels. |
| Acoustic QA | [Study tests](../check-study.mjs), [worklet probe](../lab/probe-piano.js), [replay](../lab/replay.js) | Protect one behavior per test. Capture early blocks separately from steady state. |
| Selective ducking | [Focus and PolishFilter](mix.js) | Carve a narrow space in the backing when the wire speaks. Keep the warning path authoritative. |
| Saturation | [PolishHeat](mix.js) | Try replacing part of the grit processing only if the first contact sounds harsh after gain staging. |
| Space | [OrbitRoom](mix.js) | Compare one shared room against the present box and hum returns. |
| Width | [PolishWidth](mix.js) | Add restrained side movement to tails. Check the mono sum and localization. |
| Sitara | [Grazing bridge and sympathetic response](instruments.md#cedar-and-sitara) | Optional damaged-wire behavior only. Keep ordinary releases clean. |

## Extract boundaries

- `sampler.js` adapts [sampler.js](https://github.com/TmTvrn/MIDImancy/blob/d9002ff5b77bfad73f45a9e68fa1961350de5c6b/src/engine/sampler.js). The zone, instrument, voice and pool implementations include cubic interpolation, velocity ranges, seeded selection, fades, pedal, interpolation boundaries and filtering. This version exports ES classes, uses explicit rates, carries a wire ID, resets counters and excludes the workstation protocol and per-sample wrapper. Use `match` on the processor, never `find` there. The latter allocates. Use the bounded pool in `StudyFrame` for this game.
- `mix.js` adapts [strip-parts.js](https://github.com/TmTvrn/MIDImancy/blob/d9002ff5b77bfad73f45a9e68fa1961350de5c6b/src/engine/strip-parts.js), the lead detector from [polish.js](https://github.com/TmTvrn/MIDImancy/blob/d9002ff5b77bfad73f45a9e68fa1961350de5c6b/src/engine/polish.js#L104-L113), and the room from [orbit-space.js](https://github.com/TmTvrn/MIDImancy/blob/d9002ff5b77bfad73f45a9e68fa1961350de5c6b/src/engine/orbit-space.js). It supplies local math helpers, explicit sample rates and a standalone detector. The game and demo do not load these effects. Test them one by one. There is no need for a new master compressor.
- `instruments.md` preserves the source for the musical instrument mechanics in one place. The helper code explains the voice arrays, paired filters and sympathetic coupling. The surrounding synth host is deliberately absent. Map concepts onto the existing `Wire` and `Modes` rather than pasting the excerpt into an AudioWorklet.
- `spectrum.py` keeps the [12 kHz analysis kernel](https://github.com/TmTvrn/MIDImancy/blob/d9002ff5b77bfad73f45a9e68fa1961350de5c6b/spectrum/duath/v2/spectrum.py) and adds an FFmpeg input wrapper. It reads local sound effects. No third-party performance data is included.

## Mix experiments in order

These are conservative starting settings. Allocate once per sample rate. Use independent stereo buffers and process a maximum of 128 frames per call here. Split larger quanta or increase the configured capacity. The mix kernels work on arrays starting at zero. `Frame.render` takes an exclusive end index, while `Sampler.render` takes a frame count. Avoid allocating subarrays on every block.

```js
import { Focus, OrbitRoom, PolishHeat, PolishWidth } from './midimancy/mix.js';

const focus = new Focus(sr, 1900, -2, 128);
const heat = new PolishHeat(2, 0.08, 0.15);
const width = new PolishWidth(0.08, sr);
const room = new OrbitRoom(sr, [17, 23, 29, 31, 5, 7], 0.4, 4500);
```

### Protect the dangerous sounds first

The existing `Mixer.clear` applies a priority notch to the backing including the wire using the warning frequency. Never put a second detector on the tell or last lane. `Mixer.dip` already lowers score and foley for important events. Before adding a processor, compare this baseline with a slightly shallower broadband dip plus a short, localized dip keyed from the wire.

For a two-input worklet route a copy of the wire before reverb to input zero, and **one** backing stem before its volume and room send to input one. Copy input one into the output first, then call `focus.run(wireL, wireR, outL, outR, n, amount)`. Return only that backing signal. Do not feed the wire back into itself. If no sidechain input is connected, supply reusable silence. Avoid a second parallel dry backing route. A cheaper first version can schedule a Web Audio peaking biquad on the affected stem at each important event. Compare both against the existing dip in a crowded wave. The 1.9 kHz center is provisional. Check it against actual attack spectra.

### Warmth and width

Compare no grit with the current send before trying `heat.run(L, R, n, 1)`. The example blends 15% processed signal. It approximates an antialiased saturator via the integral between consecutive inputs. It still adds harmonics. Validate output level, peaks, quiet passages and repeated impacts. Bypass at zero, smooth changes and reset state when changing graphs. The helper's wet path has a small delay and polarity bias. Listen for phase effects when mixed with the same sound through another path.

Try `width.run(L, R, n, 1)` on a **return**. Delayed upper-frequency signals are added to one side and subtracted from the other. Verify `(L+R)/2` before downstream nonlinear processing, then audition the final output in mono. Never widen warnings or use width to indicate where a parry occurred. Preserve the actual wire pan.

### Space

One `OrbitRoom` per shared return. Its first four delays form a damped feedback network and the last two diffuse the input. At every sample, set `room.inL` and `room.inR`, call `room.process()`, and read `room.left` and `room.right`. Process silence until the tail dies. Reset explicitly on restart. In production add the host's block-level tiny-state cleanup and finite check, which sit outside this extract. Start with a quiet return through the normal warning clearing bus.

The wire plate models the instrument. The mixer box and hum already supply room color and sympathetic sound. Compare one replacement at a time. If stacking makes catches indistinct, mute the additional room. An acoustic body impulse response belongs in a separate test using measured force-to-microphone data. The Knight sample contains a vibrating piano string as well as the instrument body.

## Calibration and QA

```sh
python3 src/audio/physical/midimancy/spectrum.py src/audio/physical/lab/knight.wav
python3 src/audio/physical/midimancy/spectrum.py --at 2.65 /path/to/full-slow-draw.wav
```

Use a separate onset per file. The printed times are relative to onset. Values are peak frequencies and log magnitudes of the mono windows. They are not loudness measurements. The strongest peak can be an overtone. Verify the fundamental against several partials. The short windows trade bass resolution for timing detail. The 12 kHz working rate cannot assess energy above 6 kHz. Inspect the full-rate stereo render for hiss, aliasing and clicks.

Borrow the method behind [acoustics](https://github.com/TmTvrn/MIDImancy/blob/d9002ff5b77bfad73f45a9e68fa1961350de5c6b/tests/acoustics.mjs), [contrast](https://github.com/TmTvrn/MIDImancy/blob/d9002ff5b77bfad73f45a9e68fa1961350de5c6b/tests/contrast.mjs) and [load](https://github.com/TmTvrn/MIDImancy/blob/d9002ff5b77bfad73f45a9e68fa1961350de5c6b/tests/load.mjs). Render one dry gesture under controlled conditions. Compare the first 80 ms, the transition and the late ring. Check center versus off-center, hand mute versus free decay, still versus moving release and two simultaneous wires tuned alike. Keep an explicit hardware startup test. Spectral similarity alone cannot decide whether a release feels real.

# Overstrung audio

These files are available under [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/). You can reuse, edit and share them, including commercially. The dedication covers the audio in this directory. The game computes its effects during normal play, so players do not download these studies at startup.

## Start here

- [Hear three actions on the same piano](studies/Gameplay-III.wav). Listen for the catch and throw, the grab and release, then the wire cut.
- [Compare three releases](studies/Release-III.wav). The first four seconds use the earlier wire model. At four seconds the refined model takes over. At eight seconds the upright joins it.
- [Listen to the full wire-only playthrough](studies/Overstrung-Wires-Only-II.flac). This lossless recording comes from the earlier short game, before the twenty-encounter tour.

## Six game effects

The [comparison pack](computed.osp) contains one prepared take per effect. To audition the pack in the game, [start a local server](../docs/recorded-takes.md), open `?takes`, choose **Load CC0 effects** and press **Play pack**. Normal gameplay stays unchanged.

| WAV | What to listen for |
| --- | --- |
| [Blades](computed/blades-1-1.wav) | The warning before the scissors close |
| [Snip](computed/snip-1-1.wav) | The cut itself |
| [Clunk](computed/clunk-1-1.wav) | The mechanism jamming |
| [Crack](computed/crack-1-1.wav) | A wooden panel splitting |
| [Slab](computed/slab-1-1.wav) | The loose panel hitting the floor |
| [Gears](computed/gears-1-1.wav) | The mechanism unwinding |

These are exports of the game's computed reference sounds. Each WAV contains mono 48 kHz, 16-bit PCM. All six received the same 1 dB reduction before conversion to leave headroom for the gears. The pack trims quiet ends and matches each effect to its in-game loudness. The names follow the listening tool's round and take convention. This folder contains no ElevenLabs output.

## The wire studies

| Listen | What changes |
| --- | --- |
| [First comparison](studies/Slow-draw-AB.wav) | The original effect, then the first physical model at eight seconds |
| [Second comparison](studies/Slow-draw-game-vs-II.wav) | The original effect, then the second physical model at eight seconds |
| [Creep and hold](studies/Creep-and-hold-II.wav) | A slow pull followed by a steady grip |
| [Four references](studies/Four-string-references.wav) | Five seconds each of harp, model II, harpsichord and upright piano |
| [Refined wire](studies/Refined-III.wav) | Model III on its own |
| [Wire and upright](studies/Hybrid-III.wav) | The same action with the sampled instrument mixed in |
| [Dry and placed](studies/Dry-and-placed.flac) | Ten seconds of *Split the Keys* on the wires alone, dry, and after half a second the same with everything [Blood](../docs/strings/blood.md) adds: long and short wires, quick and slow blows, and the keys' own walls. Both at −23 LUFS |
| [Knight upright](studies/knight.wav) | The eight-second source excerpt used in the hybrid experiment |

The harp, harpsichord and upright excerpts come from the [Versilian Community Sample Library](https://github.com/sgossner/VCSL/tree/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e), released under [CC0](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/LICENSE). The source recordings are `KSHarp_F2_f1.wav`, `Harpsi4_Sus_Main_F1_rr1.wav` and `Player_vl2_rr1_F1.wav`.

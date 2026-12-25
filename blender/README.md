# How the art is made

Everything is built from numbers in Blender, photographed or baked to **masters**, and packed for the game.

```
characters.py, room.py  ->  masters/  ->  pack/  ->  ../assets/
     (Blender)           (kept here)    (Node)     (what players download)
```

## Why the room looks real

The room is a photograph worn by its own geometry. A path tracer has minutes for a picture and a game has milliseconds, so the
slow light is worked out once, here, and only what changes is worked out live.

1. **Build it.** `room.py` models the set from code, reading the floor's outline and the camera from `src/shared/arena.js`, so
   the picture and the rules can't disagree.
2. **Photograph it.** `photograph_room.py` path traces it in Cycles from exactly where the game's camera stands, 12% wider than
   the screen so there is something past the edges when the camera moves.
3. **Take three more things from the same scene.** `set-paint.webp`, its bare colours with no light on them; `env.webp`, the
   room all round, for reflections; and `set.glb`, the shapes alone.
4. **Put it back.** `src/view/rendering/backdrop.js` projects the photograph from that same spot onto those same shapes. Soft
   shadows, bounced light and grain come free.
5. **Add what moves.** Live: the shadows of whoever is on the floor, flashes (they light the bare colours), glints that slide
   along the metal as the camera moves, reflections in the lacquer. The characters are ordinary baked models, lit by a lamp in
   the same place and by `env.webp`.

What that asks of any new set:

- **The camera hardly moves.** It may lean, follow and shake a little. Far from where the picture was taken, surfaces it never
  saw smear. A set that turns or scrolls needs another way.
- **Only what stands still goes in the photograph.** Anything that moves, breaks or changes its light must be a live model.
- **Move the camera, the floor, a lamp or a fixture and it must be photographed again**, picture and shapes together.
- **One photograph a set**, about 0.7 MB, or 1.4 MB with the large one.

## The other places in the piano

`areas.py` builds Hammers, Keys, Pedals and Concert, each on its own floor from `src/shared/arena.js`, all seen by the same camera, so only the picture, the shapes and
the light change. `AREA` says which:

```
AREA=keys python -I photograph_room.py look keys.png 800 16          # a quick look
AREA=keys python -I photograph_room.py assets ../assets 2560 40      # the pictures, masters/keys.glb and keys.json
npm run assets -- keys                                               # ../assets/keys.json, its shapes and its light
```

Each place is its own four files, fetched after the title is up. Anything called `inlay` lies in the floor and is left out of the
shapes. What juts into the floor is a wall in the rules, so it must fill its part of the outline and no more: the black keys are placed by
`SHARPS`, and the pillar, the pedal's toe and the pennies sit inside a rail that follows the outline. Change an outline and that place
must be photographed again.

Keep the floor's gloss low: a lamp mirrored in it burns a hole in the photograph just where the fight is.

## Rebuild the assets from the masters

```
cd blender && npm install && npm run assets
```

About two minutes. `npm run assets -- tuner set` does only those. The same masters give the same bytes. `set.webp`,
`set-4k.webp`, `set-paint.webp` and `env.webp` are photographs: Blender writes them straight into `assets/` and packing leaves
them alone.

What packing does, in `pack/`:

| | |
|---|---|
| `mesh.mjs` | removes triangles while no surface moves by more than about half a pixel at 1080p |
| `atlas.mjs` | asks which patches of surface the camera can see, then lays the picture out again, giving hidden ones a third of the room |
| `texture.mjs` | moves the bake into the new layout with a Lanczos filter, in linear light, never mixing neighbours |
| `polish.mjs` | hairlines and uneven polish on metal, finer than the bake could hold |
| `set.mjs` | drops every triangle of the set that can't be seen from where the camera goes |
| `shapes.mjs` | geometry as text, for `models.json`; `src/view/assets.js` reads it back |

Sizes and tolerances are at the top of `pack/main.mjs`. A character's three pictures are `base` (sRGB), `orm` (occlusion,
roughness, metalness in red, green, blue) and `normal` (x and y only; the game works out z).

## Rebuild a master

Needs Blender's Python module (`bpy`, 5.x; tried with 5.3) and numpy; for the room also shapely and OpenEXR; and Pillow (`CAST_PY` may
name a folder that has it).

```
python -I bake_characters.py tuner masters 2048        # also metronome; thimble, marble, scissors, cushion and bits at 1024
python -I photograph_room.py assets ../assets 2560 <samples>  # photograph, bare colours, reflections, masters/set.glb and set.json; AREA=keys for another place
python -I photograph_tiles.py <tiles> 4300 5             # the large photograph, resumable
python -I join_tiles.py <tiles> ../assets/set.webp ../assets/set-4k.webp
```

A small one takes a minute or two on two threads (`cushion`: about one). The loose key has no master: it is the one in the
Metronome's case.

`photograph_room.py look` and `preview_characters.py` make stills for judging. The lettering on the iron uses `SETFONT` and `SETHAND`.

Part names, pivots and rest poses are a promise to `src/view/characters/`. So is the shape of the hero's lens: it is the one
part `mesh.mjs` leaves whole.

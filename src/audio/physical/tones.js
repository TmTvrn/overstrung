/** What the wire is, instrument by instrument, in the order of the tour. The grand piano is the wire as it was measured, and is null: nothing
    is done to it. The others are said as differences from it.
      ring    how fast all of it is lost, against steel on a piano
      dull    and how much faster the top of it goes, per kilohertz
      tilt    Hz above which it speaks less and less, whatever it is doing
      bend    how stiff it is, against piano wire: nylon and silk are hardly stiff at all, so their partials are in tune
      comb    where along it a pickup listens, as a share; 0 for all of it
      buzz    a loose edge the wire strikes in a wide swing, 0 to 1
      body    how much of what you hear is the box, and `size` how small the box is against a piano's: its notes are that much higher
      skin    how fast the box is quiet again, against spruce
      drive   how soon it is too much for what it goes through, and `level` what makes them all as loud as each other */
export const TONES = [
  null,
  // Nylon over a little box of koa: round, warm, soon over.
  {
    ring: 2.1,
    dull: 5.5,
    tilt: 2300,
    bend: 0.15,
    comb: 0,
    buzz: 0,
    body: 0.8,
    size: 1.55,
    skin: 1.3,
    drive: 1,
    level: 1.3,
  },
  // Silk over a drum: a snap, a buzz, and gone.
  {
    ring: 3.1,
    dull: 0.9,
    tilt: 6400,
    bend: 0.25,
    comb: 0,
    buzz: 0.42,
    body: 0.75,
    size: 1.9,
    skin: 3,
    drive: 0.9,
    level: 1.25,
  },
  // Steel over a magnet, and a small hot amplifier.
  {
    ring: 0.62,
    dull: 0.5,
    tilt: 3300,
    bend: 0.6,
    comb: 0.21,
    buzz: 0,
    body: 0.12,
    size: 1.25,
    skin: 1,
    drive: 0.3,
    level: 1.1,
  },
  // Gut over a hollow box of spruce and maple, plucked as well as bowed: quick to speak, a little hoarse, and gone before the snow has let it echo.
  {
    ring: 1.7,
    dull: 2.6,
    tilt: 3900,
    bend: 0.2,
    comb: 0,
    buzz: 0.06,
    body: 0.95,
    size: 1.75,
    skin: 1.15,
    drive: 0.95,
    level: 1.25,
  },
];

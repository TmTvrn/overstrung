# How Overstrung is laid out

[The trap](#the-trap), then the rules for everything written or pressed: the title, the hints, the card and its pages. They are distilled from six public guidelines (sources at the end) and kept to what helps *this* game. We take their discipline, never their look: this is lettering on wood and print on a card, not an app.

How the room and the characters get their look is in [`blender/README.md`](../blender/README.md#why-the-room-looks-real).

The scale lives in [`styles/scale.css`](../src/ui/styles/scale.css). If a number isn't there, there should be a comment saying why.

## The trap
The one thing the game has to get across. **Chalk plans it, wire closes it, dust proves it.** It is all shown in the room: nothing is tinted, and nothing has an icon or a meter.

A **trap** is a small space shut by strings and rim, with somebody in it and you outside. It closes when the last string lands or snaps straight, or when you step out, whichever is later. A drawn string is open. Closing breaks a thimble or a marble; scissors take two. Only your own dash through its wire rings it again, more softly.

| | What you see |
|---|---|
| **Chalk** | when firing now would shut somebody in, or letting go of the drawn string would: the line, hatched on the trap's side |
| **Wire** | the room dims, the lamp floods the pocket, dust leaps off every side and settles in a figure |
| **Dust** | while it holds somebody it stays lit, its wires glow and they tremble |

"Trap" is the only word for it. **Trapped** is written in gold where the wave names go, on the first trap kill of each game only.

### Who teaches it
The first string of a game shuts in a dazed thimble, against an old string that was there before you.

The **Desk Bell** teaches a second ring. An ordinary hit can shove it. Closing a trap leaves it wobbling with one point left. Dash through its boundary to finish it. The first ring is also how you call for service, and service comes. Later, the brass Shears race to free it.

The **Silver Captain** sweeps five shots across the room. Its recoil sends it tumbling. Catch the sweep or fence it in while it recovers. The **Conductor** puts a third bolt through the gap the Tuning Fork taught you to trust. In Duet you face both at once. Neither goes down the first time: there is a smaller Captain inside the Captain, and one inside that, and the Conductor turns the page and plays both bars twice.

**Split the Keys** starts with two marbles, then three, then four. **Curtain Call** goes from three to four to five. Claim 70% of a fresh floor each round. A growing wire is vulnerable until both ends land. A marble that hits it early breaks it. Once the wire lands, marbles bounce back and every empty patch stays yours for the round. Show won ground as polished brass and leave the live side dull. The player can stand on either side. Extend the dashed chalk line to the rim and show the actual percentage before the estimate for a clear cut.

The first lesson teaches the cut. The next teaches the gamble. Separate the marbles for an easier shot, or keep several in one pocket for a bigger payout. Give one turn of wire back when the next round starts and a single shield for clearing the last. Keep coaching clear of the reel and the enemies. Hide it when both rows are busy. Save hatching and trap hints for fights where a trap can hurt something.

The **pincushion** can only be beaten by a trap. It backs away from you, so you herd it. Lead sticks in it and shoves it. It puffs a ring of pins with a gap facing you. A trap bursts it, and its pins fly out as yours.

The **Metronome** has four phases:

1. **Jam and haul.** Catch its arm on a string in your hands, and walk back until the front falls open.
2. **Trap its key.** The arm folds away and the key runs the rim. Shot only knocks it over for a moment. Trap it: you get a turn of wire back, and the front falls open by itself.
3. **Jam and haul again**, now with a marble, and strokes that come straight back.
4. **Off its shelf.** It has had enough of standing there, and comes after you on foot. It leans, and it falls. String a wire it will trip over, and trap it twice while it is flat.

**A second idea, never more health.** Whoever is over too soon gets one more thing to do, and it follows from who they are: a die left alone throws for a six and gets its twin back, unless you knock it over on to the one; the toad can't resist anything small going by; the wah eats its friends; Splitter splits; Slip goes back for her tail; Old Conch calls the tide, and then runs out of hats that fit.

**How big a trap is** has to be felt before it is counted. One is a snap. Two is a held breath. Three and the house sits up; five, and everything stops, and they go up one by one.

### What it pays

A trap should be the best thing you can do, and look it. So the worth of a thing is written on the wood where it was done, never in a corner you would have to look away to: a plain figure for a kill, larger and in deeper gold, with a name, for one with style. It comes up big, settles and slides away from you, and it is gone before the next needs the room.

The brass signs a trap shakes loose are the other half. They have to be walked to, and they lie where the trap was, so the reward for one good thing is a reason to be somewhere awkward.

## Three questions
Ask them of any screen before adding to it.

1. **What belongs together?** Closer is related, further is not. If two gaps look the same, they say the same thing.
2. **What matters most here?** One thing per screen. It gets the space, not more decoration.
3. **Would it still work from the sofa, at the smallest window, with a gamepad, in black and white?**

## The unit
The picture is always 16:9 and everything scales with it, so there are no pixels and no breakpoints. **1 unit (`--u`) is a 45th of the picture's height**: 16px at 720p, 24px at 1080p. A gap is counted in units, never in a line's own `em`, or it would change with the lettering.

## Space
Eight steps, in three ranges. Pick the range by what the gap separates, then the step by eye.

| Between | Steps | Such as |
|---|---|---|
| parts of one thing | 0.25, 0.5, 0.75, 1 | a word and its wire, a picture and its name |
| things | 1.5, 2, 3 | two lessons, the lines and the note under them, the card's edge and its print |
| parts of a page | 4 | the picture's edge and anything you must read |

- **Outside beats inside, by about two to one.** The gap around a group is at least twice the gap within it.
- **Groups are made with space**, not rules or boxes.
- **The wire belongs to its own line**: at least twice as near the word above it as the word below.
- **One left edge, one right edge.** Things that nearly line up look like mistakes. Values in a list share one column, whatever kind they are.
- **The parent owns the gaps** (`gap`, `padding`). Children don't push each other about with margins.
- Then trust your eye. Perspective, the card's lean and round shapes all need nudges. Nudge last, by less than a quarter, and say so in a comment.

## Letters
Five sizes and two faces. Marcellus names things, Alegreya Sans explains them.

| | Units | For |
|---|---|---|
| `small` | 1.35 | notes, captions, the foot |
| `line` | 1.62 | anything you can choose, and the report |
| `name` | 1.75 | the name of a lesson, a figure |
| `list` | 2.15 | the title's menu |
| `head` | 2.9 | the top of a card, and the stamp |

Gold lettering on the wood (the name, a wave, the end) is larger than all of these and has its own sizes.

- Nothing to be read is smaller than `small`, except the letters on a key cap (0.92 of it). At 1080p `small` is 32px, above the 26px Xbox asks for on a television.
- **Larger lettering makes the small print larger too**, by the whole amount. It is the text that needs it most.
- In a small window the lettering stops shrinking with the picture: `small` stays at 13px or more until the picture is about 310px high. Below that (a phone held upright) there isn't the room.
- Centre a heading or a single short line. Balance a caption that wraps, so no word is left alone.
- Line height: 1.1 for a heading, 1.35 for anything that wraps.
- A line of a hint or note is 60 characters at most.
- The first hints come in one order: move, string, trap, catch, throw, dash, parry. No other lesson speaks in the first two encounters until you have thrown something back.

## Things in brass
A sign the player collects is an object, never an icon: one drawing, cut from sheet, that the stage makes of brass and the card prints in ink (`src/shared/fitting-drawings.js`). It has to be told from the others by its outline alone, because what you haven't found yet is shown as its shadow. On the floor each has a paper tag under it with a name and one line of twelve words at most, and only the one you are walking up to comes forward.

## Contrast
Measured where the background is *worst*, not on average.

- Words 4.5:1. Marks you work with (scales, arrows, the wire) 3:1. Something spent, like an arrow at its end, may go below, but it must still look like an arrow.
- **Never colour alone.** The line you are on has the wire, darker ink and a nudge. "New best" is red, and says so.
- The wire's dark edge does the work, not the copper. Never thin it.

## Pressing
- Anything clickable is at least 2 units tall, and as wide as it looks or wider. The mark can be small; the place to press can't.
- There are no dead gaps between choices. A press between two things goes to the nearer one, and never does the opposite of what it was next to.
- The keys, the stick and the mouse share **one** focus. It starts on the likeliest line, wraps round, and is where you left it when you come back.
- The same button does the same job everywhere, and the foot of every card says what it is: back on the left, then turning the page.
- The mouse pointer goes away when a gamepad is picked up.
- What ends your game comes last, a little apart, and its note says so. It isn't red and it doesn't ask twice. After a loss, offer to retry the current stop.

## Words
- Say what a thing is. The voice may be playful in a heading ("Rest"), never in a setting.
- One name for one thing, on every screen.
- Settings are grouped by what they are for, and shared out so that no page of the card is crowded: seven lines at most.
- Every setting has a note, unless its name leaves nothing to ask.

## Motion
- Moving things are springs. Fades and colours are not.
- What you did shows at once; the wire is there within 0.2 s. A card takes half a second to arrive and less to leave. Nobody waits longer than that.
- One thing moves for show at a time, and the most important goes last: the card lands, *then* the stamp.
- Asked for less motion ([`calm.js`](../src/ui/calm.js)), the card and the wire are simply there, the gold doesn't glint, and the room shakes less.

## The edges
Nothing you must read comes within 2.25 units of the top or bottom of the picture, or 4 of the sides, where a television may cut it off.

## Left alone, on purpose
- **Column grids, breakpoints, panes.** Built for pages that reflow. Ours is one fixed picture.
- **Rounded corners, tints, ripples, system faces.** That is their look.
- **A page-turn fade, a close button, tap outside to dismiss.** The card has weight; it swings away.
- **The title menu's slanted edge.** It follows the floor. It is straight, in the picture's own perspective.
- **Lettering up to 200%, and a 7:1 high-contrast mode.** Both good ideas, not done. Ours stops at 140%.

## Decided against
- Tinted trap areas, icons, enemy meters, a grey "you are inside" warning. They turn a room into a diagram, and stepping out closes the trap, so being inside is a move, not a mistake.
- Fast flashing on a live trap: a steady light with a slow swell instead.
- "Trapped" every time: a medal every ten seconds is wallpaper.
- Legs or a face on the key: the spinning is its character.
- Three equal guide lines for a volley: the middle one is the aim.
- A cause of death on the report. Keep the four-round count and score on the upper rim during play.
- A chalk line across the floor and a thimble that lead can't hurt, to teach the first trap: the narrow lane teaches better and forbids nothing.
- A limit on trap size above 55 (the floor is about 320): traps already do most of the breaking.
- Simulating how caught balls sit and slide, or aiming from the crook: the picture handles the first, and the second misses the cursor.
- Letting enough lead beat the pincushion: it would teach that trapping is optional. Eight only slow its puffing by half.
- Extra boss phases. The longer tour builds toward the original three.

## Where it comes from
| | What we took |
|---|---|
| [Apple, Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/layout) | screen edges, focus that doesn't crowd its neighbours, shoulder buttons for sections, enlarging what matters first, less motion |
| [Google, Material 3](https://m3.material.io/foundations/layout/canonical-examples/overview) | gaps owned by the parent, spent things shown at 38%, no near-equal letter sizes, slider and tab behaviour |
| [Microsoft, Fluent 2](https://fluent2.microsoft.design/layout) and [Xbox accessibility](https://learn.microsoft.com/en-us/xbox/accessibility/guidelines) | the quarter-unit step (their 4px at 720p), sizes for a television, measuring at the worst patch, prompts in one place |
| [IBM, Carbon](https://carbondesignsystem.com/building-blocks/foundations/spacing/overview) | space instead of lines, a short list of steps with rare exceptions |
| [Atlassian](https://atlassian.design/foundations/spacing/) | the three ranges and what each is for, correcting by eye afterwards |
| [Ant Design](https://ant.design/docs/spec/layout/) | outside gaps twice the inside, three to five sizes, press areas larger than the mark |

They disagree in places. Ant asks 7:1 for text and the rest 4.5:1; Carbon forbids bounce and Atlassian and Ant allow it. We took 4.5:1 because the paper is old, and the bounce because the wire is a wire.

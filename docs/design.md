# How Overstrung is laid out

The rules for everything written or pressed: the title, the hints, the card and its pages. They are distilled from six public guidelines (sources at the end) and kept to what helps *this* game. We take their discipline, never their look: this is lettering on wood and print on a card, not an app.

How the room and the characters get their look is in [`blender/README.md`](../blender/README.md#why-the-room-looks-real).

The scale lives in [`styles/scale.css`](../src/ui/styles/scale.css). If a number isn't there, there should be a comment saying why.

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
- What ends your game comes last, a little apart, and its note says so. It isn't red and it doesn't ask twice: a game is two minutes.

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

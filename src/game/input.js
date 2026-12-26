/** Keyboard, mouse and gamepad, turned into the one small object the rules read, and into plain words for the menus. */
import { pictureToFloor } from '../shared/projection.js';

const DEAD = 0.18; // a resting stick is never quite still
const AIMING = 0.4;
const FIRST = 0.36; // held on a menu: this long before it repeats,
const AGAIN = 0.11; // then this often
const TOO_CLOSE = 0.3; // a pointer on top of you doesn't say which way to aim
const MENU = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  Home: 'first',
  End: 'last',
  Enter: 'pick',
  NumpadEnter: 'pick',
};
const PAGE = { KeyQ: 'previous', KeyE: 'next' };
const PICKS = new Set(['Enter', 'NumpadEnter', 'Space']);
/** Each button: its word in a menu, and if no menu wants it, what it does in play. */
const PAD = {
  0: ['pick', 'fire'],
  1: ['back', 'dash'],
  3: ['hear', ''],
  4: ['previous', ''],
  5: ['next', 'dash'],
  7: ['', 'fire'],
  8: ['again', ''],
  9: ['', 'pause'],
  12: ['up', ''],
  13: ['down', ''],
  14: ['left', ''],
  15: ['right', ''],
};

export class Input {
  /** box: where the picture is. `listener` hears about everything first, and answers true to keep it from moving you:
        onWord(word)      a menu word ('up', 'pick', 'back', 'next'...), 'pause', or 'any' for a press that means nothing else
        onKey(code)       every key, while one is being chosen
        onDevice(device)  'keys' or 'pad', when the player changes from one to the other
        onLost()          the gamepad in hand is gone */
  constructor(box, listener) {
    this.box = box;
    this.listener = listener;
    this.I = { mx: 0, mz: 0, aim: -Math.PI / 2, fire: false, dash: false };
    this.device = 'keys';
    this.keys = new Set();
    this.mouse = { x: 0, y: -0.4, moved: true };
    this.trigger = { down: false, tapped: false };
    this.dash = false;
    this.pad = { was: {}, held: '', until: 0 };
    this.spot = { x: 0, z: 0 };
    this.byCode = new Map();
    addEventListener('keydown', e => this.keydown(e));
    addEventListener('keyup', e => this.keys.delete(e.code));
    // A page moving under a resting pointer is reported as a move too, and mustn't take over from a gamepad.
    let seen = '';
    addEventListener('pointermove', e => {
      const at = `${e.clientX} ${e.clientY}`;
      if (at === seen) return;
      seen = at;
      this.point(e);
    });
    box.addEventListener('pointerdown', e => this.press(e));
    addEventListener('pointerup', e => {
      if (e.button !== 2) this.trigger.down = false;
    });
    box.addEventListener('contextmenu', e => e.preventDefault());
  }
  configure({ keys }) {
    this.byCode.clear();
    for (const [what, codes] of Object.entries(keys)) for (const code of codes) this.byCode.set(code, what);
  }
  /** Everything let go: a pause, a new game, or the window losing focus. */
  release() {
    this.keys.clear();
    this.trigger.down = this.trigger.tapped = this.dash = false;
  }
  /** The same, but whoever is walking walks on: another go at the same thing. */
  lift() {
    this.trigger.down = this.trigger.tapped = this.dash = false;
  }
  using(device) {
    if (this.device === device) return;
    this.device = device;
    this.box.classList.toggle('is-pad', device === 'pad'); // no pointer while a gamepad is in hand
    this.listener.onDevice(device);
  }

  // ── What happens ──────────────────────────────────────────────────────────
  keydown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const what = this.byCode.get(e.code);
    const tab = e.code === 'Tab' && (e.shiftKey ? 'up' : 'down');
    if (what || tab || MENU[e.code]) e.preventDefault();
    this.using('keys');
    if (e.repeat && PICKS.has(e.code)) return; // held down, it would pick from the next card as well
    // The menus come first, and may keep a key to themselves while one is being chosen.
    if (this.listener.onKey(e.code)) return;
    if (PAGE[e.code] && this.listener.onWord(PAGE[e.code])) return;
    const word =
      tab || MENU[e.code] || (e.code === 'Escape' ? 'back' : ['up', 'down', 'left', 'right'].includes(what) && what);
    if (word && this.listener.onWord(word)) return;
    if (e.repeat) return;
    if (what === 'pause' && this.listener.onWord('pause')) return;
    if (this.listener.onWord('any')) return;
    this.keys.add(e.code);
    if (what === 'dash') this.dash = true;
  }
  point(e) {
    const r = this.box.getBoundingClientRect();
    this.mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    this.mouse.y = 1 - ((e.clientY - r.top) / r.height) * 2;
    this.using('keys');
  }
  press(e) {
    this.point(e);
    if (e.target.closest?.('button, input, [role]')) return; // it belongs to a menu
    if (this.listener.onWord('any')) return;
    if (e.button === 2) this.dash = true;
    else this.trigger.down = this.trigger.tapped = true;
  }
  /** Gamepads don't tell you anything; you have to ask. Once a picture, playing or not. */
  poll(now) {
    let pad = null;
    const all = navigator.getGamepads?.() || [];
    for (let i = 0; i < all.length && !pad; i++) if (all[i]?.connected) pad = all[i];
    const lost = this.pad.now && !pad && this.device === 'pad';
    this.pad.now = pad;
    if (lost) this.unplugged();
    if (!pad) return;
    const { was } = this.pad;
    for (const b in PAD) {
      const on = !!pad.buttons[b]?.pressed;
      if (on && !was[b]) this.button(PAD[b][0], PAD[b][1]);
      if (!on && was[b] && PAD[b][1] === 'fire') this.trigger.down = false;
      was[b] = on;
    }
    this.lean(pad, now);
  }
  /** Its battery went, in the middle of things. Nothing stays pressed, and the fight waits. */
  unplugged() {
    this.pad.was = {};
    this.pad.held = '';
    this.release();
    this.listener.onLost();
  }
  button(word, act) {
    this.using('pad');
    if (word && this.listener.onWord(word)) return;
    if (!act) return;
    if (act === 'pause') this.listener.onWord('pause');
    else if (this.listener.onWord('any')) return;
    else if (act === 'dash') this.dash = true;
    else this.trigger.down = this.trigger.tapped = true;
  }
  /** The stick walks a menu too: once at once, then steadily. */
  lean(pad, now) {
    const [x, y] = pad.axes;
    const way = Math.abs(y) > 0.55 ? (y < 0 ? 'up' : 'down') : Math.abs(x) > 0.55 ? (x < 0 ? 'left' : 'right') : '';
    const { was, held } = this.pad;
    const pressed = was[12] ? 'up' : was[13] ? 'down' : was[14] ? 'left' : was[15] ? 'right' : '';
    const going = way || pressed;
    if (going !== held) {
      this.pad.held = going;
      this.pad.until = now + FIRST * 1000;
      if (way) {
        this.using('pad');
        this.listener.onWord(way);
      }
    } else if (going && now > this.pad.until) {
      this.pad.until = now + AGAIN * 1000;
      this.listener.onWord(going);
    }
  }

  // ── What the rules see ────────────────────────────────────────────────────
  /** Read once a tick. A tap shorter than a tick still counts. */
  read(player) {
    const { I, trigger, pad } = this;
    I.mx = I.mz = 0;
    for (const code of this.keys) {
      const what = this.byCode.get(code);
      if (what === 'left') I.mx = -1;
      else if (what === 'right') I.mx = 1;
      else if (what === 'up') I.mz = -1;
      else if (what === 'down') I.mz = 1;
    }
    if (this.device === 'pad' && pad.now) this.sticks(pad.now, player);
    else {
      const { x, z } = pictureToFloor(this.mouse.x, this.mouse.y, this.spot);
      const dx = x - player.x;
      const dz = z - player.z;
      if (dx * dx + dz * dz > TOO_CLOSE * TOO_CLOSE) I.aim = Math.atan2(dz, dx);
    }
    I.fire = trigger.down || trigger.tapped;
    I.dash = this.dash;
    trigger.tapped = this.dash = false;
    return I;
  }
  sticks({ axes }, player) {
    const { I } = this;
    const [lx, ly, rx = 0, ry = 0] = axes;
    const l = Math.sqrt(lx * lx + ly * ly);
    if (l > DEAD) {
      // round, and from nothing: no jump as the stick leaves the middle
      const k = Math.min(1, (l - DEAD) / (0.95 - DEAD)) / l;
      I.mx = lx * k;
      I.mz = ly * k;
    }
    if (rx * rx + ry * ry > AIMING * AIMING) I.aim = Math.atan2(ry, rx);
    else if (l > DEAD && player.mode !== 'hold') I.aim = Math.atan2(ly, lx);
  }
}

/** Keyboard, mouse and gamepad, turned into the one small object the rules read, and into plain words for the menus. */
import { floorAt } from './floor.js';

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
  Enter: 'pick',
  NumpadEnter: 'pick',
};
/** Each button: its word in a menu, and if no menu wants it, what it does in play. */
const PAD = {
  0: ['pick', 'fire'],
  1: ['back', 'dash'],
  5: ['', 'dash'],
  7: ['', 'fire'],
  9: ['', 'pause'],
  12: ['up', ''],
  13: ['down', ''],
  14: ['left', ''],
  15: ['right', ''],
};

export class Hands {
  /** box: where the picture is. say(action): a menu word, or 'pause' or 'any'. */
  constructor(box, say) {
    this.box = box;
    this.say = say;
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
    addEventListener('pointermove', e => this.point(e));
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
  using(device) {
    if (this.device === device) return;
    this.device = device;
    this.say(`device:${device}`);
  }

  // ── What happens ──────────────────────────────────────────────────────────
  keydown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const what = this.byCode.get(e.code);
    if (what || MENU[e.code]) e.preventDefault();
    this.using('keys');
    // The menus come first, and may keep a key to themselves while one is being chosen.
    if (this.say(`key:${e.code}`)) return;
    const word =
      MENU[e.code] || (e.code === 'Escape' ? 'back' : ['up', 'down', 'left', 'right'].includes(what) && what);
    if (word && this.say(word)) return;
    if (e.repeat) return;
    if (what === 'pause' && this.say('pause')) return;
    if (this.say('any')) return;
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
    if (this.say('any')) return;
    if (e.button === 2) this.dash = true;
    else this.trigger.down = this.trigger.tapped = true;
  }
  /** Gamepads don't tell you anything; you have to ask. Once a picture, playing or not. */
  poll(now) {
    let pad = null;
    const all = navigator.getGamepads?.() || [];
    for (let i = 0; i < all.length && !pad; i++) if (all[i]?.connected) pad = all[i];
    this.pad.now = pad;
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
  button(word, act) {
    this.using('pad');
    if (word && this.say(word)) return;
    if (!act) return;
    if (act === 'pause') this.say('pause');
    else if (this.say('any')) return;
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
      if (way) this.say(way);
    } else if (going && now > this.pad.until) {
      this.pad.until = now + AGAIN * 1000;
      this.say(going);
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
      const { x, z } = floorAt(this.mouse.x, this.mouse.y, this.spot);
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

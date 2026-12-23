/** Everything written: the title, the wave names, the hints, the wire on the rim, and the card that carries the menus. The app says
    which of 'title', 'play' and 'pause' it is; 'options', 'how' and 'results' are opened from here. */
import { make, Fade } from './dom.js';
import { EYE } from './floor.js';
import { layFloor, Leaf, Plain, WEAR, PAPER } from './lettering.js';
import { Turns } from './turns.js';
import { Hints } from './hints.js';
import { Records } from './records.js';
import { Card } from './card.js';
import { Menu } from './menu.js';
import { Title } from './title.js';
import { Pause } from './pause.js';
import { Options, KEYS } from './options.js';
import { How } from './how.js';
import { Results, runOf } from './results.js';
import { names } from './hands.js';
import { WORDS, say } from './words.js';

const NAMED = 2; // seconds a wave's name stays
/** After an ending: when the gold word comes, when the card does, and when a press will do. The last note arrives with 'In tune'. */
const AFTER = { won: { word: 3.4, card: 5.4 }, lost: { word: 0.5, card: 1.7 } };
const SOON = 0.6;
const STAMPED = 0.55; // seconds after the report is down
const CARDS = { pause: Pause, options: Options, how: How };
/** For the harness and the old page, which don't have the app's settings. */
const PLAIN = { level: 'true', hints: true, keys: KEYS };

export class Ui {
  constructor(root, { settings = PLAIN, act = {}, defaults = null } = {}) {
    Object.assign(this, { root, settings, act, defaults });
    this.project = null; // the stage's camera, set by the app
    this.sound = null; // the Audio, once the player has touched something
    this.hands = 'keys';
    this.screen = '';
    this.under = 'title'; // what the card is hanging over
    this.hear = (name, k) => this.sound?.ui?.(name, k);
    this.names = () => names(this.hands, this.settings.keys);
    root.style.perspective = `${EYE}em`;
    root.style.setProperty('--wear', WEAR);
    root.style.setProperty('--paper', PAPER);

    this.records = new Records();
    this.night = new Fade(make('div', 'ov-night', root), 0.5, 0.5);
    this.dusk = new Fade(make('div', 'ov-dusk', root), 0.25, 0.2);
    const floor = layFloor(root);
    this.wave = new Leaf(floor, 'ov-wave', 4.9, {});
    this.end = new Leaf(floor, 'ov-end', -2.2, {});
    this.hint = new Plain(floor, 'ov-hint', 5.5);
    this.hint.element.setAttribute('role', 'status');
    this.turns = new Turns(root);
    this.turns.changed = (n, of) => (this.turns.element.ariaLabel = say(WORDS.health, { n, of }));
    this.titles = new Title(this, floor);
    this.card = new Card(root);
    this.printed = make('div', 'ov-stats', root);
    this.hints = new Hints(this.hint, this.records, this.names);

    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    const obey = () => (this.card.calm = calm.matches);
    calm.addEventListener('change', obey);
    obey();
    new ResizeObserver(() => this.resize()).observe(root);
    document.addEventListener('fullscreenchange', () => this.page?.refresh?.());
    this.ready = this.link().then(() =>
      Promise.all(['Display', 'Text'].map(f => document.fonts.load(`20px "Overstrung ${f}"`))),
    );
    this.ready.then(() => this.resize());
    this.fresh();
  }
  /** The page usually has the style sheet already. If not, fetch it: nothing can be measured without it. */
  async link() {
    if ([...document.styleSheets].some(s => s.href?.endsWith('/ui.css'))) return;
    const link = make('link', '', document.head);
    link.rel = 'stylesheet';
    link.href = new URL('./ui.css', import.meta.url);
    await new Promise(done => (link.onload = link.onerror = done));
  }
  resize() {
    const em = parseFloat(getComputedStyle(this.root).fontSize);
    if (em !== this.em) {
      this.em = em;
      this.turns.resize(em);
    }
    this.wave.wide = this.end.wide = this.titles.name.wide = 0;
    this.fit();
  }
  /** Tell the open menu where its lines have landed. */
  fit() {
    this.menu?.measure(this.em);
    if (this.menu !== this.titles.menu) this.titles.menu.measure(this.em);
  }
  /** Before a new fight. */
  fresh() {
    this.named = 0;
    this.over = 0;
    this.ended = '';
    this.report = null;
    for (const line of [this.wave, this.end, this.hint]) line.cut(0);
    this.hints.fresh();
    this.turns.reset();
  }

  // ── what the app says ─────────────────────────────────────────────────────
  configure(settings) {
    this.settings = settings;
    this.hints.configure(settings);
    this.root.style.setProperty('--text', settings.text || 1);
    this.printed.style.visibility = settings.stats ? 'visible' : 'hidden';
    this.page?.refresh?.();
    if (this.text !== settings.text) this.fit();
    this.text = settings.text;
  }
  device(which) {
    this.hands = which;
    this.hints.reword();
    if (this.page?.rewords) this.turnTo(new How(this));
    else this.sign();
  }
  title(on) {
    if (!on) this.fresh();
    this.show(on ? 'title' : 'play');
  }
  show(screen) {
    if (screen === this.screen) return;
    this.page?.cancel?.();
    const was = this.screen;
    this.screen = screen;
    if (screen === 'title' || screen === 'play' || screen === 'pause' || screen === 'results') this.under = screen;
    this.night.want = this.under === 'title' ? 1 : 0;
    this.dusk.want = screen === 'title' || screen === 'play' ? 0 : 1;
    this.root.classList.toggle('is-carded', !!this.dusk.want);
    this.titles.show(screen === 'title', was);
    this.end.want = this.end.want && screen !== 'results' && screen !== 'title' ? 1 : 0;
    const Page = CARDS[screen];
    if (Page) this.turnTo(new Page(this), was);
    else if (screen === 'results') this.turnTo(new Results(this, this.report));
    else {
      this.page = null;
      this.menu = screen === 'title' ? this.titles.menu : null;
      this.card.show(false);
      this.fit();
    }
  }
  /** Print a page on the card, and let it down if it isn't. */
  turnTo(page, from) {
    const { paper } = this.card;
    const turning = this.card.up;
    this.page = page;
    paper.className = `ov-card ov-${page.constructor.name.toLowerCase()}`;
    paper.replaceChildren();
    const { box, rows, foot } = page.build(paper);
    this.notes = make('p', 'ov-note', paper);
    this.foot = foot;
    this.footer = foot && make('p', 'ov-foot', paper);
    this.footer?.addEventListener('click', () => this.input('back'));
    this.footer?.setAttribute('role', 'button');
    this.sign();
    this.menu = rows.length ? new Menu(box, rows, { hear: this.hear, told: () => this.note() }) : null;
    this.menu?.measure(this.em);
    // Coming back from a card you opened here, you are still on its line.
    if (from)
      this.menu?.focus(
        rows.find(r => r.label.textContent === WORDS.pause[from]),
        true,
      );
    this.card.show(true);
    this.card.nudge(turning ? 3 : 0);
    if (!turning) this.hear('card');
  }
  sign() {
    this.footer?.replaceChildren(make('kbd', '', null, this.names().back), this.foot);
  }
  /** The small print under the lines: what this one does, or something that has just happened. */
  note(words) {
    const row = this.menu?.row;
    if (this.notes) this.notes.textContent = say(words || row?.said?.() || row?.note || '', this.names());
  }

  input(word) {
    if (this.screen === 'play') {
      // Beaten, or done: one press and you are off again, card or no card.
      if (word !== 'pick' || !(this.over > SOON)) return false;
      this.act.restart?.();
      return true;
    }
    if (word === 'back') this.back();
    else if (this.page?.asking) return true;
    else this.menu?.input(word);
    return true;
  }
  back() {
    if (this.page?.cancel?.()) return;
    if (this.screen === 'title') return;
    this.hear('back');
    if (this.screen === 'pause') this.act.resume?.();
    else if (this.screen === 'results') this.act.quit?.();
    else this.show(this.under);
  }
  key(code) {
    if (this.page?.key?.(code)) return true;
    if (code !== 'Space' || this.screen === 'play') return false;
    this.input('pick');
    return true;
  }
  /** What the stage has measured, a couple of times a second. */
  readout(stats) {
    const scale = Math.round((stats.scale || 1) * 100);
    const [fps, cpu] = [Math.round(stats.fps), (stats.cpu || 0).toFixed(1)];
    this.printed.textContent = say(WORDS.stats, { ...stats, fps, cpu, scale });
  }

  // ── every picture ─────────────────────────────────────────────────────────
  update(F, dt, paused = false) {
    if (!paused) this.fight(F, dt);
    this.night.step(dt);
    this.dusk.step(dt);
    this.titles.move(dt);
    this.card.move(dt);
    if (this.page) this.reading(dt);
  }
  reading(dt) {
    this.menu?.move(dt);
    const { page } = this;
    if (!page.stamp || page.stamped) return;
    page.age = (page.age || 0) + dt;
    if (page.age < STAMPED) return;
    page.stamped = true;
    page.stamp.classList.add('is-down');
    this.card.nudge(-9);
    this.hear('stamp');
  }
  fight(F, dt) {
    for (let i = 0; i < F.heard.length; i++) {
      const e = F.heard[i];
      if (e.type === 'wave') {
        this.wave.write(e.name);
        this.wave.want = 1;
        this.named = NAMED;
      } else if (e.type === 'won' || e.type === 'lost') this.finish(e.type, F);
    }
    if (this.named) {
      this.named = Math.max(0, this.named - dt);
      if (!this.named) this.wave.want = 0;
    }
    const playing = F.mode === 'play';
    if (playing) this.hints.update(F, dt, !this.named && !this.wave.shown);
    else if (this.hint.want) this.hints.drop();
    this.wave.move(dt);
    this.hint.step(dt);
    if (this.over) this.after(dt);
    this.end.move(dt);
    this.turns.want = this.under === 'title' || this.screen === 'results' || this.over > 1.5 ? 0 : 1;
    this.turns.update(F.player, playing, this.project, dt);
  }
  finish(how, F) {
    this.ended = how;
    this.over = 1e-3;
    this.wave.want = 0;
    this.named = 0;
    this.end.write(WORDS.end[F.encore ? 'encore' : how]);
    const won = how === 'won';
    const run = runOf(F);
    const level = F.encore ? `encore.${this.settings.level}` : this.settings.level;
    this.report = { won, run, encore: !!F.encore, wave: F.wave, ...this.records.add(level, won, run) };
  }
  after(dt) {
    const { word, card } = AFTER[this.ended];
    const was = this.over;
    this.over += dt;
    if (was <= word && this.over > word) this.end.want = 1;
    if (was <= card && this.over > card && this.screen === 'play') this.show('results');
  }
}

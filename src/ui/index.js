/** Everything written: the title, the wave names, the hints, the wire on the rim, and the card that carries the menus. The app says
    which of 'title', 'play' and 'pause' it is; 'options', 'how' and 'results' are opened from here. */
import { createElement, Fade } from './dom.js';
import { EYE } from './hud/perspective.js';
import { INSTRUMENTS, firstStop, stopAt } from '../shared/tour.js';
import { cameTo, etudeOf } from '../sim/etudes/index.js';
import { layFloor, GoldLettering, PlainLettering, WEAR, PAPER } from './hud/lettering.js';
import { Announcements } from './hud/announcements.js';
import { Billing } from './hud/billing.js';
import { Points } from './hud/points.js';
import { Company } from './hud/company.js';
import { Arcade } from './hud/arcade.js';
import { EtudeStrip } from './hud/etude.js';
import { Health } from './hud/health.js';
import { Hints } from './hud/hints.js';
import { Prize } from './hud/prize.js';
import { Tags } from './hud/tags.js';
import { Records } from './records.js';
import { Recital } from './recital.js';
import { reportOf } from './report.js';
import { starsIn } from './star.js';
import { Card } from './menus/card.js';
import { printFoot } from './menus/foot.js';
import { Menu } from './menus/menu.js';
import { Title } from './menus/title.js';
import { Stages } from './menus/stages.js';
import { Album } from './menus/album.js';
import { Road } from './menus/road.js';
import { EtudeDone, Etudes } from './menus/etudes.js';
import { Pause } from './menus/pause.js';
import { Options } from './menus/options.js';
import { HowToPlay } from './menus/how-to-play.js';
import { Results } from './menus/results.js';
import { Journey } from './post/journey.js';
import { ETUDES, PIECES } from './words/etudes.js';
import { inputNames } from './words/input-names.js';
import { TEXT, fillIn } from './words/index.js';

/** After an ending: when the gold word comes, when the card does, and when a press will do. The last note arrives with 'In tune'. */
const AFTER = { won: { word: 3.4, card: 5.4 }, lost: { word: 0.5, card: 1.7 } };
/** An étude's: it is over quickly, and lost it has no card at all, only another go. */
const ETUDE = { won: { word: 0.15, card: 1.5 }, lost: { word: 9e9, card: 9e9 } };
const SOON = 0.6; // seconds after an ending, or after the report is let down, that a press isn't yet taken at its word
const STAMPED = 0.55; // seconds after the report is down
const SMALL = 1.35; // units, the small print: --size-small in scale.css
const LEAST = 13; // px it may shrink to with the window
const LARGEST = 1.4; // times the usual size, however small the window
const HEADING = 'ov-heading';
const CARDS = {
  stages: Stages,
  cards: Album,
  road: Road,
  etudes: Etudes,
  pause: Pause,
  options: Options,
  how: HowToPlay,
};
export class UserInterface {
  /** settings: what the player has chosen, read as it stands. act: what a menu may ask of the game.
      cards: is there to be a postcard on the way? ready: is the next floor up yet? */
  constructor(root, { settings, act, practice = null, cards = false, ready = () => true }) {
    Object.assign(this, { root, settings, act, practice, posted: cards && !practice });
    this.project = null; // the stage's camera, set by the app
    this.sound = null; // the Audio, once the player has touched something
    this.device = 'keys';
    this.screen = '';
    this.under = 'title'; // what the card is hanging over
    this.hear = (name, k) => this.sound?.ui(name, k);
    this.names = () => inputNames(this.device, this.settings.keys);
    root.style.perspective = `${EYE}em`;
    root.style.setProperty('--wear', WEAR);
    root.style.setProperty('--paper', PAPER);

    this.records = new Records({ persistent: !practice });
    this.night = new Fade(createElement('div', 'ov-night', root), 0.5, 0.5);
    this.dusk = new Fade(createElement('div', 'ov-dusk', root), 0.25, 0.2);
    const floor = layFloor(root);
    this.announce = new Announcements(floor);
    this.wave = this.announce.line;
    this.end = new GoldLettering(floor, 'ov-end', -2.2, { rise: 0.3 });
    this.billing = new Billing(floor);
    this.hint = new PlainLettering(floor, 'ov-hint', 5.9);
    this.hint.element.setAttribute('role', 'status');
    this.points = new Points(floor);
    this.arcade = new Arcade(root);
    this.tags = new Tags(root);
    this.health = new Health(root);
    this.health.changed = (n, of) => (this.health.element.ariaLabel = fillIn(TEXT.health, { n, of }));
    this.company = new Company(root);
    this.prize = new Prize(root, this.records, this.hear);
    this.titles = new Title(this, floor);
    this.card = new Card(root);
    for (const [k, v] of [
      ['role', 'dialog'],
      ['aria-modal', 'true'],
      ['aria-labelledby', HEADING],
    ])
      this.card.paper.setAttribute(k, v);
    this.journey = new Journey(root, { ready, names: this.names, hear: this.hear });
    this.hints = new Hints(this.hint, this.records, this.names);
    this.etude = new EtudeStrip(root, floor, this.hint, this.names);
    this.recital = new Recital(this);

    new ResizeObserver(() => this.squeeze()).observe(this.card.paper); // a longer page, or larger lettering
    document.addEventListener('fullscreenchange', () => this.page?.refresh?.());
    // Lettering is measured, so it is measured again once its own faces are in.
    const faces = ['Display', 'Text'].map(f => document.fonts.load(`20px "Overstrung ${f}"`));
    Promise.all(faces).then(() => this.resize());
    this.fresh();
  }
  /** The page calls this whenever it sets the size of the lettering, 1em. */
  resize() {
    const em = parseFloat(getComputedStyle(this.root).fontSize);
    if (em !== this.em) {
      this.em = em;
      this.health.resize(em);
      this.letter();
    }
    this.wave.wide = this.end.wide = this.billing.star.wide = this.titles.name.wide = 0;
    this.fit();
  }
  /** How large the lettering is: as the player chose, or larger if the window is so small that the small print couldn't be read. */
  letter() {
    const chosen = this.settings.text || 1;
    const text = this.em ? Math.max(chosen, Math.min(LARGEST, LEAST / (SMALL * this.em))) : chosen;
    if (text === this.text) return false;
    this.text = text;
    this.root.style.setProperty('--text', text);
    return true;
  }
  /** Tell the open menu where its lines have landed. */
  fit() {
    this.menu?.measure(this.em);
    this.squeeze();
    if (this.menu !== this.titles.menu) this.titles.menu.measure(this.em);
  }
  squeeze() {
    if (this.page) this.card.fit(this.em, this.root.clientWidth / this.em);
  }
  /** Before a new fight. */
  fresh() {
    this.recital.fresh();
    this.etude.fresh();
    this.over = 0;
    this.carded = 0;
    this.ended = '';
    this.report = null;
    for (const one of [this.announce, this.billing, this.prize]) one.fresh();
    this.end.cut(0);
    this.hint.cut(0);
    this.company.clear();
    this.points.clear();
    this.hints.fresh();
    this.health.reset();
  }

  /** The whole company comes back on. Whatever was to be read afterwards is kept for them, and `then` is what follows. */
  bow(then) {
    const { report, over, ended } = this;
    this.records.bow();
    this.titles.show(false);
    this.fresh();
    this.then = () => {
      Object.assign(this, { report, over, ended });
      then();
    };
    this.bowing = 0;
    this.show('bows');
  }
  /** The end of a night: the report, or if it was the last night there is, everybody first. */
  close() {
    const { report, records } = this;
    const last = !report.etude && report.won && !report.encore && report.instrument === INSTRUMENTS.length - 1;
    if (last && this.posted && !records.met) this.act.bows(() => this.show('results'));
    else this.show('results');
  }
  /** A card for the road, when you are going to another instrument. The game waits under it. */
  travel(stop) {
    if (this.posted) this.journey.start(stop);
  }
  /** The book of études, open at a piece. */
  book(id) {
    this.show('etudes');
    const { instrument } = etudeOf(id);
    this.turnTo(new Etudes(this, instrument, id));
  }
  get away() {
    return this.journey.on;
  }

  // ── what the app says ─────────────────────────────────────────────────────
  configure(settings) {
    this.settings = settings;
    this.hints.configure(settings);
    this.page?.refresh?.();
    if (this.letter()) this.fit();
  }
  useDevice(which) {
    this.device = which;
    this.hints.reword();
    if (this.page?.rewords) this.turnTo(new HowToPlay(this));
    else this.sign();
  }
  title(on) {
    if (!on) this.fresh();
    this.recital.fresh();
    this.show(on ? 'title' : 'play');
  }
  show(screen) {
    if (screen === this.screen) return;
    this.page?.cancel?.();
    const was = this.screen;
    this.screen = screen;
    if (screen === 'results') this.carded = this.over;
    if (screen === 'title' || screen === 'play' || screen === 'pause' || screen === 'results' || screen === 'bows')
      this.under = screen;
    this.night.want = this.under === 'title' ? 1 : 0;
    this.dusk.want = screen === 'title' || screen === 'play' || screen === 'bows' ? 0 : 1;
    this.root.classList.toggle('is-carded', !!this.dusk.want);
    this.titles.show(screen === 'title', was);
    this.end.want = this.end.want && screen !== 'results' && screen !== 'title' ? 1 : 0;
    const Page = CARDS[screen];
    if (Page) this.turnTo(new Page(this), was);
    else if (screen === 'results') this.turnTo(new (this.report.etude ? EtudeDone : Results)(this, this.report));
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
    paper.className = `ov-card ov-${this.screen}${this.screen === 'results' && this.report.etude ? ' is-etude' : ''}`;
    paper.replaceChildren();
    const { box, rows, foot } = page.build(paper);
    paper.querySelector('.ov-head').id = HEADING;
    this.notes = createElement('p', 'ov-note', paper);
    this.foot = foot;
    this.footer = foot && createElement('p', 'ov-foot', paper);
    this.sign();
    this.menu = rows.length ? new Menu(box, rows, { hear: this.hear, told: () => this.note() }) : null;
    this.menu?.measure(this.em);
    // Coming back from a card you opened here, you are still on its line.
    if (from)
      this.menu?.focus(
        rows.find(r => r.label.textContent === TEXT.pause[from]),
        true,
      );
    page.opened?.();
    this.card.show(true);
    this.card.nudge(turning ? 3 : 0);
    if (!turning) this.hear('card');
  }
  sign() {
    if (this.footer) printFoot(this.footer, this.foot, this.names(), word => this.input(word));
  }
  /** The small print under the lines: what this one does, or something that has just happened. */
  note(words) {
    const row = this.menu?.row;
    if (this.notes) this.notes.textContent = fillIn(words || row?.said?.() || row?.note || '', this.names());
  }

  input(word) {
    if (this.screen === 'bows') {
      if (this.bowing > SOON) this.then();
      return true;
    }
    if (this.screen === 'play') {
      // Beaten, or done: a press brings the report at once. Only a line on it starts anything.
      if (word !== 'pick' || !(this.over > SOON)) return false;
      this.close();
      return true;
    }
    // Someone hurrying the report along mustn't choose from it before it has landed.
    if (word === 'pick' && this.screen === 'results' && this.over - this.carded < SOON) return true;
    if (word === 'back') this.back();
    else if (word === 'previous' || word === 'next') {
      if (!this.page?.turnPage) return false;
      this.page.turnPage(word === 'next' ? 1 : -1);
    } else if (this.page?.asking) return true;
    else if (this.menu) this.menu.input(word);
    else if (word === 'pick') this.back(); // nothing to choose from: you have read it
    return true;
  }
  back() {
    if (this.page?.cancel?.()) return;
    if (this.screen === 'title') return;
    this.hear('back');
    if (this.screen === 'pause') this.act.resume();
    else if (this.screen === 'results') this.report.etude ? this.act.book() : this.act.quit();
    else this.show(this.under);
  }
  /** An étude hears a word before anybody else does. */
  asked(word) {
    return this.recital.asked(word);
  }
  key(code) {
    if (this.page?.key?.(code)) return true;
    if (this.recital.piece && !this.page?.asking && (code === 'KeyR' || code === 'KeyH')) {
      const taken = Object.values(this.settings.keys).some(codes => codes.includes(code));
      if (!taken) return this.asked(code === 'KeyR' ? 'again' : 'hear');
    }
    if (code !== 'Space' || this.screen === 'play') return false;
    this.input('pick');
    return true;
  }

  // ── every picture ─────────────────────────────────────────────────────────
  update(F, dt, paused = false) {
    if (!paused) this.fight(F, dt);
    this.journey.step(dt);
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
    this.arcade.update(F);
    this.prize.update(F, this.settings.level, dt);
    this.tags.update(F, this.project, dt);
    for (let i = 0; i < F.heard.length; i++) {
      const e = F.heard[i];
      if (e.type === 'etude') this.begin(e, F);
      if (e.points && F.mode === 'play') this.points.write(e.points, e.x, e.z, e.name);
      if (e.type === 'wave' && !F.encore && !F.road && !F.review) this.records.reach(stopAt(e.n));
      if (e.type === 'fitted') this.records.find(e.kind);
      this.announce.hear(e, F);
      if (e.type === 'won' || e.type === 'lost') this.finish(e.type, F);
    }
    this.billing.update(F, dt);
    if (F.bows) this.applaud(F, dt);
    const playing = F.mode === 'play';
    this.etude.update(F, dt);
    if (F.etude) {
      // It says for itself what it has to say.
    } else if (playing) this.hints.update(F, dt, this.announce.clear && this.billing.clear);
    else if (this.hint.want) this.hints.drop();
    this.announce.move(dt);
    this.points.move(dt);
    this.hint.makeRoom(F.player, F.enemies);
    this.hint.step(dt);
    if (this.over) this.after(dt);
    this.end.move(dt);
    this.end.slap();
    this.health.want =
      this.under === 'title' || F.mode === 'title' || this.screen === 'results' || this.over > 1.5 ? 0 : 1;
    this.health.update(F.player, playing, this.project, dt);
  }
  /** The company, then you, then the name of it all. */
  applaud(F, dt) {
    const { bows } = F;
    const watching = this.screen === 'bows';
    this.company.update(F, this.project, dt, watching);
    if (!watching) return this.billing.hide();
    this.bowing += dt;
    this.billing.sign(bows);
    if (bows.over) this.then();
  }
  finish(how, F) {
    this.ended = how;
    this.over = 1e-3;
    this.announce.hush();
    if (F.etude) return this.judged(how === 'won', F.etude);
    this.end.write(TEXT.end[F.encore ? 'encore' : F.road && how === 'won' ? 'road' : how]);
    const won = how === 'won';
    if (won && !F.encore && !F.road && !F.review) this.records.reach(firstStop(F.instrument + 1));
    this.report = reportOf(F, won, this.settings.level, this.records, this.prize);
  }
  /** A piece begins: its name, but only the first time. */
  begin(e, F) {
    this.recital.begin(e, F.etude);
    if (!e.tries && !F.etude.heard) this.announce.piece(PIECES[e.id].name, F);
  }
  /** ...and is over. */
  judged(won, E) {
    this.hint.want = 0;
    if (E.heard) {
      this.end.write(ETUDES.yours);
      return;
    }
    if (!won) {
      this.hear('back');
      this.etude.lost(E, this.recital.mayHear(E.id));
      return;
    }
    const stars = starsIn(E.stars);
    this.end.write(ETUDES.well[stars]);
    this.hear('medal', stars / 3);
    this.report = { ...this.recital.report(E), came: [1, 2].map(star => cameTo(E, star)) };
  }
  after(dt) {
    const { piece, heard } = this.recital;
    const { word, card } = piece ? (heard ? ETUDE.won : ETUDE[this.ended]) : AFTER[this.ended];
    const was = this.over;
    this.over += dt;
    if (was <= word && this.over > word) this.end.want = 1;
    if (was <= card && this.over > card && this.screen === 'play') {
      if (heard) this.act.restart();
      else this.close();
    }
  }
}

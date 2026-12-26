/** The paper tags on the three parts that lie on the road: what each is called, and what it does. They stay where the parts are, whatever the
    camera does, and the one you are walking up to comes forward. */
import { createElement, Fade } from '../dom.js';
import { TEXT } from '../words/index.js';

const BELOW = 1.55; // units toward you from the middle of the part to the top of its tag
const FROM = 4.2; // units off, and it begins to come forward
const at = [0, 0];

export class Tags {
  constructor(root) {
    this.fade = new Fade(createElement('div', 'ov-tags', root), 0.3, 0.18);
    this.key = 0;
    this.all = [0, 1, 2].map(() => {
      const tag = createElement('div', 'ov-tag', this.fade.element);
      return { tag, name: createElement('b', '', tag), does: createElement('span', '', tag) };
    });
  }
  write(parts) {
    this.key = parts[0].id;
    this.all.forEach(({ tag, name, does }, i) => {
      const c = parts[i];
      tag.hidden = !c;
      if (c) [name.textContent, does.textContent] = TEXT.road.parts[c.kind];
    });
  }
  update(F, project, dt) {
    const parts = F.mode === 'play' ? F.road?.parts : null;
    const out = parts?.length && parts.at(-1).age > 0.25;
    this.fade.want = out ? 1 : 0;
    this.fade.step(dt);
    if (!out || !project) return;
    if (this.key !== parts[0].id) this.write(parts);
    let near = parts[0];
    for (const c of parts) if (c.near < near.near) near = c;
    for (let i = 0; i < parts.length; i++) {
      const c = parts[i];
      project(c.x, 0, c.z + BELOW, at);
      const { style, classList } = this.all[i].tag;
      style.left = `${(at[0] * 100).toFixed(2)}%`;
      style.top = `${(at[1] * 100).toFixed(2)}%`;
      classList.toggle('is-near', c === near && c.near < FROM);
    }
  }
}

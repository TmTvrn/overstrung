/** Who is who, while they take their bow: a name at each one's feet, and when everybody has been, the name of the thing itself. */
import { createElement, Fade } from '../dom.js';
import { TEXT } from '../words/index.js';

const MOST = 4; // in a line
const FEET = 2.3; // units in front of where they stand

export class Company {
  constructor(root) {
    this.names = Array.from({ length: MOST }, () => new Fade(createElement('div', 'ov-name', root), 0.14, 0.22));
    this.at = [0, 0];
    this.line = -1;
  }
  clear() {
    this.line = -1;
    for (const name of this.names) name.cut(0);
  }
  /** `project`: the stage's camera. */
  update(F, project, dt, watching) {
    const { bows } = F;
    if (!bows) return;
    const here = F.enemies;
    if (bows.line !== this.line && here.length) {
      this.line = bows.line;
      here.forEach(({ kind }, i) => {
        this.names[i].element.textContent = TEXT.cast[kind];
      });
    }
    if (bows.you && this.line !== bows.line) {
      this.line = bows.line;
      this.names[0].element.textContent = TEXT.tuner;
    }
    this.names.forEach((name, i) => {
      name.want = watching && (i < bows.named || (!i && bows.you)) ? 1 : 0;
      name.step(dt);
      const f = here[i] || (!i && bows.you && F.player);
      if (!name.shown || !f) return;
      project(f.x, 0, f.z + FEET + (f.r || 1) * 0.3, this.at);
      name.element.style.left = `${(this.at[0] * 100).toFixed(2)}%`;
      name.element.style.top = `${(this.at[1] * 100).toFixed(2)}%`;
    });
  }
}

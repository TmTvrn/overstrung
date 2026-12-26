/** Cards with more than one page to them. */
import { INSTRUMENTS } from '../../shared/tour.js';
import { Tabs } from './menu-items.js';

/** The page `way` along from this one, and round again at the end. */
export const along = (at, way, many) => (at + way + many) % many;

/** The instruments' names along the top, open at one of them. `turnTo`: given the number of another. */
export function instrumentTabs(box, open, instrument, turnTo) {
  const names = Object.fromEntries(open.map(({ id, name }) => [id, name]));
  const tabs = new Tabs(box, names, id => turnTo(INSTRUMENTS.findIndex(one => one.id === id)));
  tabs.show(INSTRUMENTS[instrument].id);
  return tabs;
}
/** Turn to a page, heard as far along as it is. If you were among the lines you land on the first of the new ones, not on the names of
    the pages. */
export function turnPage(ui, page, to, many) {
  const among = ui.menu.at > 0;
  ui.turnTo(page);
  if (among && !page.opened) ui.menu.focus(ui.menu.rows[1], true);
  ui.hear('move', many > 1 ? to / (many - 1) : 0);
}

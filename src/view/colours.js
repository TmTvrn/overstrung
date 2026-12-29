/** Colours that more than one thing is, and short words for making one. */
import { Color } from 'three';

export const col = name => new Color(name);
export const cols = (...names) => names.map(col);

/** For whatever brings its own colours. */
export const WHITE = new Color(1, 1, 1);

// The light of a blow landing, warm as the lamp is.
export const AMBER = col('#ff9440'),
  GOLD = col('#ffb060'),
  PALE = col('#ffc080');
/** The glint on something that is worth picking up. */
export const WORTH = new Color(2.6, 1.7, 0.38);

// What things are made of, by the colour of their scraps. Two or three of each, so no pile is one flat colour.
export const WOOD = cols('#6e3f1b', '#d6a45e', '#b97f3e'),
  COPPER = cols('#e08a4c', '#f0a868'),
  BRASS = cols('#e3b45c', '#ffd98a'),
  GLASS = cols('#cfe8dc', '#8fc7a8');

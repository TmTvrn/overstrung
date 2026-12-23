/** What things are made of, by the colour of their scraps. Two or three of each, so no pile is one flat colour. */
import * as THREE from 'three';

const of = (...names) => names.map(c => new THREE.Color(c));
export const WOOD = of('#6e3f1b', '#d6a45e', '#b97f3e'),
  COPPER = of('#e08a4c', '#f0a868'),
  BRASS = of('#e3b45c', '#ffd98a'),
  GLASS = of('#cfe8dc', '#8fc7a8');

import { ancient } from '../ancient';
import * as P from '../ancient/props';
import { extendSkin } from '../SkinRegistry';

/**
 * A worked example of replacing pictures. It changes the map, one tower, one creep and one hero, and nothing else:
 * whatever is not listed here keeps its look from the house skin.
 */
const snow = ['56759a', '8ea9bd', 'c0dfc8', 'f6ecd2'];
export const winter = extendSkin(ancient, {
  id: 'winter', name: 'First Snow',
  units: {
    'tower.mountain': { stack: P.ruin(40, false), scale: 1.9, crumbles: true, light: { color: [0.5, 0.7, 1.1], radius: 6, height: 3 } },
    'creep.mountain.melee': { stack: 'beasts/yeti', scale: 0.62 },
    'hero.stonefather': { stack: 'heroes/stonefather', tint: [142, 169, 189], wash: 0.45 },
  },
  map: {
    ground: { ...ancient.map.ground, mountain: ['56759a', '8ea9bd', '8ea9bd', 'c0dfc8', 'c0dfc8', '8ea9bd', 'f6ecd2', 'f6ecd2'], road: ['3d2f30', '55504e', '55504e', '807a70', '807a70', 'aca491', 'aca491', 'f6ecd2'] },
    woods: { ...ancient.map.woods, mountain: [P.autumnTree(1, snow), P.autumnTree(3, snow), P.pine(1), P.pine(2), P.deadTree(1), P.boulder(1, undefined, 'f6ecd2')] },
    litter: { ...ancient.map.litter, mountain: [P.pebbles(1, ['8ea9bd', 'f6ecd2']), P.tuft(2, ['4a2f1c', '94623a'], 5)] },
    ambient: { day: [0.86, 0.9, 1], night: [0.4, 0.48, 0.8] },
  },
});

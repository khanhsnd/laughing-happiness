import type { StackSource, UnitSkin } from '../types';
import * as P from './props';

const FIRE = [1, 0.5, 0.2] as const, SEA = [0.25, 0.9, 0.75] as const;
const hero = (id: string, scale = 1, more: Partial<UnitSkin> = {}): UnitSkin => ({ stack: `heroes/${id}`, scale, ...more });

export const units: Record<string, UnitSkin> = {
  default: { stack: P.boulder(1) },
  'hero.stonefather': hero('stonefather'), 'hero.gravetusk': hero('gravetusk'), 'hero.emberwing': hero('emberwing', 1, { light: { color: [0.7, 0.32, 0.1], radius: 3.4, height: 1.4 } }),
  'hero.thornshot': hero('thornshot'), 'hero.rootcaller': hero('rootcaller'), 'hero.drowned-king': hero('drowned-king'), 'hero.eelfang': hero('eelfang'),
  'hero.stormhex': hero('stormhex'), 'hero.palemoon': hero('palemoon'), 'hero.shellmaiden': hero('shellmaiden'),
  'hero.dawnblade': hero('dawnblade', 1, { light: { color: [0.6, 0.45, 0.18], radius: 3, height: 1.6 } }), 'hero.galewing': hero('galewing'), 'hero.warhowl': hero('warhowl'), 'hero.cinderforge': hero('cinderforge', 1, { light: { color: [0.6, 0.28, 0.1], radius: 3, height: 1.4 } }), 'hero.sunbell': hero('sunbell', 1, { light: { color: [0.55, 0.42, 0.18], radius: 3, height: 1.8 } }),
  'hero.razorfin': hero('razorfin'), 'hero.inkweaver': hero('inkweaver'), 'hero.frostmaw': hero('frostmaw'), 'hero.bonehook': hero('bonehook', 1, { light: { color: [0.15, 0.5, 0.4], radius: 2.8, height: 1.2 } }), 'hero.tidesinger': hero('tidesinger'),

  'creep.mountain.melee': { stack: 'creeps/mountain-melee', tint: [232, 120, 48], wash: 0.34 }, 'creep.mountain.ranged': { stack: 'creeps/mountain-ranged', tint: [232, 120, 48], wash: 0.34 }, 'creep.mountain.siege': { stack: P.siege(false), barHeight: 2.4 },
  'creep.deep.melee': { stack: 'creeps/deep-melee', tint: [60, 190, 168], wash: 0.34 }, 'creep.deep.ranged': { stack: 'creeps/deep-ranged', tint: [60, 190, 168], wash: 0.34 }, 'creep.deep.siege': { stack: P.siege(true), barHeight: 2.4 },

  neutral: { stack: 'beasts/imp' }, 'neutral.imp': { stack: 'beasts/imp' }, 'neutral.fox': { stack: 'beasts/fox' }, 'neutral.wolf': { stack: 'beasts/wolf' },
  'neutral.alpha': { stack: 'beasts/wolf', scale: 1.25, tint: [122, 52, 40], wash: 0.35 }, 'neutral.shaman': { stack: 'beasts/shaman' }, 'neutral.warrior': { stack: 'beasts/warrior' },
  'neutral.brute': { stack: 'beasts/brute' }, 'neutral.stag': { stack: 'beasts/stag' }, 'neutral.yeti': { stack: 'beasts/yeti' }, 'neutral.mushroom': { stack: 'beasts/mushroom' },
  boss: { stack: 'beasts/turtle', scale: 1.25, light: { color: [0.2, 0.75, 0.6], radius: 7, height: 2 } },

  'tower.mountain': { stack: P.mountainTower, crumbles: true, light: { color: FIRE, radius: 6.5, height: 3.4 } }, 'tower.deep': { stack: P.deepTower, crumbles: true, light: { color: SEA, radius: 6.5, height: 3.4 } },
  'barracks.mountain.melee': { stack: P.mountainBarracks(false), crumbles: true, light: { color: FIRE, radius: 4.5, height: 1 } }, 'barracks.mountain.ranged': { stack: P.mountainBarracks(true), crumbles: true, light: { color: FIRE, radius: 4.5, height: 1 } },
  'barracks.deep.melee': { stack: P.deepBarracks(false), crumbles: true, light: { color: SEA, radius: 4.5, height: 1 } }, 'barracks.deep.ranged': { stack: P.deepBarracks(true), crumbles: true, light: { color: SEA, radius: 4.5, height: 1 } },
  'ancient.mountain': { stack: P.mountainAncient, scale: 1.1, crumbles: true, light: { color: [1.2, 0.6, 0.2], radius: 13, height: 5 } }, 'ancient.deep': { stack: P.deepAncient, scale: 1.1, crumbles: true, light: { color: [0.3, 1.05, 0.9], radius: 13, height: 4 } },
  'fountain.mountain': { stack: P.fountain(false), light: { color: FIRE, radius: 8, height: 2 } }, 'fountain.deep': { stack: P.fountain(true), light: { color: SEA, radius: 8, height: 2 } },
  'ward.mountain.seer': { stack: P.ward(true, false) }, 'ward.mountain.watcher': { stack: P.ward(false, false) }, 'ward.deep.seer': { stack: P.ward(true, true) }, 'ward.deep.watcher': { stack: P.ward(false, true) },
  'courier.mountain': { stack: 'misc/wyvern', scale: 1.15, hover: 1.1, bob: 0.12, tint: [236, 160, 60], wash: 0.45 }, 'courier.deep': { stack: 'misc/wyvern', scale: 1.15, hover: 1.1, bob: 0.12, tint: [80, 200, 175], wash: 0.5 },
};
const spin = (stack: StackSource, light: readonly [number, number, number]): UnitSkin => ({ stack, spin: 1.5, hover: 0.35, bob: 0.14, light: { color: light, radius: 3.4, height: 1 } });
export const runes: Record<string, UnitSkin> = {
  default: spin(P.rune('8fd0ff', 1), [0.4, 0.7, 1]), bounty: spin(P.bounty, [0.9, 0.6, 0.2]), haste: spin(P.rune('ff5a3c', 1), [1, 0.3, 0.2]), fury: spin(P.rune('8fd0ff', 2), [0.4, 0.7, 1]),
  renewal: spin(P.rune('c8ff7a', 3), [0.6, 1, 0.4]), shroud: spin(P.rune('d59bff', 4), [0.7, 0.5, 1]), arcane: spin(P.rune('ffe08a', 5), [1, 0.8, 0.4]),
};

import type { EffectSkin, ProjectileSkin, StackSource, StatusSkin, UnitSkin, ZoneSkin } from '../types';
import { BLUE, crown, every, floor, iceSpikes, lavaSpikes, polar, RED, reefSpikes, ring, rockSpikes, SEA, VIOLET } from './brushes';
import * as P from './props';
import * as R from './relics';

/** The jungle and the river: every beast, both guardians, the drake, and what they do to you. */
const FIRE = [1.2, 0.5, 0.18] as const;
export const wildStacks: StackSource[] = [R.meteor];
export const wildUnits: Record<string, UnitSkin> = {
  'neutral.slime': { stack: 'beasts/slime' }, 'neutral.hornet': { stack: 'beasts/hornet', hover: 0.7, bob: 0.1 }, 'neutral.raptor': { stack: 'beasts/raptor' }, 'neutral.crab': { stack: 'beasts/crab' },
  'neutral.wisp': { stack: 'beasts/wisp', hover: 0.35, bob: 0.12, light: { color: [0.25, 0.7, 0.6], radius: 2.6, height: 1 } }, 'neutral.fiend': { stack: 'beasts/fiend', light: { color: [0.8, 0.3, 0.1], radius: 3, height: 1 } },
  'neutral.emberjaw': { stack: 'beasts/emberjaw', scale: 1.1, light: { color: FIRE, radius: 6, height: 2 } }, 'neutral.gloomhorn': { stack: 'beasts/gloomhorn', scale: 1.1, light: { color: [0.25, 0.9, 0.75], radius: 6, height: 2 } },
  'boss.turtle': { stack: 'beasts/turtle', scale: 1.25, light: { color: [0.2, 0.75, 0.6], radius: 7, height: 2 } }, 'boss.drake': { stack: 'beasts/drake', scale: 1.2, hover: 0.5, bob: 0.18, light: { color: [1.2, 0.5, 0.15], radius: 8, height: 2 } },
};
const fireball = P.orb(['ff9a3c', 'ffe08a', 'ff5a3c'], 6);
export const wildShots: Record<string, ProjectileSkin> = {
  'neutral.hornet': { stack: P.orb(['c8ff7a', 'e6bf55'], 2), trail: ['c8ff7a'], trailRate: 24 }, 'neutral.wisp': { stack: P.orb(['5ff0d0', 'ffffff'], 3), trail: ['5ff0d0'], trailRate: 40, light: { color: SEA, radius: 2 } },
  'boss.drake': { stack: fireball, scale: 1.4, trail: ['ff9a3c', 'ff5a3c', 'ffe08a'], trailRate: 130, light: { color: FIRE, radius: 4 } },
};
export const wildEffects: Record<string, EffectSkin> = {
  beastSmash: (k, e) => { const r = e.radius ?? 230; crown(k, e.pos, rockSpikes, 7, r * 0.6, 0.7, 1); k.decal({ pos: e.pos, radius: r, kind: 'cracks', a: '2b1d14', b: '1a1519', life: 2.4 }); ring(k, e.pos, r * 1.1, 'b98a54', 'eedcb0', 0.35); k.burst({ pos: e.pos, n: 40, colors: ['94623a', '807a70', 'b98a54'], speed: 5, up: 5, life: 0.7, size: 2.8 }); k.shake(5, e.pos); },
  frostPuff: (k, e) => { const r = e.radius ?? 380; k.decal({ pos: e.pos, radius: r, kind: 'frost', a: '8fd0ff', b: 'ffffff', life: 1.2 }); ring(k, e.pos, r, 'c0dfc8', 'ffffff', 0.45); crown(k, e.pos, iceSpikes, 7, r * 0.7, 0.5, 0.8); k.burst({ pos: e.pos, n: 60, colors: ['ffffff', 'c0dfc8', '8fd0ff'], speed: 7, up: 2, life: 0.7, size: 2.6 }); k.light(e.pos, BLUE, 5, 0.4); },
  bogBurst: (k, e) => { k.decal({ pos: e.pos, radius: (e.radius ?? 180) * 1.1, kind: 'ink', a: '4c5530', b: 'c8ff7a', life: 1.4 }); k.burst({ pos: e.pos, n: 34, colors: ['c8ff7a', '717a44', '4c5530'], speed: 4, up: 5, life: 0.7, size: 3 }); },
  shellUp: (k, e) => { ring(k, e.pos, 110, 'cf4a2a', 'eedcb0', 0.35); k.burst({ pos: e.pos, n: 14, colors: ['eedcb0', 'cf4a2a'], speed: 2, up: 3, life: 0.5, size: 2 }); },
  gloomTide: (k, e) => { const r = e.radius ?? 520; k.decal({ pos: e.pos, radius: r, kind: 'swirl', a: '2e6660', b: '5ff0d0', life: 0.8, spin: -5 }); k.decal({ pos: e.pos, radius: r, kind: 'wave', a: '4f8f80', b: 'c0dfc8', life: 0.7 }); crown(k, e.pos, reefSpikes, 9, r * 0.5, 0.8, 1.1); k.burst({ pos: e.pos, n: 80, colors: ['5ff0d0', '4f8f80', 'c0dfc8'], inward: true, spread: r, speed: 7, up: 4, life: 0.7, size: 2.8 }); k.light(e.pos, SEA, 8, 0.6); k.shake(6, e.pos); },
  guardianGift: (k, e) => { const u = e.target ?? e.unit; k.beam({ pos: u ? () => u.pos : e.pos, radius: 80, a: 'd59bff', b: 'ffffff', life: 1, height: 12 }); k.decal({ pos: u ? () => u.pos : e.pos, radius: 190, kind: 'sun', a: 'd59bff', b: 'ffffff', life: 1.3, spin: 1.6 }); k.light(u ? () => u.pos : e.pos, VIOLET, 7, 1); },
  'drake.inhale': (k, e) => { const u = e.unit; k.burst({ pos: u?.pos ?? e.pos, n: 50, colors: ['ff9a3c', 'ffe08a', 'ff5a3c'], inward: true, spread: 260, speed: 5, up: 1, gravity: -2, life: 0.6, size: 2.6, y: 1.4 }); },
  'drake.burst': (k, e) => { const r = e.radius ?? 150; k.beam({ pos: e.pos, radius: r * 0.55, a: 'ff5a3c', b: 'ffe08a', life: 0.4, height: 5, fall: false }); k.decal({ pos: { ...e.pos }, radius: r * 1.2, kind: 'scorch', a: '1a1519', b: 'ff5a3c', life: 3 }); crown(k, e.pos, lavaSpikes, 3, r * 0.5, 0.45, 0.8); k.burst({ pos: e.pos, n: 34, colors: ['ff9a3c', 'ffe08a', 'ff5a3c'], speed: 4, up: 7, life: 0.7, size: 2.8 }); k.light({ ...e.pos }, FIRE, 5, 0.4); k.shake(3, e.pos); },
  'drake.gust': (k, e) => { const r = e.radius ?? 450; for (let i = 0; i < 4; i++) k.decal({ pos: e.pos, radius: r * (0.7 + i * 0.1), kind: 'slash', a: '807a70', b: 'f6ecd2', life: 0.45, rot: i * 1.57 }); ring(k, e.pos, r * 1.1, 'd8b47c', 'ffffff', 0.45); k.burst({ pos: e.pos, n: 80, colors: ['d8b47c', '807a70', 'ff9a3c'], speed: 11, up: 1.5, life: 0.7, size: 2.8 }); k.shake(6, e.pos); },
  'drake.meteor': (k, e) => { const r = e.radius ?? 210; k.decal({ pos: { ...e.pos }, radius: r * 1.4, kind: 'rays', a: 'ff5a3c', b: 'ffe08a', life: 0.5 }); k.decal({ pos: { ...e.pos }, radius: r * 1.1, kind: 'cracks', a: 'ff5a3c', b: 'ffe08a', life: 2.4 }); ring(k, e.pos, r * 1.2, 'ff9a3c', 'ffe08a', 0.4); crown(k, e.pos, lavaSpikes, 6, r * 0.6, 0.7, 1.2); k.burst({ pos: e.pos, n: 80, colors: ['ff9a3c', 'ffe08a', '2b1d14', 'ff5a3c'], speed: 7, up: 8, life: 0.9, size: 3 }); k.light({ ...e.pos }, FIRE, 9, 0.6); k.shake(7, e.pos); },
  drakeGift: (k, e) => { const u = e.unit; k.beam({ pos: u ? () => u.pos : e.pos, radius: 80, a: 'ff9a3c', b: 'ffe08a', life: 1, height: 13 }); k.decal({ pos: u ? () => u.pos : e.pos, radius: 200, kind: 'sun', a: 'ff9a3c', b: 'ffe08a', life: 1.5, spin: 1.2 }); k.light(u ? () => u.pos : e.pos, RED, 7, 1); },
};
export const wildZones: Record<string, ZoneSkin> = {
  beastWarn: (k, z) => { k.decal({ pos: z.pos, radius: z.spec.radius, kind: 'warn', a: '94623a', b: 'ff9a3c', life: Math.max(0.3, z.delay) }); },
  drakeFire: (k, z) => { k.decal({ pos: z.pos, radius: z.spec.radius, kind: 'warn', a: 'cf4a2a', b: 'ffe08a', life: Math.max(0.2, z.delay) }); floor(k, z, 'cracks', 'ff5a3c', 'ffe08a'); k.light(z.pos, FIRE, 3.4, z.life); return every(0.06, () => { if (z.age > z.delay) k.burst({ pos: polar(z.pos, Math.random() * 6.3, Math.random() * z.spec.radius), n: 3, colors: ['ff9a3c', 'ff5a3c', 'ffe08a'], up: 4, speed: 0.4, gravity: 0, life: 0.6, size: 2.6 }); }); },
  drakeMeteor: (k, z) => { k.decal({ pos: z.pos, radius: z.spec.radius, kind: 'warn', a: 'a32c1e', b: 'ff9a3c', life: z.delay }); k.stack({ source: R.meteor, pos: z.pos, life: z.delay, scale: 1.3, y: (a) => 15 * (1 - a / z.delay), rot: (a) => a * 3 }); },
  sporeCloud: (k, z) => { floor(k, z, 'pool', '4b3455', '775a7c'); return every(0.05, () => k.burst({ pos: polar(z.pos, Math.random() * 6.3, Math.sqrt(Math.random()) * z.spec.radius), n: 2, colors: ['d59bff', '775a7c', 'c8ff7a'], up: 1.6, speed: 0.6, gravity: -0.3, life: 1.1, size: 3 })); },
  bogPool: (k, z) => { floor(k, z, 'ink', '4c5530', '9ba066'); return every(0.12, () => k.burst({ pos: polar(z.pos, Math.random() * 6.3, Math.random() * z.spec.radius), n: 2, colors: ['c8ff7a', '9ba066'], up: 2, speed: 0.3, gravity: 1, life: 0.7, size: 2 })); },
};
export const wildStatuses: Record<string, StatusSkin> = {
  poisoned: { tint: [113, 122, 68], wash: 0.3, sparks: ['c8ff7a'], rate: 9 }, burning: { tint: [207, 74, 42], wash: 0.25, sparks: ['ff9a3c', 'ff5a3c'], rate: 18, light: [0.6, 0.25, 0.08] },
  'guardian.ember': { sparks: ['ff9a3c', 'ffe08a', 'ff5a3c'], rate: 26, light: [0.8, 0.35, 0.12] }, 'guardian.tide': { sparks: ['5ff0d0', 'c0dfc8', 'd59bff'], rate: 26, light: [0.2, 0.7, 0.6] },
};

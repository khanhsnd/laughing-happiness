import type { ProjectileSkin } from '../types';
import * as P from './props';

const FIRE = [1, 0.5, 0.18] as const, SEA = [0.2, 0.9, 0.75] as const, BOLT = [0.5, 0.75, 1] as const;
const ember = P.orb(['ff9a3c', 'ffe08a', 'ff5a3c'], 4), spark = P.orb(['8fd0ff', 'ffffff', 'd59bff'], 3), seed = P.orb(['c8ff7a', '717a44'], 3), big = P.orb(['ff9a3c', 'ffe08a', 'ff5a3c'], 6), bigSea = P.orb(['5ff0d0', 'c0dfc8', 'ffffff'], 6);

export const projectiles: Record<string, ProjectileSkin> = {
  default: { stack: spark, trail: ['8fd0ff'], trailRate: 30 },
  'hero.emberwing.attack': { stack: ember, trail: ['ff9a3c', 'ff5a3c'], trailRate: 70, light: { color: FIRE, radius: 2.6 } },
  'hero.thornshot.attack': { stack: P.arrow, trail: ['717a44'], trailRate: 12 },
  'hero.rootcaller.attack': { stack: seed, trail: ['c8ff7a', '4c5530'], trailRate: 40 },
  'hero.stormhex.attack': { trail: ['8fd0ff', 'd59bff'], trailRate: 30, light: { color: BOLT, radius: 2.4 }, stack: spark, update: (k, p) => { if (Math.random() < 0.4) k.bolt({ from: p.pos, to: { x: p.pos.x + (Math.random() - 0.5) * 90, y: p.pos.y + (Math.random() - 0.5) * 90 }, forks: 0, life: 0.06 }); } },
  'hero.palemoon.attack': { stack: P.crescent, spin: 16, trail: ['8fd0ff'], trailRate: 26, light: { color: [0.4, 0.55, 0.9], radius: 2.2 } },
  'hero.shellmaiden.attack': { stack: P.orb(['ffffff', 'eedcb0'], 3), trail: ['86bda6'], trailRate: 26 },
  'creep.mountain.ranged.attack': { stack: P.orb(['ff9a3c', 'ff5a3c'], 2), trail: ['ff5a3c'], trailRate: 16 }, 'creep.deep.ranged.attack': { stack: P.orb(['5ff0d0', '86bda6'], 2), trail: ['5ff0d0'], trailRate: 16 },
  'creep.mountain.siege.attack': { stack: big, trail: ['ff9a3c', '55504e'], trailRate: 50 }, 'creep.deep.siege.attack': { stack: bigSea, trail: ['5ff0d0'], trailRate: 50 },
  'tower.mountain.attack': { stack: big, trail: ['ff9a3c', 'ffe08a', 'ff5a3c'], trailRate: 100, light: { color: FIRE, radius: 3.6 } }, 'tower.deep.attack': { stack: bigSea, trail: ['5ff0d0', 'c0dfc8'], trailRate: 100, light: { color: SEA, radius: 3.6 } },
  'fountain.mountain.attack': { stack: big, trail: ['ffe08a'], trailRate: 90 }, 'fountain.deep.attack': { stack: bigSea, trail: ['5ff0d0'], trailRate: 90 },
  neutral: { stack: P.orb(['d59bff', '775a7c'], 3), trail: ['775a7c'], trailRate: 24 },
  boss: { stack: bigSea, scale: 1.5, trail: ['5ff0d0', '4f8f80'], trailRate: 90 },

  fireWave: { stack: P.fireWave, scale: 1.25, height: 0, trail: ['ff9a3c', 'ff5a3c', 'ffe08a', '3d2f30'], trailRate: 190, light: { color: [1.3, 0.6, 0.2], radius: 5.5 }, update: (k, p) => { if (Math.random() < 0.25) k.decal({ pos: { ...p.pos }, radius: 120, kind: 'scorch', a: '1a1519', b: 'ff5a3c', life: 2.2 }); } },
  phoenix: { stack: P.phoenix, scale: 1.5, height: 0.9, trail: ['ff9a3c', 'ffe08a', 'ff5a3c'], trailRate: 420, light: { color: [1.8, 0.9, 0.3], radius: 9 }, update: (k, p, _d, age) => { if (Math.random() < 0.4) k.decal({ pos: { ...p.pos }, radius: 210, kind: 'scorch', a: 'ff5a3c', b: 'ffe08a', life: 1.4 }); if (Math.floor(age * 10) % 3 === 0) k.shake(3, p.pos); } },
  greatArrow: { stack: P.greatArrow, scale: 1.3, height: 0.6, trail: ['c8ff7a', '9ba066', 'e6bf55'], trailRate: 260, light: { color: [0.6, 0.9, 0.3], radius: 4 }, update: (k, p) => { if (Math.random() < 0.3) k.decal({ pos: { ...p.pos }, radius: 50, kind: 'ring', a: 'c8ff7a', life: 0.35 }); } },
  trident: { stack: P.tridentStack, scale: 1.15, height: 0.7, trail: ['5ff0d0', 'c0dfc8', '4f8f80'], trailRate: 160, light: { color: SEA, radius: 4 } },
  tidalWave: { stack: P.waveWall, scale: 1.7, height: 0, trail: ['c0dfc8', '86bda6', 'f6ecd2', '4f8f80'], trailRate: 300, light: { color: [0.2, 0.7, 0.6], radius: 5 }, update: (k, p) => { if (Math.random() < 0.3) k.decal({ pos: { ...p.pos }, radius: 200, kind: 'pool', a: '2e6660', b: '4f8f80', life: 1.8 }); } },
  leviathan: { stack: P.dragonHead, scale: 1.9, height: 0.6, trail: ['5ff0d0', 'c0dfc8', '86bda6'], trailRate: 420, light: { color: [0.4, 1.4, 1.15], radius: 9 },
    update: (k, p, dt, age) => { // the body follows as a string of coils, each surfacing a little later than the last
      if (Math.floor(age / 0.055) !== Math.floor((age - dt) / 0.055)) k.stack({ source: P.dragonCoil, pos: { ...p.pos }, life: 0.85, grow: 0.12, fall: 0.32, scale: (a) => 2.1 - a * 0.7, y: (a) => Math.sin(Math.min(1, a / 0.8) * Math.PI) * 1.5 - 0.4, rot: Math.atan2(p.spec.dir?.y ?? 0, p.spec.dir?.x ?? 1) });
      if (Math.random() < 0.35) k.decal({ pos: { ...p.pos }, radius: 280, kind: 'wave', a: '5ff0d0', b: 'c0dfc8', life: 0.7 }); k.shake(2.5, p.pos);
    } },
  crescent: { stack: P.crescent, scale: 2, spin: 20, height: 0.7, trail: ['8fd0ff', 'ffffff'], trailRate: 90, light: { color: [0.5, 0.65, 1.1], radius: 3.5 } },
  pearl: { stack: P.pearl, scale: 1.1, height: 0.6, trail: ['c0dfc8', '5ff0d0', 'ffffff'], trailRate: 90, light: { color: [0.5, 0.9, 0.8], radius: 3 } },
};

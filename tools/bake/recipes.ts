import * as T from 'three';

/** How one model becomes a sheet of pixel slices. Add an entry, run `npm run bake -- <id>`. */
export interface Recipe {
  id: string; model: string;
  /** Slice width and height in pixels, and pixels per model unit. */
  size: number; layers: number; scale: number;
  /** Animation name -> [file:]clip, frames, and the part of the clip to use. */
  clips: Record<string, { clip: string; n: number; from?: number; to?: number }>;
  /** Replaces the hue of cloth (0..1), and scales saturation and value. */
  hue?: number; sat?: number; val?: number; tint?: string;
  /** Things put on bones: a model path or a builder. */
  gear?: Record<string, string | (() => T.Object3D)>;
  /** Parts of the model left out, and parts painted in one colour (light and shade kept). */
  hide?: string[]; dye?: Record<string, string>;
  eyes?: string; yaw?: number; float?: number;
}

const mat = (c: string) => new T.MeshBasicMaterial({ color: '#' + c });
const at = (g: T.BufferGeometry, c: string, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new T.Mesh(g, mat(c)); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); return m; };
const group = (...o: T.Object3D[]) => { const g = new T.Group(); g.add(...o); return g; };
const tube = (pts: number[][], r0: number, r1: number, c: string) => {
  const curve = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), g = new T.TubeGeometry(curve, 20, 1, 7), p = g.attributes.position, center = new T.Vector3();
  for (let i = 0; i <= 20; i++) { const t = i / 20, r = r0 + (r1 - r0) * t; curve.getPointAt(t, center); for (let j = 0; j <= 7; j++) { const k = i * 8 + j, v = new T.Vector3().fromBufferAttribute(p, k).sub(center).multiplyScalar(r).add(center); p.setXYZ(k, v.x, v.y, v.z); } }
  return new T.Mesh(g, mat(c));
};

const maul = () => group(
  at(new T.CylinderGeometry(0.06, 0.07, 2.3, 8), '4a2f1c', 0, 0.45), at(new T.BoxGeometry(1.15, 0.62, 0.62, 4, 4, 4), '55504e', 0, 1.55), at(new T.BoxGeometry(1.0, 0.2, 0.66), '807a70', 0, 1.75),
  ...[-1, 1].flatMap((s) => [at(new T.BoxGeometry(0.16, 0.76, 0.76), 'c0922f', s * 0.33, 1.55), at(new T.CylinderGeometry(0.26, 0.32, 0.16, 8), 'e6bf55', s * 0.62, 1.55, 0, 0, 0, 1.571), at(new T.OctahedronGeometry(0.17), 'ff9a3c', s * 0.7, 1.55)]));
const trident = () => group(at(new T.CylinderGeometry(0.045, 0.045, 2.2, 8), '8a6a22', 0, 0.35), at(new T.ConeGeometry(0.08, 0.6, 5), '5ff0d0', 0, 1.74), at(new T.ConeGeometry(0.07, 0.48, 5), '86bda6', 0.24, 1.62), at(new T.ConeGeometry(0.07, 0.48, 5), '86bda6', -0.24, 1.62), at(new T.TorusGeometry(0.24, 0.05, 6, 16, 3.14), 'c0922f', 0, 1.42, 0, 0, 0, 3.14));
const crown = () => { const g = group(at(new T.CylinderGeometry(0.42, 0.4, 0.14, 12, 1, true), 'c0922f', 0, 0.96)); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; g.add(at(new T.ConeGeometry(0.07, i % 3 ? 0.3 : 0.5, 5), i % 3 ? 'e6bf55' : '5ff0d0', Math.sin(a) * 0.4, 1.12, Math.cos(a) * 0.4)); } return g; };
const hat = () => group(at(new T.ConeGeometry(0.82, 0.48, 24, 6), 'b98a54', 0, 1.04), at(new T.ConeGeometry(0.5, 0.3, 24, 3), 'd8b47c', 0, 1.17), at(new T.TorusGeometry(0.78, 0.04, 5, 30), '6e4526', 0, 0.82, 0, 1.571));
const wings = () => { const g = new T.Group(); for (const s of [-1, 1]) for (let i = 0; i < 8; i++) g.add(tube([[0, 0.15, -0.3], [s * (0.35 + i * 0.03), 0.5 - i * 0.07, -0.45], [s * (0.78 - i * 0.02), 0.85 - i * 0.19, -0.55], [s * (1.25 - i * 0.09), 1.05 - i * 0.27, -0.75]], 0.1, 0.045, i % 3 === 0 ? 'ffe08a' : i % 2 ? 'ff9a3c' : 'cf4a2a')); return g; };
const moon = () => { const m = at(new T.TorusGeometry(0.76, 0.075, 8, 40, 4.4), '8fd0ff', 0, 0.45, -0.42, 0, 0, -0.63); return group(m, at(new T.OctahedronGeometry(0.1), 'ffffff', 0, 1.25, -0.42)); };
const shell = () => { const g = new T.Group(); for (let i = 0; i < 30; i++) { const t = i * 0.42, q = 1 - i * 0.028; g.add(at(new T.SphereGeometry(0.36 * q, 10, 8), ['a98aa5', 'eedcb0', '775a7c'][i % 3], Math.cos(t) * 0.2 * q, i * 0.022, -0.42 + Math.sin(t) * 0.2 * q)); } return g; };
const hillShell = () => {
  const g = new T.Group(), rings = [[1.35, '4a2f1c'], [1.3, '6e4526'], [1.2, '94623a'], [1.08, '55504e'], [0.92, '6e4526'], [0.74, '807a70'], [0.54, '55504e'], [0.34, '4c5530'], [0.16, '717a44']] as const;
  rings.forEach(([r, c], i) => g.add(at(new T.CylinderGeometry(r * 0.96, r, 0.17, 10), c, 0, 1.0 + i * 0.165, -0.3)));
  for (let i = 0; i < 7; i++) { const a = i * 0.9; g.add(at(new T.OctahedronGeometry(0.16), '5ff0d0', Math.sin(a) * 1.05, 1.45 + (i % 3) * 0.2, -0.3 + Math.cos(a) * 1.05)); }
  return g;
};

// Seen from above a hero is mostly head, shoulders and back, so that is where each one gets a shape and a colour of their own.
const boulders = () => group(...([[-0.85, 0.75, 0, 0.44, '807a70'], [0.85, 0.75, 0, 0.44, '807a70'], [-0.6, 1.1, -0.15, 0.34, '55504e'], [0.6, 1.1, -0.15, 0.34, '55504e'], [-1.05, 1.05, -0.1, 0.24, '717a44'], [1.05, 1.05, -0.1, 0.24, '717a44'], [0, 0.7, -0.6, 0.55, '55504e'], [0, 1.2, -0.65, 0.36, '807a70'], [0, 1.45, -0.6, 0.2, '9ba066']] as const).map(([x, y, z, q, c]) => at(new T.IcosahedronGeometry(q, 0), c, x, y, z, x, y)), ...[-0.72, 0.72].map((x) => at(new T.OctahedronGeometry(0.2), 'ff9a3c', x, 1.25, 0.14)));
const bigTusks = () => { const g = new T.Group(); for (const s of [-1, 1]) for (let i = 0; i < 2; i++) g.add(tube([[s * 0.3, 0.3 - i * 0.14, 0.3], [s * (0.95 + i * 0.1), 0.15 - i * 0.2, 0.75], [s * (1.15 + i * 0.12), 0.75 - i * 0.25, 1.35 - i * 0.2]], 0.2, 0.06, i ? 'd8b47c' : 'f6ecd2')); for (let i = 0; i < 7; i++) g.add(at(new T.ConeGeometry(0.2, 0.75 - Math.abs(i - 2) * 0.07, 5), i % 2 ? 'cf4a2a' : 'a32c1e', 0, 1.0 - i * 0.1, 0.35 - i * 0.2, -0.5 - i * 0.12)); return g; };
const flameHair = () => { const g = new T.Group(), c = ['cf4a2a', 'ff9a3c', 'ec7d3e', 'ffe08a']; for (let i = 0; i < 16; i++) { const a = i * 2.4, q = 0.12 + (i / 16) * 0.38; g.add(tube([[Math.sin(a) * q, 0.72, Math.cos(a) * q - 0.05], [Math.sin(a) * q * 1.25, 1.02, Math.cos(a) * q - 0.2], [Math.sin(a) * q * 0.8, 1.35 + (i % 3) * 0.14, Math.cos(a) * q * 0.7 - 0.5]], 0.17, 0.03, c[i % 4])); } g.add(at(new T.SphereGeometry(0.5, 12, 8, 0, 6.3, 0, 1.5), 'cf4a2a', 0, 0.55, -0.06)); return g; };
const bigWings = () => { const g = wings(); g.scale.set(1.3, 1.3, 1.15); return g; };
const stormCrown = () => { const g = new T.Group(); for (let i = 0; i < 5; i++) { const a = i * 1.2566 + 0.3, x = Math.sin(a), z = Math.cos(a); g.add(tube([[x * 0.78, 1.2, z * 0.78], [x * 1.0, 0.95, z * 1.0], [x * 0.86, 0.8, z * 0.86], [x * 1.1, 0.45, z * 1.1]], 0.075, 0.05, i % 2 ? 'ffffff' : 'ffe08a')); } return g; };
const antlers = () => { const g = new T.Group(); for (const s of [-1, 1]) { g.add(tube([[s * 0.2, 0.75, 0], [s * 0.6, 1.1, -0.1], [s * 0.95, 1.2, -0.05], [s * 1.1, 1.65, -0.1]], 0.12, 0.05, 'eedcb0'), tube([[s * 0.6, 1.1, -0.1], [s * 0.55, 1.45, -0.05], [s * 0.7, 1.75, 0]], 0.08, 0.04, 'eedcb0'), tube([[s * 0.9, 1.2, -0.05], [s * 1.2, 1.15, 0.2], [s * 1.35, 1.3, 0.35]], 0.07, 0.04, 'd8b47c')); } return g; };
const leafCape = () => { const g = new T.Group(), c = ['717a44', '9ba066', '4c5530', '9ba066']; for (let i = 0; i < 26; i++) { const a = 1.0 + (i % 13) * 0.36, q = i < 13 ? 0.52 : 0.68, m = at(new T.SphereGeometry(0.21, 7, 5), c[i % 4], Math.sin(a) * q, i < 13 ? 0.5 : 0.16, Math.cos(a) * q); m.scale.set(1, 0.7, 1); g.add(m); } for (const [x, y] of [[-0.4, 0.75], [0.35, 0.72], [0, 0.6]]) g.add(at(new T.SphereGeometry(0.12, 6, 5), 'c8ff7a', x, y, -0.5)); return g; };
const kingCrown = () => { const g = crown(); g.scale.setScalar(1.35); g.position.y = -0.28; return g; };
const pauldrons = () => group(...[-1, 1].flatMap((s) => [at(new T.SphereGeometry(0.36, 10, 7), 'c0922f', s * 0.62, 0.5, 0), at(new T.ConeGeometry(0.1, 0.45, 5), 'e6bf55', s * 0.85, 0.85, 0, 0, 0, -s * 0.5)]));
const eelFin = () => { const g = new T.Group(); for (let i = 0; i < 8; i++) g.add(at(new T.ConeGeometry(0.15, 0.7 - Math.abs(i - 3) * 0.07, 4), i % 2 ? 'c8ff7a' : '9ba066', 0, 1.12 - i * i * 0.022, 0.4 - i * 0.17, -0.3 - i * 0.16)); for (const s of [-1, 1]) g.add(tube([[s * 0.42, 0.55, 0.1], [s * 0.85, 0.7, -0.1], [s * 1.1, 0.95, -0.4]], 0.13, 0.03, 'c8ff7a')); return g; };
const eelTail = () => group(tube([[0, -0.1, -0.3], [0.1, -0.35, -0.8], [-0.15, -0.3, -1.25], [0.2, 0.0, -1.6]], 0.24, 0.05, '1b4244'), tube([[0, 0.12, -0.35], [0.1, -0.13, -0.85], [-0.15, -0.1, -1.3], [0.2, 0.15, -1.62]], 0.09, 0.05, 'c8ff7a'));
const bigMoon = () => { const g = moon(); g.scale.set(1.45, 1.45, 1.3); g.position.set(0, 0.05, 0.05); return g; };
const bigShell = () => { const g = shell(); g.scale.setScalar(1.75); g.position.set(0, -0.25, 0.2); return g; };
const coral = () => { const g = new T.Group(); for (const s of [-1, 1]) g.add(tube([[s * 0.3, 0.7, 0], [s * 0.5, 1.05, 0], [s * 0.42, 1.4, 0.05]], 0.1, 0.05, 'cf4a2a'), tube([[s * 0.45, 0.95, 0], [s * 0.75, 1.15, 0], [s * 0.85, 1.35, 0]], 0.08, 0.04, 'ec7d3e')); return g; };
const plume = () => group(tube([[0.3, 1.0, -0.2], [0.55, 1.35, -0.5], [0.6, 1.3, -1.0]], 0.13, 0.05, 'cf4a2a'), tube([[0.32, 1.0, -0.15], [0.35, 1.5, -0.4], [0.3, 1.5, -0.9]], 0.1, 0.04, 'ec7d3e'));
const strawHat = () => group(hat(), plume());

const M = 'medium-', L = 'large-';
const walk = { clip: M + 'movement-basic:Running_A', n: 8 }, idle = { clip: M + 'general:Idle_A', n: 4 }, die = { clip: M + 'general:Death_A', n: 6, to: 0.95 };
const melee = (clip: string, from = 0.1, to = 0.75) => ({ clip: `${M}combat-melee:${clip}`, n: 6, from, to });
const cast = (clip: string, from = 0.05, to = 0.8) => ({ clip: `${M}combat-ranged:${clip}`, n: 5, from, to });
const HERO = { size: 74, layers: 62, scale: 22.5 };
const beastClips = (run: string, hit: string, wait = 'Idle', fall = 'Death') => ({ idle: { clip: wait, n: 4 }, run: { clip: run, n: 6 }, attack: { clip: hit, n: 5, to: 0.85 }, death: { clip: fall, n: 5 } });
const blob = beastClips('CharacterArmature|Run', 'CharacterArmature|Punch', 'CharacterArmature|Idle', 'CharacterArmature|Death');
const flyer = beastClips('CharacterArmature|Fast_Flying', 'CharacterArmature|Punch', 'CharacterArmature|Flying_Idle', 'CharacterArmature|Death');

export const RECIPES: Recipe[] = [
  { id: 'heroes/stonefather', model: 'kaykit-adventurers/barbarian-large', size: 92, layers: 68, scale: 18.5, hide: ['Barbarian_Large_BearHat', 'Barbarian_Large_BearPelt'], gear: { handslotr: maul, chest: boulders }, eyes: 'ff9a3c', sat: 0.6,
    clips: { idle: { clip: L + 'combat-melee:Melee_2H_Idle', n: 4 }, run: { clip: L + 'movement-basic:Running_A', n: 8 }, attack: { clip: L + 'combat-melee:Melee_2H_Attack', n: 7, to: 0.8 }, cast: { clip: L + 'combat-melee:Melee_2H_Slam', n: 6, to: 0.8 }, death: { clip: L + 'general:Death_A', n: 6 } } },
  { id: 'heroes/gravetusk', model: 'kaykit-skeletons/skeleton-golem', size: 86, layers: 62, scale: 17.5, gear: { head: bigTusks }, hue: 0.06, sat: 0.8, val: 1.1, eyes: 'ff5a3c',
    clips: { idle: { clip: L + 'combat-melee:Melee_Unarmed_Idle', n: 4 }, run: { clip: L + 'movement-basic:Running_A', n: 8 }, attack: { clip: L + 'combat-melee:Melee_Unarmed_Punch', n: 6, to: 0.8 }, cast: { clip: L + 'combat-melee:Melee_Unarmed_Smash', n: 6, to: 0.8 }, death: { clip: L + 'general:Death_A', n: 6 } } },
  { id: 'heroes/emberwing', model: 'kaykit-adventurers/mage', ...HERO, size: 88, hide: ['Mage_Hat'], dye: { Mage_Cape: 'cf4a2a' }, gear: { chest: bigWings, head: flameHair, handslotr: 'kaykit-weapons/staff-c' }, hue: 0.015, sat: 1.3, eyes: 'ffe08a', clips: { idle, run: walk, attack: cast('Ranged_Magic_Shoot'), cast: cast('Ranged_Magic_Raise'), death: die } },
  { id: 'heroes/thornshot', model: 'kaykit-adventurers/ranger', ...HERO, dye: { Ranger_Cape: '717a44' }, gear: { head: strawHat, handslotl: 'kaykit-weapons/bow-a-with-string' }, hue: 0.2, sat: 0.9, clips: { idle: { clip: M + 'combat-ranged:Ranged_Bow_Idle', n: 4 }, run: walk, attack: cast('Ranged_Bow_Release', 0, 0.6), cast: cast('Ranged_Bow_Draw_Up', 0, 1), death: die } },
  { id: 'heroes/rootcaller', model: 'kaykit-adventurers/druid', ...HERO, size: 80, gear: { head: antlers, chest: leafCape, handslotr: 'kaykit-weapons/druid-staff' }, eyes: 'c8ff7a', clips: { idle, run: walk, attack: cast('Ranged_Magic_Shoot'), cast: cast('Ranged_Magic_Summon'), death: die } },
  { id: 'heroes/drowned-king', model: 'kaykit-adventurers/knight', ...HERO, scale: 24, size: 80, layers: 70, hide: ['Knight_Helmet', 'Knight_HelmetVisor'], dye: { Knight_Cape: '33496f' }, gear: { handslotr: trident, head: kingCrown, chest: pauldrons }, hue: 0.58, sat: 1.1, eyes: '5ff0d0', clips: { idle: { clip: M + 'combat-melee:Melee_2H_Idle', n: 4 }, run: walk, attack: melee('Melee_1H_Attack_Stab'), cast: cast('Ranged_Magic_Raise'), death: die } },
  { id: 'heroes/eelfang', model: 'kaykit-adventurers/rogue-hooded', ...HERO, size: 84, dye: { RogueHooded_Mask: '1b4244', RogueHooded_Cape: '1b4244' }, gear: { head: eelFin, hips: eelTail, handslotr: 'kaykit-weapons/dagger-b', handslotl: 'kaykit-weapons/dagger-b' }, hue: 0.48, sat: 1.1, val: 0.85, eyes: '5ff0d0', clips: { idle: { clip: M + 'combat-melee:Melee_Unarmed_Idle', n: 4 }, run: { ...walk, clip: M + 'movement-basic:Running_B' }, attack: melee('Melee_Dualwield_Attack_Slice'), cast: melee('Melee_Dualwield_Attack_Stab'), death: die } },
  { id: 'heroes/stormhex', model: 'kaykit-adventurers/mage', ...HERO, dye: { Mage_Hat: '4b3455', Mage_Cape: '4b3455' }, gear: { head: stormCrown, handslotr: 'kaykit-weapons/staff-d' }, hue: 0.76, sat: 1.2, val: 0.95, eyes: '8fd0ff', clips: { idle, run: walk, attack: cast('Ranged_Magic_Shoot'), cast: cast('Ranged_Magic_Spellcasting'), death: die } },
  { id: 'heroes/palemoon', model: 'kaykit-skeletons/necromancer', ...HERO, size: 80, dye: { Necromancer_Crown: 'c0dfc8' }, gear: { chest: bigMoon, handslotr: 'kaykit-weapons/staff-b' }, hue: 0.6, sat: 0.8, eyes: '8fd0ff', clips: { idle, run: walk, attack: cast('Ranged_Magic_Shoot'), cast: cast('Ranged_Magic_Raise'), death: die } },
  { id: 'heroes/shellmaiden', model: 'kaykit-adventurers/rogue', ...HERO, size: 80, dye: { Rogue_Cape: 'eedcb0' }, gear: { chest: bigShell, head: coral, handslotl: 'kaykit-weapons/spellbook-open' }, hue: 0.86, sat: 0.7, clips: { idle, run: walk, attack: cast('Ranged_Magic_Shoot'), cast: cast('Ranged_Magic_Spellcasting_Long'), death: die } },

  { id: 'creeps/mountain-melee', model: 'kaykit-adventurers/barbarian', size: 48, layers: 38, scale: 14.5, gear: { handslotr: 'kaykit-weapons/axe-1handed', handslotl: 'kaykit-weapons/shield-round-barbarian' }, clips: { idle, run: { ...walk, n: 6 }, attack: { ...melee('Melee_1H_Attack_Chop'), n: 4 }, death: { ...die, n: 5 } } },
  { id: 'creeps/mountain-ranged', model: 'kaykit-adventurers/druid', size: 48, layers: 38, scale: 14, gear: { handslotr: 'kaykit-weapons/staff-c' }, hue: 0.05, sat: 1.1, clips: { idle, run: { ...walk, n: 6 }, attack: { ...cast('Ranged_Magic_Shoot'), n: 4 }, death: { ...die, n: 5 } } },
  { id: 'creeps/deep-melee', model: 'kaykit-skeletons/skeleton-warrior', size: 48, layers: 38, scale: 14.5, gear: { handslotr: 'kaykit-weapons/skeleton-blade', handslotl: 'kaykit-weapons/skeleton-shield-small-a' }, hue: 0.47, eyes: '5ff0d0', tint: '9fd8c4', clips: { idle, run: { ...walk, n: 6 }, attack: { ...melee('Melee_1H_Attack_Chop'), n: 4 }, death: { ...die, n: 5 } } },
  { id: 'creeps/deep-ranged', model: 'kaykit-skeletons/skeleton-mage', size: 48, layers: 38, scale: 14, gear: { handslotr: 'kaykit-weapons/staff-d' }, hue: 0.5, eyes: '8fd0ff', tint: '9fd8c4', clips: { idle, run: { ...walk, n: 6 }, attack: { ...cast('Ranged_Magic_Shoot'), n: 4 }, death: { ...die, n: 5 } } },

  { id: 'beasts/imp', model: 'beasts/imp', size: 36, layers: 26, scale: 0, tint: 'd08070', sat: 0.8, clips: flyer },
  { id: 'beasts/fox', model: 'beasts/fox', size: 44, layers: 22, scale: 0, clips: beastClips('Gallop', 'Attack') },
  { id: 'beasts/wolf', model: 'beasts/wolf', size: 52, layers: 28, scale: 0, sat: 0.7, clips: beastClips('Gallop', 'Attack') },
  { id: 'beasts/stag', model: 'beasts/stag', size: 60, layers: 44, scale: 0, clips: beastClips('Gallop', 'Attack_Headbutt') },
  { id: 'beasts/brute', model: 'beasts/orc_brute', size: 52, layers: 42, scale: 0, sat: 0.8, clips: { ...blob, attack: { clip: 'CharacterArmature|Weapon', n: 5 } } },
  { id: 'beasts/yeti', model: 'beasts/yeti', size: 56, layers: 48, scale: 0, sat: 0.7, clips: blob },
  { id: 'beasts/mushroom', model: 'beasts/mushroom_king', size: 52, layers: 42, scale: 0, sat: 0.9, clips: blob },
  { id: 'beasts/warrior', model: 'kaykit-skeletons/skeleton-warrior', size: 44, layers: 34, scale: 13, gear: { handslotr: 'kaykit-weapons/skeleton-blade' }, eyes: 'ff5a3c', clips: { idle, run: { ...walk, n: 6 }, attack: { ...melee('Melee_1H_Attack_Chop'), n: 4 }, death: { ...die, n: 5 } } },
  { id: 'beasts/shaman', model: 'kaykit-skeletons/skeleton-mage', size: 44, layers: 36, scale: 13.5, gear: { handslotr: 'kaykit-weapons/staff-b' }, hue: 0.78, eyes: 'd59bff', clips: { idle, run: { ...walk, n: 6 }, attack: { ...cast('Ranged_Magic_Shoot'), n: 4 }, death: { ...die, n: 5 } } },
  { id: 'beasts/turtle', model: 'beasts/triceratops', size: 116, layers: 64, scale: 0, sat: 0.55, val: 0.8, gear: { ':fit': hillShell }, clips: beastClips('Armature|Triceratops_Walk', 'Armature|Triceratops_Attack', 'Armature|Triceratops_Idle', 'Armature|Triceratops_Death') },
  { id: 'misc/bat', model: 'beasts/bat', size: 36, layers: 20, scale: 0, sat: 0.7, clips: { idle: { clip: 'BatArmature|Bat_Flying', n: 5 }, run: { clip: 'BatArmature|Bat_Flying', n: 5 } } },
  { id: 'misc/wyvern', model: 'beasts/wyvern', size: 44, layers: 26, scale: 0, sat: 0.8, clips: { idle: { clip: 'DragonArmature|Dragon_Flying', n: 5 }, run: { clip: 'DragonArmature|Dragon_Flying', n: 5 } } },
  { id: 'misc/frog', model: 'beasts/frog', size: 30, layers: 18, scale: 0, clips: { idle: { clip: 'FrogArmature|Frog_Idle', n: 3 }, run: { clip: 'FrogArmature|Frog_Jump', n: 5 } } },
];

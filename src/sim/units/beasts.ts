import type { ModifierSpec } from '../combat/Modifier';
import { Flag, Team } from '../core/types';
import { dist, toward } from '../core/math';
import type { CampTier } from '../map/MapDefinition';
import type { NeutralCreep } from './Creep';
import type { Hero } from './Hero';
import type { Unit } from './Unit';

/** What makes a beast more than a bag of health. Returned as a modifier, so it plugs into the same hooks as skills. */
export type Trait = (self: NeutralCreep) => ModifierSpec;
export interface Beast { name: string; visual: string; hp: number; dmg: number; armor: number; mr?: number; range?: number; bat?: number; speed?: number; gold: number; xp: number; radius?: number; traits?: readonly Trait[] }

const fighting = (u: Unit): boolean => u.alive && u.game.time - u.lastDamagedAt < 3 && !u.hasFlag(Flag.Stunned | Flag.Hexed | Flag.Silenced);
const foes = (u: Unit, r: number): Unit[] => u.game.unitsInRadius(u.pos, r, (x) => x.team !== Team.Neutral && !x.isStructure && x.targetable && x.kind !== 'courier' && x.kind !== 'ward');
const fx = (u: Unit, name: string, more: object = {}): void => { u.game.events.emit('fx', { name, pos: { ...u.pos }, unit: u, ...more }); };
const burn = (u: Unit, t: Unit, amount: number, type: 'magical' | 'physical' = 'magical'): void => { u.game.damage({ source: u, target: t, amount, type, spell: true }); };
/** Something done every few seconds while in a fight. */
const every = (id: string, name: string, seconds: number, reach: number, run: (u: NeutralCreep, near: Unit[]) => void): Trait => () => {
  let next = -1; return { id, name, interval: 0.25, hooks: { tick: (m) => { const u = m.owner as NeutralCreep, g = u.game; if (!fighting(u)) return; if (next < 0) next = g.time + seconds * 0.35; if (g.time < next) return; const near = foes(u, reach); if (!near.length) return; next = g.time + seconds; run(u, near); } } };
};
const onHit = (id: string, name: string, run: (u: Unit, t: Unit) => void): Trait => () => ({ id, name, hooks: { attackLanded: (a) => { if (!a.target.isStructure && a.target.alive) run(a.attacker, a.target); } } });
const poison = (name: string, id: string, perSecond: number, slow: number, visual: string): Trait => onHit(id, name, (u, t) => { t.addModifier({ id, name, debuff: true, source: u, duration: 3, interval: 1, stats: slow ? { moveSpeedPct: -slow } : undefined, visual, hooks: { tick: (m) => burn(u, m.owner, perSecond) } }); });

const howl: Trait = () => ({ id: 'packHowl', name: 'Pack Howl', aura: { radius: 700, affects: 'ally', make: () => ({ id: 'howled', name: 'Pack Howl', stats: { damagePct: 0.25, attackSpeed: 20 } }) } });
const mend = every('boneMend', 'Bone Mend', 6, 700, (u) => { const hurt = u.game.unitsInRadius(u.pos, 700, (x) => x.team === Team.Neutral && x.kind === 'neutral').sort((a, b) => a.hp / a.stats.maxHp - b.hp / b.stats.maxHp)[0]; if (hurt) { hurt.heal(140, true); fx(hurt, 'hex', { target: hurt }); } });
/** A slow, readable swing: the ground is marked before it lands. */
const smash = every('groundSmash', 'Ground Smash', 8, 330, (u, near) => { const p = { ...near[0].pos }; u.game.spawnZone({ visual: 'beastWarn', source: u, pos: p, radius: 230, delay: 0.9, duration: 0.05, dangerous: true, onStart: (z) => { if (!u.alive) return; u.game.events.emit('fx', { name: 'beastSmash', pos: p, radius: 230 }); for (const t of z.enemies()) { burn(u, t, 90); if (t.alive) t.addModifier({ id: 'stun', name: 'Choáng', debuff: true, source: u, duration: 1, flags: Flag.Stunned, visual: 'stun' }); } } }); });
const frost = every('frostBreath', 'Frost Breath', 7, 380, (u, near) => { fx(u, 'frostPuff', { radius: 380 }); for (const t of near) { burn(u, t, 110); if (t.alive) t.addModifier({ id: 'chill', name: 'Bị đông cứng', debuff: true, source: u, duration: 2.5, stats: { moveSpeedPct: -0.35, attackSpeed: -35 }, visual: 'chill' }); } });
const spores = every('sporeCloud', 'Spore Cloud', 9, 500, (u, near) => { u.game.spawnZone({ visual: 'sporeCloud', source: u, pos: { ...near[0].pos }, radius: 220, delay: 0.5, duration: 4, interval: 0.5, dangerous: true, onTick: (z) => { for (const t of z.enemies()) burn(u, t, 24); } }); });
const antlers: Trait = () => ({ id: 'elderBloom', name: 'Elder Bloom', aura: { radius: 700, affects: 'ally', make: () => ({ id: 'bloomed', name: 'Elder Bloom', stats: { hpRegen: 8, armor: 2 } }) } });
/** Bursts into a pool that hurts whoever stands over the body. */
const bursts: Trait = () => ({ id: 'bogBurst', name: 'Bog Burst', hooks: { preventDeath: (m) => { const u = m.owner; u.game.spawnZone({ visual: 'bogPool', source: u, pos: { ...u.pos }, radius: 180, duration: 3.5, interval: 0.5, onStart: () => fx(u, 'bogBurst', { radius: 180 }), onTick: (z) => { for (const t of z.enemies()) { burn(u, t, 16); if (t.alive) t.addModifier({ id: 'bogged', name: 'Dính bùn', debuff: true, source: u, duration: 0.7, stats: { moveSpeedPct: -0.25 }, visual: 'slow' }); } } }); return false; } } });
const manaBite = onHit('manaBite', 'Mana Bite', (u, t) => { const eaten = Math.min(t.mana, 22); if (eaten > 0) { t.mana -= eaten; burn(u, t, eaten); } });
const hollow: Trait = () => ({ id: 'hollowBody', name: 'Hollow Body', stats: { evasion: 0.25 } });
const shellUp: Trait = () => { let done = false; return { id: 'shellUp', name: 'Shell Up', hooks: { damaged: (_c, m) => { const u = m.owner; if (done || u.hp > u.stats.maxHp * 0.45) return; done = true; fx(u, 'shellUp'); u.addModifier({ id: 'shelled', name: 'Shell Up', duration: 5, dispellable: false, stats: { armor: 14, magicResist: 0.35 }, visual: 'bronzeSkin' }); } } }; };
const pyre: Trait = () => ({ id: 'pyre', name: 'Pyre', interval: 0.5, hooks: { tick: (m) => { const u = m.owner; if (!fighting(u)) return; for (const t of foes(u, 260)) burn(u, t, 16); } } });
const enrage: Trait = () => ({ id: 'enrage', name: 'Enrage', interval: 0.5, stats: (m) => (m.value ? { attackSpeed: 60, damagePct: 0.2 } : {}), hooks: { tick: (m) => { const mad = m.owner.hp < m.owner.stats.maxHp * 0.4 ? 1 : 0; if (mad !== m.value) { m.value = mad; m.owner.invalidate(); } } } });

// ---- the two guardians
const eruption = every('eruption', 'Eruption', 7, 700, (u, near) => { near.filter((x) => x.kind === 'hero').concat(near).slice(0, 3).forEach((t, i) => { const p = { ...t.pos }; u.game.spawnZone({ visual: 'drakeFire', source: u, pos: p, radius: 170, delay: 0.8 + i * 0.25, duration: 2, interval: 0.5, dangerous: true, onStart: (z) => { u.game.events.emit('fx', { name: 'drake.burst', pos: p, radius: 170 }); for (const v of z.enemies()) burn(u, v, 120); }, onTick: (z) => { for (const v of z.enemies()) burn(u, v, 18); } }); }); });
const undertow = every('undertow', 'Gloom Tide', 8, 520, (u, near) => { fx(u, 'gloomTide', { radius: 520 }); for (const t of near) { burn(u, t, 90); if (t.alive && dist(t.pos, u.pos) > 160) t.mover.force(toward(u.pos, t.pos, 140), 0.35, 40); if (t.alive) t.addModifier({ id: 'chill', name: 'Bị làm chậm', debuff: true, source: u, duration: 2, stats: { moveSpeedPct: -0.3 }, visual: 'soaked' }); } });
/** The killer wears the guardian's strength for a while. Dying ends it. */
const blessing = (id: string, name: string, make: (h: Hero) => Partial<ModifierSpec>): Trait => () => ({ id: `gift.${id}`, name, hooks: { preventDeath: (m) => { const by = m.owner.lastHitBy; if (by?.kind === 'hero') { const h = by as Hero; h.addModifier({ id: `guardian.${id}`, name, duration: 120, visual: `guardian.${id}`, dispellable: true, ...make(h) }); fx(h, 'guardianGift', { target: h }); m.owner.game.events.emit('announce', { text: `${h.name} nhận ${name}`, team: h.team, tone: 'good' }); } return false; } } });
const emberheart = blessing('ember', 'Emberheart', (h) => ({ stats: { damagePct: 0.12, hpRegen: 6 }, hooks: { attackLanded: (a) => { if (!a.target.isStructure && a.target.alive) a.target.addModifier({ id: 'emberBurn', name: 'Emberheart', debuff: true, source: h, duration: 3, interval: 0.5, stats: { moveSpeedPct: -0.12 }, visual: 'burning', hooks: { tick: (m) => h.game.damage({ source: h, target: m.owner, amount: 8 + h.level * 1.2, type: 'magical', spell: true, noAmp: true }) } }); } } }));
const tideheart = blessing('tide', 'Tideheart', () => ({ stats: { manaRegen: 6, cooldownReduction: 0.15, spellAmp: 0.08 } }));

export const BEASTS = {
  imp: { name: 'Grave Imp', visual: 'neutral.imp', hp: 300, dmg: 14, armor: 0, gold: 17, xp: 24 },
  fox: { name: 'Ash Fox', visual: 'neutral.fox', hp: 420, dmg: 20, armor: 1, gold: 22, xp: 32 },
  slime: { name: 'Bog Slime', visual: 'neutral.slime', hp: 420, dmg: 18, armor: 0, gold: 22, xp: 34, traits: [bursts] },
  hornet: { name: 'Amber Hornet', visual: 'neutral.hornet', hp: 330, dmg: 17, armor: 0, range: 400, gold: 21, xp: 32, traits: [poison('Hornet Venom', 'venom', 9, 0.1, 'poisoned')] },
  wolf: { name: 'Hollow Wolf', visual: 'neutral.wolf', hp: 550, dmg: 24, armor: 1, bat: 1.25, gold: 28, xp: 46 },
  alpha: { name: 'Hollow Alpha', visual: 'neutral.alpha', hp: 700, dmg: 32, armor: 2, bat: 1.25, gold: 38, xp: 72, traits: [howl] },
  raptor: { name: 'Dusk Raptor', visual: 'neutral.raptor', hp: 560, dmg: 22, armor: 1, bat: 1, speed: 360, gold: 32, xp: 54, traits: [poison('Raptor Gash', 'gash', 10, 0, 'bleeding')] },
  crab: { name: 'Tide Crab', visual: 'neutral.crab', hp: 720, dmg: 27, armor: 5, gold: 36, xp: 60, traits: [shellUp] },
  wisp: { name: 'Lost Wisp', visual: 'neutral.wisp', hp: 480, dmg: 24, armor: 0, mr: 0.3, range: 350, gold: 34, xp: 58, traits: [hollow, manaBite] },
  shaman: { name: 'Bone Shaman', visual: 'neutral.shaman', hp: 520, dmg: 28, armor: 0, range: 500, gold: 33, xp: 60, traits: [mend] },
  warrior: { name: 'Bone Warrior', visual: 'neutral.warrior', hp: 600, dmg: 28, armor: 2, gold: 30, xp: 50 },
  brute: { name: 'Ogre Brute', visual: 'neutral.brute', hp: 950, dmg: 48, armor: 3, bat: 1.6, gold: 60, xp: 100, traits: [smash] },
  stag: { name: 'Elder Stag', visual: 'neutral.stag', hp: 1100, dmg: 52, armor: 4, bat: 1.5, gold: 68, xp: 119, traits: [antlers] },
  fiend: { name: 'Pit Fiend', visual: 'neutral.fiend', hp: 1200, dmg: 50, armor: 3, mr: 0.2, bat: 1.5, gold: 74, xp: 122, traits: [pyre] },
  yeti: { name: 'Frost Yeti', visual: 'neutral.yeti', hp: 1900, dmg: 70, armor: 5, mr: 0.35, bat: 1.6, gold: 105, xp: 170, traits: [frost] },
  cap: { name: 'Mushroom King', visual: 'neutral.mushroom', hp: 1300, dmg: 60, armor: 4, mr: 0.35, range: 400, gold: 78, xp: 130, traits: [spores] },
  emberjaw: { name: 'Emberjaw', visual: 'neutral.emberjaw', hp: 2700, dmg: 88, armor: 6, mr: 0.3, bat: 1.5, radius: 52, gold: 190, xp: 320, traits: [eruption, enrage, emberheart] },
  gloomhorn: { name: 'Gloomhorn', visual: 'neutral.gloomhorn', hp: 2900, dmg: 82, armor: 7, mr: 0.35, bat: 1.55, radius: 52, gold: 190, xp: 320, traits: [undertow, enrage, tideheart] },
} satisfies Record<string, Beast>;
export type BeastId = keyof typeof BEASTS;

export const CAMPS: Record<CampTier, readonly (readonly BeastId[])[]> = {
  small: [['imp', 'imp', 'imp', 'imp'], ['fox', 'fox', 'imp'], ['slime', 'slime', 'slime'], ['hornet', 'hornet', 'imp']],
  medium: [['wolf', 'wolf', 'alpha'], ['warrior', 'warrior', 'shaman'], ['raptor', 'raptor', 'raptor'], ['crab', 'crab', 'slime'], ['wisp', 'wisp', 'hornet']],
  large: [['brute', 'brute', 'shaman'], ['stag', 'wolf', 'wolf'], ['brute', 'warrior', 'warrior'], ['fiend', 'imp', 'imp', 'imp'], ['stag', 'raptor', 'raptor']],
  ancient: [['yeti', 'yeti'], ['yeti', 'cap', 'cap'], ['fiend', 'fiend', 'cap']],
  guardian: [['emberjaw'], ['gloomhorn']],
};

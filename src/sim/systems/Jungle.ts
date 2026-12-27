import type { Game } from '../Game';
import type { CampDef, CampTier } from '../map/MapDefinition';
import type { BaseStats } from '../combat/stats';
import { CREEP_BASE, NeutralCreep } from '../units/Creep';
import { Team } from '../core/types';
import { dist } from '../core/math';
import type { System } from './System';

interface Beast { name: string; visual: string; hp: number; dmg: number; armor: number; mr?: number; range?: number; bat?: number; gold: number; xp: number }
const BEASTS = {
  imp: { name: 'Grave Imp', visual: 'neutral.imp', hp: 300, dmg: 14, armor: 0, gold: 17, xp: 24 },
  fox: { name: 'Ash Fox', visual: 'neutral.fox', hp: 420, dmg: 20, armor: 1, gold: 22, xp: 32 },
  wolf: { name: 'Hollow Wolf', visual: 'neutral.wolf', hp: 550, dmg: 24, armor: 1, bat: 1.25, gold: 28, xp: 46 },
  alpha: { name: 'Hollow Alpha', visual: 'neutral.alpha', hp: 700, dmg: 32, armor: 2, bat: 1.25, gold: 38, xp: 72 },
  shaman: { name: 'Bone Shaman', visual: 'neutral.shaman', hp: 520, dmg: 28, armor: 0, range: 500, gold: 33, xp: 60 },
  warrior: { name: 'Bone Warrior', visual: 'neutral.warrior', hp: 600, dmg: 28, armor: 2, gold: 30, xp: 50 },
  brute: { name: 'Ogre Brute', visual: 'neutral.brute', hp: 950, dmg: 48, armor: 3, bat: 1.6, gold: 60, xp: 100 },
  stag: { name: 'Elder Stag', visual: 'neutral.stag', hp: 1100, dmg: 52, armor: 4, bat: 1.5, gold: 68, xp: 119 },
  yeti: { name: 'Frost Yeti', visual: 'neutral.yeti', hp: 1900, dmg: 70, armor: 5, mr: 0.35, bat: 1.6, gold: 105, xp: 170 },
  cap: { name: 'Mushroom King', visual: 'neutral.mushroom', hp: 1300, dmg: 60, armor: 4, mr: 0.35, range: 400, gold: 78, xp: 130 },
} satisfies Record<string, Beast>;
type BeastId = keyof typeof BEASTS;

const CAMPS: Record<CampTier, BeastId[][]> = {
  small: [['imp', 'imp', 'imp', 'imp'], ['fox', 'fox', 'imp']],
  medium: [['wolf', 'wolf', 'alpha'], ['warrior', 'warrior', 'shaman']],
  large: [['brute', 'brute', 'shaman'], ['stag', 'wolf', 'wolf'], ['brute', 'warrior', 'warrior']],
  ancient: [['yeti', 'yeti'], ['yeti', 'cap', 'cap']],
};
export const CAMP_VALUE: Record<CampTier, number> = { small: 70, medium: 100, large: 150, ancient: 230 };

/** Fills empty camps on the minute. Leaving at the right second stacks them, as it should. */
export class Jungle implements System {
  private next = 60;
  constructor(private readonly game: Game) {}

  update(): void {
    const g = this.game;
    if (g.time < this.next) return;
    this.next += 60;
    for (const camp of g.map.camps) {
      const box = g.unitsInRadius(camp.pos, 420, (u) => !u.isStructure && u.kind !== 'courier');
      if (box.length === 0 && this.members(camp).length < 12) this.fill(camp);
    }
  }
  members(camp: CampDef): NeutralCreep[] { return this.game.neutrals.filter((n) => n.alive && n.camp === camp); }

  private fill(camp: CampDef): void {
    const g = this.game, up = Math.floor(g.time / 450), pack = g.rng.pick(CAMPS[camp.tier]);
    pack.forEach((id, i) => {
      const b: Beast = BEASTS[id], a = (i / pack.length) * Math.PI * 2 + 0.6, r = pack.length > 1 ? 110 : 0, k = 1 + up * 0.07;
      const base: BaseStats = {
        ...CREEP_BASE, maxHp: b.hp * k, damageMin: b.dmg * k * 0.93, damageMax: b.dmg * k * 1.07, armor: b.armor, magicResist: b.mr ?? 0, bat: b.bat ?? 1.35,
        attackRange: b.range ?? 110, projectileSpeed: b.range ? 900 : 0, hpRegen: 1.5, moveSpeed: 310, dayVision: 600, nightVision: 600,
      };
      const bounty = { goldMin: b.gold * k * 0.93, goldMax: b.gold * k * 1.07, xp: b.xp * (1 + up * 0.04) };
      const n = new NeutralCreep(g, { x: camp.pos.x + Math.cos(a) * r, y: camp.pos.y + Math.sin(a) * r }, b.name, b.visual, base, bounty, camp);
      n.facing = Math.atan2(-camp.pos.y, -camp.pos.x) + g.rng.range(-0.7, 0.7);
      g.add(n);
    });
  }
  /** Useful to bots: the closest camp worth clearing on a side. */
  nearestCamp(from: { x: number; y: number }, side: Team, tiers: readonly CampTier[]): CampDef | null {
    let best: CampDef | null = null, bs = Infinity;
    for (const c of this.game.map.camps) {
      if (c.side !== side || !tiers.includes(c.tier) || this.members(c).length === 0) continue;
      const s = dist(from, c.pos) - CAMP_VALUE[c.tier] * 6;
      if (s < bs) { bs = s; best = c; }
    }
    return best;
  }
}

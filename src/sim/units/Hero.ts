import type { Game } from '../Game';
import type { Ability } from '../abilities/Ability';
import type { StatMods, BaseStats } from '../combat/stats';
import type { Attribute, Team } from '../core/types';
import { Flag } from '../core/types';
import type { Vec2 } from '../core/math';
import { Inventory } from '../items/Inventory';
import type { Courier } from './Courier';
import { Unit } from './Unit';

export type Role = 'carry' | 'mid' | 'offlane' | 'roamer' | 'support';

export interface TalentOption { text: string; stats?: StatMods; ability?: string; key?: string; amount?: number }
export interface TalentTier { level: 10 | 15 | 20 | 25; options: [TalentOption, TalentOption] }

export interface HeroDef {
  id: string; name: string; title: string; role: Role; team: Team; lore: string;
  attributes: { primary: Attribute; str: number; agi: number; int: number; strGain: number; agiGain: number; intGain: number };
  stats: Partial<BaseStats> & { damageMin: number; damageMax: number };
  abilities: (() => Ability)[];
  talents: TalentTier[];
  /** Bot knowledge: which skill to raise at each level, and what to buy in order. */
  skillOrder: ('q' | 'w' | 'e' | 'r')[];
  itemOrder: string[];
  /** 0..1, how keen a bot is to start fights with this hero. */
  aggression: number;
}

export const HERO_BASE: Omit<BaseStats, 'damageMin' | 'damageMax' | 'attributes'> = {
  maxHp: 120, maxMana: 75, hpRegen: 0.5, manaRegen: 0.3, armor: 1, magicResist: 0.25, attackRange: 150, bat: 1.7, attackPoint: 0.4,
  attackSpeed: 100, projectileSpeed: 0, moveSpeed: 300, turnRate: 0.7, dayVision: 1800, nightVision: 900,
};

export const XP_TABLE = [0, 240, 640, 1160, 1760, 2440, 3200, 4000, 4900, 5900, 7000, 8200, 9500, 10900, 12400, 14000, 15700, 17500, 19400,
  21400, 23600, 26000, 28600, 31400, 34400, 38400, 43400, 49400, 56400, 63900];
export const MAX_LEVEL = XP_TABLE.length;
const ULTIMATE_LEVELS = [6, 12, 18];

export interface Score {
  kills: number; deaths: number; assists: number; lastHits: number; denies: number; heroDamage: number; buildingDamage: number; healing: number;
  goldEarned: number; streak: number;
}

export class Hero extends Unit {
  readonly kind = 'hero' as const;
  readonly abilities: Ability[];
  readonly inventory: Inventory;
  readonly talents = new Map<number, 0 | 1>();
  readonly score: Score = { kills: 0, deaths: 0, assists: 0, lastHits: 0, denies: 0, heroDamage: 0, buildingDamage: 0, healing: 0, goldEarned: 0, streak: 0 };
  courier!: Courier;
  xp = 0;
  gold = 600;
  abilityPoints = 1;
  attributeLevels = 0;
  respawnIn = 0;
  buybackIn = 0;
  /** Gold and experience multiplier used by unfair difficulty. */
  incomeScale = 1;
  isPlayer = false;
  /** Who hurt this hero recently, for assists. */
  readonly recentAttackers = new Map<Hero, number>();

  constructor(game: Game, readonly def: HeroDef, pos: Vec2, team = def.team) {
    super(game, { team, pos, name: def.name, visual: `hero.${def.id}`, base: { ...HERO_BASE, ...def.stats, attributes: def.attributes }, radius: 27 });
    this.abilities = def.abilities.map((make) => { const a = make(); a.owner = this; return a; });
    this.inventory = new Inventory(this);
  }

  // --- stats
  protected override collectStats(into: StatMods[]): void {
    if (!this.inventory) return;
    if (this.attributeLevels) into.push({ str: 2 * this.attributeLevels, agi: 2 * this.attributeLevels, int: 2 * this.attributeLevels });
    for (const item of this.inventory.slots) if (item?.def.stats) into.push(item.def.stats);
    for (const o of this.chosenTalents()) if (o.stats) into.push(o.stats);
  }
  chosenTalents(): TalentOption[] {
    const out: TalentOption[] = [];
    for (const t of this.def.talents) { const pick = this.talents.get(t.level); if (pick !== undefined) out.push(t.options[pick]); }
    return out;
  }
  override talentBonus(ability: string, key: string): number {
    let sum = 0;
    if (this.talents.size) for (const o of this.chosenTalents()) if (o.ability === ability && o.key === key) sum += o.amount ?? 0;
    return sum;
  }

  // --- levels
  gainXp(amount: number): void {
    if (this.level >= MAX_LEVEL) return;
    this.xp += amount * this.incomeScale * this.game.pace.xp;
    while (this.level < MAX_LEVEL && this.xp >= XP_TABLE[this.level]) {
      this.level++; this.abilityPoints++;
      this.invalidate();
      this.game.events.emit('levelUp', { hero: this });
    }
  }
  canUpgrade(i: number): boolean {
    const a = this.abilities[i];
    if (!a || this.abilityPoints <= 0 || a.level >= a.maxLevel) return false;
    return a.def.ultimate ? this.level >= ULTIMATE_LEVELS[a.level] : this.level >= a.level * 2 + 1;
  }
  upgrade(i: number): boolean {
    if (!this.canUpgrade(i)) return false;
    this.abilityPoints--;
    const a = this.abilities[i];
    a.level++; a.onUpgrade(); a.refreshIntrinsic();
    this.invalidate();
    return true;
  }
  canPickTalent(level: number): boolean { return this.abilityPoints > 0 && this.level >= level && !this.talents.has(level); }
  pickTalent(level: number, option: 0 | 1): boolean {
    if (!this.canPickTalent(level)) return false;
    this.abilityPoints--; this.talents.set(level, option);
    this.invalidate();
    for (const a of this.abilities) a.refreshIntrinsic();
    return true;
  }
  upgradeAttributes(): boolean {
    if (this.abilityPoints <= 0 || this.attributeLevels >= 7 || this.level < 10) return false;
    this.abilityPoints--; this.attributeLevels++; this.invalidate();
    return true;
  }

  // --- economy
  get netWorth(): number { return Math.round(this.gold + this.inventory.value); }
  get buybackCost(): number { return Math.round(200 + this.netWorth / 13); }
  /** Returns what was really gained, after difficulty and pace. */
  earn(amount: number, scaled = true): number { const g = amount * (scaled ? this.incomeScale : 1) * this.game.pace.gold; this.gold += g; this.score.goldEarned += g; return g; }

  get inFountain(): boolean { const f = this.game.map.fountains[this.team as 0 | 1]; return Math.hypot(this.pos.x - f.x, this.pos.y - f.y) < 1250; }

  override noteDamage(source: Unit | null, amount: number): void {
    super.noteDamage(source, amount);
    if (source instanceof Hero && source.team !== this.team) { this.recentAttackers.set(source, this.game.time); source.score.heroDamage += amount; }
    if (amount > 0 && source && source.team !== this.team && (source.kind === 'hero' || source.kind === 'boss')) for (const i of this.inventory.slots) i?.def.breaksOnDamage && i.ability?.startCooldown(Math.max(i.ability.cooldownLeft, 3));
  }

  override update(dt: number): void {
    for (const a of this.abilities) a.update(dt);
    this.inventory.update(dt);
    if (this.buybackIn > 0) this.buybackIn -= dt;
    if (!this.alive) {
      this.respawnIn -= dt;
      if (this.respawnIn <= 0) this.respawn();
      this.controller?.update(dt);
      return;
    }
    super.update(dt);
  }

  respawn(at?: Vec2, hpShare = 1): void {
    const f = this.game.map.fountains[this.team as 0 | 1];
    const p = at ?? { x: f.x * 0.94 + this.game.rng.range(-150, 150), y: f.y * 0.94 + this.game.rng.range(-150, 150) };
    this.alive = true; this.respawnIn = 0;
    for (const m of [...this.modifiers]) if (m.dispellable) this.removeModifier(m);
    this.invalidate();
    this.hp = this.stats.maxHp * hpShare; this.mana = this.stats.maxMana * hpShare;
    this.mover.teleport(p); this.recentAttackers.clear();
    this.game.events.emit('unitSpawned', { unit: this });
  }
  buyback(): boolean {
    if (this.alive || this.buybackIn > 0 || this.gold < this.buybackCost) return false;
    this.gold -= this.buybackCost; this.buybackIn = 480;
    this.respawn();
    this.game.events.emit('announce', { text: `${this.name} vừa chuộc mạng trở lại`, team: this.team, tone: 'neutral' });
    return true;
  }

  /** Learned skills and carried actives, in key order. */
  get castables(): Ability[] { return [...this.abilities, ...this.inventory.actives]; }
  get canCast(): boolean { return this.alive && !this.hasFlag(Flag.Silenced | Flag.Stunned | Flag.Hexed); }
}

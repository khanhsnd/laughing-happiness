import type { Game } from '../Game';
import type { BaseStats } from '../combat/stats';
import { Flag, SIDE, Team, type LaneId } from '../core/types';
import { dist, type Vec2 } from '../core/math';
import { Unit, type Controller } from './Unit';
import type { Hero } from './Hero';

const BASE: BaseStats = {
  maxHp: 1800, maxMana: 0, hpRegen: 0, manaRegen: 0, armor: 12, magicResist: 0, damageMin: 1, damageMax: 1, attackRange: 0, bat: 1,
  attackPoint: 0.3, attackSpeed: 100, projectileSpeed: 0, moveSpeed: 0, turnRate: 1, dayVision: 1900, nightVision: 900,
};

/** Shared by everything a base is made of: fortification, backdoor protection and nav blocking. */
export abstract class Building extends Unit {
  fortifiedUntil = 0;
  private cells: number[] = [];

  protected constructor(game: Game, team: Team, pos: Vec2, name: string, visual: string, base: Partial<BaseStats>, radius: number, readonly guards: Building[] = []) {
    super(game, { team, pos, name, visual, base: { ...BASE, ...base }, radius });
    this.cells = game.nav.cellsInRadius(pos, radius);
    game.nav.block(this.cells);
  }
  /** Open to attack once any of the buildings guarding it has fallen. */
  get vulnerable(): boolean { return this.guards.length === 0 || this.guards.some((g) => !g.alive); }
  protected get backdoorSafe(): boolean { return false; }

  override get targetable(): boolean { return this.alive && this.vulnerable; }
  override hasFlag(mask: number): boolean {
    if (mask & Flag.Invulnerable && (!this.vulnerable || this.game.time < this.fortifiedUntil)) return true;
    return super.hasFlag(mask);
  }
  /** Without enemy creeps nearby, a lone attacker barely scratches it. */
  get protectedNow(): boolean {
    return this.backdoorSafe && !this.game.unitsInRadius(this.pos, 1100, (u) => u.kind === 'creep' && u.team !== this.team).length;
  }
  /** Old walls crumble: from 23 minutes on, every building takes more damage each minute, so long matches come to a head. */
  get erosion(): number { return 1 + Math.max(0, this.game.time / 60 - 23) * 0.13; }
  override scaleIncoming(amount: number, source: Unit | null): number { return this.protectedNow && source?.team !== this.team ? amount * 0.35 : amount * this.erosion; }
  override update(dt: number): void {
    super.update(dt);
    if (this.alive && this.protectedNow && this.game.time - this.lastDamagedAt > 4) this.hp = Math.min(this.stats.maxHp, this.hp + (60 / this.erosion ** 2) * dt);
  }
  protected override onDeath(killer: Unit | null): void {
    this.game.nav.unblock(this.cells);
    this.game.events.emit('buildingDestroyed', { unit: this, killer });
  }
}

const TOWER = [
  { hp: 1800, armor: 12, dmg: 100 }, { hp: 2500, armor: 16, dmg: 170 }, { hp: 2500, armor: 16, dmg: 175 }, { hp: 2600, armor: 21, dmg: 175 },
];

export class Tower extends Building {
  readonly kind = 'tower' as const;
  constructor(game: Game, team: Team, pos: Vec2, readonly lane: LaneId | 'base', readonly tier: 1 | 2 | 3 | 4, guards: Building[]) {
    const t = TOWER[tier - 1];
    super(game, team, pos, `Trụ ${tier}`, `tower.${SIDE[team]}`, {
      maxHp: t.hp, armor: t.armor, damageMin: t.dmg, damageMax: t.dmg + 10, attackRange: 700, projectileSpeed: 900, bat: 1,
    }, 110, guards);
    this.controller = new TowerBrain(this);
  }
  protected override get backdoorSafe(): boolean { return this.tier > 1; }
}

/** Shoots creeps first, unless a hero dares to hurt a hero under it. */
class TowerBrain implements Controller {
  private thinkIn = 0;
  constructor(private readonly tower: Tower) {}
  update(dt: number): void {
    this.thinkIn -= dt;
    if (this.thinkIn > 0) return;
    this.thinkIn = 0.15;
    const t = this.tower, g = t.game;
    const offender = g.heroes.find((h) => h.team !== t.team && h.alive && t.attacker.inRange(h) && t.attacker.canTarget(h)
      && g.time - h.lastAttackedHeroAt < 0.5 && h.lastAttackedHero && dist(h.lastAttackedHero.pos, t.pos) < 1000);
    const cur = t.order.type === 'attack' ? t.order.target : null;
    let next: Unit | null = offender ?? null;
    if (!next && cur && t.attacker.canTarget(cur) && t.attacker.inRange(cur)) return;
    if (!next) {
      const near = g.unitsInRadius(t.pos, t.stats.attackRange + t.radius, (u) => u.isEnemyOf(t) && u.team !== Team.Neutral && t.attacker.canTarget(u) && u.kind !== 'courier');
      const score = (u: Unit) => dist(u.pos, t.pos) + (u.kind === 'hero' ? 2000 : u.kind === 'ward' ? 4000 : 0);
      next = near.sort((a, b) => score(a) - score(b))[0] ?? null;
    }
    if (next !== cur) t.issue(next ? { type: 'attack', target: next } : { type: 'idle' });
  }
}

export class Barracks extends Building {
  readonly kind = 'barracks' as const;
  constructor(game: Game, team: Team, pos: Vec2, readonly lane: LaneId, readonly ranged: boolean, guards: Building[]) {
    super(game, team, pos, ranged ? 'Nhà lính đánh xa' : 'Nhà lính cận chiến', `barracks.${SIDE[team]}.${ranged ? 'ranged' : 'melee'}`, { maxHp: ranged ? 1300 : 2200, armor: ranged ? 9 : 15 }, 130, guards);
  }
  protected override get backdoorSafe(): boolean { return true; }
}

export class Ancient extends Building {
  readonly kind = 'ancient' as const;
  constructor(game: Game, team: Team, pos: Vec2, guards: Building[]) {
    super(game, team, pos, 'Nhà chính', `ancient.${SIDE[team]}`, { maxHp: 4500, armor: 13 }, 260, guards);
  }
  protected override get backdoorSafe(): boolean { return true; }
  /** Both inner towers must fall first. */
  override get vulnerable(): boolean { return this.guards.every((g) => !g.alive); }
}

export class Fountain extends Building {
  readonly kind = 'fountain' as const;
  constructor(game: Game, team: Team, pos: Vec2) {
    super(game, team, pos, 'Bệ hồi máu', `fountain.${SIDE[team]}`, { maxHp: 9999, damageMin: 260, damageMax: 280, attackRange: 1150, projectileSpeed: 1600, bat: 0.18, armor: 90 }, 150);
    this.controller = { update: () => this.guard() };
  }
  override get vulnerable(): boolean { return false; }
  private guard(): void {
    const foe = this.game.unitsInRadius(this.pos, 1150, (u) => u.isEnemyOf(this) && !u.isStructure && u.targetable && u.kind !== 'ward')[0];
    if (foe) this.issue({ type: 'attack', target: foe }); else if (this.order.type !== 'idle') this.issue({ type: 'idle' });
    const dt = this.game.dt;
    for (const h of this.game.heroes as Hero[]) {
      if (h.team !== this.team || !h.alive || dist(h.pos, this.pos) > 1250) continue;
      h.hp = Math.min(h.stats.maxHp, h.hp + h.stats.maxHp * 0.06 * dt);
      h.mana = Math.min(h.stats.maxMana, h.mana + h.stats.maxMana * 0.07 * dt);
    }
  }
}

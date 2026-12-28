import type { Game } from '../Game';
import type { BaseStats } from '../combat/stats';
import { Flag, SIDE, Team, type LaneId } from '../core/types';
import { dist, type Vec2 } from '../core/math';
import type { CampDef } from '../map/MapDefinition';
import { Unit, type Controller } from './Unit';

export const CREEP_BASE: BaseStats = {
  maxHp: 550, maxMana: 0, hpRegen: 0.5, manaRegen: 0, armor: 2, magicResist: 0, damageMin: 19, damageMax: 23, attackRange: 100, bat: 1,
  attackPoint: 0.467, attackSpeed: 100, projectileSpeed: 0, moveSpeed: 325, turnRate: 0.6, dayVision: 850, nightVision: 850,
};

export type CreepRole = 'melee' | 'ranged' | 'siege';
export interface Bounty { goldMin: number; goldMax: number; xp: number }

export class LaneCreep extends Unit {
  readonly kind = 'creep' as const;
  constructor(game: Game, team: Team, pos: Vec2, readonly role: CreepRole, readonly lane: LaneId, readonly superior: boolean, base: BaseStats, readonly bounty: Bounty, path: Vec2[]) {
    super(game, { team, pos, name: `${{ melee: 'Lính cận chiến', ranged: 'Lính đánh xa', siege: 'Xe công thành' }[role]}${superior ? ' tinh nhuệ' : ''}`, visual: `creep.${SIDE[team]}.${role}`, base, radius: role === 'siege' ? 36 : 20 });
    this.controller = new LaneCreepBrain(this, path);
  }
}

/** Marches down the lane, fights what it meets, and turns on heroes who attack heroes nearby. */
export class LaneCreepBrain implements Controller {
  private step = 0;
  private thinkIn: number;
  private provokedUntil = 0;
  private target: Unit | null = null;

  constructor(private readonly unit: LaneCreep, private readonly path: Vec2[]) { this.thinkIn = unit.game.rng.range(0, 0.4); }

  update(dt: number): void {
    const u = this.unit;
    this.thinkIn -= dt;
    if (this.thinkIn <= 0) { this.thinkIn = 0.35; this.think(); }
    if (this.target && u.attacker.canTarget(this.target)) { if (u.order.type !== 'attack' || u.order.target !== this.target) u.issue({ type: 'attack', target: this.target }); return; }
    if (u.order.type === 'attack' || u.order.type === 'idle') this.march();
    const w = this.path[this.step];
    if (w && dist(u.pos, w) < 350 && this.step < this.path.length - 1) { this.step++; this.march(); }
  }
  private march(): void { this.target = null; this.unit.issue({ type: 'move', pos: this.path[this.step] }); }

  private think(): void {
    const u = this.unit, g = u.game;
    if (u.hasFlag(Flag.Hexed)) return;
    const t = this.target;
    if (t && g.time < this.provokedUntil && u.attacker.canTarget(t) && dist(t.pos, u.pos) < 700) return;
    // A hero attacking an allied hero draws creep aggression.
    for (const h of g.heroes) {
      if (h.team === u.team || !h.alive || g.time - h.lastAttackedHeroAt > 0.4 || dist(h.pos, u.pos) > 500 || !u.attacker.canTarget(h)) continue;
      this.target = h; this.provokedUntil = g.time + 2.3;
      return;
    }
    if (t && t.kind !== 'hero' && u.attacker.canTarget(t) && dist(t.pos, u.pos) < 600) return;
    let best: Unit | null = null, bs = Infinity;
    for (const e of g.unitsInRadius(u.pos, 520, (x) => x.isEnemyOf(u) && x.team !== Team.Neutral && u.attacker.canTarget(x) && x.kind !== 'courier' && x.kind !== 'ward')) {
      const s = dist(e.pos, u.pos) + (e.kind === 'hero' ? 250 : 0) + (e.isStructure ? (this.unit.role === 'siege' ? -100 : 200) : 0);
      if (s < bs) { bs = s; best = e; }
    }
    this.target = best;
  }
}

export class NeutralCreep extends Unit {
  readonly kind = 'neutral' as const;
  readonly home: Vec2;
  constructor(game: Game, pos: Vec2, name: string, visual: string, base: BaseStats, readonly bounty: Bounty, readonly camp: CampDef) {
    super(game, { team: Team.Neutral, pos, name, visual, base, radius: 28 });
    this.home = { ...pos };
    this.controller = new NeutralBrain(this, this.home, 850);
  }
}

/** Sleeps until bothered, chases a short way, then walks home and heals. */
export class NeutralBrain implements Controller {
  private returning = false;
  private thinkIn = 0;
  constructor(private readonly unit: Unit, private readonly home: Vec2, private readonly leash: number) {}

  update(dt: number): void {
    this.thinkIn -= dt;
    if (this.thinkIn > 0) return;
    this.thinkIn = 0.25;
    const u = this.unit, g = u.game, away = dist(u.pos, this.home);
    if (this.returning) {
      if (away < 60) { this.returning = false; u.issue({ type: 'idle' }); } else if (u.order.type !== 'move') u.issue({ type: 'move', pos: this.home });
      return;
    }
    if (away > this.leash) { this.returning = true; u.issue({ type: 'move', pos: this.home }); return; }
    const provoked = g.time - u.lastDamagedAt < 4 && u.lastHitBy && u.lastHitBy.alive && !u.lastHitBy.isStructure ? u.lastHitBy : null;
    let target: Unit | null = provoked && u.attacker.canTarget(provoked) ? provoked : null;
    if (!target) {
      const mates = g.unitsInRadius(u.pos, 500, (x) => x.team === Team.Neutral && x.kind !== 'boss' && g.time - x.lastDamagedAt < 3);
      const range = mates.length ? 700 : 260;
      target = g.unitsInRadius(u.pos, range, (x) => x.team !== Team.Neutral && !x.isStructure && x.kind !== 'courier' && x.kind !== 'ward' && u.attacker.canTarget(x))
        .sort((a, b) => dist(a.pos, u.pos) - dist(b.pos, u.pos))[0] ?? null;
    }
    if (target) { if (u.order.type !== 'attack' || u.order.target !== target) u.issue({ type: 'attack', target }); }
    else if (away > 90) { this.returning = true; }
    else if (u.order.type !== 'idle') u.issue({ type: 'idle' });
  }
}

/** The river boss. Grows with the clock and slams whoever crowds it. */
export class Boss extends Unit {
  readonly kind = 'boss' as const;
  private slamIn = 8;
  constructor(game: Game, pos: Vec2, readonly generation: number) {
    const min = game.time / 60;
    super(game, {
      team: Team.Neutral, pos, name: 'Hollow Turtle', visual: 'boss', radius: 70,
      base: { ...CREEP_BASE, maxHp: 6000 + 115 * min, armor: 15 + 0.2 * min, magicResist: 0.55, damageMin: 75 + 5 * min, damageMax: 85 + 5 * min, attackRange: 180, bat: 1.7, hpRegen: 20, moveSpeed: 270, dayVision: 1000, nightVision: 1000 },
    });
    this.controller = new NeutralBrain(this, { ...pos }, 500);
  }
  override update(dt: number): void {
    super.update(dt);
    if (!this.alive) return;
    this.slamIn -= dt;
    if (this.slamIn > 0 || this.game.time - this.lastDamagedAt > 2) return;
    const near = this.game.unitsInRadius(this.pos, 380, (u) => u.team !== Team.Neutral && !u.isStructure && u.targetable);
    if (!near.length) return;
    this.slamIn = 9;
    this.game.events.emit('fx', { name: 'boss.slam', pos: { ...this.pos }, radius: 380 });
    for (const u of near) {
      this.game.damage({ source: this, target: u, amount: 90 + (this.game.time / 60) * 4, type: 'magical', spell: true });
      u.addModifier({ id: 'boss.slow', name: 'Bị giáng đòn', debuff: true, duration: 2.5, source: this, stats: { moveSpeedPct: -0.4, attackSpeed: -50 }, visual: 'slow' });
    }
  }
}

import type { Game } from '../Game';
import type { BaseStats } from '../combat/stats';
import { Team } from '../core/types';
import { angleTo, toward, vec, type Vec2 } from '../core/math';
import { CREEP_BASE, NeutralBrain } from './Creep';
import { Unit } from './Unit';

/** One thing a boss does every so often while somebody is fighting it. */
export interface BossMove { every: number; reach: number; run(boss: Boss, near: Unit[]): void }
export interface BossDef {
  id: string; name: string; visual: string; radius: number;
  /** Strength at a given minute. */
  stats(minute: number): Partial<BaseStats>;
  moves: readonly BossMove[];
  bounty: { goldMin: number; goldMax: number; xp: number };
}

/** A monster worth bringing friends for. What it can do is data; how it lives is here. */
export class Boss extends Unit {
  readonly kind = 'boss' as const;
  private readonly wait: number[];
  constructor(game: Game, pos: Vec2, readonly def: BossDef) {
    super(game, { team: Team.Neutral, pos, name: def.name, visual: def.visual, radius: def.radius, base: { ...CREEP_BASE, dayVision: 1000, nightVision: 1000, ...def.stats(game.time / 60) } });
    this.wait = def.moves.map((m, i) => m.every * (0.6 + i * 0.3));
    this.controller = new NeutralBrain(this, { ...pos }, 500);
  }
  override update(dt: number): void {
    super.update(dt);
    if (!this.alive || this.game.time - this.lastDamagedAt > 2) return;
    this.def.moves.forEach((m, i) => {
      if ((this.wait[i] -= dt) > 0) return;
      const near = this.game.unitsInRadius(this.pos, m.reach, (u) => u.team !== Team.Neutral && !u.isStructure && u.targetable);
      if (!near.length) return;
      this.wait[i] = m.every; m.run(this, near);
    });
  }
  strike(u: Unit, amount: number): void { this.game.damage({ source: this, target: u, amount, type: 'magical', spell: true }); }
  /** Damage of its moves grows with the clock. */
  scaled(base: number, perMinute: number): number { return base + (this.game.time / 60) * perMinute; }
}

const slam: BossMove = { every: 9, reach: 380, run: (b, near) => {
  b.game.events.emit('fx', { name: 'boss.slam', pos: { ...b.pos }, radius: 380 });
  for (const u of near) { b.strike(u, b.scaled(90, 4)); u.addModifier({ id: 'boss.slow', name: 'Bị giáng đòn', debuff: true, duration: 2.5, source: b, stats: { moveSpeedPct: -0.4, attackSpeed: -50 }, visual: 'slow' }); }
} };
/** A line of fire that walks outwards, so stepping aside is always possible. */
const breath: BossMove = { every: 7.5, reach: 800, run: (b, near) => {
  const g = b.game, t = b.attacker.target ?? near[0], a = angleTo(b.pos, t.pos); g.events.emit('fx', { name: 'drake.inhale', pos: { ...b.pos }, unit: b });
  for (let i = 0; i < 5; i++) { const p = vec(b.pos.x + Math.cos(a) * (170 + i * 150), b.pos.y + Math.sin(a) * (170 + i * 150));
    g.spawnZone({ visual: 'drakeFire', source: b, pos: p, radius: 150, delay: 0.7 + i * 0.1, duration: 2.5, interval: 0.5, dangerous: true, onStart: (z) => { g.events.emit('fx', { name: 'drake.burst', pos: p, radius: 150 }); for (const u of z.enemies()) b.strike(u, b.scaled(60, 3)); }, onTick: (z) => { for (const u of z.enemies()) b.strike(u, b.scaled(14, 0.8)); } }); }
} };
const gust: BossMove = { every: 13, reach: 420, run: (b, near) => {
  b.game.events.emit('fx', { name: 'drake.gust', pos: { ...b.pos }, radius: 450 });
  for (const u of near) { b.strike(u, b.scaled(50, 2.5)); if (u.alive) u.mover.force(toward(u.pos, b.pos, -230), 0.4, 60); }
} };
/** Only once it is hurt: fire falls on everybody at once. */
const wrath: BossMove = { every: 11, reach: 900, run: (b, near) => {
  if (b.hp > b.stats.maxHp * 0.5) return; const g = b.game;
  for (const u of near.filter((x) => x.kind === 'hero').slice(0, 5)) { const p = { ...u.pos }; g.spawnZone({ visual: 'drakeMeteor', source: b, pos: p, radius: 210, delay: 1.1, duration: 0.05, dangerous: true, onStart: (z) => { g.events.emit('fx', { name: 'drake.meteor', pos: p, radius: 210 }); for (const v of z.enemies()) { b.strike(v, b.scaled(110, 5)); if (v.alive) v.addModifier({ id: 'scorched', name: 'Bị thiêu', debuff: true, duration: 2, source: b, stats: { moveSpeedPct: -0.3 }, visual: 'burning' }); } } }); }
} };

export const TURTLE: BossDef = {
  id: 'turtle', name: 'Hollow Turtle', visual: 'boss.turtle', radius: 70, moves: [slam], bounty: { goldMin: 200, goldMax: 300, xp: 1500 },
  stats: (m) => ({ maxHp: 6000 + 115 * m, armor: 15 + 0.2 * m, magicResist: 0.55, damageMin: 75 + 5 * m, damageMax: 85 + 5 * m, attackRange: 180, bat: 1.7, hpRegen: 20, moveSpeed: 270 }),
};
export const DRAKE: BossDef = {
  id: 'drake', name: 'Ashen Drake', visual: 'boss.drake', radius: 66, moves: [breath, gust, wrath], bounty: { goldMin: 160, goldMax: 220, xp: 1100 },
  stats: (m) => ({ maxHp: 3900 + 130 * m, armor: 9 + 0.25 * m, magicResist: 0.4, damageMin: 60 + 4 * m, damageMax: 72 + 4 * m, attackRange: 420, projectileSpeed: 1000, bat: 1.6, hpRegen: 16, moveSpeed: 290 }),
};

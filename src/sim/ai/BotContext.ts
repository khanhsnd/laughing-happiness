import type { Game } from '../Game';
import type { Ability } from '../abilities/Ability';
import type { Hero } from '../units/Hero';
import type { Unit } from '../units/Unit';
import { Flag, Team } from '../core/types';
import { dist, distToSegment, type Vec2 } from '../core/math';
import { armorMultiplier } from '../combat/stats';
import type { Difficulty } from './Difficulty';

/** What a bot knows this instant. Only things its team can actually see. */
export class BotContext {
  enemies: Hero[] = [];
  allies: Hero[] = [];
  creeps: Unit[] = [];
  target: Hero | null = null;
  fighting = false; retreating = false; pushing = false; farming = false;
  attackingStructure = false;
  hp = 1; mana = 1;
  /** Combat strength nearby. Above 1 favours us. */
  ratio = 1;

  constructor(readonly me: Hero, readonly difficulty: Difficulty) {}
  get game(): Game { return this.me.game; }
  get home(): Vec2 { return this.game.map.fountains[this.me.team as 0 | 1]; }

  refresh(): void {
    const g = this.game, me = this.me;
    this.hp = me.hp / me.stats.maxHp; this.mana = me.stats.maxMana ? me.mana / me.stats.maxMana : 0;
    this.enemies = g.heroes.filter((h) => h.team !== me.team && h.alive && !h.hasFlag(Flag.Unseen) && dist(h.pos, me.pos) < 1700 && g.vision.canSee(me.team, h)).sort((a, b) => dist(a.pos, me.pos) - dist(b.pos, me.pos));
    this.allies = g.heroes.filter((h) => h.team === me.team && h !== me && h.alive && dist(h.pos, me.pos) < 1500);
    this.creeps = g.unitsInRadius(me.pos, 1000, (u) => u.isEnemyOf(me) && (u.kind === 'creep' || u.kind === 'neutral' || u.kind === 'boss') && g.vision.canSee(me.team, u));
    const foes = this.enemies.reduce((s, h) => s + power(h), 0);
    const ours = power(me) + this.allies.filter((a) => dist(a.pos, me.pos) < 1100).reduce((s, h) => s + power(h) * 0.9, 0);
    this.ratio = foes === 0 ? 3 : ours / foes;
  }

  recentlyHurt(seconds: number): boolean { return this.game.time - this.me.lastDamagedAt < seconds; }
  lastSeenWithin(h: Hero, seconds: number, range: number): boolean {
    const k = this.game.vision.lastKnown(this.me.team, h);
    return !!k && this.game.time - k.time < seconds && dist(k.pos, this.me.pos) < range;
  }
  magicOn(u: Unit, amount: number): number { return amount * (1 + this.me.stats.spellAmp) * (1 - u.stats.magicResist); }
  physOn(u: Unit, amount: number): number { return amount * armorMultiplier(u.stats.armor); }

  /** Where a unit will be in `seconds`, with an error that depends on difficulty. */
  predict(u: Unit, seconds: number): Vec2 {
    const e = this.difficulty.aimError, r = this.game.rng;
    const speed = u.mover.moving && !u.hasFlag(Flag.Stunned | Flag.Rooted) ? u.stats.moveSpeed * seconds * 0.85 : 0;
    return { x: u.pos.x + Math.cos(u.facing) * speed + r.range(-e, e), y: u.pos.y + Math.sin(u.facing) * speed + r.range(-e, e) };
  }
  /** The point within range that covers the most units. */
  cluster(units: readonly Unit[], range: number, radius: number, lead = 0): { point: Vec2; count: number } | null {
    let best: { point: Vec2; count: number } | null = null;
    const spots = units.filter((u) => !u.hasFlag(Flag.MagicImmune)).map((u) => (lead ? this.predict(u, lead) : u.pos));
    for (const p of spots) {
      if (dist(p, this.me.pos) > range) continue;
      const inside = spots.filter((q) => dist(p, q) < radius);
      const c = { x: inside.reduce((s, q) => s + q.x, 0) / inside.length, y: inside.reduce((s, q) => s + q.y, 0) / inside.length };
      const point = dist(c, this.me.pos) <= range && inside.every((q) => dist(c, q) < radius) ? c : p;
      if (!best || inside.length > best.count) best = { point, count: inside.length };
    }
    return best;
  }
  /** How many units a line from me towards `p` would cross. */
  onLine(units: readonly Unit[], p: Vec2, length: number, width: number): number {
    const me = this.me.pos, d = dist(me, p) || 1, end = { x: me.x + ((p.x - me.x) / d) * length, y: me.y + ((p.y - me.y) / d) * length };
    return units.filter((u) => distToSegment(u.pos, me, end) < width + u.radius).length;
  }
  /** Enough mana left over to spend on creeps or poking. */
  spare(a: Ability, keep = 0.45): boolean { return (this.me.mana - a.manaCost) / Math.max(1, this.me.stats.maxMana) > keep; }
  get clearing(): boolean { return (this.farming || this.pushing) && this.me.level >= 5; }

  /** Expected magic damage from every skill that is ready. */
  burst(u: Unit): number {
    let mana = this.me.mana, sum = 0;
    for (const a of this.me.abilities) {
      if (a.isPassive || a.level === 0 || a.cooldownLeft > 0 || a.manaCost > mana || !a.def.values?.damage) continue;
      mana -= a.manaCost; sum += this.magicOn(u, a.val('damage'));
    }
    return sum;
  }
  attackDps(u: Unit): number { const s = this.me.stats; return (this.physOn(u, (s.damageMin + s.damageMax) / 2) * (1 - u.stats.evasion)) / s.attackInterval; }
}

/** One number for how much a hero matters in a fight right now. */
export function power(h: Hero): number {
  const s = h.stats, ehp = (h.hp / armorMultiplier(s.armor)) * (1 / (1 - s.magicResist)) ** 0.5;
  let spells = 0;
  for (const a of h.abilities) if (a.level > 0 && (a.isPassive || (a.cooldownLeft < 2 && h.mana >= a.manaCost))) spells += (a.def.ultimate ? 45 : 18) * a.level;
  const dps = (s.damageMin + s.damageMax) / 2 / s.attackInterval + spells * (1 + s.spellAmp);
  return Math.sqrt(ehp * dps) * (h.hasFlag(Flag.Stunned | Flag.Hexed) ? 0.6 : 1);
}
export const isEnemyTeam = (t: Team): boolean => t !== Team.Neutral;

import type { Boss } from '../units/Boss';
import type { Game } from '../Game';
import type { System } from '../systems/System';
import type { Hero, Role } from '../units/Hero';
import type { Building } from '../units/Building';
import { LANES, Team, enemyOf, type LaneId } from '../core/types';
import { dist, lerp, type Vec2 } from '../core/math';
import { power } from './BotContext';
import { RaidPlanner } from './Raid';

export type Plan =
  | { type: 'lane' }
  | { type: 'farm' }
  | { type: 'push'; lane: LaneId; pos: Vec2; target: Building | null }
  | { type: 'defend'; lane: LaneId; pos: Vec2 }
  | { type: 'boss'; pos: Vec2; boss: Boss }
  | { type: 'gather'; pos: Vec2 };

const LANING_ENDS = 600;

/** The captain. Turns the state of the map into one plan the five heroes share. */
export class TeamBrain implements System {
  plan: Plan = { type: 'lane' };
  readonly raids: RaidPlanner;
  private thinkIn = 0;
  private since = 0;
  private orderedUntil = 0;
  /** Seconds the last five-man push needs to cool off before the next one. */
  private regroupUntil = 0;

  constructor(readonly game: Game, readonly team: Team.Mountain | Team.Deep) { this.raids = new RaidPlanner(game, team); }
  get foe(): Team.Mountain | Team.Deep { return enemyOf(this.team) as Team.Mountain | Team.Deep; }

  laneOf(h: Hero): LaneId {
    const safe: LaneId = this.team === Team.Mountain ? 'bot' : 'top', hard: LaneId = safe === 'bot' ? 'top' : 'bot';
    const byRole: Record<Role, LaneId> = { carry: safe, support: safe, mid: 'mid', offlane: hard, roamer: hard };
    return byRole[h.def.role];
  }
  /** Position along a lane, 0 at our base and 1 at theirs, where our foremost creeps are. */
  front(lane: LaneId): { pos: Vec2; share: number } {
    const g = this.game, line = this.path(lane), foeCreeps: number[] = [], ours: number[] = [];
    for (const u of g.units) if (u.kind === 'creep' && (u as unknown as { lane: LaneId }).lane === lane && u.alive) (u.team === this.team ? ours : foeCreeps).push(shareOn(line, u.pos));
    const enemyWall = g.towers.filter((t) => t.team === this.foe && t.alive && t.lane === lane).map((t) => shareOn(line, t.pos));
    const ownWall = g.towers.filter((t) => t.team === this.team && t.alive && t.lane === lane).map((t) => shareOn(line, t.pos));
    const lo = ownWall.length ? Math.max(...ownWall) : 0.06, hi = enemyWall.length ? Math.min(...enemyWall) : 0.95;
    let s = foeCreeps.length ? Math.min(...foeCreeps) : ours.length ? Math.max(...ours) : (lo + hi) / 2;
    if (ours.length && foeCreeps.length) s = Math.min(s, Math.max(...ours) + 0.03);
    return { pos: pointOn(line, s), share: s };
  }
  path(lane: LaneId): Vec2[] { const p = this.game.map.lanes[lane]; return this.team === Team.Mountain ? p : [...p].reverse(); }

  /** A human teammate asked for something. The team honours it for a while. */
  order(plan: Plan, seconds = 40): void { this.setPlan(plan); this.orderedUntil = this.game.time + seconds; }

  update(dt: number): void {
    this.thinkIn -= dt;
    if (this.thinkIn > 0) return;
    this.thinkIn = 1;
    this.raids.update();
    const threat = this.threatened();
    if (this.game.time < this.orderedUntil) return;
    if (threat) return this.setPlan(threat);
    if (this.plan.type === 'defend') this.setPlan({ type: 'farm' });
    this.decide();
  }
  private setPlan(p: Plan): void { if (p.type !== this.plan.type) this.since = this.game.time; this.plan = p; }

  private threatened(): Plan | null {
    const g = this.game;
    let worst: { b: Building; score: number } | null = null;
    for (const b of [...g.towers, ...g.barracks, ...g.ancients] as Building[]) {
      if (b.team !== this.team || !b.alive || !b.vulnerable) continue;
      const tier = b.kind === 'tower' ? (b as unknown as { tier: number }).tier : 4;
      if (g.age < LANING_ENDS && tier === 1) continue;
      const foes = g.heroes.filter((h) => h.team === this.foe && h.alive && dist(h.pos, b.pos) < 1900 && g.vision.canSee(this.team, h)).length;
      const creeps = g.unitsInRadius(b.pos, 1100, (u) => u.kind === 'creep' && u.team === this.foe).length;
      if (tier < 3 && foes < 2) continue;
      if (foes === 0 && creeps < 3) continue;
      const score = foes * 2 + creeps * 0.4 + tier * 1.5 + (b.kind === 'ancient' ? 6 : 0) + (g.time - b.lastDamagedAt < 3 ? 3 : 0);
      if (!worst || score > worst.score) worst = { b, score };
    }
    if (!worst || worst.score < 5) return null;
    const b = worst.b, line = LANES.reduce((x, y) => (distTo(this.path(x), b.pos) <= distTo(this.path(y), b.pos) ? x : y));
    const home = g.map.ancients[this.team];
    if (b.kind === 'tower' && g.time >= g.glyphReadyAt[this.team] && b.hp / b.stats.maxHp < 0.45 && g.time - b.lastDamagedAt < 1.5) g.fortify(this.team);
    return { type: 'defend', lane: line, pos: { x: lerp(b.pos.x, home.x, 0.06), y: lerp(b.pos.y, home.y, 0.06) } };
  }

  private decide(): void {
    const g = this.game, t = g.time;
    const mine = g.heroesOf(this.team), foes = g.heroesOf(this.foe);
    const alive = mine.filter((h) => h.alive), foesAlive = foes.filter((h) => h.alive);
    const might = (list: Hero[]) => list.reduce((s, h) => s + power(h), 0);
    const edge = might(alive) / Math.max(1, might(foesAlive)), numbers = alive.length - foesAlive.length;
    const healthy = alive.filter((h) => h.hp / h.stats.maxHp > 0.6).length;

    if (this.plan.type === 'push') {
      const age = t - this.since;
      if ((edge < 0.85 && numbers <= 0) || alive.length < 3 || healthy < 3 || age > (g.age > 1500 ? 170 : 110)) { this.regroupUntil = t + (g.age > 1500 ? 15 : 45); this.setPlan({ type: 'farm' }); return; }
      return this.setPlan(this.pushPlan(numbers));
    }
    if (this.plan.type === 'boss') {
      if (!this.plan.boss.alive || alive.length < 4 || edge < 0.8 || t - this.since > 75) this.setPlan({ type: 'farm' });
      return;
    }
    if (g.age < LANING_ENDS && numbers < 3) return this.setPlan({ type: 'lane' });

    // A won fight buys time: take the boss when it is up, a building otherwise.
    const wonFight = numbers >= 2 && healthy >= 3;
    const prey = g.lair.prey(this.team);
    if (prey && healthy >= 4 && (wonFight || (numbers >= 0 && edge > 1.1)) && t > this.regroupUntil) return this.setPlan({ type: 'boss', pos: prey.pos, boss: prey });
    if (wonFight) return this.setPlan(this.pushPlan(numbers));
    const late = Math.min(0.4, Math.max(0, (g.age - 1260) / 2000));
    if (t > this.regroupUntil && healthy >= 4 && edge > 1.18 - late && g.age > 780) return this.setPlan(this.pushPlan(numbers));
    this.setPlan({ type: 'farm' });
  }

  private pushPlan(numbers: number): Plan {
    const g = this.game;
    const options = LANES.map((lane) => {
      const front = this.front(lane);
      const target = ([...g.towers, ...g.barracks] as Building[]).filter((b) => b.team === this.foe && b.alive && b.vulnerable && ((b as unknown as { lane: string }).lane === lane))
        .sort((a, b) => dist(a.pos, front.pos) - dist(b.pos, front.pos))[0] ?? this.finalTarget();
      const tier = target?.kind === 'tower' ? (target as unknown as { tier: number }).tier : 4;
      const keep = this.plan.type === 'push' && this.plan.lane === lane ? 2.5 : 0;
      // Late on, five heroes down the middle is the shortest way to end it.
      const mid = lane === 'mid' && g.age > 1500 && numbers >= 0 ? 1 : 0;
      return { lane, target, score: front.share * 3 - tier * 0.9 + keep + mid + (target ? 0 : -10) };
    }).sort((a, b) => b.score - a.score);
    const { lane, target } = options[0];
    return { type: 'push', lane, target, pos: this.front(lane).pos };
  }
  private finalTarget(): Building | null {
    const g = this.game;
    return g.towers.find((t) => t.team === this.foe && t.tier === 4 && t.alive && t.vulnerable) ?? g.ancients.find((a) => a.team === this.foe && a.vulnerable) ?? null;
  }
}

function distTo(line: Vec2[], p: Vec2): number { return dist(pointOn(line, shareOn(line, p)), p); }
export function shareOn(line: Vec2[], p: Vec2): number {
  let total = 0, best = Infinity, at = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const a = line[i], b = line[i + 1], len = dist(a, b);
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (len * len)));
    const d = Math.hypot(p.x - lerp(a.x, b.x, t), p.y - lerp(a.y, b.y, t));
    if (d < best) { best = d; at = total + len * t; }
    total += len;
  }
  return at / total;
}
export function pointOn(line: Vec2[], share: number): Vec2 {
  let total = 0;
  for (let i = 0; i + 1 < line.length; i++) total += dist(line[i], line[i + 1]);
  let left = Math.max(0, Math.min(1, share)) * total;
  for (let i = 0; i + 1 < line.length; i++) {
    const len = dist(line[i], line[i + 1]);
    if (left <= len) return { x: lerp(line[i].x, line[i + 1].x, left / len), y: lerp(line[i].y, line[i + 1].y, left / len) };
    left -= len;
  }
  return { ...line[line.length - 1] };
}

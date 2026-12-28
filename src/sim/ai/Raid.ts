import type { Game } from '../Game';
import type { Hero } from '../units/Hero';
import type { Team } from '../core/types';
import { dist, type Vec2 } from '../core/math';
import { power } from './BotContext';

/** One enemy a few teammates have agreed to kill together. */
export interface Raid { target: Hero; crew: Set<Hero>; pos: Vec2; started: number; seenAt: number; ready: boolean }

const TOWER_REACH = 950, FIGHT = 1500;

/** Picks who gets ganked, who goes, and when they all jump. Separate from the team's plan, so lanes and pushes carry on around it. */
export class RaidPlanner {
  raid: Raid | null = null;
  started = 0; won = 0;
  private nextAt = 150;
  constructor(private readonly game: Game, private readonly team: Team.Mountain | Team.Deep) {}

  update(): void {
    const g = this.game, r = this.raid;
    if (!r) { if (g.age > this.nextAt) this.look(); return; }
    if (!r.target.alive) { this.won++; return this.end(12); }
    if (g.vision.canSee(this.team, r.target)) { r.pos = { ...r.target.pos }; r.seenAt = g.time; }
    for (const h of r.crew) if (!h.alive || h.hp / h.stats.maxHp < 0.35) r.crew.delete(h);
    if (r.crew.size < 2 && !r.ready || !r.crew.size || g.time - r.seenAt > 5 || g.time - r.started > 24 || this.covered(r.target) || this.odds(r.target, [...r.crew]) < 1.05) return this.end(r.ready ? 20 : 12);
    // Wait just out of sight until two are close enough to strike at once.
    const close = this.mates().filter((h) => dist(h.pos, r.pos) < FIGHT).length;
    if (close >= Math.min(2, r.crew.size)) r.ready = true;
  }
  private end(rest: number): void { this.raid = null; this.nextAt = this.game.age + rest * this.game.pace.aging; }
  private mates(): Hero[] { return this.game.heroesOf(this.team).filter((h) => h.alive); }
  private covered(t: Hero): boolean { return this.game.age < 1800 && this.game.towers.some((x) => x.team === t.team && x.alive && dist(x.pos, t.pos) < TOWER_REACH); }
  private odds(t: Hero, crew: Hero[]): number {
    const g = this.game, ours = new Set([...crew, ...this.mates().filter((h) => dist(h.pos, t.pos) < FIGHT)]);
    const theirs = g.heroes.filter((h) => h.team === t.team && h.alive && (h === t || (dist(h.pos, t.pos) < FIGHT + 300 && g.vision.canSee(this.team, h))));
    return [...ours].reduce((s, h) => s + power(h), 0) / Math.max(1, theirs.reduce((s, h) => s + power(h), 0));
  }
  private look(): void {
    const g = this.game, late = g.age > 900, reach = 12, most = late ? 5 : 3;
    const free = this.mates().filter((h) => h.controller && h.level >= 3 && !h.inFountain && h.hp / h.stats.maxHp > 0.5 && h.mana / Math.max(1, h.stats.maxMana) > 0.25);
    let best: { target: Hero; crew: Hero[]; score: number } | null = null;
    for (const t of g.heroes) {
      if (t.team === this.team || !t.alive || !g.vision.canSee(this.team, t) || this.covered(t)) continue;
      const eta = (h: Hero) => dist(h.pos, t.pos) / h.stats.moveSpeed, crew = free.filter((h) => eta(h) < reach).sort((a, b) => eta(a) - eta(b)).slice(0, most);
      if (crew.length < 2) continue;
      const odds = this.odds(t, crew); if (odds < 1.35) continue;
      const score = Math.min(3, odds) + (1 - t.hp / t.stats.maxHp) * 1.5 + t.score.streak * 0.15 - eta(crew[1]) * 0.12;
      if (!best || score > best.score) best = { target: t, crew, score };
    }
    if (!best) return;
    this.started++;
    this.raid = { target: best.target, crew: new Set(best.crew), pos: { ...best.target.pos }, started: g.time, seenAt: g.time, ready: false };
  }
}

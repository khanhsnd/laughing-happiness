import type { Game } from '../Game';
import type { Unit } from '../units/Unit';
import { Flag, Team } from '../core/types';
import { dist2, type Vec2 } from '../core/math';

export const FOG_N = 96;

/** Who can see whom, plus the fog grid for drawing. Trees and higher ground block sight. */
export class Vision {
  private readonly seen: [Set<number>, Set<number>] = [new Set(), new Set()];
  private readonly lastSeen: [Map<number, { pos: Vec2; time: number }>, Map<number, { pos: Vec2; time: number }>] = [new Map(), new Map()];
  readonly fog: [Uint8Array, Uint8Array] = [new Uint8Array(FOG_N * FOG_N), new Uint8Array(FOG_N * FOG_N)];
  readonly explored: [Uint8Array, Uint8Array] = [new Uint8Array(FOG_N * FOG_N), new Uint8Array(FOG_N * FOG_N)];
  /** The view asks for the fog of one team only. Headless matches skip it. */
  fogFor: Team | null = null;
  revealAll = false;
  private nextUpdate = -Infinity; private nextFog = -Infinity;
  private readonly temporary: { team: Team; pos: Vec2; radius: number; until: number; trueSight: boolean }[] = [];

  constructor(private readonly game: Game) {}

  elevationAt(p: Vec2): number { return this.game.nav.elevation[this.game.nav.index(p)]; }

  canSee(team: Team, u: Unit): boolean {
    if (u.team === team || this.revealAll) return true;
    if (team === Team.Neutral) return !u.hasFlag(Flag.Invisible);
    if (u.isStructure) return true;
    return this.seen[team].has(u.id);
  }
  lastKnown(team: Team, u: Unit): { pos: Vec2; time: number } | null {
    if (team === Team.Neutral) return null;
    return this.lastSeen[team].get(u.id) ?? null;
  }
  reveal(team: Team, pos: Vec2, radius: number, seconds: number, trueSight = false): void {
    this.temporary.push({ team, pos: { ...pos }, radius, until: this.game.time + seconds, trueSight });
  }
  isPointVisible(team: Team, p: Vec2): boolean {
    if (team === Team.Neutral || this.revealAll) return true;
    const g = this.game;
    for (const s of g.units) if (s.team === team && s.alive && this.sees(s, p)) return true;
    return this.temporary.some((t) => t.team === team && dist2(t.pos, p) < t.radius ** 2);
  }

  radiusOf(u: Unit): number {
    if (u.kind === 'barracks') return 500;
    return (this.game.isDay ? u.base.dayVision : u.base.nightVision) + u.stats.visionBonus;
  }
  private sees(s: Unit, p: Vec2): boolean { const r = this.radiusOf(s); return dist2(s.pos, p) <= r * r && this.clear(s.pos, p, s.kind === 'courier' || s.isStructure); }

  /** Samples the line for trees and for ground above the viewer. */
  clear(a: Vec2, b: Vec2, flying = false): boolean {
    if (flying) return true;
    const nav = this.game.nav, h = this.elevationAt(a), dx = b.x - a.x, dy = b.y - a.y;
    const n = Math.ceil(Math.hypot(dx, dy) / 110);
    for (let i = 1; i < n; i++) {
      const c = nav.index({ x: a.x + (dx * i) / n, y: a.y + (dy * i) / n });
      if (nav.opaque[c] || nav.elevation[c] > h) return false;
    }
    return nav.elevation[nav.index(b)] <= h;
  }

  update(): void {
    const g = this.game;
    if (g.time >= this.nextUpdate) { this.nextUpdate = g.time + 0.2; this.recompute(); }
    if (this.fogFor !== null && g.time >= this.nextFog) { this.nextFog = g.time + 0.25; this.computeFog(this.fogFor as 0 | 1); }
  }

  private recompute(): void {
    const g = this.game;
    for (let i = this.temporary.length - 1; i >= 0; i--) if (this.temporary[i].until < g.time) this.temporary.splice(i, 1);
    for (const team of [0, 1] as const) {
      const set = this.seen[team]; set.clear();
      const eyes = g.units.filter((u) => u.alive && u.team === team && u.kind !== 'barracks');
      const seers = eyes.filter((u) => u.kind === 'tower' || u.kind === 'fountain' || (u.kind === 'ward' && u.visual.endsWith('seer')) || u.findModifier('truesight'));
      for (const u of g.units) {
        if (!u.alive || u.team === team || u.isStructure || u.hasFlag(Flag.Unseen)) continue;
        if (u.hasFlag(Flag.Invisible) && !u.hasFlag(Flag.Revealed)) {
          if (!seers.some((s) => dist2(s.pos, u.pos) < 900 * 900) && !this.temporary.some((t) => t.team === team && t.trueSight && dist2(t.pos, u.pos) < t.radius ** 2)) continue;
        }
        if (u.hasFlag(Flag.Revealed) || g.time - u.lastAttackedHeroAt < 0.3 || eyes.some((s) => this.sees(s, u.pos)) || this.temporary.some((t) => t.team === team && dist2(t.pos, u.pos) < t.radius ** 2)) {
          set.add(u.id);
          if (u.kind === 'hero') this.lastSeen[team].set(u.id, { pos: { ...u.pos }, time: g.time });
        }
      }
    }
  }

  private computeFog(team: 0 | 1): void {
    const g = this.game, fog = this.fog[team], known = this.explored[team], cell = (g.map.half * 2) / FOG_N;
    fog.fill(0);
    const mark = (p: Vec2, r: number, flying: boolean) => {
      const x0 = Math.max(0, Math.floor((p.x - r + g.map.half) / cell)), x1 = Math.min(FOG_N - 1, Math.floor((p.x + r + g.map.half) / cell));
      const y0 = Math.max(0, Math.floor((p.y - r + g.map.half) / cell)), y1 = Math.min(FOG_N - 1, Math.floor((p.y + r + g.map.half) / cell));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const i = y * FOG_N + x;
        if (fog[i]) continue;
        const c = { x: (x + 0.5) * cell - g.map.half, y: (y + 0.5) * cell - g.map.half };
        if (dist2(c, p) <= r * r && this.clear(p, c, flying)) { fog[i] = 255; known[i] = 255; }
      }
    };
    for (const u of g.units) if (u.alive && u.team === team) mark(u.pos, this.radiusOf(u), u.kind === 'courier' || u.isStructure);
    for (const t of this.temporary) if (t.team === team) mark(t.pos, t.radius, true);
  }
}

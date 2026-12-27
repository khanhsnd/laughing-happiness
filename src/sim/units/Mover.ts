import { Flag } from '../core/types';
import { clamp, dist, lerp, type Vec2 } from '../core/math';
import type { Unit } from './Unit';

interface ForcedMotion { from: Vec2; to: Vec2; t: number; duration: number; arc: number; onEnd?: () => void; free: boolean }

/** Walking along paths, plus motion the unit does not control such as leaps and knockbacks. */
export class Mover {
  private path: Vec2[] = [];
  private goal: Vec2 | null = null;
  private repathAt = 0;
  private forced: ForcedMotion | null = null;
  moving = false;
  private stuck = 0;
  private lastPos: Vec2 = { x: 0, y: 0 };

  constructor(private readonly unit: Unit) {}

  get isForced(): boolean { return this.forced !== null; }

  stop(): void { this.path = []; this.goal = null; this.moving = false; }

  /** Walks towards `p`. Returns true on arrival. */
  goTo(p: Vec2, dt: number, within = 20): boolean {
    const u = this.unit, now = u.game.time;
    this.moving = false;
    if (dist(u.pos, p) <= within) { this.stop(); return true; }
    if (u.hasFlag(Flag.Rooted) || u.stats.moveSpeed <= 0) return false;
    if (!this.goal || dist(this.goal, p) > 60 || (now >= this.repathAt && dist(this.goal, p) > 5) || (this.path.length === 0)) {
      this.goal = { ...p }; this.repathAt = now + 0.4;
      this.path = u.game.nav.findPath(u.pos, p);
    }
    const next = this.path[0];
    if (!next) return true;
    const d = dist(u.pos, next);
    u.face(next, dt);
    const slowTurn = Math.abs(Math.cos(u.facing - Math.atan2(next.y - u.pos.y, next.x - u.pos.x))) < 0.3 ? 0.35 : 1;
    const step = u.stats.moveSpeed * dt * slowTurn;
    this.moving = true;
    if (d <= step) {
      this.place(next); this.path.shift();
      if (this.path.length === 0) { const done = dist(u.pos, p) <= Math.max(within, 110); this.goal = null; if (done) this.moving = false; return done || dist(u.pos, next) < 1; }
      return false;
    }
    this.place({ x: u.pos.x + ((next.x - u.pos.x) / d) * step, y: u.pos.y + ((next.y - u.pos.y) / d) * step });
    this.stuck = dist(this.lastPos, u.pos) < step * 0.2 ? this.stuck + dt : 0;
    this.lastPos = { ...u.pos };
    if (this.stuck > 0.5) { this.stuck = 0; this.goal = null; this.path = []; }
    return false;
  }

  private place(p: Vec2): void {
    const u = this.unit;
    if (u.hasFlag(Flag.Phased) || u.game.nav.isFree(p) || !u.game.nav.isFree(u.pos)) { u.pos = { ...p }; return; }
    // Slide along the obstacle.
    if (u.game.nav.isFree({ x: p.x, y: u.pos.y })) u.pos = { x: p.x, y: u.pos.y };
    else if (u.game.nav.isFree({ x: u.pos.x, y: p.y })) u.pos = { x: u.pos.x, y: p.y };
  }

  /** Moves the unit over `duration` seconds regardless of its will. `arc` lifts it off the ground. */
  force(to: Vec2, duration: number, arc = 0, onEnd?: () => void): void {
    const u = this.unit;
    if (u.isStructure) return;
    u.caster.interrupt(); u.attacker.cancel(); this.stop();
    const h = u.game.map.half - 350;
    const goal = { x: clamp(to.x, -h, h), y: clamp(to.y, -h, h) };
    this.forced = { from: { ...u.pos }, to: u.game.nav.nearestFree(goal), t: 0, duration: Math.max(0.03, duration), arc, onEnd, free: true };
  }

  teleport(to: Vec2): void { this.forced = null; this.stop(); this.unit.pos = { ...this.unit.game.nav.nearestFree(to) }; }

  updateForced(dt: number): boolean {
    const f = this.forced;
    if (!f) return false;
    f.t += dt;
    const k = Math.min(1, f.t / f.duration), u = this.unit;
    u.pos = { x: lerp(f.from.x, f.to.x, k), y: lerp(f.from.y, f.to.y, k) };
    u.height = Math.sin(k * Math.PI) * f.arc;
    if (k >= 1) { this.forced = null; u.height = 0; f.onEnd?.(); }
    return true;
  }
}

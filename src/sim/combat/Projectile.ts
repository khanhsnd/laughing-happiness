import type { Game } from '../Game';
import type { Unit } from '../units/Unit';
import { dist, distToSegment, toward, vec, type Vec2 } from '../core/math';

export interface ProjectileSpec {
  /** Skin key. */
  visual: string;
  source: Unit; from: Vec2; speed: number;
  /** Homing when set, otherwise flies along `dir`. */
  target?: Unit;
  dir?: Vec2; distance?: number; radius?: number;
  /** Which units a skillshot can touch. Defaults to enemies that are not structures. */
  affects?: (u: Unit) => boolean;
  pierce?: boolean;
  dodgeable?: boolean;
  /** Ordinary attacks are not worth sidestepping. */
  isAttack?: boolean;
  onHit: (u: Unit, p: Projectile) => void;
  onEnd?: (p: Projectile) => void;
}

export class Projectile {
  private static nextId = 1;
  readonly id = Projectile.nextId++;
  pos: Vec2;
  readonly start: Vec2;
  travelled = 0;
  done = false;
  private readonly touched = new Set<number>();
  private lastTarget: Vec2 | null = null;

  constructor(private readonly game: Game, readonly spec: ProjectileSpec) { this.pos = { ...spec.from }; this.start = { ...spec.from }; }

  get linear(): boolean { return !this.spec.target; }

  update(dt: number): void {
    const step = this.spec.speed * dt;
    if (this.spec.target) return this.home(this.spec.target, step);
    const dir = this.spec.dir!, prev = this.pos;
    this.pos = vec(prev.x + dir.x * step, prev.y + dir.y * step);
    this.travelled += step;
    const r = this.spec.radius ?? 100;
    const test = this.spec.affects ?? ((u: Unit) => u.isEnemyOf(this.spec.source) && !u.isStructure);
    const hits = this.game.unitsInRadius(this.pos, r + step, (u) => u !== this.spec.source && test(u) && u.targetable && !this.touched.has(u.id))
      .filter((u) => distToSegment(u.pos, prev, this.pos) <= r + u.radius)
      .sort((a, b) => dist(a.pos, prev) - dist(b.pos, prev));
    for (const u of hits) {
      this.touched.add(u.id);
      this.spec.onHit(u, this);
      if (!this.spec.pierce) return this.finish();
    }
    if (this.travelled >= (this.spec.distance ?? 1000)) this.finish();
  }

  private home(t: Unit, step: number): void {
    if (t.alive && t.targetable) this.lastTarget = { ...t.pos };
    else if (this.spec.isAttack !== true && !t.alive) return this.finish();
    const goal = this.lastTarget;
    if (!goal) return this.finish();
    if (dist(this.pos, goal) <= step + 20) {
      this.pos = { ...goal };
      if (t.alive && t.targetable) this.spec.onHit(t, this);
      return this.finish();
    }
    this.pos = toward(this.pos, goal, step);
  }

  finish(): void { if (this.done) return; this.done = true; this.spec.onEnd?.(this); }
}

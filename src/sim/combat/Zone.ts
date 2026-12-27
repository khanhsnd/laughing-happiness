import type { Game } from '../Game';
import type { Unit } from '../units/Unit';
import type { Vec2 } from '../core/math';

export interface ZoneSpec {
  /** Skin key. */
  visual: string;
  source: Unit; pos: Vec2; radius: number;
  /** Seconds before it does anything. Bots read this to step out. */
  delay?: number;
  duration?: number; interval?: number;
  follow?: Unit;
  dangerous?: boolean;
  onStart?: (z: Zone) => void;
  onTick?: (z: Zone) => void;
  onEnd?: (z: Zone) => void;
}

/** An area on the ground that acts over time. */
export class Zone {
  private static nextId = 1;
  readonly id = Zone.nextId++;
  age = 0;
  done = false;
  private started = false;
  private nextTick = 0;

  constructor(readonly game: Game, readonly spec: ZoneSpec) {}
  get pos(): Vec2 { return this.spec.follow ? this.spec.follow.pos : this.spec.pos; }
  get delay(): number { return this.spec.delay ?? 0; }
  get life(): number { return this.delay + (this.spec.duration ?? 0); }

  enemies(heroesOnly = false): Unit[] {
    return this.game.unitsInRadius(this.pos, this.spec.radius, (u) => u.isEnemyOf(this.spec.source) && !u.isStructure && u.targetable && (!heroesOnly || u.kind === 'hero'));
  }

  update(dt: number): void {
    this.age += dt;
    if (this.age < this.delay) return;
    if (!this.started) { this.started = true; this.spec.onStart?.(this); }
    if (this.spec.interval) {
      while (this.nextTick <= this.age - this.delay && this.nextTick <= (this.spec.duration ?? 0) && !this.done) { this.nextTick += this.spec.interval; this.spec.onTick?.(this); }
    }
    if (this.age >= this.life) this.end();
  }
  end(): void { if (this.done) return; this.done = true; this.spec.onEnd?.(this); }
}

import type { Unit } from '../units/Unit';
import type { Ability } from '../abilities/Ability';
import type { DamageType } from '../core/types';
import type { StatMods } from './stats';

/** One attack on its way. Modifiers may change it before it lands and react after. */
export interface AttackContext {
  attacker: Unit; target: Unit; damage: number; crit: number; trueStrike: boolean; missed: boolean;
  /** Extra damage instances dealt with the hit. */
  bonus: { amount: number; type: DamageType }[];
}
export interface DamageContext { source: Unit | null; target: Unit; amount: number; type: DamageType; spell: boolean; reflected: boolean }

export interface ModifierHooks {
  prepareAttack?(ctx: AttackContext, self: Modifier): void;
  attackLanded?(ctx: AttackContext, self: Modifier): void;
  /** Runs after reductions. Return the damage left over. */
  absorb?(ctx: DamageContext, self: Modifier): number;
  damaged?(ctx: DamageContext, self: Modifier): void;
  dealt?(ctx: DamageContext, self: Modifier): void;
  abilityUsed?(ability: Ability, self: Modifier): void;
  /** Return true to cancel a targeted enemy spell. */
  blockSpell?(self: Modifier): boolean;
  killed?(victim: Unit, self: Modifier): void;
  preventDeath?(self: Modifier): boolean;
  tick?(self: Modifier): void;
  removed?(self: Modifier, expired: boolean): void;
}

export interface AuraSpec { radius: number; affects: 'ally' | 'enemy'; heroesOnly?: boolean; make: () => ModifierSpec }

export interface ModifierSpec {
  id: string;
  name?: string;
  duration?: number;
  source?: Unit | null;
  debuff?: boolean;
  /** Can be removed by basic dispels. Default true for timed modifiers. */
  dispellable?: boolean;
  piercesImmunity?: boolean;
  /** refresh: replace and restart. count: add a stack and restart. independent: coexist. */
  stacking?: 'refresh' | 'count' | 'independent';
  maxStacks?: number;
  stats?: StatMods | ((self: Modifier) => StatMods);
  flags?: number;
  interval?: number;
  aura?: AuraSpec;
  hooks?: ModifierHooks;
  icon?: string;
  /** Skin key for the effect worn by the unit. */
  visual?: string;
}

export class Modifier {
  readonly id: string;
  remaining: number;
  readonly duration: number;
  stacks = 1;
  /** Free slot for a modifier's own number, such as shield strength. */
  value = 0;
  owner!: Unit;
  private tickIn: number;
  dead = false;

  constructor(readonly spec: ModifierSpec) {
    this.id = spec.id;
    this.duration = spec.duration ?? Infinity;
    this.remaining = this.duration;
    this.tickIn = spec.interval ?? 0;
  }
  get flags(): number { return this.spec.flags ?? 0; }
  get source(): Unit | null { return this.spec.source ?? null; }
  get isDebuff(): boolean { return this.spec.debuff ?? false; }
  get dispellable(): boolean { return this.spec.dispellable ?? this.duration !== Infinity; }

  stats(): StatMods | null {
    const s = this.spec.stats;
    if (!s) return null;
    return typeof s === 'function' ? s(this) : s;
  }

  update(dt: number): void {
    if (this.spec.interval) {
      this.tickIn -= dt;
      while (this.tickIn <= 0 && !this.dead) {
        this.tickIn += this.spec.interval;
        if (this.spec.aura) this.pulseAura(this.spec.aura);
        this.spec.hooks?.tick?.(this);
      }
    }
    this.remaining -= dt;
  }

  private pulseAura(aura: AuraSpec): void {
    const o = this.owner;
    if (!o.alive) return;
    for (const u of o.game.unitsInRadius(o.pos, aura.radius, (t) => !t.isStructure || !aura.heroesOnly)) {
      if ((aura.affects === 'ally') !== (u.team === o.team) || (aura.heroesOnly && u.kind !== 'hero') || u.kind === 'ward' || u.kind === 'courier') continue;
      u.addModifier({ ...aura.make(), duration: 0.9, source: o, dispellable: false, debuff: aura.affects === 'enemy' });
    }
  }
}

import type { Unit } from '../units/Unit';
import type { Hero } from '../units/Hero';
import type { Ability, CastTarget } from '../abilities/Ability';
import type { Projectile } from '../combat/Projectile';
import type { Zone } from '../combat/Zone';
import type { DamageType, Team } from './types';
import type { Vec2 } from './math';

/** A purely visual cue. The simulation names what happened; the view decides how it looks. */
export interface FxEvent {
  name: string; pos: Vec2; to?: Vec2; radius?: number; duration?: number; unit?: Unit; target?: Unit; points?: Vec2[];
}

/** Everything the simulation tells the outside world. Views, HUD and audio only listen. */
export interface SimEvents {
  unitSpawned: { unit: Unit };
  unitRemoved: { unit: Unit };
  unitDied: { unit: Unit; killer: Unit | null };
  damage: { target: Unit; source: Unit | null; amount: number; type: DamageType; crit: boolean; spell: boolean };
  heal: { target: Unit; amount: number };
  miss: { target: Unit; source: Unit };
  attackStart: { unit: Unit; target: Unit; windup: number };
  attackLanded: { unit: Unit; target: Unit; ranged: boolean };
  castStart: { unit: Unit; ability: Ability; target: CastTarget };
  abilityCast: { unit: Unit; ability: Ability; target: CastTarget };
  fx: FxEvent;
  projectileSpawned: { projectile: Projectile };
  projectileRemoved: { projectile: Projectile };
  zoneSpawned: { zone: Zone };
  zoneRemoved: { zone: Zone };
  heroKilled: { victim: Hero; killer: Unit | null; assists: Hero[]; gold: number; firstBlood: boolean; streakEnded: number };
  gold: { hero: Hero; amount: number; pos: Vec2; reason: 'lastHit' | 'kill' | 'bounty' | 'building' };
  deny: { unit: Unit; by: Unit };
  levelUp: { hero: Hero };
  buildingDestroyed: { unit: Unit; killer: Unit | null };
  announce: { text: string; team?: Team; tone: 'good' | 'bad' | 'neutral' | 'epic' };
  itemBought: { hero: Hero; itemId: string };
  runeSpawned: { id: number; type: string; pos: Vec2 };
  runeTaken: { id: number; type: string; hero: Hero };
  gameOver: { winner: Team };
}

type Handler<T> = (e: T) => void;

export class EventBus {
  private handlers = new Map<keyof SimEvents, Handler<never>[]>();

  on<K extends keyof SimEvents>(type: K, fn: Handler<SimEvents[K]>): () => void {
    const list = this.handlers.get(type) ?? [];
    list.push(fn as Handler<never>);
    this.handlers.set(type, list);
    return () => { const i = list.indexOf(fn as Handler<never>); if (i >= 0) list.splice(i, 1); };
  }

  emit<K extends keyof SimEvents>(type: K, event: SimEvents[K]): void {
    const list = this.handlers.get(type);
    if (list) for (const fn of list) (fn as Handler<SimEvents[K]>)(event);
  }
}

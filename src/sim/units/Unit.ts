import type { Game } from '../Game';
import type { Ability, CastTarget } from '../abilities/Ability';
import { Flag, Team, type UnitKind } from '../core/types';
import { angleDiff, angleTo, clamp, dist, type Vec2 } from '../core/math';
import { Modifier, type ModifierSpec } from '../combat/Modifier';
import { computeStats, type BaseStats, type StatMods, type Stats } from '../combat/stats';
import { Mover } from './Mover';
import { Attacker } from './Attacker';
import { Caster } from './Caster';

export type Order =
  | { type: 'idle' } | { type: 'hold' }
  | { type: 'move'; pos: Vec2 } | { type: 'follow'; target: Unit }
  | { type: 'attack'; target: Unit } | { type: 'attackMove'; pos: Vec2 }
  | { type: 'cast'; ability: Ability; target: CastTarget };

export interface UnitInit { team: Team; pos: Vec2; name: string; visual: string; base: BaseStats; radius?: number; level?: number }

/** Something that decides what a unit does. Players, bots and creep brains all fit here. */
export interface Controller { update(dt: number): void }

export abstract class Unit {
  readonly id: number;
  abstract readonly kind: UnitKind;
  readonly name: string;
  /** Skin key. The simulation never knows what it points to. */
  readonly visual: string;
  readonly team: Team;
  pos: Vec2;
  /** Height above the ground during leaps and knock-ups. */
  height = 0;
  facing: number;
  readonly radius: number;
  readonly base: BaseStats;
  level: number;
  hp: number; mana: number;
  alive = true;
  modifiers: Modifier[] = [];
  controller: Controller | null = null;
  order: Order = { type: 'idle' };
  queue: Order[] = [];
  readonly mover: Mover; readonly attacker: Attacker; readonly caster: Caster;
  lastHitBy: Unit | null = null; lastDamagedAt = -99; lastHeroDamageAt = -99; lastAttackedHeroAt = -99; lastAttackedHero: Unit | null = null;
  private statsCache: Stats | null = null;
  private flagsCache = -1;

  constructor(readonly game: Game, init: UnitInit) {
    this.id = game.newId(); this.team = init.team; this.pos = { ...init.pos }; this.name = init.name; this.visual = init.visual; this.base = init.base;
    this.radius = init.radius ?? 24; this.level = init.level ?? 1;
    this.facing = init.team === Team.Deep ? Math.PI * 0.75 : -Math.PI / 4;
    this.mover = new Mover(this); this.attacker = new Attacker(this); this.caster = new Caster(this);
    this.hp = this.stats.maxHp; this.mana = this.stats.maxMana;
  }

  // --- identity
  get isStructure(): boolean { return this.kind === 'tower' || this.kind === 'barracks' || this.kind === 'ancient' || this.kind === 'fountain'; }
  get isRanged(): boolean { return this.base.projectileSpeed > 0; }
  isEnemyOf(o: Unit): boolean { return this.team !== o.team; }
  get targetable(): boolean { return this.alive && !this.hasFlag(Flag.Invulnerable | Flag.Unseen); }
  talentBonus(_ability: string, _key: string): number { return 0; }

  // --- stats and modifiers
  get stats(): Stats {
    if (!this.statsCache) {
      const mods: StatMods[] = [];
      for (const m of this.modifiers) { const s = m.stats(); if (s) mods.push(s); }
      this.collectStats(mods);
      this.statsCache = computeStats(this.base, this.level, mods);
    }
    return this.statsCache;
  }
  protected collectStats(_into: StatMods[]): void {}
  /** Drops the cached stats. Health and mana keep their share of the new maximum. */
  invalidate(): void {
    const old = this.statsCache;
    this.statsCache = null; this.flagsCache = -1;
    if (old && this.alive) {
      const s = this.stats;
      if (s.maxHp !== old.maxHp) this.hp = Math.max(1, this.hp * (s.maxHp / old.maxHp));
      if (s.maxMana !== old.maxMana && old.maxMana > 0) this.mana *= s.maxMana / old.maxMana;
    }
  }
  hasFlag(mask: number): boolean {
    if (this.flagsCache < 0) { this.flagsCache = 0; for (const m of this.modifiers) this.flagsCache |= m.flags; }
    return (this.flagsCache & mask) !== 0;
  }
  findModifier(id: string): Modifier | undefined { return this.modifiers.find((m) => m.id === id); }

  addModifier(spec: ModifierSpec, force = false): Modifier | null {
    if (!force) {
      if (!this.alive) return null;
      if (spec.debuff && this.hasFlag(Flag.Invulnerable) && spec.source !== this) return null;
      if (spec.debuff && this.hasFlag(Flag.MagicImmune) && !spec.piercesImmunity && spec.source !== this) return null;
      if (spec.debuff && this.isStructure) return null;
    }
    let duration = spec.duration;
    if (spec.debuff && duration !== undefined && this.stats.statusResist > 0 && spec.source !== this) duration *= 1 - this.stats.statusResist;
    const mode = spec.stacking ?? 'refresh';
    const same = mode === 'independent' ? undefined : this.findModifier(spec.id);
    if (same) {
      if (mode === 'count') {
        same.stacks = Math.min(spec.maxStacks ?? 99, same.stacks + 1);
        same.remaining = duration ?? Infinity;
        this.invalidate();
        return same;
      }
      // A weaker disable never shortens a stronger one.
      if (same.remaining > (duration ?? Infinity) && !spec.aura) return same;
      if (spec.duration !== undefined && !spec.hooks && typeof spec.stats !== 'function' && same.spec.stats === spec.stats) { same.remaining = duration!; return same; }
      if (spec.dispellable === false && spec.duration === 0.9) { same.remaining = duration!; return same; }
      this.removeModifier(same);
    }
    const m = new Modifier({ ...spec, duration });
    m.owner = this;
    this.modifiers.push(m);
    this.invalidate();
    if (m.flags & (Flag.Stunned | Flag.Hexed)) { this.caster.interrupt(); this.attacker.cancel(); }
    else if (m.flags & Flag.Silenced) this.caster.interrupt();
    else if (m.flags & Flag.Disarmed) this.attacker.cancel();
    return m;
  }
  removeModifier(m: Modifier, expired = false): void {
    const i = this.modifiers.indexOf(m);
    if (i < 0) return;
    this.modifiers.splice(i, 1); m.dead = true;
    this.invalidate();
    m.spec.hooks?.removed?.(m, expired);
  }
  removeById(id: string): void { const m = this.findModifier(id); if (m) this.removeModifier(m); }
  dispel(what: 'debuffs' | 'buffs', strong = false): void {
    for (const m of [...this.modifiers]) {
      if (!m.dispellable || m.isDebuff !== (what === 'debuffs')) continue;
      if (!strong && m.flags & (Flag.Stunned | Flag.Hexed)) continue;
      this.removeModifier(m);
    }
  }

  // --- orders
  issue(order: Order, queued = false): void {
    if (!this.alive) return;
    if (queued && this.order.type !== 'idle') { this.queue.push(order); return; }
    this.queue = [];
    this.setOrder(order);
  }
  private setOrder(order: Order): void {
    if (order.type === 'attack' && this.order.type === 'attack' && this.order.target === order.target) return;
    this.caster.interrupt(true);
    if (order.type !== 'attack' || this.attacker.target !== order.target) this.attacker.cancel();
    this.mover.stop();
    this.order = order;
  }
  finishOrder(): void { this.mover.stop(); this.order = this.queue.shift() ?? { type: 'idle' }; }

  // --- life
  heal(amount: number, quiet = false): void {
    if (!this.alive || amount <= 0 || this.isStructure) return;
    const before = this.hp;
    this.hp = Math.min(this.stats.maxHp, this.hp + amount * (1 + this.stats.healAmp));
    if (!quiet && this.hp - before > 1) this.game.events.emit('heal', { target: this, amount: this.hp - before });
  }
  noteDamage(source: Unit | null, _amount: number): void {
    this.lastDamagedAt = this.game.time;
    if (!source) return;
    this.lastHitBy = source;
    if (source.kind === 'hero') this.lastHeroDamageAt = this.game.time;
    if (this.kind === 'hero' && source.kind === 'hero') { source.lastAttackedHeroAt = this.game.time; source.lastAttackedHero = this; }
  }
  /** Last chance for a unit type to change incoming damage, for example fortified buildings. */
  scaleIncoming(amount: number, _source: Unit | null, _spell: boolean): number { return amount; }
  die(killer: Unit | null): void {
    if (!this.alive) return;
    for (const m of [...this.modifiers]) if (m.spec.hooks?.preventDeath?.(m)) return;
    this.alive = false; this.hp = 0;
    this.caster.interrupt(); this.attacker.cancel(); this.mover.stop();
    this.order = { type: 'idle' }; this.queue = [];
    if (killer) for (const m of [...killer.modifiers]) m.spec.hooks?.killed?.(this, m);
    this.onDeath(killer);
    this.game.events.emit('unitDied', { unit: this, killer });
  }
  protected onDeath(_killer: Unit | null): void {}

  // --- per tick
  update(dt: number): void {
    if (!this.alive) return;
    const s = this.stats;
    if (this.hp < s.maxHp && !this.isStructure) this.hp = Math.min(s.maxHp, this.hp + s.hpRegen * dt);
    if (this.mana < s.maxMana) this.mana = Math.min(s.maxMana, this.mana + s.manaRegen * dt);
    this.updateModifiers(dt);
    if (!this.alive) return;
    this.attacker.tick(dt);
    if (this.mover.updateForced(dt)) return;
    if (this.hasFlag(Flag.Stunned)) { this.mover.stop(); return; }
    this.controller?.update(dt);
    if (!this.alive || this.caster.update(dt)) return;
    this.act(dt);
  }
  private updateModifiers(dt: number): void {
    let expired = false;
    const list = this.modifiers;
    for (let i = 0; i < list.length; i++) { const m = list[i]; m.update(dt); if (!this.alive) return; if (m.remaining <= 0) expired = true; }
    if (expired) for (const m of [...this.modifiers]) if (m.remaining <= 0) this.removeModifier(m, true);
  }

  protected act(dt: number): void {
    const o = this.order;
    switch (o.type) {
      case 'idle': this.idle(dt); break;
      case 'hold': { const t = this.attacker.nearestEnemy(this.stats.attackRange); if (t) this.attacker.engage(t, dt, false); break; }
      case 'move': if (this.mover.goTo(o.pos, dt)) this.finishOrder(); break;
      case 'follow':
        if (!o.target.alive) this.finishOrder();
        else if (dist(o.target.pos, this.pos) > 200) this.mover.goTo(o.target.pos, dt);
        break;
      case 'attack':
        if (!this.attacker.canTarget(o.target)) this.finishOrder(); else this.attacker.engage(o.target, dt, true);
        break;
      case 'attackMove': {
        const t = this.attacker.currentOrNearest(Math.max(700, this.stats.attackRange + 150));
        if (t) this.attacker.engage(t, dt, true); else if (this.mover.goTo(o.pos, dt)) this.finishOrder();
        break;
      }
      case 'cast': this.caster.approach(o.ability, o.target, dt); break;
    }
  }
  protected idle(dt: number): void {
    if (this.kind !== 'hero' || this.hasFlag(Flag.Invisible)) return;
    const t = this.attacker.nearestEnemy(this.stats.attackRange + 80);
    if (t) this.attacker.engage(t, dt, false);
  }

  /** Turns towards a point. True once close enough to act. */
  face(p: Vec2, dt: number): boolean {
    const want = angleTo(this.pos, p), d = angleDiff(this.facing, want);
    const step = (this.base.turnRate / 0.033) * dt;
    this.facing += clamp(d, -step, step);
    return Math.abs(angleDiff(this.facing, want)) < 0.25;
  }
}

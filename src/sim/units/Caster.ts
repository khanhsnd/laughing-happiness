import { Flag } from '../core/types';
import { dist, type Vec2 } from '../core/math';
import type { Ability, CastTarget } from '../abilities/Ability';
import type { Unit } from './Unit';

/** Walk into range, turn, wind up, fire, and channel if the skill asks for it. */
export class Caster {
  private pending: { ability: Ability; target: CastTarget; left: number } | null = null;
  channel: { ability: Ability; elapsed: number; total: number } | null = null;

  constructor(private readonly unit: Unit) {}
  get busy(): boolean { return this.pending !== null || this.channel !== null; }
  get casting(): Ability | null { return this.pending?.ability ?? this.channel?.ability ?? null; }

  interrupt(_byOrder = false): void {
    this.pending = null;
    const c = this.channel;
    this.channel = null;
    if (c) c.ability.channelEnd(false);
  }

  approach(ability: Ability, target: CastTarget, dt: number): void {
    const u = this.unit;
    if (!ability.ready() || ability.rejects(target)) { u.finishOrder(); return; }
    const at: Vec2 | undefined = target.unit?.pos ?? target.point;
    if (at && ability.castRange > 0 && target.unit !== u) {
      if (dist(at, u.pos) > ability.castRange + (target.unit?.radius ?? 0) + u.radius) { u.mover.goTo(at, dt, 10); return; }
      if (dist(at, u.pos) > 5 && !u.face(at, dt)) return;
    }
    u.mover.stop();
    this.pending = { ability, target, left: ability.castPoint };
    u.game.events.emit('castStart', { unit: u, ability, target });
    if (ability.castPoint <= 0) this.fire();
  }

  /** Returns true while the unit is busy casting. */
  update(dt: number): boolean {
    if (this.channel) {
      const c = this.channel;
      c.elapsed += dt;
      c.ability.channelTick(c.elapsed, dt);
      if (this.channel === c && c.elapsed >= c.total) { this.channel = null; c.ability.channelEnd(true); this.unit.finishOrder(); }
      return true;
    }
    if (!this.pending) return false;
    this.pending.left -= dt;
    if (this.pending.left <= 0) this.fire();
    return true;
  }

  private fire(): void {
    const { ability, target } = this.pending!, u = this.unit;
    this.pending = null;
    if (!ability.ready() || ability.rejects(target)) { u.finishOrder(); return; }
    u.finishOrder();
    this.release(ability, target);
    if (ability.channelTime > 0 && u.alive) this.channel = { ability, elapsed: 0, total: ability.channelTime };
  }

  private release(ability: Ability, target: CastTarget): void {
    const u = this.unit;
    ability.spend();
    if (u.hasFlag(Flag.Invisible) && ability.def.id !== 'eelfang.veil') for (const m of [...u.modifiers]) if (m.flags & Flag.Invisible && m.id !== 'veil') u.removeModifier(m);
    u.game.events.emit('abilityCast', { unit: u, ability, target });
    const t = target.unit;
    const blocked = t && t.isEnemyOf(u) && t.modifiers.some((m) => m.spec.hooks?.blockSpell?.(m));
    if (!blocked) ability.cast(target);
    else u.game.events.emit('fx', { name: 'spellBlock', pos: { ...t.pos }, unit: t });
    for (const m of [...u.modifiers]) m.spec.hooks?.abilityUsed?.(ability, m);
  }
}

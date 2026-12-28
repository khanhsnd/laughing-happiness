import type { Unit } from '../units/Unit';
import type { Modifier, ModifierSpec } from '../combat/Modifier';
import type { BotContext } from '../ai/BotContext';
import { dist, type Vec2 } from '../core/math';
import { Flag } from '../core/types';

export type Targeting = 'passive' | 'none' | 'point' | 'unit' | 'toggle';
export type Affects = 'enemy' | 'ally' | 'any';
export interface CastTarget { unit?: Unit; point?: Vec2 }

export interface AbilityDef {
  id: string; name: string;
  /** `{key}` is replaced by the per-level values. */
  description: string;
  icon: { glyph: string; color: string };
  targeting: Targeting;
  affects?: Affects;
  maxLevel?: number;
  ultimate?: boolean;
  castPoint?: number;
  castRange?: number | number[];
  /** Radius shown when aiming at the ground. */
  radius?: number;
  channel?: number | number[];
  manaCost?: number[];
  cooldown?: number[];
  piercesImmunity?: boolean;
  values?: Record<string, number[]>;
  /** Heroes only when false. */
  hitsCreeps?: boolean;
}

/**
 * A skill or an item's active. Add a new one by writing a subclass; nothing in the core changes.
 * `botCast` lives next to `cast`, so whoever writes a skill also teaches bots to use it.
 */
export abstract class Ability {
  abstract readonly def: AbilityDef;
  owner!: Unit;
  level = 0;
  cooldownLeft = 0;
  cooldownTotal = 0;
  toggled = false;
  private intrinsicMod: Modifier | null = null;

  protected at(list: number | number[] | undefined, fallback = 0): number {
    if (list === undefined) return fallback;
    if (typeof list === 'number') return list;
    return list[Math.min(list.length - 1, Math.max(0, this.level - 1))];
  }
  val(key: string): number { return this.at(this.def.values?.[key]) + (this.owner?.talentBonus(this.def.id, key) ?? 0); }

  get maxLevel(): number { return this.def.maxLevel ?? (this.def.ultimate ? 3 : 4); }
  get manaCost(): number { return this.at(this.def.manaCost); }
  get cooldown(): number { return Math.max(0, this.at(this.def.cooldown) + this.owner.talentBonus(this.def.id, 'cooldown')) * (1 - this.owner.stats.cooldownReduction); }
  get castRange(): number { const r = this.at(this.def.castRange); return r > 0 ? r + this.owner.stats.castRange : 0; }
  get channelTime(): number { return this.at(this.def.channel); }
  get castPoint(): number { return this.def.castPoint ?? 0; }
  get affects(): Affects { return this.def.affects ?? 'enemy'; }
  get isPassive(): boolean { return this.def.targeting === 'passive'; }

  ready(): boolean { return this.level > 0 && !this.isPassive && this.cooldownLeft <= 0 && this.owner.mana >= this.manaCost && !this.lockedOut(); }
  protected lockedOut(): boolean { return this.owner.hasFlag(Flag.Silenced | Flag.Hexed | Flag.Stunned); }

  /** Why this target is not allowed, or null when it is. */
  rejects(t: CastTarget): string | null {
    if (this.def.targeting === 'point' && !t.point) return 'Hãy chọn một điểm';
    if (this.def.targeting !== 'unit') return null;
    const u = t.unit;
    if (!u || !u.alive || !u.targetable) return 'Hãy chọn mục tiêu';
    const enemy = u.isEnemyOf(this.owner);
    if (this.affects === 'enemy' && !enemy) return 'Phải nhắm vào kẻ địch';
    if (this.affects === 'ally' && enemy) return 'Phải nhắm vào đồng đội';
    if (u.isStructure || u.kind === 'ward') return 'Không nhắm vào đó được';
    if (this.def.hitsCreeps === false && u.kind !== 'hero') return 'Chỉ dùng lên tướng';
    if (enemy && u.hasFlag(Flag.MagicImmune) && !this.def.piercesImmunity) return 'Mục tiêu đang miễn nhiễm phép';
    if (enemy && !this.owner.game.vision.canSee(this.owner.team, u)) return 'Không nhìn thấy mục tiêu';
    return null;
  }

  spend(): void {
    this.owner.mana = Math.max(0, this.owner.mana - this.manaCost);
    this.startCooldown(this.cooldown);
  }
  startCooldown(s: number): void { this.cooldownLeft = s; this.cooldownTotal = s; }

  abstract cast(t: CastTarget): void;
  channelTick(_elapsed: number, _dt: number): void {}
  channelEnd(_completed: boolean): void {}
  onUpgrade(): void {}

  /** Permanent effect while learned or carried. */
  protected intrinsic(): ModifierSpec | null { return null; }
  refreshIntrinsic(): void {
    if (this.intrinsicMod) this.owner.removeModifier(this.intrinsicMod);
    const spec = this.level > 0 ? this.intrinsic() : null;
    this.intrinsicMod = spec ? this.owner.addModifier({ dispellable: false, ...spec }, true) : null;
  }
  detach(): void { if (this.intrinsicMod) this.owner.removeModifier(this.intrinsicMod); this.intrinsicMod = null; }

  /** Where a bot would use this right now, or null to hold it. */
  botCast(_ctx: BotContext): CastTarget | null { return null; }

  update(dt: number): void { if (this.cooldownLeft > 0) this.cooldownLeft = Math.max(0, this.cooldownLeft - dt); }

  // --- helpers shared by skills
  protected enemiesNear(p: Vec2, r: number): Unit[] {
    return this.owner.game.unitsInRadius(p, r, (u) => u.isEnemyOf(this.owner) && !u.isStructure && u.targetable);
  }
  protected alliesNear(p: Vec2, r: number, heroes = false): Unit[] {
    return this.owner.game.unitsInRadius(p, r, (u) => u.team === this.owner.team && !u.isStructure && (heroes ? u.kind === 'hero' : u.kind === 'hero' || u.kind === 'creep'));
  }
  protected hurt(target: Unit, amount: number, type: 'physical' | 'magical' | 'pure' = 'magical'): number {
    return this.owner.game.damage({ source: this.owner, target, amount, type, spell: true, piercesImmunity: this.def.piercesImmunity });
  }
  protected debuff(target: Unit, spec: ModifierSpec): Modifier | null {
    return target.addModifier({ debuff: true, source: this.owner, piercesImmunity: this.def.piercesImmunity, ...spec });
  }
  protected stun(target: Unit, duration: number): void { this.debuff(target, { id: 'stun', name: 'Choáng', duration, flags: Flag.Stunned, visual: 'stun' }); }
  protected slow(target: Unit, pct: number, duration: number, id = this.def.id + ':slow'): void {
    this.debuff(target, { id, name: 'Bị làm chậm', duration, stats: { moveSpeedPct: -pct }, visual: 'slow' });
  }
  protected fx(name: string, pos: Vec2, extra: object = {}): void { this.owner.game.events.emit('fx', { name, pos: { ...pos }, unit: this.owner, ...extra }); }
  protected inRange(u: Unit, slack = 0): boolean { return dist(u.pos, this.owner.pos) <= this.castRange + u.radius + slack; }
}

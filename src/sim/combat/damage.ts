import type { Unit } from '../units/Unit';
import { Flag, type DamageType } from '../core/types';
import type { DamageContext } from './Modifier';
import { armorMultiplier } from './stats';

export interface DamageSpec {
  source: Unit | null; target: Unit; amount: number; type: DamageType;
  spell?: boolean; crit?: boolean; reflected?: boolean; piercesImmunity?: boolean; noAmp?: boolean;
}

/** The single entry point for hurting anything. Returns the damage actually dealt. */
export function dealDamage(spec: DamageSpec): number {
  const { source, target } = spec;
  if (!target.alive || target.hasFlag(Flag.Invulnerable)) return 0;
  const spell = spec.spell ?? false;
  if (target.hasFlag(Flag.MagicImmune) && spell && spec.type === 'magical' && !spec.piercesImmunity) return 0;
  let amount = spec.amount;
  if (spell && source && !spec.noAmp) amount *= 1 + source.stats.spellAmp;
  if (spec.type === 'physical') amount *= armorMultiplier(target.stats.armor);
  if (spec.type === 'magical') amount *= 1 - target.stats.magicResist;
  if (spell && target.isStructure) amount *= 0.4;
  amount *= 1 + target.stats.damageTakenPct;
  amount = target.scaleIncoming(amount, source, spell);
  if (!spell && spec.type === 'physical' && target.stats.block > 0) amount = Math.max(amount * 0.3, amount - target.stats.block);

  const ctx: DamageContext = { source, target, amount, type: spec.type, spell, reflected: spec.reflected ?? false };
  for (const m of target.modifiers) if (m.spec.hooks?.absorb && ctx.amount > 0) ctx.amount = m.spec.hooks.absorb(ctx, m);
  if (ctx.amount <= 0) return 0;

  target.hp -= ctx.amount;
  target.noteDamage(source, ctx.amount);
  target.game.events.emit('damage', { target, source, amount: ctx.amount, type: spec.type, crit: spec.crit ?? false, spell });
  for (const m of [...target.modifiers]) m.spec.hooks?.damaged?.(ctx, m);
  if (source?.alive) {
    for (const m of [...source.modifiers]) m.spec.hooks?.dealt?.(ctx, m);
    if (spell && source.stats.spellLifesteal > 0 && !ctx.reflected) source.heal(ctx.amount * source.stats.spellLifesteal * (target.kind === 'hero' ? 1 : 0.2), true);
  }
  if (target.hp <= 0) target.die(source);
  return ctx.amount;
}

import type { Ability, CastTarget } from './Ability';
import type { BotContext } from '../ai/BotContext';
import type { Hero } from '../units/Hero';
import { Flag } from '../core/types';
import { dist } from '../core/math';

/** Shared bot habits, so most skills describe their use in one line. */
const disabled = (h: Hero) => h.hasFlag(Flag.Stunned | Flag.Hexed);
const immune = (h: Hero) => h.hasFlag(Flag.MagicImmune | Flag.Invulnerable);

/** Direct damage on one hero: finish kills, use in fights, poke when mana allows. */
export function nuke(a: Ability, c: BotContext, opts: { poke?: boolean; range?: number } = {}): Hero | null {
  const range = opts.range ?? a.castRange;
  const near = c.enemies.filter((e) => !immune(e) && dist(e.pos, c.me.pos) <= range + 40);
  const kill = near.find((e) => c.magicOn(e, a.val('damage')) >= e.hp);
  if (kill) return kill;
  if (c.fighting && c.target && near.includes(c.target)) return c.target;
  if (c.fighting && near.length && a.def.values?.damage && c.target && dist(c.target.pos, c.me.pos) > range + 300) return near[0];
  if (opts.poke !== false && !c.retreating && near.length && c.spare(a, 0.55) && c.hp > 0.5) return near[0];
  return null;
}
/** Area damage: heroes first, then whole waves when mana allows. */
export function area(a: Ability, c: BotContext, radius: number, opts: { lead?: number; range?: number; farm?: boolean; poke?: boolean } = {}): CastTarget | null {
  const range = opts.range ?? a.castRange, lead = opts.lead ?? 0;
  const heroes = c.cluster(c.enemies, range, radius, lead);
  if (heroes && (c.fighting || heroes.count >= 2)) return { point: heroes.point };
  if (heroes && c.enemies.some((e) => dist(e.pos, heroes.point) < radius && c.magicOn(e, a.val('damage')) >= e.hp)) return { point: heroes.point };
  if (heroes && opts.poke !== false && !c.retreating && c.spare(a, 0.6) && c.hp > 0.55) return { point: heroes.point };
  if (opts.farm !== false && c.clearing && c.spare(a, 0.35)) {
    const wave = c.cluster(c.creeps, range, radius);
    if (wave && wave.count >= 3) return { point: wave.point };
  }
  return null;
}
/** Hard control: chain it instead of overlapping, interrupt channels, cover an escape. */
export function disable(a: Ability, c: BotContext, range = a.castRange): Hero | null {
  const near = c.enemies.filter((e) => !immune(e) && dist(e.pos, c.me.pos) <= range + 40);
  const channelling = near.find((e) => e.caster.channel);
  if (channelling) return channelling;
  if (c.fighting && c.target && near.includes(c.target) && !disabled(c.target)) return c.target;
  if (c.retreating && c.recentlyHurt(1.5)) return near.find((e) => !disabled(e) && dist(e.pos, c.me.pos) < 550) ?? null;
  return near.find((e) => c.magicOn(e, a.val('damage')) >= e.hp) ?? null;
}
/** Big cooldowns: worth it for two heroes, or to turn or finish one. */
export function ultimate(c: BotContext, radius: number, range: number, lead = 0, damage = 0): CastTarget | null {
  const best = c.cluster(c.enemies, range, radius, lead);
  if (!best || (!c.fighting && !c.retreating)) return null;
  if (best.count >= 2) return { point: best.point };
  const e = c.enemies.find((x) => dist(x.pos, best.point) < radius);
  if (!e) return null;
  const share = e.hp / e.stats.maxHp;
  if (damage && c.magicOn(e, damage) + c.attackDps(e) * 2 > e.hp && share > 0.12) return { point: best.point };
  return share < 0.75 && share > 0.2 && (c.ratio < 1.6 || c.enemies.length === 1) && !c.retreating ? { point: best.point } : null;
}

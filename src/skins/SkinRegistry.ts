import type { EffectSkin, MapSkin, ProjectileSkin, Skin, SkinPatch, StackSource, StatusSkin, UnitSkin, ZoneSkin } from './types';

/** Answers one question: what does this id look like? Views ask it and never name a picture themselves. */
export class SkinRegistry {
  constructor(private readonly skin: Skin) {}
  get id(): string { return this.skin.id; }
  get map(): MapSkin { return this.skin.map; }
  unit(id: string): UnitSkin { return pick(this.skin.units, id); }
  rune(type: string): UnitSkin { return pick(this.skin.runes, type); }
  projectile(id: string): ProjectileSkin { return pick(this.skin.projectiles, id); }
  effect(id: string): EffectSkin | undefined { return this.skin.effects[id]; }
  zone(id: string): ZoneSkin | undefined { return this.skin.zones[id]; }
  status(id: string): StatusSkin | undefined { return this.skin.statuses[id]; }

  allStacks(): StackSource[] {
    const s = this.skin, out = new Set<StackSource>(s.preload);
    for (const u of [...Object.values(s.units), ...Object.values(s.runes)]) out.add(u.stack);
    for (const p of Object.values(s.projectiles)) if (p.stack) out.add(p.stack);
    for (const m of Object.values(s.statuses)) { if (m.stack) out.add(m.stack); if (m.replace) out.add(m.replace); }
    for (const g of [s.map.woods, s.map.litter]) for (const l of Object.values(g)) for (const x of l) out.add(x);
    return [...out];
  }
}
/** Looks for 'hero.palemoon.attack', then 'hero.palemoon', then 'hero', then 'default'. */
function pick<V>(table: Record<string, V>, id: string): V {
  for (let k = id; k; k = k.slice(0, Math.max(0, k.lastIndexOf('.')))) if (k in table) return table[k];
  return table['default'];
}
/** A new skin made of an old one plus changes. Anything not mentioned stays as it was. */
export function extendSkin(base: Skin, patch: SkinPatch): Skin {
  const out = { ...base, id: patch.id, name: patch.name } as Skin;
  for (const k of ['units', 'runes', 'projectiles', 'effects', 'zones', 'statuses', 'map'] as const) (out as unknown as Record<string, object>)[k] = { ...base[k], ...patch[k] };
  return out;
}

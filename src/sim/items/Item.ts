import type { Ability } from '../abilities/Ability';
import type { Modifier, ModifierSpec } from '../combat/Modifier';
import type { StatMods } from '../combat/stats';
import type { Hero } from '../units/Hero';
import { ITEMS } from './catalog';

export type ItemCategory = 'consumables' | 'attributes' | 'equipment' | 'accessories' | 'support' | 'caster' | 'weapons' | 'armor' | 'artifacts';

export interface ItemDef {
  id: string; name: string; cost: number; category: ItemCategory;
  icon: { glyph: string; color: string };
  description?: string;
  stats?: StatMods;
  recipe?: { parts: string[]; cost: number };
  active?: () => ItemAbility;
  /** Permanent effect while carried: auras, crits, procs. Identical ids do not stack. */
  passive?: (hero: Hero) => ModifierSpec;
  charges?: number; stacks?: boolean; consumable?: boolean; pocket?: boolean;
  stock?: { max: number; every: number; start: number };
  breaksOnDamage?: boolean;
}

/** Actives that need to know which item they belong to, for charges. */
export interface ItemAbility extends Ability { item?: Item }

export class Item {
  readonly ability: ItemAbility | null;
  charges: number;
  reserved = false;
  /** Carried parts this purchase will merge with when it arrives. */
  consumes: Item[] = [];
  private mod: Modifier | null = null;

  constructor(readonly def: ItemDef, readonly hero: Hero) {
    this.charges = def.charges ?? 0;
    this.ability = def.active?.() ?? null;
    if (this.ability) this.ability.item = this;
  }
  get worth(): number { return totalCost(this.def.id); }
  equip(): void { if (this.def.passive && !this.hero.findModifier(`item:${this.def.id}`)) this.mod = this.hero.addModifier({ dispellable: false, ...this.def.passive(this.hero), id: `item:${this.def.id}` }, true); }
  unequip(): void {
    if (!this.mod) return;
    this.hero.removeModifier(this.mod); this.mod = null;
    this.hero.inventory.slots.find((i) => i?.def.id === this.def.id)?.equip();
  }
}

export function totalCost(id: string): number {
  const d = ITEMS[id];
  return d.recipe ? d.recipe.parts.reduce((s, p) => s + totalCost(p), d.recipe.cost) : d.cost;
}

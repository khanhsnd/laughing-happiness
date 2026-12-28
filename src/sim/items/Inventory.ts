import type { Ability } from '../abilities/Ability';
import type { Hero } from '../units/Hero';
import { ITEMS } from './catalog';
import { Waystone } from './actives';
import { Item } from './Item';

export const SLOTS = 6;

export const MAX_SCROLLS = 5;
/** Six carried slots, a stash at the base, and a separate pocket for Waystone Scrolls. */
export class Inventory {
  readonly slots: (Item | null)[] = Array(SLOTS).fill(null);
  readonly stash: Item[] = [];
  readonly waystone = new Waystone();
  scrolls = 1;

  constructor(private readonly hero: Hero) { this.waystone.owner = hero; this.waystone.level = 1; }

  get actives(): Ability[] { return this.slots.flatMap((i) => (i?.ability ? [i.ability] : [])); }
  get value(): number { return [...this.slots, ...this.stash].reduce((s, i) => s + (i ? i.worth : 0), 0); }
  get freeSlots(): number { return this.slots.filter((s) => !s).length; }
  all(): Item[] { return [...this.slots.filter((i): i is Item => i !== null), ...this.stash]; }
  has(id: string): boolean { return this.slots.some((i) => i?.def.id === id); }
  owns(id: string): boolean { return this.all().some((i) => i.def.id === id); }
  find(id: string): Item | undefined { return this.slots.find((i) => i?.def.id === id) ?? undefined; }

  // --- buying
  /** Which owned items an upgrade would use up, and what is left to pay. */
  quote(id: string, pool = this.all().filter((i) => !i.reserved)): { cost: number; uses: Item[] } {
    const uses: Item[] = [];
    const price = (want: string, top: boolean): number => {
      if (!top) { const have = pool.find((i) => i.def.id === want && !uses.includes(i)); if (have) { uses.push(have); return 0; } }
      const def = ITEMS[want];
      if (!def.recipe) return def.cost;
      return def.recipe.parts.reduce((s, p) => s + price(p, false), def.recipe.cost);
    };
    return { cost: price(id, true), uses };
  }

  /** A free way back to the fight, handed out on every death. */
  giveScroll(): void { this.scrolls = Math.min(MAX_SCROLLS, this.scrolls + 1); }

  buy(id: string): boolean {
    const h = this.hero, def = ITEMS[id];
    if (!def) return false;
    if (def.pocket) {
      if (h.gold < def.cost || this.scrolls >= MAX_SCROLLS) return false;
      h.gold -= def.cost; this.scrolls++;
      return true;
    }
    if (def.stock && !h.game.shop.takeStock(h.team, def)) return false;
    const { cost, uses } = this.quote(id);
    if (h.gold < cost || (this.stash.length >= 9 && !h.inFountain)) { if (def.stock) h.game.shop.returnStock(h.team, def); return false; }
    h.gold -= cost;
    const item = new Item(def, h);
    const remote = !h.inFountain && h.alive;
    for (const part of uses) {
      const s = this.stash.indexOf(part);
      if (s >= 0) this.stash.splice(s, 1);
      else if (remote) { part.reserved = true; item.consumes.push(part); }
      else this.drop(part);
    }
    this.stash.push(item);
    if (h.inFountain) this.collectStash();
    h.game.events.emit('itemBought', { hero: h, itemId: id });
    return true;
  }

  /** The next affordable step towards an item: a part, or the item itself. */
  nextStep(id: string): string {
    const def = ITEMS[id];
    if (!def.recipe) return id;
    const pool = this.all().filter((i) => !i.reserved);
    for (const p of [...def.recipe.parts].sort((a, b) => ITEMS[a].cost - ITEMS[b].cost)) {
      const have = pool.findIndex((i) => i.def.id === p);
      if (have >= 0) { pool.splice(have, 1); continue; }
      return this.nextStep(p);
    }
    return id;
  }

  // --- carrying
  deliverable(): boolean { return this.stash.some((i) => this.fits(i)); }
  private fits(i: Item): boolean { return i.consumes.length > 0 || this.freeSlots > 0 || (i.def.stacks === true && this.has(i.def.id)); }

  collectStash(): void {
    for (const item of [...this.stash]) {
      if (!this.fits(item)) continue;
      this.stash.splice(this.stash.indexOf(item), 1);
      for (const part of item.consumes) this.drop(part);
      item.consumes = [];
      this.add(item);
    }
  }
  add(item: Item): boolean {
    if (item.def.stacks) { const same = this.find(item.def.id); if (same) { same.charges += item.charges; return true; } }
    const i = this.slots.indexOf(null);
    if (i < 0) return false;
    this.slots[i] = item;
    if (item.ability) { item.ability.owner = this.hero; item.ability.level = 1; }
    item.equip();
    this.hero.invalidate();
    return true;
  }
  drop(item: Item): void {
    const i = this.slots.indexOf(item);
    if (i >= 0) { this.slots[i] = null; item.unequip(); this.hero.invalidate(); }
    const s = this.stash.indexOf(item);
    if (s >= 0) this.stash.splice(s, 1);
  }
  sell(item: Item): void {
    if (item.reserved || !item.def.cost && !item.def.recipe) return;
    this.drop(item);
    this.hero.gold += Math.round(item.worth / 2);
  }
  swap(a: number, b: number): void { [this.slots[a], this.slots[b]] = [this.slots[b], this.slots[a]]; }
  spendCharge(item: Item): void { item.charges--; if (item.charges <= 0 && item.def.consumable) this.drop(item); }

  update(dt: number): void {
    this.waystone.update(dt);
    for (const i of this.slots) i?.ability?.update(dt);
    if (this.stash.length && this.hero.inFountain && this.hero.alive) this.collectStash();
  }
}

import type { Hero } from '../units/Hero';
import { ITEMS } from '../items/catalog';
import { SLOTS } from '../items/Inventory';
import { totalCost } from '../items/Item';

/** Follows the hero's build order, keeps scrolls and wards in stock, sells what it outgrew. */
export class Shopper {
  private thinkIn = 0;
  constructor(private readonly hero: Hero) {}

  update(dt: number): void {
    this.thinkIn -= dt;
    if (this.thinkIn > 0) return;
    this.thinkIn = 1;
    const h = this.hero, g = h.game, inv = h.inventory, support = h.def.role === 'support' || h.def.role === 'roamer';
    if (g.time < -25 && inv.slots.every((s) => !s) && inv.stash.length === 0) this.opening(support);
    if (inv.scrolls < 1 && g.time > 60) inv.buy('waystone');
    if (support && g.time > 0) {
      if (!inv.owns('watcher') && g.shop.count(h.team, 'watcher') > 0) inv.buy('watcher');
      const hidden = g.heroes.some((e) => e.team !== h.team && (e.def.id === 'eelfang' || e.inventory.has('shadow-blade')));
      if (hidden && g.time > 420 && !inv.owns('dust') && h.gold > 80) inv.buy('dust');
    }
    if (g.time < 540 && h.level < 9 && h.hp / h.stats.maxHp < 0.6 && !inv.owns('salve') && h.gold > 100 && h.gold < 900) inv.buy('salve');
    this.build();
  }
  private opening(support: boolean): void {
    const inv = this.hero.inventory;
    inv.buy('salve');
    if (support) { inv.buy('watcher'); inv.buy('clarity'); inv.buy('clarity'); } else inv.buy('round-shield');
    inv.buy('twig'); inv.buy('twig');
  }
  private build(): void {
    const h = this.hero, inv = h.inventory;
    const next = this.target();
    // Hold gold back for buying back once games get decisive.
    const reserve = h.game.time > 1800 && h.buybackIn <= 0 ? h.buybackCost : 0;
    if (!next) return;
    for (let i = 0; i < 6; i++) {
      const step = inv.nextStep(next), cost = inv.quote(step).cost, finishing = step === next;
      if (h.gold - (finishing || h.gold < reserve ? 0 : reserve) < cost) return;
      this.makeRoom(step);
      if (!inv.buy(step) || finishing) return;
    }
  }
  private target(): string | null {
    const h = this.hero;
    for (const id of h.def.itemOrder) {
      const seen = h.def.itemOrder.slice(0, h.def.itemOrder.indexOf(id) + 1).filter((x) => x === id).length;
      const have = h.inventory.all().filter((i) => i.def.id === id || this.builtFrom(i.def.id, id)).length;
      if (have < seen && !(ITEMS[id].category === 'support' && totalCost(id) < 700 && h.game.time > 900)) return id;
    }
    return h.gold > 5000 && !h.inventory.owns('pilgrim-boots') && h.inventory.all().some((i) => i.def.id.endsWith('-boots')) ? 'pilgrim-boots' : null;
  }
  private builtFrom(owned: string, part: string): boolean {
    const r = ITEMS[owned].recipe;
    return !!r && r.parts.some((p) => p === part || this.builtFrom(p, part)) && ITEMS[part].recipe !== undefined;
  }
  private makeRoom(incoming: string): void {
    const h = this.hero, inv = h.inventory;
    if (inv.freeSlots > 0 || inv.quote(incoming).uses.length > 0) return;
    const wanted = new Set(h.def.itemOrder.filter((i) => totalCost(i) > 1100).flatMap((i) => [i, ...parts(i)]));
    const junk = inv.slots.filter((i) => i && !i.reserved && i.def.id !== 'river-pearl' && (!wanted.has(i.def.id) || i.def.id === 'twig')).sort((a, b) => a!.worth - b!.worth)[0];
    if (junk && totalCost(junk.def.id) < 1100) inv.sell(junk);
    else if (inv.slots.every((s) => s) && inv.slots.length === SLOTS) { const b = inv.slots.find((i) => i!.def.id.endsWith('boots') && h.game.time > 2400); if (b) inv.sell(b); }
  }
}
function parts(id: string): string[] { const r = ITEMS[id].recipe; return r ? r.parts.flatMap((p) => [p, ...parts(p)]) : []; }

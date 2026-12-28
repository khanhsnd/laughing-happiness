import type { Hero } from '../sim/units/Hero';
import { ITEMS, ITEM_LIST } from '../sim/items/catalog';
import { totalCost, type ItemCategory } from '../sim/items/Item';
import { itemText } from './describe';
import { icon } from './icons';
import { flag, h, text } from './dom';
import type { Tooltip } from './Tooltip';

const TABS: [string, ItemCategory[]][] = [['Basics', ['consumables', 'attributes', 'equipment', 'accessories']], ['Upgrades', ['support', 'caster', 'weapons', 'armor']]];
const TITLES: Record<string, string> = { consumables: 'Supplies', attributes: 'Attributes', equipment: 'Equipment', accessories: 'Accessories', support: 'Support', caster: 'Caster', weapons: 'Weapons', armor: 'Armor' };

export interface ShopHost { say(t: string): void; sound(n: string): void; pin(id: string): void }
/** Browse, search, see how things are built, and buy. */
export class ShopPanel {
  readonly el = h('section.shop.panel', { 'aria-label': 'Shop' }); private readonly list = h('div.goods'); private readonly info = h('div.recipe'); private readonly gold = h('b.gold'); private readonly search = h('input', { type: 'search', placeholder: 'Search items', 'aria-label': 'Search items' }); private readonly tabs: HTMLButtonElement[] = [];
  private readonly cells = new Map<string, HTMLElement[]>(); private tab = 0; private chosen: string; open = false;
  constructor(private readonly hero: Hero, private readonly tip: Tooltip, private readonly host: ShopHost) {
    this.chosen = hero.def.itemOrder[0]; const bar = h('div.tabs');
    ['For you', ...TABS.map((t) => t[0])].forEach((n, i) => { const b = h('button', { onclick: () => { this.tab = i; this.search.value = ''; this.render(); } }, n); this.tabs.push(b); bar.append(b); }); this.search.oninput = () => this.render();
    this.el.append(h('header', {}, h('h3', {}, 'Shop'), this.gold, h('button.x', { onclick: () => this.toggle(false), 'aria-label': 'Close shop' }, '×')), bar, this.search, this.list, this.info, h('p.hint', {}, 'Right-click to buy. Your courier brings it to you.')); this.render(); this.pick(this.chosen);
  }
  toggle(on = !this.open): void { this.open = on; flag(this.el, 'on', on); if (!on) this.search.blur(); }
  private cell(id: string): HTMLElement {
    const d = ITEMS[id], cost = totalCost(id), b = h('button.ware', { onclick: () => this.pick(id), ondblclick: () => this.buy(id), oncontextmenu: (e: Event) => { e.preventDefault(); this.buy(id); } }, h('img', { src: icon(d.icon.glyph, d.icon.color), alt: d.name, draggable: false }), h('span', {}, String(cost)));
    this.tip.on(b, () => itemText(d, cost, d.active?.())); (this.cells.get(id) ?? this.cells.set(id, []).get(id)!).push(b); return b;
  }
  private render(): void {
    this.cells.clear(); this.list.replaceChildren(); this.tabs.forEach((t, i) => t.setAttribute('aria-pressed', String(i === this.tab && !this.search.value))); const q = this.search.value.trim().toLowerCase(), group = (title: string, ids: string[]) => { if (ids.length) this.list.append(h('h4', {}, title), h('div.row', {}, ...ids.map((i) => this.cell(i)))); };
    if (q) { const hit = ITEM_LIST.filter((d) => d.name.toLowerCase().includes(q) && (d.cost > 0 || d.recipe || d.stock)); group(hit.length ? `Matches for “${q}”` : 'Nothing by that name', hit.map((d) => d.id)); return; }
    if (this.tab === 0) { const o = [...new Set(this.hero.def.itemOrder)]; group('Always useful', ['waystone', 'salve', 'clarity', 'watcher', 'dust']); group('Start and early', ['twig', 'round-shield', ...o.slice(0, 2)]); group('Core', o.slice(2, 5)); group('Late', o.slice(5)); return; }
    for (const c of TABS[this.tab - 1][1]) group(TITLES[c], ITEM_LIST.filter((d) => d.category === c && d.id !== 'river-pearl').sort((a, b) => totalCost(a.id) - totalCost(b.id)).map((d) => d.id));
  }
  pick(id: string): void {
    this.chosen = id; const d = ITEMS[id], parts = d.recipe?.parts ?? [], into = ITEM_LIST.filter((x) => x.recipe?.parts.includes(id));
    this.info.replaceChildren(h('div.head', {}, h('img', { src: icon(d.icon.glyph, d.icon.color), alt: '' }), h('div', {}, h('b', {}, d.name), h('div.gold', {}, `${totalCost(id)} gold`)), h('button.buy', { onclick: () => this.buy(id) }, 'Buy'), h('button', { onclick: () => this.host.pin(id) }, 'Save up')),
      parts.length ? h('div.row', {}, h('i', {}, 'Made of'), ...parts.map((p) => this.cell(p)), d.recipe!.cost ? h('span.fee', {}, `+${d.recipe!.cost}`) : null) : '', into.length ? h('div.row', {}, h('i', {}, 'Builds into'), ...into.slice(0, 8).map((x) => this.cell(x.id))) : '');
  }
  buy(id: string): boolean {
    const inv = this.hero.inventory, H = this.hero; if (inv.buy(id)) { this.host.sound('coin'); return true; }
    const d = ITEMS[id]; if (d.stock && H.game.shop.count(H.team, id) <= 0) { this.host.say('Out of stock. More arrive soon.'); return false; } if (inv.stash.length >= 9) { this.host.say('Your stash is full'); return false; }
    const step = inv.nextStep(id); if (step !== id && inv.buy(step)) { this.host.sound('coin'); this.host.say(`Bought ${ITEMS[step].name}, a part of ${d.name}`); return true; }
    this.host.say(`${Math.ceil(inv.quote(step).cost - H.gold)} more gold needed for ${ITEMS[step].name}`); return false;
  }
  update(): void { if (!this.open) return; text(this.gold, `${Math.floor(this.hero.gold)} gold`); for (const [id, l] of this.cells) { const ok = this.hero.inventory.quote(id).cost <= this.hero.gold, own = this.hero.inventory.owns(id), n = this.hero.game.shop.count(this.hero.team, id); for (const c of l) { flag(c, 'poor', !ok || n <= 0); flag(c, 'own', own); } } }
}

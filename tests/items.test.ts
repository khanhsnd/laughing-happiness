import { describe, expect, it } from 'vitest';
import { match, run } from './helpers';
import { ITEMS, ITEM_LIST } from '../src/sim/items/catalog';
import { totalCost } from '../src/sim/items/Item';
import { HEROES } from '../src/sim/heroes';

describe('items', () => {
  it('parts combine, and only the missing price is charged', () => { const me = match(1, 'stonefather').player!, id = 'bracer', parts = ITEMS[id].recipe!.parts; me.gold = 9999; me.inventory.buy(parts[0]); const before = me.gold; expect(me.inventory.buy(id)).toBe(true); expect(before - me.gold).toBe(totalCost(id) - totalCost(parts[0])); expect(me.inventory.all().filter((i) => i.def.id === parts[0]).length).toBe(0); expect(me.inventory.owns(id)).toBe(true); });
  it('refuses when there is not enough gold', () => { const me = match(1, 'stonefather').player!; me.gold = 1; expect(me.inventory.buy('blink')).toBe(false); expect(me.gold).toBe(1); });
  it('every recipe and every recommended item exists', () => { for (const d of ITEM_LIST) for (const p of d.recipe?.parts ?? []) expect(ITEMS[p], p).toBeDefined(); for (const h of HEROES) for (const i of h.itemOrder) expect(ITEMS[i], i).toBeDefined(); });
  it('the wand gains charges from enemy spells', () => { const m = match(1, 'stonefather'), g = m.game, me = m.player!, foe = g.heroesOf(1)[0]; foe.controller = null; me.gold = 999; me.inventory.buy('warding-wand'); me.mover.teleport({ x: 0, y: 0 }); foe.mover.teleport({ x: 200, y: 0 }); run(m, 0.5); const a = foe.abilities.find((x) => !x.isPassive)!; g.events.emit('abilityCast', { unit: foe, ability: a, target: {} }); expect(me.inventory.find('warding-wand')!.charges).toBe(1); });
});

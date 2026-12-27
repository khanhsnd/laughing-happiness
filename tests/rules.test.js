import test from 'node:test';
import assert from 'node:assert/strict';
import { StatSheet, mod, describe } from '../src/game/stats.js';
import { ItemFactory, RARITY, itemScore } from '../src/game/items.js';
import { PassiveTree, TREE } from '../src/game/passiveTree.js';
import { RUNES, runeById } from '../src/game/runes.js';
import { Profile } from '../src/game/profile.js';
import { Scheduler } from '../src/core/scheduler.js';
import { HEROES } from '../src/data/heroes.js';

const fakeHero = () => { const def = HEROES[0]; return { def, skin: def.skins[0], level: 1, xp: 0, points: 0, equipment: {}, tree: new PassiveTree(), skills: def.skills.map((d) => ({ def: d, runes: [null, null] })), refresh() {}, maxLife: 1, maxMana: 1 }; };

test('stats: flat, then increased, then more', () => {
  const s = new StatSheet({ damage: 10 }); s.setSource('a', [mod('damage', 10), mod('damage', 50, 'inc'), mod('damage', 100, 'more')]);
  assert.equal(s.get('damage'), 60); s.setSource('a', null); assert.equal(s.get('damage'), 10);
});
test('stats: percentages without a base add up', () => { const s = new StatSheet({ crit: 5 }); s.setSource('a', [mod('crit', 10)]); s.setSource('b', [mod('haste', 20)]); assert.equal(s.get('crit'), 15); assert.equal(s.get('haste'), 20); });
test('items: rarity floor holds and every modifier can be described', () => {
  const f = new ItemFactory(); for (let i = 0; i < 400; i++) { const it = f.create(1 + (i % 30), 50, 2); assert.ok(RARITY[it.rarity].rank >= 2); for (const m of it.mods) { assert.ok(Number.isFinite(m.value)); assert.ok(!/undefined|NaN/.test(describe(m)), describe(m)); } }
});
test('passive tree: links are mutual, every star can be reached, gaps are refused', () => {
  const ids = new Map(TREE.map((n) => [n.id, n])); for (const n of TREE) for (const l of n.links) assert.ok(ids.get(l).links.includes(n.id));
  const t = new PassiveTree(); assert.equal(t.take('blood-key'), false); let grew = true; while (grew) grew = TREE.some((n) => t.take(n.id)); assert.equal(t.taken.size, TREE.length); for (const m of t.mods()) assert.ok(!/undefined|NaN/.test(describe(m)));
});
test('runes: sockets move stones without losing or copying them', () => {
  const p = new Profile({ runes: { fire: 1, chain: 1 } }), h = fakeHero(), fire = runeById('fire'); p.socket(h, 0, 0, fire); assert.equal(p.runes.fire, 0); p.socket(h, 1, 0, fire); assert.equal(h.skills[1].runes[0], null, 'none left');
  p.socket(h, 0, 0, runeById('chain')); assert.equal(h.skills[0].runes[0], fire, 'a sword swing cannot chain'); p.socket(h, 0, 0, null); assert.equal(p.runes.fire, 1);
});
test('runes: each one changes a skill it fits', () => { for (const r of RUNES) { const d = HEROES.flatMap((h) => h.skills).find((k) => r.fits(k)); assert.ok(d); const s = { count: 1, mult: 1, radius: 1, repeat: 0, chain: 0, cooldown: 1 }, before = JSON.stringify(s); r.apply(s); assert.notEqual(JSON.stringify(s), before, r.id); } });
test('bag: equipping swaps, best gear wins, overflow drops the weakest', () => {
  const p = new Profile(), h = fakeHero(), f = new ItemFactory(); for (let i = 0; i < 60; i++) p.receive(h, f.create(5)); assert.equal(p.bag.length, p.capacity); assert.ok(h.xp > 0); p.equipBest(h);
  const el = h.def.skills[0].element; for (const i of p.bag) assert.ok(itemScore(i, el) <= itemScore(h.equipment[i.slot], el)); const n = p.bag.length, x = p.bag[0]; p.equip(h, x); assert.equal(p.bag.length, n); assert.equal(h.equipment[x.slot], x);
});
test('save: a profile survives a JSON round trip', () => {
  const p = new Profile(), h = fakeHero(); h.level = 7; h.tree.take('blood-a'); p.socket(h, 0, 0, runeById('fire')); const q = new Profile(JSON.parse(JSON.stringify(p.export(h)))), g = fakeHero(); q.applyTo(g); assert.equal(g.level, 7); assert.ok(g.tree.taken.has('blood-a')); assert.equal(g.skills[0].runes[0].id, 'fire'); assert.equal(q.runes.fire, 0);
});
test('scheduler: repeats the right number of times and can be cleared', () => { const s = new Scheduler(), seen = []; s.repeat(0.1, 4, (i) => seen.push(i)); for (let i = 0; i < 20; i++) s.update(0.05); assert.deepEqual(seen, [0, 1, 2, 3]); s.after(1, () => seen.push('x')); s.clear(); s.update(2); assert.equal(seen.length, 4); });

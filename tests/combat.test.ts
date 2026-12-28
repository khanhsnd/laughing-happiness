import { describe, expect, it } from 'vitest';
import { match, run } from './helpers';
import { Flag } from '../src/sim/core/types';
import { heroesOf } from '../src/sim/heroes';

const duel = () => { const m = match(1, 'stonefather'), g = m.game, me = m.player!, foe = g.heroesOf(1)[0]; foe.controller = null; me.mover.teleport({ x: 0, y: 0 }); foe.mover.teleport({ x: 150, y: 0 }); m.step(); return { m, g, me, foe }; };
describe('combat', () => {
  it('reduces physical damage by armor and magic by resistance', () => {
    const { g, me, foe } = duel(), hit = (type: 'physical' | 'magical' | 'pure') => { foe.hp = foe.stats.maxHp; g.damage({ source: me, target: foe, amount: 100, type }); return foe.stats.maxHp - foe.hp; };
    expect(hit('pure')).toBeCloseTo(100, 0); expect(hit('physical')).toBeLessThan(100); expect(hit('magical')).toBeCloseTo(100 * (1 - foe.stats.magicResist), 0);
  });
  it('a stunned hero cannot act until it wears off', () => {
    const { m, foe } = duel(); foe.addModifier({ id: 'x', duration: 1, flags: Flag.Stunned, debuff: true }); const x = foe.pos.x; foe.issue({ type: 'move', pos: { x: 900, y: 0 } }); run(m, 0.5); expect(foe.pos.x).toBeCloseTo(x, 0); run(m, 1.5); expect(foe.pos.x).toBeGreaterThan(x + 50);
  });
  it('an attack order lands hits, and killing pays gold and experience', () => {
    const { m, me, foe } = duel(); foe.hp = 20; const gold = me.gold, xp = me.xp; me.issue({ type: 'attack', target: foe }); run(m, 3); expect(foe.alive).toBe(false); expect(me.gold).toBeGreaterThan(gold + 125); expect(me.xp).toBeGreaterThan(xp); expect(me.score.kills).toBe(1); expect(foe.respawnIn).toBeGreaterThan(0);
  });
  it('spells cost mana, go on cooldown and hurt', () => {
    const { m, me, foe } = duel(), q = me.abilities[0]; me.upgrade(0); const hp = foe.hp, mana = me.mana; me.issue({ type: 'cast', ability: q, target: { point: { ...foe.pos } } }); run(m, 2); expect(q.cooldownLeft).toBeGreaterThan(0); expect(me.mana).toBeLessThan(mana); expect(foe.hp).toBeLessThan(hp);
  });
  it('tier 2 towers cannot be hurt while tier 1 stands', () => { const { g } = duel(); const t2 = g.towers.find((t) => t.tier === 2)!; expect(t2.targetable).toBe(false); g.towers.find((t) => t.tier === 1 && t.lane === t2.lane && t.team === t2.team)!.die(null); expect(t2.targetable).toBe(true); });
});
describe('every hero', () => {
  for (const d of [...heroesOf(0), ...heroesOf(1)]) it(`${d.name} can cast its whole kit at level 30`, () => {
    const m = match(3, d.id, d.team as 0 | 1), g = m.game, me = m.player!, foe = g.heroesOf((1 - d.team) as 0 | 1)[0], pal = g.heroesOf(d.team).find((h) => h !== me)!;
    for (const h of g.heroes) if (h !== me) h.controller = null; me.gainXp(1e6); foe.gainXp(1e6);
    for (const a of me.abilities) { while (a.level < a.maxLevel) a.level++; if (a.isPassive) continue; me.modifiers.length = 0; me.mover.teleport({ x: 0, y: 0 }); foe.mover.teleport({ x: 300, y: 0 }); pal.mover.teleport({ x: -200, y: 0 }); run(m, 0.4); foe.hp = foe.stats.maxHp; me.mana = me.stats.maxMana;
      let cast = false; const off = g.events.on('abilityCast', (e) => { if (e.ability === a) cast = true; }); const unit = a.rejects({ unit: foe }) === null ? foe : a.rejects({ unit: pal }) === null ? pal : me; me.issue({ type: 'cast', ability: a, target: a.def.targeting === 'unit' ? { unit } : a.def.targeting === 'point' ? { point: { ...foe.pos } } : {} }); run(m, 3); off(); expect(cast, a.def.name).toBe(true); }
  });
});

import { expect, it } from 'vitest';
import { Match } from '../src/sim/Match';
import { heroesOf } from '../src/sim/heroes';

it('the courier waits at its own perch, carries purchases out and flies home', () => {
  const m = new Match({ mountain: heroesOf(0), deep: heroesOf(1), seed: 3, playerHero: 'thornshot', playerTeam: 0, allyDifficulty: 'hard', enemyDifficulty: 'hard' }), me = m.player!, c = me.courier, perch = { ...c.pos };
  expect(new Set(m.game.heroesOf(0).map((h) => `${Math.round(h.courier.pos.x)},${Math.round(h.courier.pos.y)}`)).size).toBe(5);
  me.mover.teleport({ x: me.pos.x + 1800, y: me.pos.y - 1800 }); me.gold = 5000; for (let i = 0; i < 30; i++) m.step();
  expect(c.mover.moving).toBe(false); expect(me.inventory.buy(me.def.itemOrder[0])).toBe(true); expect(me.inventory.stash.length).toBe(1);
  m.step(); m.step(); expect(c.carrying).toBe(true);
  for (let i = 0; i < 30 * 30 && !c.returning; i++) m.step();
  expect(me.inventory.stash.length).toBe(0); expect(me.inventory.slots.some(Boolean)).toBe(true);
  for (let i = 0; i < 30 * 30 && c.returning; i++) m.step(); m.step();
  expect(Math.hypot(c.pos.x - perch.x, c.pos.y - perch.y)).toBeLessThan(61); expect(c.mover.moving).toBe(false);
});

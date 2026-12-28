import { expect, it } from 'vitest';
import { Match } from '../src/sim/Match';
import { heroesOf } from '../src/sim/heroes';

it('a ranged hero shoots from where it stands when the target is already in reach', () => {
  const m = new Match({ mountain: heroesOf(0), deep: heroesOf(1), seed: 3, playerHero: 'thornshot', playerTeam: 0, allyDifficulty: 'hard', enemyDifficulty: 'hard' }), me = m.player!, foe = m.game.heroesOf(1)[0];
  for (const h of m.game.heroes) h.controller = null;
  me.mover.teleport({ x: -300, y: 300 }); foe.mover.teleport({ x: -300 + (me.stats.attackRange - 60) * 0.707, y: 300 - (me.stats.attackRange - 60) * 0.707 }); m.step();
  const at = { ...me.pos }, hp = foe.hp; me.issue({ type: 'attack', target: foe }); for (let i = 0; i < 45; i++) m.step();
  expect(Math.hypot(me.pos.x - at.x, me.pos.y - at.y)).toBeLessThan(5); expect(foe.hp).toBeLessThan(hp);
});

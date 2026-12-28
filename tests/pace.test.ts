import { expect, it } from 'vitest';
import { Match } from '../src/sim/Match';
import { heroesOf } from '../src/sim/heroes';
import { MAX_SCROLLS } from '../src/sim/items/Inventory';

const make = (pace: 'normal' | 'turbo') => new Match({ mountain: heroesOf(0), deep: heroesOf(1), seed: 3, playerHero: 'thornshot', playerTeam: 0, pace }), run = (m: Match, s: number) => { for (let i = 0; i < s * 30; i++) m.step(); };

it('turbo doubles gold and experience and shortens death', () => {
  const [a, b] = [make('normal'), make('turbo')].map((m) => { const p = m.player!, g0 = p.gold, x0 = p.xp; p.earn(100); p.gainXp(100); const got = [p.gold - g0, p.xp - x0]; m.game.damage({ source: m.game.heroesOf(1)[0], target: p, amount: 99999, type: 'pure' }); return [...got, p.respawnIn]; });
  expect(b[0]).toBeCloseTo(a[0] * 2); expect(b[1]).toBeCloseTo(a[1] * 2); expect(b[2]).toBeCloseTo(a[2] * 0.6);
});
it('every death hands out one Waystone Scroll, up to the limit', () => {
  const m = make('normal'), p = m.player!; run(m, 1);
  for (let i = 0; i < 7; i++) { const had = p.inventory.scrolls; m.game.damage({ source: null, target: p, amount: 99999, type: 'pure' }); expect(p.alive).toBe(false); expect(p.inventory.scrolls).toBe(Math.min(MAX_SCROLLS, had + 1)); p.respawn(); }
});
it('turbo halves the wait between Waystones and speeds up the courier', () => {
  const [a, b] = [make('normal'), make('turbo')].map((m) => m.player!);
  expect(b.inventory.waystone.cooldown).toBeCloseTo(a.inventory.waystone.cooldown / 2); expect(b.courier!.speed).toBeCloseTo(a.courier!.speed * 2.2);
});

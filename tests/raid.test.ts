import { expect, it } from 'vitest';
import { Match } from '../src/sim/Match';
import { heroesOf } from '../src/sim/heroes';

it('bots agree on a target and reach it together', () => {
  const m = new Match({ mountain: heroesOf(0), deep: heroesOf(1), seed: 11 }); let gathered = 0, seen = 0;
  const brain = m.brains[0], was = new Set<object>();
  while (m.game.winner === null && m.game.time < 900) {
    m.step(); const r = brain.raids.raid; if (!r) continue;
    if (!was.has(r)) { was.add(r); seen++; expect(r.crew.size).toBeGreaterThanOrEqual(2); expect(r.target.team).toBe(1); }
    if (r.ready && !('hit' in r)) { (r as unknown as { hit: boolean }).hit = true; gathered++; }
  }
  expect(seen).toBeGreaterThan(2); expect(gathered / seen).toBeGreaterThan(0.4);
}, 60000);

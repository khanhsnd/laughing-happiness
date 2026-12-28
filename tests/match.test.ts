import { describe, expect, it } from 'vitest';
import { match, run } from './helpers';
import { SKINS } from '../src/skins';
import { SkinRegistry } from '../src/skins/SkinRegistry';
import { heroesOf } from '../src/sim/heroes';
import { ALIAS, SOUNDS } from '../src/audio/soundbook';
import { LANES } from '../src/sim/core/types';

describe('a whole match between bots', () => {
  it('ends with a fallen Ancient, and nothing it shows lacks a picture', () => {
    const m = match(11), g = m.game, seen = { units: new Set<string>(), zones: new Set<string>(), effects: new Set<string>(), statuses: new Set<string>() };
    g.events.on('unitSpawned', ({ unit }) => seen.units.add(unit.visual)); g.events.on('zoneSpawned', ({ zone }) => { if (zone.spec.visual) seen.zones.add(zone.spec.visual); }); g.events.on('fx', (e) => seen.effects.add(e.name)); for (const u of g.units) seen.units.add(u.visual);
    while (g.winner === null && g.time < 75 * 60) { m.step(); if (Math.floor(g.time * 30) % 6 === 0) for (const h of g.heroes) for (const x of h.modifiers) if (x.spec.visual) seen.statuses.add(x.spec.visual); }
    expect(g.winner).not.toBeNull(); expect(g.time / 60).toBeGreaterThan(18); expect(g.ancients.some((a) => !a.alive)).toBe(true);
    for (const v of [...seen.effects, ...seen.zones]) expect(v in SOUNDS || v in ALIAS, `sound for ${v}`).toBe(true);
    for (const skin of Object.values(SKINS)) { const r = new SkinRegistry(skin); for (const v of seen.units) expect(r.unit(v) === r.unit('nothing at all'), `${skin.id} unit ${v}`).toBe(false); for (const v of seen.zones) expect(r.zone(v), `${skin.id} zone ${v}`).toBeDefined(); for (const v of seen.effects) expect(r.effect(v), `${skin.id} effect ${v}`).toBeDefined(); for (const v of seen.statuses) expect(r.status(v), `${skin.id} status ${v}`).toBeDefined(); }
  }, 180_000);
  it('plays out the same way from the same seed', () => { const a = match(5), b = match(5); run(a, 200); run(b, 200); expect(a.game.heroes.map((h) => [h.pos.x, h.gold, h.hp])).toEqual(b.game.heroes.map((h) => [h.pos.x, h.gold, h.hp])); }, 60_000);
  it('sends a wave down every lane for both sides', () => { const m = match(2); run(m, 32); for (const lane of LANES) for (const t of [0, 1]) expect(m.game.units.filter((u) => u.kind === 'creep' && u.team === t && (u as unknown as { lane: string }).lane === lane).length).toBeGreaterThanOrEqual(4); });
  it('has five heroes a side, each with four skills and four talent tiers', () => { for (const t of [0, 1] as const) { expect(heroesOf(t)).toHaveLength(10); for (const h of heroesOf(t)) { expect(h.abilities).toHaveLength(4); expect(h.talents.map((x) => x.level).sort()).toEqual([10, 15, 20, 25]); } } });
  it('leaves the hero of a human alone', () => { const m = match(1, 'stonefather'), p = { ...m.player!.pos }; run(m, 60); expect(m.player!.pos).toEqual(p); });
});

import type { Game } from '../Game';
import type { Hero } from '../units/Hero';
import type { ModifierSpec } from '../combat/Modifier';
import { Flag, Team } from '../core/types';
import { dist, type Vec2 } from '../core/math';
import type { System } from './System';

export type RuneType = 'bounty' | 'haste' | 'fury' | 'renewal' | 'shroud' | 'arcane';
export interface Rune { id: number; type: RuneType; pos: Vec2 }

const POWER: Record<Exclude<RuneType, 'bounty'>, { name: string; mod: ModifierSpec }> = {
  haste: { name: 'Haste', mod: { id: 'rune.haste', name: 'Haste', duration: 22, stats: { moveSpeed: 250 }, visual: 'haste' } },
  fury: { name: 'Fury', mod: { id: 'rune.fury', name: 'Fury: +80% damage', duration: 45, stats: { damagePct: 0.8, spellAmp: 0.15 }, visual: 'fury' } },
  renewal: { name: 'Renewal', mod: { id: 'rune.renewal', name: 'Renewal', duration: 25, stats: { hpRegenPct: 0.05, manaRegen: 35 }, visual: 'renewal' } },
  shroud: { name: 'Shroud', mod: { id: 'rune.shroud', name: 'Shroud: unseen', duration: 45, flags: Flag.Invisible, visual: 'invisible' } },
  arcane: { name: 'Arcane', mod: { id: 'rune.arcane', name: 'Arcane', duration: 50, stats: { cooldownReduction: 0.3, spellAmp: 0.1 }, visual: 'arcane' } },
};

/** River runes: income for the whole team, or a power for whoever arrives first. */
export class Runes implements System {
  readonly active: Rune[] = [];
  private nextBounty = 0; private nextPower = 240; private ids = 1;
  constructor(private readonly game: Game) {}

  update(): void {
    const g = this.game;
    if (g.time >= this.nextBounty) { this.nextBounty += 180; this.clear('bounty'); for (const p of g.map.bountyRunes) this.spawn('bounty', p); }
    if (g.time >= this.nextPower) {
      this.nextPower += 120; this.clear('power');
      this.spawn(g.rng.pick(Object.keys(POWER) as RuneType[]), g.rng.pick(g.map.powerRunes));
    }
    for (const h of g.heroes) if (h.alive) for (const r of [...this.active]) if (dist(h.pos, r.pos) < 130) this.take(r, h);
  }
  private clear(kind: 'bounty' | 'power'): void {
    for (const r of [...this.active]) if ((r.type === 'bounty') === (kind === 'bounty')) this.active.splice(this.active.indexOf(r), 1), this.game.events.emit('runeTaken', { id: r.id, type: r.type, hero: this.game.heroes[0] });
  }
  private spawn(type: RuneType, pos: Vec2): void {
    const r = { id: this.ids++, type, pos: { ...pos } };
    this.active.push(r); this.game.events.emit('runeSpawned', r);
  }
  private take(r: Rune, h: Hero): void {
    const g = this.game;
    this.active.splice(this.active.indexOf(r), 1);
    g.events.emit('runeTaken', { id: r.id, type: r.type, hero: h });
    if (r.type === 'bounty') {
      const gold = 36 + (g.time / 60) * 1.8;
      for (const a of g.heroes) if (a.team === h.team) { a.earn(gold, false); g.events.emit('gold', { hero: a, amount: gold, pos: a.pos, reason: 'bounty' }); }
      return;
    }
    h.addModifier({ dispellable: true, ...POWER[r.type].mod });
    g.events.emit('announce', { text: `${h.name} has taken a rune of ${POWER[r.type].name}`, team: h.team, tone: h.team === Team.Neutral ? 'neutral' : 'good' });
  }
}

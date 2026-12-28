import type { Game } from '../Game';
import type { CampDef, CampTier } from '../map/MapDefinition';
import type { BaseStats } from '../combat/stats';
import { BEASTS, CAMPS, type Beast, type BeastId } from '../units/beasts';
import { CREEP_BASE, NeutralCreep } from '../units/Creep';
import { Team } from '../core/types';
import { dist } from '../core/math';
import type { System } from './System';

export const CAMP_VALUE: Record<CampTier, number> = { small: 70, medium: 100, large: 150, ancient: 230, guardian: 300 };

/** Guardians come later, and take their time coming back. */
const GUARDIAN = { first: 300, again: 270 };

/** Fills empty camps on the minute. Leaving at the right second stacks them, as it should. */
export class Jungle implements System {
  private next = 60;
  private guardianAt = new Map<CampDef, number>();
  private guardians = 0;
  constructor(private readonly game: Game) {}

  update(): void {
    const g = this.game;
    this.raiseGuardians();
    if (g.time < this.next) return;
    this.next += 60;
    for (const camp of g.map.camps) {
      if (camp.tier === 'guardian') continue;
      const box = g.unitsInRadius(camp.pos, 420, (u) => !u.isStructure && u.kind !== 'courier');
      if (box.length === 0 && this.members(camp).length < 12) this.fill(camp);
    }
  }
  /** One guardian a jungle. The kind changes with the clock, so both sides meet the same ones. */
  private raiseGuardians(): void {
    const g = this.game; if (g.time < GUARDIAN.first) return; const kind = CAMPS.guardian[Math.floor((g.time - GUARDIAN.first) / 300) % 2];
    for (const camp of g.map.camps) {
      if (camp.tier !== 'guardian') continue;
      const alive = this.members(camp).length > 0, due = this.guardianAt.get(camp) ?? GUARDIAN.first;
      if (alive) { this.guardianAt.set(camp, g.time + GUARDIAN.again); continue; }
      if (g.time >= due && !g.unitsInRadius(camp.pos, 420, (u) => u.kind === 'hero').length) { this.fill(camp, kind); if (this.guardians++ === 0) g.events.emit('announce', { text: 'Quái hộ vệ đã thức dậy trong rừng', tone: 'neutral' }); }
    }
  }
  members(camp: CampDef): NeutralCreep[] { return this.game.neutrals.filter((n) => n.alive && n.camp === camp); }

  private fill(camp: CampDef, chosen?: readonly BeastId[]): void {
    const g = this.game, up = Math.floor(g.time / 450), pack = chosen ?? g.rng.pick([...CAMPS[camp.tier]]);
    pack.forEach((id, i) => {
      const b: Beast = BEASTS[id], a = (i / pack.length) * Math.PI * 2 + 0.6, r = pack.length > 1 ? 110 : 0, k = 1 + up * 0.07;
      const base: BaseStats = {
        ...CREEP_BASE, maxHp: b.hp * k, damageMin: b.dmg * k * 0.93, damageMax: b.dmg * k * 1.07, armor: b.armor, magicResist: b.mr ?? 0, bat: b.bat ?? 1.35,
        attackRange: b.range ?? 110, projectileSpeed: b.range ? 900 : 0, hpRegen: 1.5, moveSpeed: b.speed ?? 310, dayVision: 600, nightVision: 600,
      };
      const bounty = { goldMin: b.gold * k * 0.93, goldMax: b.gold * k * 1.07, xp: b.xp * (1 + up * 0.04) };
      const n = new NeutralCreep(g, { x: camp.pos.x + Math.cos(a) * r, y: camp.pos.y + Math.sin(a) * r }, b.name, b.visual, base, bounty, camp, b.radius);
      n.facing = Math.atan2(-camp.pos.y, -camp.pos.x) + g.rng.range(-0.7, 0.7);
      g.add(n);
      for (const trait of b.traits ?? []) n.addModifier(trait(n));
    });
  }
  /** Useful to bots: the closest camp worth clearing on a side. */
  nearestCamp(from: { x: number; y: number }, side: Team, tiers: readonly CampTier[]): CampDef | null {
    let best: CampDef | null = null, bs = Infinity;
    for (const c of this.game.map.camps) {
      if (c.side !== side || !tiers.includes(c.tier) || this.members(c).length === 0) continue;
      const s = dist(from, c.pos) - CAMP_VALUE[c.tier] * 6;
      if (s < bs) { bs = s; best = c; }
    }
    return best;
  }
}

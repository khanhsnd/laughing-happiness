import type { Game } from '../Game';
import { LANES, Team, type LaneId } from '../core/types';
import { CREEP_BASE, LaneCreep, type Bounty, type CreepRole } from '../units/Creep';
import type { BaseStats } from '../combat/stats';
import type { System } from './System';

export const WAVE_EVERY = 30;

/** Sends creeps down every lane, stronger as time passes and barracks fall. */
export class WaveSpawner implements System {
  wave = 0;
  private next = 0;
  constructor(private readonly game: Game) {}

  update(): void {
    const g = this.game;
    if (g.time < this.next) return;
    this.next += WAVE_EVERY; this.wave++;
    for (const team of [Team.Mountain, Team.Deep]) for (const lane of LANES) this.sendWave(team, lane);
  }

  private sendWave(team: Team, lane: LaneId): void {
    const g = this.game, foe = team === Team.Mountain ? Team.Deep : Team.Mountain;
    const path = [...g.map.lanes[lane]];
    if (team === Team.Deep) path.reverse();
    const start = path[0];
    path.push({ ...g.map.ancients[foe as 0 | 1] });
    const down = (ranged: boolean) => g.barracks.some((b) => b.team === foe && b.lane === lane && b.ranged === ranged && !b.alive);
    const mega = g.barracks.filter((b) => b.team === foe).every((b) => !b.alive);
    const minutes = g.time / 60;
    const melee = 3 + (minutes >= 15 ? 1 : 0) + (minutes >= 30 ? 1 : 0) + (minutes >= 45 ? 1 : 0), ranged = 1 + (minutes >= 40 ? 1 : 0);
    const siege = this.wave > 1 && this.wave % 10 === 1 ? (minutes >= 30 ? 2 : 1) : 0;
    const roles: CreepRole[] = [...Array<CreepRole>(melee).fill('melee'), ...Array<CreepRole>(ranged).fill('ranged'), ...Array<CreepRole>(siege).fill('siege')];
    roles.forEach((role, i) => {
      const superior = mega || down(role !== 'melee');
      const { base, bounty } = this.profile(role, superior, mega);
      const jitter = { x: start.x + ((i % 3) - 1) * 70, y: start.y + (Math.floor(i / 3) - 0.5) * 80 };
      g.add(new LaneCreep(g, team, jitter, role, lane, superior, base, bounty, path));
    });
  }

  private profile(role: CreepRole, superior: boolean, mega: boolean): { base: BaseStats; bounty: Bounty } {
    const up = Math.floor(this.game.time / 450), k = (mega ? 1.35 : 1) * (1 + Math.max(0, this.game.time / 60 - 23) * 0.045);
    if (role === 'melee') {
      const dmg = (superior ? 40 : 21) + up * (superior ? 2 : 1);
      return { base: { ...CREEP_BASE, maxHp: ((superior ? 700 : 550) + up * (superior ? 19 : 14)) * k, armor: superior ? 3 : 2, damageMin: (dmg - 2) * k, damageMax: (dmg + 2) * k }, bounty: { goldMin: 38 + up * 2, goldMax: 44 + up * 2, xp: superior ? 40 : 57 } };
    }
    if (role === 'ranged') {
      const dmg = (superior ? 44 : 24) + up * (superior ? 3 : 2);
      return { base: { ...CREEP_BASE, maxHp: ((superior ? 475 : 300) + up * 15) * k, armor: superior ? 1 : 0, damageMin: (dmg - 2) * k, damageMax: (dmg + 2) * k, attackRange: 500, projectileSpeed: 900, attackPoint: 0.5 }, bounty: { goldMin: 43 + up * 2, goldMax: 53 + up * 2, xp: superior ? 45 : 69 } };
    }
    const dmg = superior ? 57 : 40;
    return { base: { ...CREEP_BASE, maxHp: 935 * k, armor: 0, magicResist: 0.8, damageMin: dmg - 5, damageMax: dmg + 5, attackRange: 690, projectileSpeed: 1100, bat: 3, attackPoint: 0.7, attackSpeed: 100 }, bounty: { goldMin: 59, goldMax: 72, xp: 88 } };
  }
}

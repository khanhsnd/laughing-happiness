import type { Game } from '../Game';
import { Hero, XP_TABLE } from '../units/Hero';
import { Boss, LaneCreep, NeutralCreep } from '../units/Creep';
import { Barracks, Tower } from '../units/Building';
import type { Unit } from '../units/Unit';
import { Team, TEAM_NAMES } from '../core/types';
import { dist } from '../core/math';
import type { System } from './System';

const XP_RANGE = 1500;
const STREAKS = ['', '', '', 'is on a killing spree', 'is dominating', 'is unstoppable', 'is wicked', 'is monstrous', 'is godlike', 'is beyond godlike'];
const MULTI = ['', '', 'Double Kill', 'Triple Kill', 'Ultra Kill', 'Rampage'];

/** Gold and experience: who gets what when something dies. */
export class Economy implements System {
  private firstBlood = false;
  private readonly multi = new Map<Hero, { count: number; at: number }>();

  constructor(private readonly game: Game) {
    game.events.on('unitDied', ({ unit, killer }) => this.reward(unit, killer));
    game.events.on('buildingDestroyed', ({ unit, killer }) => this.building(unit, killer));
  }

  update(dt: number): void {
    const perSecond = 1.7 + Math.min(1.2, this.game.time / 2400);
    for (const h of this.game.heroes) h.earn(perSecond * dt);
  }

  private reward(unit: Unit, killer: Unit | null): void {
    if (unit instanceof Hero) return this.heroDown(unit, killer);
    if (!(unit instanceof LaneCreep || unit instanceof NeutralCreep || unit instanceof Boss)) {
      if (unit.kind === 'courier' && killer instanceof Hero) killer.earn(80); else if (unit.kind === 'ward' && killer instanceof Hero) killer.earn(65);
      return;
    }
    const denied = killer !== null && killer.team === unit.team && unit instanceof LaneCreep;
    const bounty = unit instanceof Boss ? { goldMin: 200, goldMax: 300, xp: 1500 } : unit.bounty;
    this.shareXp(unit, bounty.xp * (denied ? 0.5 : 1));
    if (!(killer instanceof Hero)) return;
    if (denied) { killer.score.denies++; this.game.events.emit('deny', { unit, by: killer }); return; }
    const gold = this.game.rng.range(bounty.goldMin, bounty.goldMax);
    killer.score.lastHits++; killer.earn(gold);
    this.game.events.emit('gold', { hero: killer, amount: gold * killer.incomeScale, pos: { ...unit.pos }, reason: 'lastHit' });
  }

  private shareXp(unit: Unit, xp: number): void {
    const near = this.game.heroes.filter((h) => h.alive && h.team !== unit.team && dist(h.pos, unit.pos) < XP_RANGE);
    for (const team of [Team.Mountain, Team.Deep]) {
      const list = near.filter((h) => h.team === team);
      if (unit.team !== Team.Neutral || list.length) for (const h of list) h.gainXp(xp / list.length);
    }
  }

  private heroDown(victim: Hero, killer: Unit | null): void {
    const g = this.game, now = g.time;
    victim.score.deaths++;
    const foe = victim.team === Team.Mountain ? Team.Deep : Team.Mountain;
    const recent = [...victim.recentAttackers].filter(([h, t]) => now - t < 17 && h.team === foe).map(([h]) => h);
    const killerHero = killer instanceof Hero && killer.team === foe ? killer : killer && !(killer instanceof Hero) && recent.length ? recent[recent.length - 1] : null;
    const assists = new Set(recent);
    for (const h of g.heroes) if (h.team === foe && h.alive && dist(h.pos, victim.pos) < 1300) assists.add(h);
    if (killerHero) assists.delete(killerHero);

    const lost = victim.netWorth / 40;
    victim.gold = Math.max(0, victim.gold - lost);
    const streakEnded = victim.score.streak;
    const worth = (t: Team) => g.heroes.filter((h) => h.team === t).reduce((s, h) => s + h.netWorth, 0);
    const behind = Math.max(0, Math.min(1, (worth(victim.team) - worth(foe)) / Math.max(1, worth(foe))));
    let gold = 0;
    if (killerHero) {
      const bonus = streakEnded >= 3 ? 60 * (Math.min(10, streakEnded) - 2) : 0;
      gold = 125 + victim.level * 8 + bonus + (this.firstBlood ? 0 : 135);
      killerHero.earn(gold); killerHero.score.kills++; killerHero.score.streak++;
      g.events.emit('gold', { hero: killerHero, amount: gold, pos: { ...victim.pos }, reason: 'kill' });
      this.callOut(killerHero);
    }
    const sharers = [...assists, ...(killerHero ? [killerHero] : [])];
    const pool = (30 + victim.netWorth * 0.02) * (1 + behind * 1.5) + (killerHero ? 0 : 60);
    for (const h of assists) { h.score.assists++; const a = 25 + pool / Math.max(1, sharers.length); h.earn(a); g.events.emit('gold', { hero: h, amount: a, pos: { ...victim.pos }, reason: 'kill' }); }
    if (killerHero) killerHero.earn(pool / Math.max(1, sharers.length));
    const xp = (40 + XP_TABLE[victim.level - 1] * 0.13) * (1 + behind * 0.6);
    for (const h of sharers) h.gainXp(xp / Math.max(1, sharers.length) + 20 + victim.level * 4);

    victim.score.streak = 0;
    victim.respawnIn = this.respawnTime(victim);
    g.events.emit('heroKilled', { victim, killer: killerHero ?? killer, assists: [...assists], gold, firstBlood: !this.firstBlood && killerHero !== null, streakEnded });
    if (killerHero && !this.firstBlood) { this.firstBlood = true; g.events.emit('announce', { text: `${killerHero.name} has drawn first blood`, team: killerHero.team, tone: 'epic' }); }
    const others = g.heroes.filter((h) => h.team === victim.team);
    if (others.every((h) => !h.alive)) g.events.emit('announce', { text: `${TEAM_NAMES[victim.team]} has been wiped out`, team: foe, tone: 'epic' });
  }

  respawnTime(h: Hero): number {
    const byLevel = h.level <= 6 ? 6 + h.level * 4 : h.level <= 18 ? 30 + (h.level - 6) * 2.6 : 61 + (h.level - 18) * 4;
    return Math.min(100, byLevel + Math.max(0, this.game.time / 60 - 23));
  }

  private callOut(k: Hero): void {
    const g = this.game, m = this.multi.get(k), chain = m && g.time - m.at < 18 ? m.count + 1 : 1;
    this.multi.set(k, { count: chain, at: g.time });
    if (chain >= 2) g.events.emit('announce', { text: `${k.name}: ${MULTI[Math.min(5, chain)]}`, team: k.team, tone: 'epic' });
    else if (k.score.streak >= 3) g.events.emit('announce', { text: `${k.name} ${STREAKS[Math.min(9, k.score.streak)]}`, team: k.team, tone: 'neutral' });
  }

  private building(unit: Unit, killer: Unit | null): void {
    const g = this.game, denied = killer?.team === unit.team, foe = unit.team === Team.Mountain ? Team.Deep : Team.Mountain;
    if (unit instanceof Tower) {
      const team = [90, 110, 130, 150][unit.tier - 1] * (denied ? 0.5 : 1);
      for (const h of g.heroes) if (h.team === foe) { h.earn(team); g.events.emit('gold', { hero: h, amount: team, pos: h.pos, reason: 'building' }); }
      if (killer instanceof Hero && !denied) killer.earn(150);
      g.events.emit('announce', { text: `${TEAM_NAMES[unit.team]} has lost a tower${denied ? ' (denied)' : unit.lane === 'base' ? '' : ` in the ${unit.lane} lane`}`, team: foe, tone: 'neutral' });
    } else if (unit instanceof Barracks) {
      for (const h of g.heroes) if (h.team === foe) h.earn(unit.ranged ? 100 : 155);
      g.events.emit('announce', { text: `${TEAM_NAMES[unit.team]} has lost its ${unit.lane} ${unit.ranged ? 'ranged' : 'melee'} barracks`, team: foe, tone: 'epic' });
    }
  }
}

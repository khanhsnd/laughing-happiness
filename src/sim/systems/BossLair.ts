import type { Game } from '../Game';
import { Boss } from '../units/Creep';
import { Hero } from '../units/Hero';
import type { Unit } from '../units/Unit';
import { Item } from '../items/Item';
import { ITEMS } from '../items/catalog';
import { Flag, TEAM_NAMES, Team } from '../core/types';
import type { System } from './System';

/** Keeps the river boss alive on schedule and hands out what it drops. */
export class BossLair implements System {
  boss: Boss | null = null;
  kills = 0;
  respawnAt = 0;
  constructor(private readonly game: Game) {
    game.events.on('unitDied', ({ unit, killer }) => { if (unit === this.boss) this.slain(killer); });
  }
  get pit() { return this.game.map.bossPits[this.game.isDay ? 0 : 1]; }

  update(): void {
    if (this.boss || this.game.time < this.respawnAt) return;
    this.boss = new Boss(this.game, this.game.map.bossPits[this.kills % 2], this.kills);
    this.game.add(this.boss);
  }

  private slain(killer: Unit | null): void {
    const g = this.game;
    const team = killer?.team ?? Team.Neutral;
    this.boss = null; this.kills++; this.respawnAt = g.time + g.rng.range(480, 660);
    if (team === Team.Neutral) return;
    for (const h of g.heroes) if (h.team === team) h.earn(135, false);
    g.events.emit('announce', { text: `${TEAM_NAMES[team]} has slain the Hollow Turtle`, team, tone: 'epic' });
    const pos = killer!.pos;
    const near = g.heroes.filter((h) => h.team === team && h.alive && Math.hypot(h.pos.x - pos.x, h.pos.y - pos.y) < 1800);
    // The strongest nearby hero carries the second life. The player gets first claim.
    const order = near.sort((a, b) => Number(b.isPlayer) - Number(a.isPlayer) || b.netWorth - a.netWorth);
    if (order[0]) giveSecondLife(order[0]);
    if (this.kills >= 2) { const h = order[1] ?? order[0]; if (h) h.inventory.add(new Item(ITEMS['river-pearl'], h)) || h.earn(500, false); }
  }
}

export function giveSecondLife(hero: Hero): void {
  hero.addModifier({
    id: 'second-life', name: 'Turtle Heart: returns to life once', icon: 'heart', duration: 300, dispellable: false, visual: 'secondLife',
    hooks: {
      removed: (m, expired) => { if (expired && m.owner.alive) m.owner.heal(m.owner.stats.maxHp * 0.3); },
      preventDeath: (m) => {
        const u = m.owner;
        u.hp = 1;
        u.removeModifier(m);
        u.game.events.emit('fx', { name: 'secondLife', pos: { ...u.pos }, unit: u, duration: 5 });
        u.addModifier({
          id: 'reviving', name: 'Reviving', duration: 5, dispellable: false, flags: Flag.Stunned | Flag.Invulnerable, visual: 'reviving',
          hooks: { removed: (r) => { r.owner.hp = r.owner.stats.maxHp; r.owner.mana = r.owner.stats.maxMana; } },
        }, true);
        return true;
      },
    },
  }, true);
}

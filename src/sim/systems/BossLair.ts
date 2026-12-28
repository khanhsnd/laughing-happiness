import type { Game } from '../Game';
import { Boss, DRAKE, TURTLE, type BossDef } from '../units/Boss';
import { Hero } from '../units/Hero';
import type { Unit } from '../units/Unit';
import { Item } from '../items/Item';
import { ITEMS } from '../items/catalog';
import { Flag, TEAM_NAMES, Team } from '../core/types';
import type { StatMods } from '../combat/stats';
import type { Vec2 } from '../core/math';
import type { System } from './System';

/** When a boss comes, when it comes back, and what killing it is worth. */
interface Den { def: BossDef; first: number; again: readonly [number, number]; /** Match age at which bots start to care. */ hunted: number; reward(g: Game, team: Team, killer: Unit, kills: number): void }

const turtle: Den = { def: TURTLE, first: 0, again: [480, 660], hunted: 1080, reward: (g, _team, killer, kills) => {
  for (const h of g.heroes) if (h.team === killer.team) h.earn(135, false);
  const near = g.heroes.filter((h) => h.team === killer.team && h.alive && Math.hypot(h.pos.x - killer.pos.x, h.pos.y - killer.pos.y) < 1800);
  // The strongest nearby hero carries the second life. The player gets first claim.
  const order = near.sort((a, b) => Number(b.isPlayer) - Number(a.isPlayer) || b.netWorth - a.netWorth);
  if (order[0]) giveSecondLife(order[0]);
  if (kills >= 2) { const h = order[1] ?? order[0]; if (h) h.inventory.add(new Item(ITEMS['river-pearl'], h)) || h.earn(500, false); }
} };

/** Each drake leaves one of these in the blood of the whole team, for good. */
export const DRAKE_GIFTS: readonly { id: string; name: string; text: string; icon: string; stats: StatMods }[] = [
  { id: 'fury', name: 'Drake Fury', text: '+8% sát thương đánh, +6% sát thương chiêu', icon: 'flame', stats: { damagePct: 0.08, spellAmp: 0.06 } },
  { id: 'gale', name: 'Drake Gale', text: '+6% tốc độ chạy, +15 tốc độ đánh', icon: 'wing', stats: { moveSpeedPct: 0.06, attackSpeed: 15 } },
  { id: 'scale', name: 'Drake Scale', text: '+5 giáp, +6 hồi máu mỗi giây', icon: 'shield', stats: { armor: 5, hpRegen: 6 } },
];
const drake: Den = { def: DRAKE, first: 540, again: [330, 400], hunted: 720, reward: (g, team) => {
  const gift = g.rng.pick([...DRAKE_GIFTS]);
  for (const h of g.heroes) if (h.team === team) {
    h.earn(90, false);
    h.addModifier({ id: `drake.${gift.id}`, name: gift.name, stacking: 'count', maxStacks: 3, dispellable: false, stats: (m) => Object.fromEntries(Object.entries(gift.stats).map(([k, v]) => [k, v * m.stacks])) }, true);
    if (h.alive) g.events.emit('fx', { name: 'drakeGift', pos: { ...h.pos }, unit: h });
  }
  g.events.emit('announce', { text: `${TEAM_NAMES[team]} nhận ${gift.name}: ${gift.text}`, team, tone: 'epic' });
} };

interface Lodger { den: Den; boss: Boss | null; next: number; kills: number }

/** Keeps the river bosses alive on schedule and hands out what they leave behind. Two pits, so they never share one. */
export class BossLair implements System {
  private readonly lodgers: Lodger[];
  constructor(private readonly game: Game) {
    this.lodgers = [turtle, drake].map((den) => ({ den, boss: null, next: den.first, kills: 0 }));
    game.events.on('unitDied', ({ unit, killer }) => { const l = this.lodgers.find((x) => x.boss === unit); if (l) this.slain(l, killer); });
  }
  get bosses(): Boss[] { return this.lodgers.flatMap((l) => (l.boss ? [l.boss] : [])); }
  /** The boss a team of bots would go for now: the one nearest to its own base. */
  prey(team: Team): Boss | null {
    const home = this.game.map.fountains[team as 0 | 1], far = (b: Boss) => Math.hypot(b.pos.x - home.x, b.pos.y - home.y);
    return this.lodgers.filter((l) => l.boss && this.game.age > l.den.hunted).map((l) => l.boss!).sort((a, b) => far(a) - far(b))[0] ?? null;
  }

  update(): void {
    for (const [i, l] of this.lodgers.entries()) {
      if (l.boss || this.game.time < l.next) continue;
      const pits = this.game.map.bossPits, want = pits[(l.kills + i) % 2], taken = (p: Vec2) => this.lodgers.some((x) => x.boss && x !== l && Math.hypot(x.boss.pos.x - p.x, x.boss.pos.y - p.y) < 1200);
      const pit = [want, ...pits].find((p) => !taken(p)); if (!pit) continue;
      l.boss = new Boss(this.game, pit, l.den.def); this.game.add(l.boss);
      if (this.game.time > 60) this.game.events.emit('announce', { text: `${l.boss.name} đã xuất hiện ở sông`, tone: 'neutral' });
    }
  }

  private slain(l: Lodger, killer: Unit | null): void {
    const g = this.game, team = killer?.team ?? Team.Neutral;
    l.boss = null; l.kills++; l.next = g.time + g.rng.range(...(l.den.again as [number, number]));
    if (team === Team.Neutral) return;
    g.events.emit('announce', { text: `${TEAM_NAMES[team]} đã hạ ${l.den.def.name}`, team, tone: 'epic' });
    l.den.reward(g, team, killer!, l.kills);
  }
}

export function giveSecondLife(hero: Hero): void {
  hero.addModifier({
    id: 'second-life', name: 'Turtle Heart: sống lại một lần', icon: 'heart', duration: 300, dispellable: false, visual: 'secondLife',
    hooks: {
      removed: (m, expired) => { if (expired && m.owner.alive) m.owner.heal(m.owner.stats.maxHp * 0.3); },
      preventDeath: (m) => {
        const u = m.owner;
        u.hp = 1;
        u.removeModifier(m);
        u.game.events.emit('fx', { name: 'secondLife', pos: { ...u.pos }, unit: u, duration: 5 });
        u.addModifier({
          id: 'reviving', name: 'Đang sống lại', duration: 5, dispellable: false, flags: Flag.Stunned | Flag.Invulnerable, visual: 'reviving',
          hooks: { removed: (r) => { r.owner.hp = r.owner.stats.maxHp; r.owner.mana = r.owner.stats.maxMana; } },
        }, true);
        return true;
      },
    },
  }, true);
}

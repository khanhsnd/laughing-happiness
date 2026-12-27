import { Ability, type AbilityDef, type CastTarget } from '../abilities/Ability';
import { nuke } from '../abilities/tactics';
import type { BotContext } from '../ai/BotContext';
import type { ModifierSpec } from '../combat/Modifier';
import type { Unit } from '../units/Unit';
import { dist, toward } from '../core/math';
import { Team } from '../core/types';
import type { HeroDef } from '../units/Hero';

class Moonfall extends Ability {
  readonly def: AbilityDef = {
    id: 'palemoon.moonfall', name: 'Moonfall', targeting: 'unit', castRange: 800, castPoint: 0.35, cooldown: [7, 7, 7, 7], manaCost: [90, 100, 110, 120],
    icon: { glyph: 'moonbeam', color: '#c0dfc8' }, values: { damage: [80, 150, 220, 290] }, description: 'A shaft of moonlight strikes an enemy for {damage} damage and stuns it for 0.5s.',
  };
  cast(t: CastTarget): void { this.fx('moonbeam', t.unit!.pos, { radius: 90 }); this.hurt(t.unit!, this.val('damage')); this.stun(t.unit!, 0.5); }
  override botCast(c: BotContext): CastTarget | null { const chan = c.enemies.find((e) => e.caster.channel && this.inRange(e)); const t = chan ?? nuke(this, c); return t ? { unit: t } : null; }
}
class Crescents extends Ability {
  readonly def: AbilityDef = {
    id: 'palemoon.crescents', name: 'Crescents', targeting: 'passive', icon: { glyph: 'crescent', color: '#8ea9bd' }, values: { bounces: [1, 2, 3, 5], keep: [0.45, 0.5, 0.55, 0.6] }, description: 'Attacks bounce to {bounces} more enemies, keeping {keep%} of the damage each time.',
  };
  cast(): void {}
  protected override intrinsic(): ModifierSpec {
    return { id: 'crescents', name: 'Crescents', icon: 'crescent', hooks: { attackLanded: (a, m) => {
      if (a.target.isStructure && a.target.kind !== 'tower') return;
      this.bounce(m.owner, a.target, a.damage * this.val('keep'), this.val('bounces'), new Set([a.target.id]));
    } } };
  }
  private bounce(o: Unit, from: Unit, damage: number, left: number, hit: Set<number>): void {
    if (left <= 0) return;
    const next = o.game.unitsInRadius(from.pos, 520, (u) => u.isEnemyOf(o) && u.targetable && !hit.has(u.id) && u.kind !== 'ward' && u.kind !== 'courier').sort((x, y) => dist(x.pos, from.pos) - dist(y.pos, from.pos))[0];
    if (!next) return;
    hit.add(next.id);
    o.game.spawnProjectile({ visual: 'crescent', source: o, from: from.pos, speed: 900, target: next, isAttack: true, onHit: (u) => { o.game.damage({ source: o, target: u, amount: damage, type: 'physical' }); this.bounce(o, u, damage * this.val('keep'), left - 1, hit); } });
  }
}
class WaningStep extends Ability {
  readonly def: AbilityDef = {
    id: 'palemoon.step', name: 'Waning Step', targeting: 'point', affects: 'any', castPoint: 0, cooldown: [16, 14, 12, 10], manaCost: [60, 60, 60, 60], icon: { glyph: 'step', color: '#a98aa5' }, values: { range: [350, 425, 500, 575], evasion: [0.2, 0.3, 0.4, 0.5], damage: [10, 20, 30, 40] },
    description: 'Glides up to {range} units. For 4s she has {evasion%} evasion and {damage} more attack damage.',
  };
  cast(t: CastTarget): void {
    const o = this.owner, to = toward(o.pos, t.point!, Math.min(this.val('range'), dist(o.pos, t.point!)));
    this.fx('moonStep', o.pos, { to }); o.mover.force(to, 0.22, 20);
    o.addModifier({ id: 'waning', name: 'Waning Step', duration: 4, stats: { evasion: this.val('evasion'), damage: this.val('damage') }, visual: 'moonlit' });
  }
  override botCast(c: BotContext): CastTarget | null {
    if (c.retreating && c.enemies.length && c.recentlyHurt(2)) return { point: toward(c.me.pos, c.home, 600) };
    if (!c.fighting || !c.target) return null;
    const close = c.enemies.find((e) => !e.isRanged && dist(e.pos, c.me.pos) < 260);
    if (close) return { point: toward(c.me.pos, close.pos, -500) };
    return dist(c.target.pos, c.me.pos) > c.me.stats.attackRange + 100 && c.ratio > 1 ? { point: toward(c.me.pos, c.target.pos, 500) } : null;
  }
}
class Eclipse extends Ability {
  readonly def: AbilityDef = {
    id: 'palemoon.eclipse', name: 'Eclipse', targeting: 'none', ultimate: true, radius: 700, castPoint: 0.4, cooldown: [120, 110, 100], manaCost: [200, 275, 350],
    icon: { glyph: 'eclipse', color: '#e6bf55' }, values: { damage: [120, 170, 220], beams: [8, 11, 14] }, description: 'Darkens the sky and calls {beams} moonbeams over 3.5s on random enemies within 700, for {damage} damage each.',
  };
  cast(): void {
    const n = this.val('beams'); let i = 0;
    this.owner.game.spawnZone({ visual: 'eclipse', source: this.owner, pos: { ...this.owner.pos }, follow: this.owner, radius: 700, duration: 3.5, interval: 3.5 / n, dangerous: true, onTick: (z) => {
      if (i++ >= n) return;
      if (!this.owner.alive) { z.end(); return; }
      const foes = z.enemies(), g = this.owner.game, heroes = foes.filter((u) => u.kind === 'hero'), pool = heroes.length && g.rng.chance(0.75) ? heroes : foes, a = g.rng.range(0, 6.28), r = g.rng.range(100, 650);
      const u = pool.length ? g.rng.pick(pool) : null;
      this.fx('moonbeam', u ? u.pos : { x: z.pos.x + Math.cos(a) * r, y: z.pos.y + Math.sin(a) * r }, { radius: 90 });
      if (u) this.hurt(u, this.val('damage'));
    } });
  }
  override botCast(c: BotContext): CastTarget | null {
    const near = c.enemies.filter((e) => dist(e.pos, c.me.pos) < 600);
    if (!c.fighting || !near.length) return null;
    const creeps = c.creeps.filter((u) => dist(u.pos, c.me.pos) < 700).length;
    return near.length >= 2 || (creeps <= 2 && c.magicOn(near[0], this.val('damage') * this.val('beams') * 0.7) > near[0].hp && near[0].hp > 300) ? {} : null;
  }
}

export const palemoon: HeroDef = {
  id: 'palemoon', name: 'Palemoon', title: 'What the Tide Obeys', role: 'carry', team: Team.Deep,
  lore: 'The sea follows the moon. The moon follows no one.',
  attributes: { primary: 'agi', str: 19, agi: 25, int: 18, strGain: 2.2, agiGain: 3.3, intGain: 1.8 },
  stats: { damageMin: 22, damageMax: 28, armor: 0, moveSpeed: 310, attackRange: 475, projectileSpeed: 1000, attackPoint: 0.4 },
  abilities: [() => new Moonfall(), () => new Crescents(), () => new WaningStep(), () => new Eclipse()],
  talents: [
    { level: 10, options: [{ text: '+20 Attack Speed', stats: { attackSpeed: 20 } }, { text: '+200 Health', stats: { maxHp: 200 } }] },
    { level: 15, options: [{ text: '+75 Attack Range', stats: { attackRange: 75 } }, { text: '+90 Moonfall damage', ability: 'palemoon.moonfall', key: 'damage', amount: 90 }] },
    { level: 20, options: [{ text: '+15% Lifesteal', stats: { lifesteal: 0.15 } }, { text: '+40 Damage', stats: { damage: 40 } }] },
    { level: 25, options: [{ text: '+70 Eclipse damage', ability: 'palemoon.eclipse', key: 'damage', amount: 70 }, { text: '+25 Agility', stats: { agi: 25 } }] },
  ],
  skillOrder: ['q', 'w', 'q', 'e', 'q', 'r', 'q', 'w', 'w', 'w', 'e', 'r', 'e', 'e'],
  itemOrder: ['wraith-band', 'wraith-band', 'tread-boots', 'dragon-lance', 'manta', 'sanctum', 'butterfly', 'skadi', 'daedal', 'blood-sabre'], aggression: 0.45,
};

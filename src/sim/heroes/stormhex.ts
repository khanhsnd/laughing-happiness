import { Ability, type AbilityDef, type CastTarget } from '../abilities/Ability';
import { disable, nuke } from '../abilities/tactics';
import type { BotContext } from '../ai/BotContext';
import type { ModifierSpec } from '../combat/Modifier';
import type { Unit } from '../units/Unit';
import { dist } from '../core/math';
import { Flag, Team } from '../core/types';
import type { HeroDef } from '../units/Hero';

class ForkedLightning extends Ability {
  readonly def: AbilityDef = {
    id: 'stormhex.fork', name: 'Forked Lightning', targeting: 'unit', castRange: 750, castPoint: 0.25, cooldown: [6, 6, 6, 6], manaCost: [75, 85, 95, 105],
    icon: { glyph: 'bolt', color: '#8ea9bd' }, values: { damage: [75, 115, 155, 195], jumps: [4, 5, 6, 8] }, description: 'Sét đánh một kẻ địch, gây {damage} sát thương rồi nhảy qua {jumps} mục tiêu.',
  };
  cast(t: CastTarget): void {
    const o = this.owner, hit: Unit[] = [t.unit!], pts = [{ ...o.pos }, { ...t.unit!.pos }];
    while (hit.length < this.val('jumps')) {
      const next = this.enemiesNear(hit[hit.length - 1].pos, 480).filter((u) => !hit.includes(u)).sort((a, b) => dist(a.pos, hit[hit.length - 1].pos) - dist(b.pos, hit[hit.length - 1].pos))[0];
      if (!next) break;
      hit.push(next); pts.push({ ...next.pos });
    }
    this.fx('chain', o.pos, { points: pts });
    hit.forEach((u, i) => o.game.after(i * 0.07, () => { if (u.alive) this.hurt(u, this.val('damage')); }));
  }
  override botCast(c: BotContext): CastTarget | null {
    const t = nuke(this, c);
    if (t) return { unit: t };
    if (!c.clearing || !c.spare(this, 0.35) || c.creeps.length < 3) return null;
    const u = c.creeps.find((x) => this.inRange(x) && !this.rejects({ unit: x }));
    return u ? { unit: u } : null;
  }
}
class StormCage extends Ability {
  readonly def: AbilityDef = {
    id: 'stormhex.cage', name: 'Storm Cage', targeting: 'point', castRange: 750, radius: 260, castPoint: 0.25, cooldown: [18, 16, 14, 12], manaCost: [110, 120, 130, 140],
    icon: { glyph: 'cage', color: '#56759a' }, values: { root: [1.6, 2, 2.4, 2.8], damage: [80, 120, 160, 200] }, description: 'Sau 0,4 giây, lồng sét giam chân và câm lặng kẻ địch {root} giây, gây {damage} sát thương.',
  };
  cast(t: CastTarget): void {
    this.owner.game.spawnZone({ visual: 'stormCage', source: this.owner, pos: { ...t.point! }, radius: 260, delay: 0.4, duration: this.val('root'), dangerous: true, onStart: (z) => {
      for (const u of z.enemies()) { this.hurt(u, this.val('damage')); this.debuff(u, { id: 'caged', name: 'Bị nhốt', duration: this.val('root'), flags: Flag.Rooted | Flag.Silenced, visual: 'shocked' }); }
    } });
  }
  override botCast(c: BotContext): CastTarget | null { const t = disable(this, c, 760); return t ? { point: c.predict(t, 0.65) } : null; }
}
class Overcharge extends Ability {
  readonly def: AbilityDef = {
    id: 'stormhex.overcharge', name: 'Overcharge', targeting: 'passive', icon: { glyph: 'orb', color: '#c0dfc8' }, values: { damage: [35, 60, 85, 110], slow: [0.25, 0.35, 0.45, 0.55] },
    description: 'Sau khi dùng chiêu, đòn đánh kế tiếp nổ ra quanh mục tiêu, gây {damage} sát thương và làm chậm {slow%} trong 0,8 giây.',
  };
  cast(): void {}
  protected override intrinsic(): ModifierSpec {
    return { id: 'overcharge', name: 'Overcharge', icon: 'orb', hooks: { abilityUsed: (a, m) => {
      if (!a.def.id.startsWith('stormhex')) return;
      m.owner.addModifier({ id: 'charged', name: 'Overcharged', duration: 12, dispellable: false, visual: 'charged', hooks: { attackLanded: (x, self) => {
        self.owner.removeModifier(self); this.fx('overcharge', x.target.pos, { radius: 260 });
        for (const u of this.enemiesNear(x.target.pos, 260)) { this.hurt(u, this.val('damage')); this.slow(u, this.val('slow'), 0.8); }
      } } });
    } } };
  }
}
class Tempest extends Ability {
  readonly def: AbilityDef = {
    id: 'stormhex.tempest', name: 'Tempest', targeting: 'point', ultimate: true, castRange: 900, radius: 550, castPoint: 0.4, cooldown: [100, 90, 80], manaCost: [225, 325, 425],
    icon: { glyph: 'storm', color: '#33496f' }, values: { damage: [110, 155, 200], bolts: [10, 12, 14] }, description: 'Bão sét nổi lên trong 4 giây, giáng {bolts} tia xuống kẻ địch bên trong. Mỗi tia gây {damage} sát thương và làm choáng thoáng qua.',
  };
  cast(t: CastTarget): void {
    const n = this.val('bolts'); let i = 0;
    this.owner.game.spawnZone({ visual: 'tempest', source: this.owner, pos: { ...t.point! }, radius: 550, delay: 0.3, duration: 4, interval: 4 / n, dangerous: true, onTick: (z) => {
      if (i++ >= n) return;
      const foes = z.enemies(), heroes = foes.filter((u) => u.kind === 'hero'), g = this.owner.game, pool = heroes.length ? heroes : foes;
      const u = pool.length ? g.rng.pick(pool) : null, a = g.rng.range(0, 6.28), r = g.rng.range(0, 480);
      this.fx('skyBolt', u ? u.pos : { x: z.pos.x + Math.cos(a) * r, y: z.pos.y + Math.sin(a) * r }, { radius: 130 });
      if (u) { this.hurt(u, this.val('damage')); this.stun(u, 0.15); }
    } });
  }
  override botCast(c: BotContext): CastTarget | null { return c.fighting ? worth(this, c) : null; }
}
function worth(a: Ability, c: BotContext): CastTarget | null {
  const best = c.cluster(c.enemies, a.castRange, 480, 0.5);
  if (!best) return null;
  const t = c.target;
  return best.count >= 2 || (t && t.hp / t.stats.maxHp < 0.75 && t.hp / t.stats.maxHp > 0.2) ? { point: best.point } : null;
}

export const stormhex: HeroDef = {
  id: 'stormhex', name: 'Stormhex', title: 'Con gái của thời tiết', role: 'mid', team: Team.Deep,
  lore: 'Dân đi biển từng cầu nguyện cô. Giờ họ cầu cho cô bận.',
  attributes: { primary: 'int', str: 19, agi: 20, int: 27, strGain: 2.2, agiGain: 1.8, intGain: 3.5 },
  stats: { damageMin: 20, damageMax: 30, armor: 0.8, moveSpeed: 295, attackRange: 600, projectileSpeed: 1100, attackPoint: 0.45 },
  abilities: [() => new ForkedLightning(), () => new StormCage(), () => new Overcharge(), () => new Tempest()],
  talents: [
    { level: 10, options: [{ text: '+20 tốc độ chạy', stats: { moveSpeed: 20 } }, { text: '+200 máu', stats: { maxHp: 200 } }] },
    { level: 15, options: [{ text: '+50 sát thương Forked Lightning', ability: 'stormhex.fork', key: 'damage', amount: 50 }, { text: '+100 tầm dùng chiêu', stats: { castRange: 100 } }] },
    { level: 20, options: [{ text: '+60 sát thương Overcharge', ability: 'stormhex.overcharge', key: 'damage', amount: 60 }, { text: '+12% sát thương chiêu', stats: { spellAmp: 0.12 } }] },
    { level: 25, options: [{ text: '+70 sát thương Tempest', ability: 'stormhex.tempest', key: 'damage', amount: 70 }, { text: '-2,5 giây hồi Forked Lightning', ability: 'stormhex.fork', key: 'cooldown', amount: -2.5 }] },
  ],
  skillOrder: ['q', 'e', 'q', 'w', 'q', 'r', 'q', 'w', 'e', 'w', 'w', 'r', 'e', 'e'],
  itemOrder: ['mind-band', 'warding-wand', 'tread-boots', 'orchid-seal', 'ember-focus', 'sanctum', 'cyclone-scepter', 'frost-mantle', 'hex', 'eightfold-core'], aggression: 0.6,
};

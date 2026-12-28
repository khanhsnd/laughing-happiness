import { Ability, type AbilityDef, type CastTarget } from '../abilities/Ability';
import { disable } from '../abilities/tactics';
import type { BotContext } from '../ai/BotContext';
import type { Zone } from '../combat/Zone';
import { dist } from '../core/math';
import { Team } from '../core/types';
import type { HeroDef } from '../units/Hero';
import { root } from './thornshot';

class GraspingRoots extends Ability {
  readonly def: AbilityDef = {
    id: 'rootcaller.roots', name: 'Grasping Roots', targeting: 'unit', castRange: 800, castPoint: 0.35, cooldown: [15, 14, 13, 12], manaCost: [100, 115, 130, 145],
    icon: { glyph: 'roots', color: '#6e4526' }, values: { root: [1.6, 2, 2.4, 2.8], damage: [100, 170, 240, 310] }, description: 'Rễ cây trói một kẻ địch trong {root} giây và gây {damage} sát thương trong thời gian đó.',
  };
  cast(t: CastTarget): void { this.fx('rootsErupt', t.unit!.pos, { radius: 120, duration: this.val('root') }); root(this, t.unit!, this.val('root'), this.val('damage')); }
  override botCast(c: BotContext): CastTarget | null { const t = disable(this, c); return t ? { unit: t } : null; }
}
class LivingBark extends Ability {
  readonly def: AbilityDef = {
    id: 'rootcaller.bark', name: 'Living Bark', targeting: 'unit', affects: 'ally', castRange: 1100, castPoint: 0.2, cooldown: [12, 11, 10, 9], manaCost: [60, 70, 80, 90],
    icon: { glyph: 'leaf', color: '#717a44' }, values: { heal: [90, 150, 210, 270], armor: [4, 6, 8, 10] }, description: 'Bọc vỏ cây cho đồng đội: hồi {heal} máu trong 8 giây và thêm {armor} giáp.',
  };
  cast(t: CastTarget): void { this.fx('bark', t.unit!.pos, { target: t.unit }); t.unit!.addModifier({ id: 'bark', name: 'Living Bark', duration: 8, stats: { hpRegen: this.val('heal') / 8, armor: this.val('armor') }, visual: 'bark' }); }
  override botCast(c: BotContext): CastTarget | null {
    const weak = [c.me, ...c.allies].filter((h) => this.inRange(h) && !h.findModifier('bark') && !h.inFountain).sort((a, b) => a.hp / a.stats.maxHp - b.hp / b.stats.maxHp)[0];
    if (!weak) return null;
    const share = weak.hp / weak.stats.maxHp;
    return (c.enemies.length && share < 0.8) || (share < 0.65 && c.spare(this, 0.4)) ? { unit: weak } : null;
  }
}
class SporePods extends Ability {
  private pods: Zone[] = [];
  readonly def: AbilityDef = {
    id: 'rootcaller.spores', name: 'Spore Pods', targeting: 'point', castRange: 750, radius: 250, castPoint: 0.2, cooldown: [13, 12, 11, 10], manaCost: [80, 90, 100, 110],
    icon: { glyph: 'mushroom', color: '#775a7c' }, values: { damage: [90, 150, 210, 270], slow: [0.3, 0.35, 0.4, 0.45] }, description: 'Trồng một quả bào tử tồn tại 60 giây, tối đa 4 quả. Khi địch tới gần, quả nổ, gây {damage} sát thương và làm chậm {slow%} trong 3 giây.',
  };
  cast(t: CastTarget): void {
    this.pods = this.pods.filter((p) => !p.done);
    if (this.pods.length >= 4) this.pods[0].end();
    this.pods.push(this.owner.game.spawnZone({ visual: 'sporePod', source: this.owner, pos: { ...t.point! }, radius: 200, delay: 0.8, duration: 60, interval: 0.1, onTick: (z) => {
      if (!z.enemies().length) return;
      this.fx('sporeBurst', z.pos, { radius: 250 });
      for (const u of this.enemiesNear(z.pos, 250)) { this.hurt(u, this.val('damage')); this.slow(u, this.val('slow'), 3); }
      z.end();
    } }));
  }
  override botCast(c: BotContext): CastTarget | null {
    if (c.fighting && c.target && this.inRange(c.target)) return { point: c.predict(c.target, 1) };
    if (c.retreating && c.enemies.length && dist(c.enemies[0].pos, c.me.pos) < 600) return { point: { ...c.me.pos } };
    const w = c.clearing && c.spare(this, 0.55) ? c.cluster(c.creeps, 700, 230) : null;
    return w && w.count >= 3 ? { point: w.point } : null;
  }
}
class WrathOfTheGrove extends Ability {
  readonly def: AbilityDef = {
    id: 'rootcaller.wrath', name: 'Wrath of the Grove', targeting: 'none', ultimate: true, radius: 850, castPoint: 0.5, cooldown: [100, 90, 80], manaCost: [175, 225, 275],
    icon: { glyph: 'tree', color: '#4c5530' }, values: { root: [2.6, 3.3, 4], damage: [220, 330, 440] }, description: 'Khu rừng đáp lời. Mọi kẻ địch trong phạm vi 850 bị trói {root} giây và chịu {damage} sát thương trong thời gian đó.',
  };
  cast(): void { this.fx('groveWrath', this.owner.pos, { radius: 850, duration: this.val('root') }); for (const u of this.enemiesNear(this.owner.pos, 850)) { this.fx('rootsErupt', u.pos, { radius: 120, duration: this.val('root') }); root(this, u, this.val('root'), this.val('damage')); } }
  override botCast(c: BotContext): CastTarget | null { const n = c.enemies.filter((e) => dist(e.pos, c.me.pos) < 800).length; return (c.fighting || c.retreating) && (n >= 2 || (n === 1 && c.target && c.target.hp / c.target.stats.maxHp < 0.6 && c.enemies.length === 1)) ? {} : null; }
}

export const rootcaller: HeroDef = {
  id: 'rootcaller', name: 'Rootcaller', title: 'Tiếng nói của rừng già', role: 'support', team: Team.Mountain,
  lore: 'Khu rừng nhớ rất dai, và chỉ có một người bạn.',
  attributes: { primary: 'int', str: 20, agi: 16, int: 24, strGain: 2.4, agiGain: 1.6, intGain: 3 },
  stats: { damageMin: 20, damageMax: 28, armor: 2, moveSpeed: 300, attackRange: 575, projectileSpeed: 900 },
  abilities: [() => new GraspingRoots(), () => new LivingBark(), () => new SporePods(), () => new WrathOfTheGrove()],
  talents: [
    { level: 10, options: [{ text: '+100 tầm dùng chiêu', stats: { castRange: 100 } }, { text: '+200 máu', stats: { maxHp: 200 } }] },
    { level: 15, options: [{ text: '+100 máu hồi từ Living Bark', ability: 'rootcaller.bark', key: 'heal', amount: 100 }, { text: '+90 sát thương bào tử', ability: 'rootcaller.spores', key: 'damage', amount: 90 }] },
    { level: 20, options: [{ text: 'Grasping Roots trói thêm 0,7 giây', ability: 'rootcaller.roots', key: 'root', amount: 0.7 }, { text: '+8 giáp từ Living Bark', ability: 'rootcaller.bark', key: 'armor', amount: 8 }] },
    { level: 25, options: [{ text: '+300 sát thương chiêu cuối', ability: 'rootcaller.wrath', key: 'damage', amount: 300 }, { text: '-30 giây hồi chiêu cuối', ability: 'rootcaller.wrath', key: 'cooldown', amount: -30 }] },
  ],
  skillOrder: ['q', 'w', 'q', 'w', 'q', 'r', 'q', 'w', 'w', 'e', 'e', 'r', 'e', 'e'],
  itemOrder: ['warding-wand', 'boots', 'mana-boots', 'grove-heart', 'force-staff', 'farseer-lens', 'pipe', 'hex', 'frost-mantle'], aggression: 0.45,
};

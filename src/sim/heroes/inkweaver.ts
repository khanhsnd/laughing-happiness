import { Ability, type AbilityDef, type CastTarget } from '../abilities/Ability';
import type { BotContext } from '../ai/BotContext';
import type { ModifierSpec } from '../combat/Modifier';
import { area, disable, nuke, ultimate } from '../abilities/tactics';
import { direction, dist, vec } from '../core/math';
import { Flag, Team } from '../core/types';
import type { HeroDef } from '../units/Hero';

class InkLance extends Ability {
  readonly def: AbilityDef = {
    id: 'inkweaver.lance', name: 'Ink Lance', targeting: 'point', castRange: 900, radius: 90, castPoint: 0.25, cooldown: [7, 6.5, 6, 5.5], manaCost: [80, 95, 110, 125],
    icon: { glyph: 'quill', color: '#775a7c' }, values: { damage: [80, 145, 210, 275], splash: [240, 240, 240, 240] }, description: 'Phóng một mũi giáo mực. Trúng kẻ địch đầu tiên thì vỡ tung, gây {damage} sát thương trong phạm vi {splash}.',
  };
  cast(t: CastTarget): void {
    const o = this.owner; o.game.spawnProjectile({ visual: 'inkLance', source: o, from: o.pos, speed: 1350, dir: direction(o.pos, t.point!), distance: 1000, radius: 90, onHit: (u) => {
      this.fx('inkBurst', u.pos, { radius: 240 }); for (const v of this.enemiesNear(u.pos, 240)) this.hurt(v, this.val('damage'));
    } });
  }
  override botCast(c: BotContext): CastTarget | null { const t = nuke(this, c, { range: 950 }); return t ? { point: c.predict(t, 0.25 + dist(t.pos, c.me.pos) / 1350) } : c.clearing && c.spare(this, 0.5) ? area(this, c, 240, { poke: false }) : null; }
}
class GraspingArms extends Ability {
  readonly def: AbilityDef = {
    id: 'inkweaver.arms', name: 'Grasping Arms', targeting: 'point', castRange: 800, radius: 260, castPoint: 0.3, cooldown: [17, 16, 15, 14], manaCost: [100, 110, 120, 130],
    icon: { glyph: 'tentacle', color: '#a98aa5' }, values: { damage: [30, 50, 70, 90], root: [1.4, 1.7, 2, 2.3] }, description: 'Xúc tu trồi lên sau 0,5 giây, trói chân kẻ địch {root} giây và quất ba lần, mỗi lần gây {damage} sát thương.',
  };
  cast(t: CastTarget): void {
    const o = this.owner; let n = 0; o.game.spawnZone({ visual: 'inkArms', source: o, pos: { ...t.point! }, radius: 260, delay: 0.5, duration: 2, interval: 0.6, dangerous: true, onTick: (z) => {
      if (++n > 3) return; this.fx('armsLash', z.pos, { radius: 260 }); for (const u of z.enemies()) { this.hurt(u, this.val('damage')); if (n === 1 && u.alive) this.debuff(u, { id: 'grasped', name: 'Trói chân', duration: this.val('root'), flags: Flag.Rooted, visual: 'grasped' }); }
    } });
  }
  override botCast(c: BotContext): CastTarget | null { const t = disable(this, c); return t ? { point: c.predict(t, 0.9) } : null; }
}
class BlackTide extends Ability {
  readonly def: AbilityDef = {
    id: 'inkweaver.tide', name: 'Black Tide', targeting: 'passive', icon: { glyph: 'drop', color: '#4b3455' }, values: { damage: [18, 28, 38, 48], slow: [0.12, 0.16, 0.2, 0.24], amp: [0.03, 0.05, 0.07, 0.09] },
    description: 'Tăng {amp%} sát thương chiêu. Mỗi lần dùng chiêu, một vũng mực loang ra gần kẻ địch trong 4 giây, gây {damage} sát thương mỗi giây và làm chậm {slow%}.',
  };
  cast(): void {}
  protected override intrinsic(): ModifierSpec {
    return { id: 'blackTide', name: 'Black Tide', icon: 'drop', stats: { spellAmp: this.val('amp') }, hooks: { abilityUsed: (a, m) => {
      if (!a.def.id.startsWith('inkweaver')) return; const o = m.owner, t = this.enemiesNear(o.pos, 900).sort((x, y) => +(y.kind === 'hero') - +(x.kind === 'hero') || dist(x.pos, o.pos) - dist(y.pos, o.pos))[0]; if (!t) return;
      o.game.spawnZone({ visual: 'inkPuddle', source: o, pos: { ...t.pos }, radius: 210, duration: 4, interval: 0.5, onTick: (z) => { for (const u of z.enemies()) { this.hurt(u, this.val('damage') / 2); if (u.alive) this.slow(u, this.val('slow'), 0.6); } } });
    } } };
  }
}
class KrakensCall extends Ability {
  readonly def: AbilityDef = {
    id: 'inkweaver.kraken', name: "Kraken's Call", targeting: 'point', ultimate: true, castRange: 850, radius: 500, castPoint: 0.45, cooldown: [115, 105, 95], manaCost: [225, 325, 425],
    icon: { glyph: 'kraken', color: '#cf4a2a' }, values: { damage: [120, 175, 230], slams: [6, 7, 8] }, description: 'Kraken trồi lên từ một vực mực. {slams} chiếc vòi lần lượt đập xuống, nhắm vào tướng địch, mỗi cú gây {damage} sát thương và choáng 0,4 giây.',
  };
  cast(t: CastTarget): void {
    const o = this.owner, g = o.game, n = this.val('slams');
    g.spawnZone({ visual: 'krakenPit', source: o, pos: { ...t.point! }, radius: 500, delay: 0.7, duration: 0.55 * n, interval: 0.55, dangerous: true, onStart: (z) => { this.fx('krakenRise', z.pos, { radius: 500 }); }, onTick: (z) => {
      const heroes = z.enemies(true), all = heroes.length ? heroes : z.enemies(), a = g.rng.range(0, 6.283), at = all.length ? { ...g.rng.pick(all).pos } : vec(z.pos.x + Math.cos(a) * 260, z.pos.y + Math.sin(a) * 260);
      this.fx('krakenArm', at, { to: { ...z.pos }, radius: 200, duration: 0.35 }); g.after(0.35, () => { this.fx('krakenSlam', at, { radius: 200 }); for (const u of this.enemiesNear(at, 200)) { this.hurt(u, this.val('damage')); if (u.alive) this.stun(u, 0.4); } });
    } });
  }
  override botCast(c: BotContext): CastTarget | null { return ultimate(c, 440, 850, 0.8, this.val('damage') * 3); }
}

export const inkweaver: HeroDef = {
  id: 'inkweaver', name: 'Inkweaver', title: 'Kẻ viết bằng bóng tối', role: 'mid', team: Team.Deep,
  lore: 'Hắn viết tên bạn bằng mực. Tới dấu chấm thì bạn chìm.',
  attributes: { primary: 'int', str: 20, agi: 16, int: 26, strGain: 2.2, agiGain: 1.6, intGain: 3.5 },
  stats: { damageMin: 22, damageMax: 28, armor: 1.5, moveSpeed: 295, attackRange: 575, projectileSpeed: 1000, attackPoint: 0.42 },
  abilities: [() => new InkLance(), () => new GraspingArms(), () => new BlackTide(), () => new KrakensCall()],
  talents: [
    { level: 10, options: [{ text: '+200 máu', stats: { maxHp: 200 } }, { text: '+2,5 hồi năng lượng', stats: { manaRegen: 2.5 } }] },
    { level: 15, options: [{ text: '+90 sát thương Ink Lance', ability: 'inkweaver.lance', key: 'damage', amount: 90 }, { text: '+100 tầm dùng chiêu', stats: { castRange: 100 } }] },
    { level: 20, options: [{ text: '+0,8 giây trói chân', ability: 'inkweaver.arms', key: 'root', amount: 0.8 }, { text: '+12% sát thương chiêu', stats: { spellAmp: 0.12 } }] },
    { level: 25, options: [{ text: '+3 cú đập Kraken', ability: 'inkweaver.kraken', key: 'slams', amount: 3 }, { text: '-2,5 giây hồi Ink Lance', ability: 'inkweaver.lance', key: 'cooldown', amount: -2.5 }] },
  ],
  skillOrder: ['q', 'e', 'q', 'w', 'q', 'r', 'q', 'w', 'w', 'w', 'e', 'r', 'e', 'e'],
  itemOrder: ['mind-band', 'warding-wand', 'tread-boots', 'orchid-seal', 'ember-focus', 'sanctum', 'cyclone-scepter', 'frost-mantle', 'hex', 'eightfold-core'], aggression: 0.55,
};

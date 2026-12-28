import { Ability, type AbilityDef, type CastTarget } from '../abilities/Ability';
import { disable, nuke } from '../abilities/tactics';
import type { BotContext } from '../ai/BotContext';
import type { ModifierSpec } from '../combat/Modifier';
import { dist, direction } from '../core/math';
import { Flag, Team } from '../core/types';
import type { HeroDef } from '../units/Hero';

class PiercingThorn extends Ability {
  readonly def: AbilityDef = {
    id: 'thornshot.pierce', name: 'Piercing Thorn', targeting: 'point', castRange: 1500, radius: 100, castPoint: 0.5, cooldown: [12, 11, 10, 9], manaCost: [90, 100, 110, 120],
    icon: { glyph: 'arrow', color: '#9ba066' }, values: { damage: [100, 165, 230, 295] }, description: 'Kéo căng nỏ và bắn xuyên mọi thứ trong tầm 1700, gây {damage} sát thương. Mỗi mục tiêu bị xuyên làm giảm 10% sát thương lên mục tiêu sau.',
  };
  cast(t: CastTarget): void {
    const o = this.owner; let k = 1;
    o.game.spawnProjectile({ visual: 'greatArrow', source: o, from: o.pos, speed: 2600, dir: direction(o.pos, t.point!), distance: 1700, radius: 100, pierce: true, onHit: (u) => { this.fx('impact', u.pos); this.hurt(u, this.val('damage') * k); k *= 0.9; } });
  }
  override botCast(c: BotContext): CastTarget | null {
    const t = nuke(this, c, { range: 1450 });
    if (t && !(c.fighting && c.me.attacker.inRange(t) && c.attackDps(t) * 0.8 > c.magicOn(t, this.val('damage')))) return { point: c.predict(t, 0.5 + dist(t.pos, c.me.pos) / 2600) };
    const aim = c.creeps[0];
    return aim && c.clearing && c.spare(this, 0.5) && c.onLine(c.creeps, aim.pos, 1500, 90) >= 4 ? { point: { ...aim.pos } } : null;
  }
}
class BriarSnare extends Ability {
  readonly def: AbilityDef = {
    id: 'thornshot.snare', name: 'Briar Snare', targeting: 'point', castRange: 900, radius: 200, castPoint: 0.25, cooldown: [16, 15, 14, 13], manaCost: [80, 80, 80, 80],
    icon: { glyph: 'net', color: '#4c5530' }, values: { root: [1.5, 1.9, 2.3, 2.7], damage: [60, 100, 140, 180] }, description: 'Ném bẫy gai. Kẻ địch trong vùng bị trói {root} giây và chịu {damage} sát thương trong thời gian đó.',
  };
  cast(t: CastTarget): void {
    const o = this.owner, d = dist(o.pos, t.point!), at = { ...t.point! };
    this.fx('lob', o.pos, { to: at, duration: d / 1500 });
    o.game.spawnZone({ visual: 'briars', source: o, pos: at, radius: 200, delay: d / 1500 + 0.1, duration: this.val('root'), dangerous: true, onStart: (z) => { for (const u of z.enemies()) root(this, u, this.val('root'), this.val('damage')); } });
  }
  override botCast(c: BotContext): CastTarget | null { const t = disable(this, c, 880); return t ? { point: c.predict(t, 0.35 + dist(t.pos, c.me.pos) / 1500) } : null; }
}
/** Holds a unit in place and hurts it over the duration. Shared with Rootcaller. */
export function root(a: Ability, u: Parameters<Ability['owner']['isEnemyOf']>[0], seconds: number, damage: number): void {
  const ticks = Math.max(1, Math.round(seconds / 0.5));
  u.addModifier({ id: 'root', name: 'Trói chân', debuff: true, duration: seconds, source: a.owner, flags: Flag.Rooted, interval: 0.5, visual: 'root', hooks: { tick: (m) => { a.owner.game.damage({ source: a.owner, target: m.owner, amount: damage / ticks, type: 'magical', spell: true }); } } });
}
class HuntersEye extends Ability {
  readonly def: AbilityDef = {
    id: 'thornshot.eye', name: "Hunter's Eye", targeting: 'passive', icon: { glyph: 'eye', color: '#d8b47c' }, values: { chance: [0.15, 0.2, 0.25, 0.3], crit: [1.5, 1.7, 1.9, 2.1] },
    description: '{chance%} cơ hội mũi tên trúng chỗ hiểm, gây {crit%} sát thương.',
  };
  cast(): void {}
  protected override intrinsic(): ModifierSpec { return { id: 'huntersEye', name: "Hunter's Eye", icon: 'eye', hooks: { prepareAttack: (a, m) => { if (!a.target.isStructure && m.owner.game.rng.chance(this.val('chance'))) a.crit = Math.max(a.crit, this.val('crit')); } } }; }
}
class RainOfThorns extends Ability {
  readonly def: AbilityDef = {
    id: 'thornshot.rain', name: 'Rain of Thorns', targeting: 'none', ultimate: true, cooldown: [80, 70, 60], manaCost: [150, 200, 250], icon: { glyph: 'rain', color: '#e6bf55' }, values: { duration: [8, 9, 10], targets: [3, 4, 5], bonus: [20, 40, 60] },
    description: 'Trong {duration} giây, mỗi phát bắn kèm tên vào {targets} kẻ địch nữa, thêm 150 tầm đánh và {bonus} tốc độ đánh.',
  };
  cast(): void {
    this.fx('thornAura', this.owner.pos, { duration: 1 });
    this.owner.addModifier({ id: 'rainOfThorns', name: 'Rain of Thorns', duration: this.val('duration'), dispellable: false, visual: 'thornStorm', stats: { attackRange: 150, attackSpeed: this.val('bonus') }, hooks: { prepareAttack: (a, m) => {
      const o = m.owner;
      const more = o.game.unitsInRadius(o.pos, o.stats.attackRange + 80, (u) => u !== a.target && u.isEnemyOf(o) && !u.isStructure && o.attacker.canTarget(u)).sort((x, y) => Number(y.kind === 'hero') - Number(x.kind === 'hero')).slice(0, this.val('targets'));
      for (const u of more) o.attacker.launch(u, 0.75, false);
    } } });
  }
  override botCast(c: BotContext): CastTarget | null { return c.fighting && c.target && dist(c.target.pos, c.me.pos) < c.me.stats.attackRange + 200 && (c.enemies.length >= 2 || c.target.hp > c.attackDps(c.target) * 3) ? {} : null; }
}

export const thornshot: HeroDef = {
  id: 'thornshot', name: 'Thornshot', title: 'Cây nỏ kiên nhẫn', role: 'carry', team: Team.Mountain,
  lore: 'Ông mới bắn trượt đúng một lần. Ông vẫn đi thăm ngôi mộ ấy.',
  attributes: { primary: 'agi', str: 18, agi: 26, int: 15, strGain: 2.1, agiGain: 3.4, intGain: 1.5 },
  stats: { damageMin: 23, damageMax: 30, armor: -0.5, moveSpeed: 295, attackRange: 625, projectileSpeed: 1400, attackPoint: 0.4 },
  abilities: [() => new PiercingThorn(), () => new BriarSnare(), () => new HuntersEye(), () => new RainOfThorns()],
  talents: [
    { level: 10, options: [{ text: '+20 tốc độ đánh', stats: { attackSpeed: 20 } }, { text: '+200 máu', stats: { maxHp: 200 } }] },
    { level: 15, options: [{ text: '+75 tầm đánh', stats: { attackRange: 75 } }, { text: '+100 sát thương Piercing Thorn', ability: 'thornshot.pierce', key: 'damage', amount: 100 }] },
    { level: 20, options: [{ text: '+15% hút máu', stats: { lifesteal: 0.15 } }, { text: 'Briar Snare trói thêm 0,8 giây', ability: 'thornshot.snare', key: 'root', amount: 0.8 }] },
    { level: 25, options: [{ text: '+25 nhanh nhẹn', stats: { agi: 25 } }, { text: "+60% sát thương chỗ hiểm", ability: 'thornshot.eye', key: 'crit', amount: 0.6 }] },
  ],
  skillOrder: ['q', 'e', 'w', 'e', 'e', 'r', 'e', 'q', 'q', 'q', 'w', 'r', 'w', 'w'],
  itemOrder: ['wraith-band', 'wraith-band', 'tread-boots', 'storm-maul', 'dragon-lance', 'sanctum', 'sunbreaker', 'thunderhead', 'mirror-wing', 'winter-eye', 'kings-ward'], aggression: 0.45,
};

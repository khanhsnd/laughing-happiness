import { Ability, type AbilityDef, type CastTarget } from '../abilities/Ability';
import type { BotContext } from '../ai/BotContext';
import type { ModifierSpec } from '../combat/Modifier';
import { nuke } from '../abilities/tactics';
import { direction, dist, toward } from '../core/math';
import { Flag, Team } from '../core/types';
import type { HeroDef } from '../units/Hero';

class TwinAxes extends Ability {
  readonly def: AbilityDef = {
    id: 'warhowl.axes', name: 'Twin Axes', targeting: 'point', castRange: 900, radius: 120, castPoint: 0.25, cooldown: [11, 10.5, 10, 9.5], manaCost: [70, 80, 90, 100],
    icon: { glyph: 'axe', color: '#cf4a2a' }, values: { damage: [55, 90, 125, 160], slow: [0.2, 0.25, 0.3, 0.35] }, description: 'Ném đôi rìu bay xa 900 rồi vòng về tay. Mỗi lượt đi và về gây {damage} sát thương và làm chậm {slow%} trong 2 giây.',
  };
  cast(t: CastTarget): void {
    const o = this.owner, g = o.game, dir = direction(o.pos, t.point!), hit = (u: Parameters<Ability['rejects']>[0]['unit']) => { this.fx('axeHit', u!.pos); this.hurt(u!, this.val('damage'), 'physical'); if (u!.alive) this.slow(u!, this.val('slow'), 2); };
    g.spawnProjectile({ visual: 'spinAxe', source: o, from: o.pos, speed: 1250, dir, distance: 900, radius: 120, pierce: true, onHit: hit, onEnd: (p) => { if (o.alive) g.spawnProjectile({ visual: 'spinAxe', source: o, from: p.pos, speed: 1450, dir: direction(p.pos, o.pos), distance: dist(p.pos, o.pos), radius: 120, pierce: true, onHit: hit }); } });
  }
  override botCast(c: BotContext): CastTarget | null {
    const t = nuke(this, c, { range: 850 }); if (t) return { point: c.predict(t, 0.25 + dist(t.pos, c.me.pos) / 1250) };
    const aim = c.creeps[0]; return aim && c.clearing && c.spare(this, 0.4) && c.onLine(c.creeps, aim.pos, 900, 110) >= 3 ? { point: { ...aim.pos } } : null;
  }
}
class BloodLeap extends Ability {
  readonly def: AbilityDef = {
    id: 'warhowl.leap', name: 'Blood Leap', targeting: 'point', castRange: [600, 675, 750, 825], radius: 275, castPoint: 0.15, cooldown: [16, 15, 14, 13], manaCost: [80, 85, 90, 95],
    icon: { glyph: 'step', color: '#a32c1e' }, values: { damage: [80, 130, 180, 230], stun: [0.8, 1, 1.2, 1.4] }, description: 'Nhảy bổ xuống, gây {damage} sát thương và choáng {stun} giây trong phạm vi 275. Nếu trúng tướng, thời gian hồi còn một nửa.',
  };
  cast(t: CastTarget): void {
    const o = this.owner; this.fx('leap', o.pos, { to: { ...t.point! } }); this.fx('leapWarning', t.point!, { radius: 275, duration: 0.5 });
    o.mover.force(t.point!, 0.5, 210, () => {
      if (!o.alive) return; this.fx('bloodLand', o.pos, { radius: 275 }); let hero = false;
      for (const u of this.enemiesNear(o.pos, 275)) { if (u.kind === 'hero') hero = true; this.hurt(u, this.val('damage')); if (u.alive) this.stun(u, this.val('stun')); } if (hero) this.cooldownLeft *= 0.5;
    });
  }
  override botCast(c: BotContext): CastTarget | null {
    if (c.retreating) return c.enemies.length && c.recentlyHurt(2) ? { point: toward(c.me.pos, c.home, this.castRange) } : null;
    const t = nuke(this, c, { poke: false }); return t && !t.hasFlag(Flag.Stunned) ? { point: c.predict(t, 0.6) } : null;
  }
}
class BattleHunger extends Ability {
  readonly def: AbilityDef = {
    id: 'warhowl.hunger', name: 'Battle Hunger', targeting: 'passive', icon: { glyph: 'heart', color: '#cf4a2a' }, values: { speed: [40, 70, 100, 130], steal: [0.1, 0.16, 0.22, 0.28] },
    description: 'Càng ít máu càng hung. Khi gần chết được thêm tối đa {speed} tốc độ đánh và {steal%} hút máu.',
  };
  cast(): void {}
  protected override intrinsic(): ModifierSpec {
    const rage = (): number => Math.min(1, (1 - this.owner.hp / Math.max(1, this.max)) / 0.8);
    return { id: 'battleHunger', name: 'Battle Hunger', icon: 'heart', interval: 0.4, stats: () => { const k = Math.max(0, rage()); return { attackSpeed: this.val('speed') * k, lifesteal: this.val('steal') * k }; }, hooks: { tick: (m) => { this.max = m.owner.stats.maxHp; m.owner.invalidate(); } } };
  }
  /** Remembered between ticks: asking for it while stats are being summed would go round in circles. */
  private max = 1;
}
class PeakAvatar extends Ability {
  readonly def: AbilityDef = {
    id: 'warhowl.avatar', name: 'Avatar of the Peak', targeting: 'none', ultimate: true, radius: 300, castPoint: 0.3, cooldown: [120, 110, 100], manaCost: [150, 175, 200],
    icon: { glyph: 'mountain', color: '#ec7d3e' }, values: { hp: [500, 850, 1200], damage: [40, 70, 100], splash: [80, 120, 160] },
    description: 'Hóa khổng lồ trong 10 giây: thêm {hp} máu, {damage} sát thương và miễn nhiễm phép 4 giây đầu. Mỗi đòn đánh làm nứt đất, gây {splash} sát thương quanh mục tiêu.',
  };
  cast(): void {
    const o = this.owner; this.fx('avatarRise', o.pos, { radius: 350 }); o.dispel('debuffs');
    o.addModifier({ id: 'avatarWard', name: 'Miễn nhiễm phép', duration: 4, dispellable: false, flags: Flag.MagicImmune });
    o.addModifier({ id: 'peakAvatar', name: 'Avatar of the Peak', duration: 10, dispellable: false, visual: 'giant', stats: { maxHp: this.val('hp'), damage: this.val('damage'), attackRange: 75 }, hooks: { attackLanded: (a) => { this.fx('peakQuake', a.target.pos, { radius: 300 }); for (const u of this.enemiesNear(a.target.pos, 300)) this.hurt(u, this.val('splash')); } } });
  }
  override botCast(c: BotContext): CastTarget | null { return c.fighting && c.enemies.some((e) => dist(e.pos, c.me.pos) < 450) && (c.enemies.length >= 2 || c.hp < 0.6 || c.ratio < 1.3) ? {} : null; }
}

export const warhowl: HeroDef = {
  id: 'warhowl', name: 'Warhowl', title: 'Tiếng hú trên đỉnh núi', role: 'offlane', team: Team.Mountain,
  lore: 'Chảy máu càng nhiều, anh cười càng to.',
  attributes: { primary: 'str', str: 25, agi: 18, int: 15, strGain: 3.3, agiGain: 2, intGain: 1.6 },
  stats: { damageMin: 26, damageMax: 34, armor: 2, moveSpeed: 310, attackPoint: 0.4 },
  abilities: [() => new TwinAxes(), () => new BloodLeap(), () => new BattleHunger(), () => new PeakAvatar()],
  talents: [
    { level: 10, options: [{ text: '+250 máu', stats: { maxHp: 250 } }, { text: '+25 sát thương', stats: { damage: 25 } }] },
    { level: 15, options: [{ text: '+60 sát thương Twin Axes', ability: 'warhowl.axes', key: 'damage', amount: 60 }, { text: '+7 giáp', stats: { armor: 7 } }] },
    { level: 20, options: [{ text: '+0,6 giây choáng Blood Leap', ability: 'warhowl.leap', key: 'stun', amount: 0.6 }, { text: '+20 Strength', stats: { str: 20 } }] },
    { level: 25, options: [{ text: '-35 giây hồi Avatar', ability: 'warhowl.avatar', key: 'cooldown', amount: -35 }, { text: '+80 sát thương nứt đất', ability: 'warhowl.avatar', key: 'splash', amount: 80 }] },
  ],
  skillOrder: ['q', 'w', 'q', 'e', 'q', 'r', 'q', 'w', 'w', 'w', 'e', 'r', 'e', 'e'],
  itemOrder: ['bracer', 'phase-boots', 'vanguard', 'blink', 'sanctum', 'ruin-blade', 'siege-plate', 'heart', 'abyss-hammer'], aggression: 0.75,
};

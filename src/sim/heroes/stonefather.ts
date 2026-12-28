import { Ability, type AbilityDef, type CastTarget } from '../abilities/Ability';
import { area, disable, ultimate } from '../abilities/tactics';
import type { BotContext } from '../ai/BotContext';
import { dist, direction, vec } from '../core/math';
import { Team } from '../core/types';
import type { HeroDef } from '../units/Hero';

class SpineOfTheEarth extends Ability {
  readonly def: AbilityDef = {
    id: 'stonefather.spine', name: 'Spine of the Earth', targeting: 'point', castRange: 1000, radius: 140, castPoint: 0.35, cooldown: [15, 14, 13, 12], manaCost: [100, 110, 120, 130],
    icon: { glyph: 'spikes', color: '#94623a' }, values: { damage: [90, 150, 210, 270], stun: [1.1, 1.4, 1.7, 2] },
    description: 'Hàng cọc đá trồi lên về phía điểm chọn, hất tung kẻ địch, gây {damage} sát thương và làm choáng {stun} giây.',
  };
  cast(t: CastTarget): void {
    const o = this.owner, d = direction(o.pos, t.point!), from = { ...o.pos }, dmg = this.val('damage'), stun = this.val('stun'), hit = new Set<number>();
    for (let i = 1; i <= 8; i++) {
      const p = vec(from.x + d.x * i * 128, from.y + d.y * i * 128);
      o.game.after(i * 0.045, () => {
        this.fx('rockSpike', p, { radius: 90 + i * 6, duration: 1.4 });
        for (const u of this.enemiesNear(p, 135)) {
          if (hit.has(u.id)) continue;
          hit.add(u.id); this.hurt(u, dmg);
          if (u.alive && u.kind !== 'boss') { u.mover.force(u.pos, 0.45, 130); this.stun(u, stun); }
        }
      });
    }
  }
  override botCast(c: BotContext): CastTarget | null {
    const t = disable(this, c, 950);
    if (t) return { point: c.predict(t, 0.35 + dist(t.pos, c.me.pos) / 2800) };
    return c.clearing && c.spare(this, 0.6) && c.creeps.length >= 4 && c.onLine(c.creeps, c.creeps[0].pos, 1000, 130) >= 4 ? { point: { ...c.creeps[0].pos } } : null;
  }
}
class BronzeSkin extends Ability {
  readonly def: AbilityDef = {
    id: 'stonefather.skin', name: 'Bronze Skin', targeting: 'none', radius: 350, cooldown: [18, 16, 14, 12], manaCost: [70, 80, 90, 100],
    icon: { glyph: 'shield', color: '#c0922f' }, values: { shield: [120, 200, 280, 360], damage: [80, 130, 180, 230] },
    description: 'Hóa đồng, chặn {shield} sát thương trong 8 giây. Khi vỡ hoặc hết giờ, lớp đồng nổ ra, gây {damage} sát thương xung quanh.',
  };
  cast(): void {
    const m = this.owner.addModifier({
      id: 'bronzeSkin', name: 'Bronze Skin', duration: 8, visual: 'bronzeSkin', icon: 'shield',
      hooks: {
        absorb: (c, self) => { const cut = Math.min(self.value, c.amount); self.value -= cut; if (self.value <= 0) self.owner.removeModifier(self); return c.amount - cut; },
        removed: (self) => { this.fx('bronzeBurst', self.owner.pos, { radius: 350 }); for (const u of this.enemiesNear(self.owner.pos, 350)) this.hurt(u, this.val('damage')); },
      },
    });
    if (m) m.value = this.val('shield');
  }
  override botCast(c: BotContext): CastTarget | null {
    if ((c.fighting && c.target && dist(c.target.pos, c.me.pos) < 500) || (c.retreating && c.recentlyHurt(1))) return {};
    return c.clearing && c.spare(this, 0.5) && c.creeps.filter((u) => dist(u.pos, c.me.pos) < 330).length >= 3 ? {} : null;
  }
}
class FaultLine extends Ability {
  readonly def: AbilityDef = {
    id: 'stonefather.fault', name: 'Fault Line', targeting: 'point', castRange: 800, radius: 300, castPoint: 0.3, cooldown: [14, 13, 12, 11], manaCost: [90, 100, 110, 120],
    icon: { glyph: 'lava', color: '#cf4a2a' }, values: { damage: [30, 50, 70, 90], slow: [0.24, 0.3, 0.36, 0.42] },
    description: 'Nứt đất thành khe dung nham trong 5 giây. Kẻ địch bên trong chịu {damage} sát thương mỗi giây và bị chậm {slow%}.',
  };
  cast(t: CastTarget): void {
    this.owner.game.spawnZone({
      visual: 'lavaField', source: this.owner, pos: { ...t.point! }, radius: 300, delay: 0.3, duration: 5, interval: 0.5, dangerous: true,
      onTick: (z) => { for (const u of z.enemies()) { this.hurt(u, this.val('damage') / 2); this.slow(u, this.val('slow'), 0.8); } },
    });
  }
  override botCast(c: BotContext): CastTarget | null { return area(this, c, 280, { lead: 0.6 }); }
}
class MountainsWrath extends Ability {
  readonly def: AbilityDef = {
    id: 'stonefather.wrath', name: "Mountain's Wrath", targeting: 'point', ultimate: true, castRange: 1000, radius: 475, castPoint: 0.2, cooldown: [110, 95, 80], manaCost: [150, 200, 250], piercesImmunity: true,
    icon: { glyph: 'mountain', color: '#e6bf55' }, values: { damage: [250, 375, 500], stun: [1.6, 2, 2.4] },
    description: 'Nhảy tới điểm chọn và giáng xuống như núi đổ: gây {damage} sát thương và làm choáng {stun} giây mọi kẻ địch gần đó. Xuyên miễn nhiễm phép.',
  };
  cast(t: CastTarget): void {
    const o = this.owner;
    this.fx('leapWarning', t.point!, { radius: 475, duration: 0.65 });
    o.mover.force(t.point!, 0.65, 420, () => {
      this.fx('mountainSlam', o.pos, { radius: 475, duration: 2.5 });
      for (const u of this.enemiesNear(o.pos, 475)) { this.hurt(u, this.val('damage')); if (u.alive) { if (u.kind !== 'boss') u.mover.force(u.pos, 0.35, 90); this.stun(u, this.val('stun')); } }
    });
  }
  override botCast(c: BotContext): CastTarget | null { return ultimate(c, 440, 1000, 0.7, this.val('damage')); }
}

export const stonefather: HeroDef = {
  id: 'stonefather', name: 'Stonefather', title: 'Ngọn núi biết đi', role: 'offlane', team: Team.Mountain,
  lore: 'Ngọn núi đầu tiên chán đứng nhìn. Nó đứng dậy, và nhặt một cây búa.',
  attributes: { primary: 'str', str: 25, agi: 14, int: 17, strGain: 3.4, agiGain: 1.4, intGain: 1.8 },
  stats: { damageMin: 27, damageMax: 35, armor: 2.5, moveSpeed: 305, attackPoint: 0.45 },
  abilities: [() => new SpineOfTheEarth(), () => new BronzeSkin(), () => new FaultLine(), () => new MountainsWrath()],
  talents: [
    { level: 10, options: [{ text: '+6 giáp', stats: { armor: 6 } }, { text: '+250 máu', stats: { maxHp: 250 } }] },
    { level: 15, options: [{ text: '+150 lá chắn Bronze Skin', ability: 'stonefather.skin', key: 'shield', amount: 150 }, { text: '+40 sát thương Fault Line', ability: 'stonefather.fault', key: 'damage', amount: 40 }] },
    { level: 20, options: [{ text: '+0,6 giây choáng của cọc đá', ability: 'stonefather.spine', key: 'stun', amount: 0.6 }, { text: '+45 sát thương', stats: { damage: 45 } }] },
    { level: 25, options: [{ text: "-35 giây hồi chiêu cuối", ability: 'stonefather.wrath', key: 'cooldown', amount: -35 }, { text: "+250 sát thương chiêu cuối", ability: 'stonefather.wrath', key: 'damage', amount: 250 }] },
  ],
  skillOrder: ['q', 'w', 'q', 'e', 'q', 'r', 'q', 'w', 'w', 'w', 'e', 'r', 'e', 'e'],
  itemOrder: ['bracer', 'phase-boots', 'vanguard', 'blink', 'thorn-mail', 'sanctum', 'siege-plate', 'heart', 'frost-mantle'], aggression: 0.65,
};

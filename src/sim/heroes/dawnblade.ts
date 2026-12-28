import { Ability, type AbilityDef, type CastTarget } from '../abilities/Ability';
import type { BotContext } from '../ai/BotContext';
import type { ModifierSpec } from '../combat/Modifier';
import { nuke, ultimate } from '../abilities/tactics';
import { direction, dist, toward } from '../core/math';
import { Flag, Team } from '../core/types';
import type { HeroDef } from '../units/Hero';

class SolarRush extends Ability {
  readonly def: AbilityDef = {
    id: 'dawnblade.rush', name: 'Solar Rush', targeting: 'point', castRange: 700, radius: 150, castPoint: 0.15, cooldown: [13, 12, 11, 10], manaCost: [60, 65, 70, 75],
    icon: { glyph: 'dash', color: '#e6bf55' }, values: { damage: [70, 120, 170, 220] }, description: 'Lướt tới, chém mọi kẻ địch trên đường, gây {damage} sát thương. Kẻ địch là tướng còn trúng thêm một đòn đánh thường.',
  };
  cast(t: CastTarget): void {
    const o = this.owner, g = o.game, from = { ...o.pos }, to = toward(from, t.point!, Math.min(700 + o.stats.castRange, dist(from, t.point!))), time = Math.max(0.1, dist(from, to) / 2200), hit = new Set<number>();
    this.fx('solarRush', from, { to, duration: time }); o.mover.force(to, time);
    for (let s = 0; s <= time + 0.03; s += 0.033) g.after(s, () => { for (const u of this.enemiesNear(o.pos, 150)) { if (hit.has(u.id)) continue; hit.add(u.id); this.fx('sunSlash', u.pos); this.hurt(u, this.val('damage')); if (u.alive && u.kind === 'hero') o.attacker.launch(u); } });
  }
  override botCast(c: BotContext): CastTarget | null {
    if (c.retreating) return c.enemies.length && c.recentlyHurt(2) ? { point: toward(c.me.pos, c.home, 700) } : null;
    const t = nuke(this, c, { poke: false }); return t ? { point: toward(c.me.pos, t.pos, dist(t.pos, c.me.pos) + 90) } : null;
  }
}
class MirrorEdge extends Ability {
  readonly def: AbilityDef = {
    id: 'dawnblade.mirror', name: 'Mirror Edge', targeting: 'none', radius: 300, cooldown: [20, 18, 16, 14], manaCost: [70, 70, 70, 70],
    icon: { glyph: 'shield', color: '#ffe08a' }, values: { duration: [1.2, 1.5, 1.8, 2.1], damage: [80, 130, 180, 230] }, description: 'Giơ kiếm như gương trong {duration} giây: chặn mọi đòn đánh thường. Hết giờ, ánh sáng bật ra gây {damage} sát thương quanh mình, mỗi đòn đã chặn tăng thêm 25%.',
  };
  cast(): void {
    const o = this.owner; this.fx('mirrorRaise', o.pos, { duration: this.val('duration') });
    o.addModifier({ id: 'mirrorEdge', name: 'Mirror Edge', duration: this.val('duration'), visual: 'mirror', hooks: {
      absorb: (c, m) => { if (c.spell) return c.amount; m.value++; this.fx('parry', o.pos); return 0; },
      removed: (m) => { if (!o.alive) return; this.fx('mirrorBurst', o.pos, { radius: 300 }); for (const u of this.enemiesNear(o.pos, 300)) this.hurt(u, this.val('damage') * (1 + 0.25 * Math.min(8, m.value))); },
    } });
  }
  override botCast(c: BotContext): CastTarget | null { return c.enemies.some((e) => dist(e.pos, c.me.pos) < 330) && c.recentlyHurt(0.7) && c.hp < 0.8 ? {} : null; }
}
class RisingSun extends Ability {
  readonly def: AbilityDef = {
    id: 'dawnblade.rising', name: 'Rising Sun', targeting: 'passive', icon: { glyph: 'sword', color: '#ec7d3e' }, values: { damage: [50, 85, 120, 155], speed: [10, 20, 30, 40] },
    description: 'Tăng {speed} tốc độ đánh. Cứ đòn thứ tư sẽ phóng ra một lưỡi sáng bay xa 650, gây {damage} sát thương cho mọi thứ nó đi qua.',
  };
  private count = 0;
  cast(): void {}
  protected override intrinsic(): ModifierSpec {
    return { id: 'risingSun', name: 'Rising Sun', icon: 'sword', stats: { attackSpeed: this.val('speed') }, hooks: { attackLanded: (a, m) => {
      if (++this.count < 4) return; this.count = 0; const o = m.owner;
      o.game.spawnProjectile({ visual: 'sunBlade', source: o, from: o.pos, speed: 1500, dir: direction(o.pos, a.target.pos), distance: 650, radius: 120, pierce: true, onHit: (u) => { this.fx('sunSlash', u.pos); this.hurt(u, this.val('damage')); } });
    } } };
  }
}
class Zenith extends Ability {
  readonly def: AbilityDef = {
    id: 'dawnblade.zenith', name: 'Zenith', targeting: 'point', ultimate: true, castRange: 900, radius: 425, castPoint: 0.2, cooldown: [100, 90, 80], manaCost: [150, 200, 250],
    icon: { glyph: 'eclipse', color: '#ffe08a' }, values: { damage: [250, 375, 500], stun: [1, 1.3, 1.6], speed: [50, 80, 110] },
    description: 'Tan vào ánh sáng, một thanh kiếm khổng lồ rơi từ trời xuống, gây {damage} sát thương và choáng {stun} giây. Đứng trong vầng sáng 6 giây sau đó, Dawnblade được thêm {speed} tốc độ đánh và 25% hút máu.',
  };
  cast(t: CastTarget): void {
    const o = this.owner, g = o.game, p = { ...t.point! };
    o.addModifier({ id: 'zenithRise', name: 'Zenith', duration: 0.8, dispellable: false, flags: Flag.Invulnerable | Flag.Phased | Flag.Disarmed, visual: 'ascended' });
    this.fx('zenithRise', o.pos); this.fx('swordFall', p, { radius: 425, duration: 0.8 });
    g.after(0.75, () => { if (o.alive) o.mover.teleport(p); });
    g.spawnZone({ visual: 'dawnSeal', source: o, pos: p, radius: 425, delay: 0.8, duration: 6, interval: 0.25, dangerous: true, onStart: (z) => { this.fx('zenithStrike', p, { radius: 425 }); for (const u of z.enemies()) { this.hurt(u, this.val('damage')); this.stun(u, this.val('stun')); } },
      onTick: () => { if (o.alive && dist(o.pos, p) < 425) o.addModifier({ id: 'dawnSeal', name: 'Zenith', duration: 0.5, dispellable: false, visual: 'sunlit', stats: { attackSpeed: this.val('speed'), lifesteal: 0.25 } }); } });
  }
  override botCast(c: BotContext): CastTarget | null { return ultimate(c, 380, 880, 0.9, this.val('damage')); }
}

export const dawnblade: HeroDef = {
  id: 'dawnblade', name: 'Dawnblade', title: 'Lưỡi kiếm đón bình minh', role: 'carry', team: Team.Mountain,
  lore: 'Mỗi sáng anh chém đôi màn đêm. Có ngày đêm chém trả.',
  attributes: { primary: 'agi', str: 21, agi: 24, int: 16, strGain: 2.4, agiGain: 3.2, intGain: 1.7 },
  stats: { damageMin: 25, damageMax: 31, armor: 1, moveSpeed: 305, attackPoint: 0.36 },
  abilities: [() => new SolarRush(), () => new MirrorEdge(), () => new RisingSun(), () => new Zenith()],
  talents: [
    { level: 10, options: [{ text: '+20 tốc độ đánh', stats: { attackSpeed: 20 } }, { text: '+225 máu', stats: { maxHp: 225 } }] },
    { level: 15, options: [{ text: '+80 sát thương Solar Rush', ability: 'dawnblade.rush', key: 'damage', amount: 80 }, { text: '+6 giáp', stats: { armor: 6 } }] },
    { level: 20, options: [{ text: '+90 sát thương Rising Sun', ability: 'dawnblade.rising', key: 'damage', amount: 90 }, { text: '+15% hút máu', stats: { lifesteal: 0.15 } }] },
    { level: 25, options: [{ text: '-30 giây hồi Zenith', ability: 'dawnblade.zenith', key: 'cooldown', amount: -30 }, { text: '+25 Agility', stats: { agi: 25 } }] },
  ],
  skillOrder: ['q', 'e', 'q', 'e', 'q', 'r', 'q', 'e', 'e', 'w', 'w', 'r', 'w', 'w'],
  itemOrder: ['wraith-band', 'wraith-band', 'phase-boots', 'ruin-blade', 'twinblade', 'sanctum', 'mirror-wing', 'abyss-hammer', 'blood-sabre'], aggression: 0.55,
};

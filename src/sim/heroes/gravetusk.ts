import { Ability, type AbilityDef, type CastTarget } from '../abilities/Ability';
import { disable } from '../abilities/tactics';
import type { BotContext } from '../ai/BotContext';
import { dist, toward } from '../core/math';
import { Flag, Team } from '../core/types';
import type { ModifierSpec } from '../combat/Modifier';
import type { HeroDef } from '../units/Hero';

class TuskCharge extends Ability {
  readonly def: AbilityDef = {
    id: 'gravetusk.charge', name: 'Tusk Charge', targeting: 'point', castRange: 900, radius: 160, castPoint: 0.25, cooldown: [15, 14, 13, 12], manaCost: [90, 95, 100, 105],
    icon: { glyph: 'tusk', color: '#eedcb0' }, values: { damage: [90, 150, 210, 270], stun: [1, 1.2, 1.4, 1.6] },
    description: 'Húc thẳng tối đa 900, cuốn theo mọi kẻ địch trên đường, gây {damage} sát thương rồi làm choáng {stun} giây.',
  };
  cast(t: CastTarget): void {
    const o = this.owner, g = o.game, to = toward(o.pos, t.point!, Math.min(900, dist(o.pos, t.point!) + 60)), time = Math.max(0.15, dist(o.pos, to) / 1300);
    const caught = new Set<number>();
    this.fx('chargeStart', o.pos, { to, duration: time });
    o.mover.force(to, time);
    for (let s = 0; s <= time; s += 0.05) g.after(s, () => {
      for (const u of this.enemiesNear(o.pos, 160)) {
        if (caught.has(u.id) || u.kind === 'boss') continue;
        caught.add(u.id); this.hurt(u, this.val('damage'));
        if (u.alive) { this.stun(u, this.val('stun') + time - s); u.mover.force(toward(to, o.pos, -90), Math.max(0.1, time - s), 60); this.fx('impact', u.pos); }
      }
    });
  }
  override botCast(c: BotContext): CastTarget | null {
    if (c.retreating && c.enemies.length && c.recentlyHurt(2)) return { point: toward(c.me.pos, c.home, 900) };
    const t = disable(this, c, 880);
    return t && !c.retreating ? { point: c.predict(t, 0.25 + dist(t.pos, c.me.pos) / 1300) } : null;
  }
}
class WarBellow extends Ability {
  readonly def: AbilityDef = {
    id: 'gravetusk.bellow', name: 'War Bellow', targeting: 'none', radius: 325, castPoint: 0.3, cooldown: [17, 15, 13, 11], manaCost: [80, 90, 100, 110], piercesImmunity: true,
    icon: { glyph: 'horn', color: '#a32c1e' }, values: { duration: [1.8, 2.2, 2.6, 3], armor: [10, 15, 20, 25] },
    description: 'Kẻ địch trong phạm vi 325 buộc phải đánh Gravetusk trong {duration} giây. Gravetusk được thêm {armor} giáp.',
  };
  cast(): void {
    const o = this.owner, time = this.val('duration');
    this.fx('bellow', o.pos, { radius: 325 });
    o.addModifier({ id: 'bellowArmor', name: 'War Bellow', duration: time, stats: { armor: this.val('armor') }, visual: 'bronzeSkin' });
    for (const u of this.enemiesNear(o.pos, 325)) {
      u.caster.interrupt();
      this.debuff(u, { id: 'taunt', name: 'Bị khiêu khích', duration: time, flags: Flag.Silenced, dispellable: false, interval: 0.05, visual: 'taunt', hooks: { tick: (m) => { if (o.alive && (m.owner.order.type !== 'attack' || m.owner.order.target !== o)) m.owner.issue({ type: 'attack', target: o }); } } });
    }
  }
  override botCast(c: BotContext): CastTarget | null { const n = c.enemies.filter((e) => dist(e.pos, c.me.pos) < 310 && !e.hasFlag(Flag.Stunned)).length; return n >= 2 || (n >= 1 && c.fighting) ? {} : null; }
}
class GraveSpin extends Ability {
  readonly def: AbilityDef = {
    id: 'gravetusk.spin', name: 'Grave Spin', targeting: 'passive', icon: { glyph: 'spiral', color: '#cf4a2a' }, values: { damage: [70, 105, 140, 175], chance: [0.17, 0.19, 0.21, 0.23] },
    description: 'Khi bị đánh, có {chance%} cơ hội xoay vòng, gây {damage} sát thương thuần cho mọi kẻ địch gần đó.',
  };
  cast(): void {}
  protected override intrinsic(): ModifierSpec {
    let readyAt = -9;
    return { id: 'graveSpin', name: 'Grave Spin', icon: 'spiral', hooks: { damaged: (c, m) => {
      const g = m.owner.game;
      if (c.spell || !c.source || g.time < readyAt || !g.rng.chance(this.val('chance'))) return;
      readyAt = g.time + 0.35; this.fx('graveSpin', m.owner.pos, { radius: 300 });
      for (const u of this.enemiesNear(m.owner.pos, 300)) this.hurt(u, this.val('damage'), 'pure');
    } } };
  }
}
class OpenGrave extends Ability {
  readonly def: AbilityDef = {
    id: 'gravetusk.grave', name: 'Open Grave', targeting: 'none', ultimate: true, radius: 460, castPoint: 0.35, cooldown: [120, 110, 100], manaCost: [150, 200, 250], piercesImmunity: true,
    icon: { glyph: 'skull', color: '#775a7c' }, values: { damage: [200, 300, 400], stun: [2, 2.6, 3.2] },
    description: 'Xé toạc mặt đất. Mọi kẻ địch trong phạm vi 460 bị kéo về Gravetusk, chịu {damage} sát thương và choáng {stun} giây.',
  };
  cast(): void {
    const o = this.owner;
    this.fx('openGrave', o.pos, { radius: 460, duration: 3 });
    for (const u of this.enemiesNear(o.pos, 460)) { this.hurt(u, this.val('damage')); if (!u.alive) continue; this.stun(u, this.val('stun')); if (u.kind !== 'boss') u.mover.force(toward(o.pos, u.pos, 130), 0.3, 60); }
  }
  override botCast(c: BotContext): CastTarget | null {
    const near = c.enemies.filter((e) => dist(e.pos, c.me.pos) < 430);
    if (!c.fighting || !near.length) return null;
    return near.length >= 2 || (near[0].hp / near[0].stats.maxHp < 0.7 && near[0].hp / near[0].stats.maxHp > 0.2 && c.enemies.length <= 2 && !near[0].hasFlag(Flag.Stunned)) ? {} : null;
  }
}

export const gravetusk: HeroDef = {
  id: 'gravetusk', name: 'Gravetusk', title: 'Kẻ giữ xương cổ', role: 'roamer', team: Team.Mountain,
  lore: 'Voi chiến được chôn cùng các vị vua. Một con đã đứng dậy.',
  attributes: { primary: 'str', str: 26, agi: 13, int: 16, strGain: 3.3, agiGain: 1.5, intGain: 1.7 },
  stats: { damageMin: 26, damageMax: 32, armor: 3, moveSpeed: 310, attackPoint: 0.5 },
  abilities: [() => new TuskCharge(), () => new WarBellow(), () => new GraveSpin(), () => new OpenGrave()],
  talents: [
    { level: 10, options: [{ text: '+20 tốc độ chạy', stats: { moveSpeed: 20 } }, { text: '+3,5 hồi năng lượng', stats: { manaRegen: 3.5 } }] },
    { level: 15, options: [{ text: '+300 máu', stats: { maxHp: 300 } }, { text: '+90 sát thương Tusk Charge', ability: 'gravetusk.charge', key: 'damage', amount: 90 }] },
    { level: 20, options: [{ text: '+60 sát thương Grave Spin', ability: 'gravetusk.spin', key: 'damage', amount: 60 }, { text: '+15 hồi máu', stats: { hpRegen: 15 } }] },
    { level: 25, options: [{ text: '-40 giây hồi Open Grave', ability: 'gravetusk.grave', key: 'cooldown', amount: -40 }, { text: 'War Bellow kéo dài thêm 0,8 giây', ability: 'gravetusk.bellow', key: 'duration', amount: 0.8 }] },
  ],
  skillOrder: ['q', 'e', 'q', 'w', 'q', 'r', 'q', 'w', 'w', 'w', 'e', 'r', 'e', 'e'],
  itemOrder: ['warding-wand', 'boots', 'blink', 'mana-boots', 'grove-heart', 'force-staff', 'thorn-mail', 'pipe', 'frost-mantle'], aggression: 0.75,
};

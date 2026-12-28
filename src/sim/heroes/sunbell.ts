import { Ability, type AbilityDef, type CastTarget } from '../abilities/Ability';
import type { BotContext } from '../ai/BotContext';
import type { ModifierSpec } from '../combat/Modifier';
import { dist } from '../core/math';
import { Team } from '../core/types';
import type { Hero, HeroDef } from '../units/Hero';

class GreatToll extends Ability {
  readonly def: AbilityDef = {
    id: 'sunbell.toll', name: 'Great Toll', targeting: 'none', radius: 450, castPoint: 0.3, cooldown: [13, 12, 11, 10], manaCost: [90, 105, 120, 135],
    icon: { glyph: 'bell', color: '#c0922f' }, values: { damage: [35, 60, 85, 110], stun: [0.8, 1, 1.2, 1.4] }, description: 'Đánh ba hồi chuông quanh mình, mỗi hồi lan rộng hơn, gây {damage} sát thương và làm chậm 25%. Hồi thứ ba làm choáng {stun} giây.',
  };
  cast(): void {
    const o = this.owner; for (let i = 0; i < 3; i++) o.game.after(i * 0.55, () => {
      if (!o.alive) return; const r = 250 + i * 100; this.fx('toll', o.pos, { radius: r });
      for (const u of this.enemiesNear(o.pos, r)) { this.hurt(u, this.val('damage')); if (!u.alive) continue; if (i === 2) this.stun(u, this.val('stun')); else this.slow(u, 0.25, 1.2); }
    });
  }
  override botCast(c: BotContext): CastTarget | null { const n = c.enemies.filter((e) => dist(e.pos, c.me.pos) < 340).length; return (n && (c.fighting || c.retreating || c.spare(this, 0.6))) || (c.clearing && c.spare(this, 0.6) && c.creeps.filter((u) => dist(u.pos, c.me.pos) < 350).length >= 3) ? {} : null; }
}
class GuidingLight extends Ability {
  readonly def: AbilityDef = {
    id: 'sunbell.light', name: 'Guiding Light', targeting: 'unit', affects: 'ally', castRange: 850, castPoint: 0.2, cooldown: [13, 12, 11, 10], manaCost: [90, 105, 120, 135], hitsCreeps: false,
    icon: { glyph: 'sun', color: '#ffe08a' }, values: { heal: [100, 160, 220, 280], haste: [0.1, 0.13, 0.16, 0.2] }, description: 'Rọi sáng một tướng phe mình: xóa hiệu ứng xấu, hồi {heal} máu, thêm {haste%} tốc độ chạy trong 4 giây.',
  };
  cast(t: CastTarget): void { const u = t.unit!; this.fx('guidingLight', u.pos, { target: u }); u.dispel('debuffs'); u.heal(this.val('heal')); (this.owner as Hero).score.healing += this.val('heal'); u.addModifier({ id: 'guided', name: 'Guiding Light', duration: 4, stats: { moveSpeedPct: this.val('haste') }, visual: 'sunlit' }); }
  override botCast(c: BotContext): CastTarget | null { const u = [c.me, ...c.allies].filter((h) => this.inRange(h) && !h.inFountain && h.hp / h.stats.maxHp < (c.enemies.length ? 0.68 : 0.5)).sort((a, b) => a.hp - b.hp)[0]; return u ? { unit: u } : null; }
}
class DawnChoir extends Ability {
  readonly def: AbilityDef = {
    id: 'sunbell.choir', name: 'Choir of Dawn', targeting: 'passive', icon: { glyph: 'crown', color: '#e6bf55' }, values: { regen: [3, 5, 7, 9], resist: [0.06, 0.1, 0.14, 0.18], mana: [1, 1.6, 2.2, 2.8] },
    description: 'Đồng đội trong phạm vi 900 hồi thêm {regen} máu và {mana} năng lượng mỗi giây, kháng thêm {resist%} phép.',
  };
  cast(): void {}
  protected override intrinsic(): ModifierSpec { return { id: 'dawnChoir', name: 'Choir of Dawn', icon: 'crown', interval: 0.5, aura: { radius: 900, affects: 'ally', make: () => ({ id: 'dawnBlessing', name: 'Choir of Dawn', stats: { hpRegen: this.val('regen'), manaRegen: this.val('mana'), magicResist: this.val('resist') } }) } }; }
}
class LastDawn extends Ability {
  readonly def: AbilityDef = {
    id: 'sunbell.dawn', name: 'Last Dawn', targeting: 'none', ultimate: true, radius: 900, castPoint: 0.2, cooldown: [140, 125, 110], manaCost: [200, 275, 350],
    icon: { glyph: 'eclipse', color: '#ff9a3c' }, values: { duration: [3, 4, 5], heal: [200, 300, 400] }, description: 'Trong {duration} giây, tướng phe mình trong phạm vi 900 không thể chết. Hết giờ, mỗi người được hồi {heal} máu.',
  };
  cast(): void {
    const o = this.owner; this.fx('lastDawn', o.pos, { radius: 900, duration: this.val('duration') });
    for (const u of this.alliesNear(o.pos, 900, true)) u.addModifier({ id: 'lastDawn', name: 'Last Dawn', duration: this.val('duration'), dispellable: false, visual: 'undying', hooks: { preventDeath: (m) => { m.owner.hp = 1; return true; }, removed: (m, expired) => { if (expired) m.owner.heal(this.val('heal')); } } });
  }
  override botCast(c: BotContext): CastTarget | null {
    const team = [c.me, ...c.allies].filter((h) => dist(h.pos, c.me.pos) < 850 && c.game.time - h.lastHeroDamageAt < 1.5), low = team.filter((h) => h.hp / h.stats.maxHp < 0.3);
    return c.enemies.length && (low.length >= 2 || (low.length && team.length >= 2)) ? {} : null;
  }
}

export const sunbell: HeroDef = {
  id: 'sunbell', name: 'Sunbell', title: 'Người gọi mặt trời', role: 'support', team: Team.Mountain,
  lore: 'Chuông của bà vang lên trước bình minh. Chưa ai dám hỏi nếu bà quên thì sao.',
  attributes: { primary: 'int', str: 20, agi: 15, int: 24, strGain: 2.4, agiGain: 1.5, intGain: 3 },
  stats: { damageMin: 20, damageMax: 28, armor: 1.5, moveSpeed: 300, attackRange: 550, projectileSpeed: 1000, attackPoint: 0.45 },
  abilities: [() => new GreatToll(), () => new GuidingLight(), () => new DawnChoir(), () => new LastDawn()],
  talents: [
    { level: 10, options: [{ text: '+200 máu', stats: { maxHp: 200 } }, { text: '+2 hồi năng lượng', stats: { manaRegen: 2 } }] },
    { level: 15, options: [{ text: '+90 máu hồi Guiding Light', ability: 'sunbell.light', key: 'heal', amount: 90 }, { text: '+45 sát thương Great Toll', ability: 'sunbell.toll', key: 'damage', amount: 45 }] },
    { level: 20, options: [{ text: '-4 giây hồi Guiding Light', ability: 'sunbell.light', key: 'cooldown', amount: -4 }, { text: '+8 giáp', stats: { armor: 8 } }] },
    { level: 25, options: [{ text: '+2 giây Last Dawn', ability: 'sunbell.dawn', key: 'duration', amount: 2 }, { text: '+0,8 giây choáng Great Toll', ability: 'sunbell.toll', key: 'stun', amount: 0.8 }] },
  ],
  skillOrder: ['w', 'q', 'w', 'e', 'w', 'r', 'w', 'q', 'q', 'q', 'e', 'r', 'e', 'e'],
  itemOrder: ['warding-wand', 'boots', 'mana-boots', 'grove-heart', 'force-staff', 'farseer-lens', 'pipe', 'hex', 'frost-mantle'], aggression: 0.45,
};

import { Ability, type AbilityDef, type CastTarget } from '../abilities/Ability';
import type { BotContext } from '../ai/BotContext';
import type { ModifierSpec } from '../combat/Modifier';
import { disable, ultimate } from '../abilities/tactics';
import { dist, toward } from '../core/math';
import { Flag, Team } from '../core/types';
import type { Hero, HeroDef } from '../units/Hero';

class LureSong extends Ability {
  readonly def: AbilityDef = {
    id: 'tidesinger.lure', name: 'Lure Song', targeting: 'unit', castRange: 700, castPoint: 0.3, cooldown: [16, 15, 14, 13], manaCost: [100, 115, 130, 145], hitsCreeps: false,
    icon: { glyph: 'note', color: '#e88f8f' }, values: { damage: [60, 110, 160, 210], duration: [1.4, 1.7, 2, 2.3] }, description: 'Mê hoặc một tướng địch: gây {damage} sát thương, mục tiêu tự bước về phía Tidesinger trong {duration} giây, không làm được gì khác.',
  };
  cast(t: CastTarget): void {
    const o = this.owner; this.fx('lure', t.unit!.pos, { target: t.unit, to: { ...o.pos } }); this.hurt(t.unit!, this.val('damage')); if (!t.unit!.alive) return;
    this.debuff(t.unit!, { id: 'lured', name: 'Bị mê hoặc', duration: this.val('duration'), flags: Flag.Silenced | Flag.Disarmed | Flag.Muted, visual: 'charmed', stats: { moveSpeedPct: -0.35 }, interval: 0.1, hooks: { tick: (m) => { if (o.alive && dist(m.owner.pos, o.pos) > 110) m.owner.issue({ type: 'move', pos: toward(o.pos, m.owner.pos, 90) }); } } });
  }
  override botCast(c: BotContext): CastTarget | null { const t = disable(this, c); return t ? { unit: t } : null; }
}
class CoralWard extends Ability {
  readonly def: AbilityDef = {
    id: 'tidesinger.coral', name: 'Coral Garden', targeting: 'point', affects: 'any', castRange: 700, radius: 330, castPoint: 0.2, cooldown: [18, 17, 16, 15], manaCost: [100, 115, 130, 145],
    icon: { glyph: 'coral', color: '#cf4a2a' }, values: { heal: [28, 42, 56, 70], armor: [3, 5, 7, 9] }, description: 'San hô mọc lên trong 6 giây. Đồng đội đứng trong hồi {heal} máu mỗi giây và thêm {armor} giáp. Kẻ địch bị làm chậm 20%.',
  };
  cast(t: CastTarget): void {
    const o = this.owner as Hero; this.fx('coralBloom', t.point!, { radius: 330 });
    o.game.spawnZone({ visual: 'coralGarden', source: o, pos: { ...t.point! }, radius: 330, duration: 6, interval: 0.5, onTick: (z) => { for (const u of this.alliesNear(z.pos, 330)) { u.heal(this.val('heal') / 2, true); if (u.kind === 'hero') o.score.healing += this.val('heal') / 2; u.addModifier({ id: 'coralSkin', name: 'Coral Garden', duration: 0.7, dispellable: false, stats: { armor: this.val('armor') }, visual: 'coralSkin' }); } for (const u of z.enemies()) this.slow(u, 0.2, 0.7); } });
  }
  override botCast(c: BotContext): CastTarget | null { const u = [c.me, ...c.allies].filter((h) => dist(h.pos, c.me.pos) < 720 && !h.inFountain && h.hp / h.stats.maxHp < (c.enemies.length ? 0.72 : 0.5)).sort((a, b) => a.hp - b.hp)[0]; return u && !c.retreating ? { point: { ...u.pos } } : null; }
}
class Undertow extends Ability {
  readonly def: AbilityDef = {
    id: 'tidesinger.undertow', name: 'Undertow', targeting: 'none', radius: 420, castPoint: 0.15, cooldown: [19, 17, 15, 13], manaCost: [70, 80, 90, 100],
    icon: { glyph: 'wave', color: '#56759a' }, values: { damage: [60, 100, 140, 180], haste: [0.12, 0.16, 0.2, 0.24], mana: [1, 1.5, 2, 2.5] }, description: 'Sóng dội ra đẩy lùi kẻ địch gần mình, gây {damage} sát thương. Đồng đội trong phạm vi 700 chạy nhanh hơn {haste%} trong 3 giây. Khi đã học, đồng đội trong phạm vi 900 luôn hồi thêm {mana} năng lượng mỗi giây.',
  };
  protected override intrinsic(): ModifierSpec { return { id: 'calmWaters', name: 'Undertow', icon: 'wave', aura: { radius: 900, affects: 'ally', make: () => ({ id: 'calm', name: 'Undertow', stats: { manaRegen: this.val('mana') } }) } }; }
  cast(): void {
    const o = this.owner; this.fx('undertow', o.pos, { radius: 420 });
    for (const u of this.enemiesNear(o.pos, 420)) { this.hurt(u, this.val('damage')); if (u.alive && u.kind !== 'boss') { u.mover.force(toward(u.pos, o.pos, -300), 0.4, 40); this.slow(u, 0.3, 1.5); } }
    for (const u of this.alliesNear(o.pos, 700, true)) u.addModifier({ id: 'currents', name: 'Undertow', duration: 3, stats: { moveSpeedPct: this.val('haste') }, visual: 'windborne' });
  }
  override botCast(c: BotContext): CastTarget | null { const near = c.enemies.some((e) => dist(e.pos, c.me.pos) < 350); return near && (c.retreating || c.recentlyHurt(1) || c.allies.some((a) => a.hp / a.stats.maxHp < 0.35)) ? {} : null; }
}
class DrowningChoir extends Ability {
  readonly def: AbilityDef = {
    id: 'tidesinger.choir', name: 'Drowning Choir', targeting: 'none', ultimate: true, radius: 800, castPoint: 0.4, cooldown: [130, 120, 110], manaCost: [200, 300, 400],
    icon: { glyph: 'moonbeam', color: '#ff7ab8' }, values: { damage: [150, 225, 300], sleep: [2.4, 3, 3.6] }, description: 'Tiếng hát lan ra tới 800, gây {damage} sát thương và ru ngủ mọi kẻ địch {sleep} giây. Kẻ đang ngủ tỉnh lại nếu bị đánh sau 0,8 giây đầu.',
  };
  cast(): void {
    const o = this.owner, g = o.game, from = { ...o.pos }, hit = new Set<number>(); this.fx('choir', from, { radius: 800, duration: 0.8 });
    for (let i = 1; i <= 8; i++) g.after(i * 0.1, () => { for (const u of this.enemiesNear(from, i * 100)) { if (hit.has(u.id) || u.kind === 'boss') continue; hit.add(u.id); this.hurt(u, this.val('damage')); if (!u.alive) continue; const woke = g.time + 0.8;
      this.debuff(u, { id: 'asleep', name: 'Ngủ say', duration: this.val('sleep'), flags: Flag.Stunned, visual: 'asleep', hooks: { damaged: (_c, m) => { if (g.time > woke) m.owner.removeModifier(m); } } }); } });
  }
  override botCast(c: BotContext): CastTarget | null { return ultimate(c, 650, 150, 0.5, this.val('damage')) || (c.retreating && c.enemies.filter((e) => dist(e.pos, c.me.pos) < 600).length >= 2) ? {} : null; }
}
export const tidesinger: HeroDef = {
  id: 'tidesinger', name: 'Tidesinger', title: 'Giọng hát dưới sóng', role: 'support', team: Team.Deep,
  lore: 'Thủy thủ nào cũng kể về giọng hát ấy. Chưa ai kể được đoạn kết.',
  attributes: { primary: 'int', str: 18, agi: 18, int: 25, strGain: 2.2, agiGain: 1.8, intGain: 3.1 },
  stats: { damageMin: 21, damageMax: 27, armor: 1, moveSpeed: 305, attackRange: 575, projectileSpeed: 1000, attackPoint: 0.42 },
  abilities: [() => new LureSong(), () => new CoralWard(), () => new Undertow(), () => new DrowningChoir()],
  talents: [
    { level: 10, options: [{ text: '+200 máu', stats: { maxHp: 200 } }, { text: '+25 sát thương', stats: { damage: 25 } }] },
    { level: 15, options: [{ text: '+30 máu hồi Coral Garden', ability: 'tidesinger.coral', key: 'heal', amount: 30 }, { text: '+90 sát thương Lure Song', ability: 'tidesinger.lure', key: 'damage', amount: 90 }] },
    { level: 20, options: [{ text: '+0,7 giây Lure Song', ability: 'tidesinger.lure', key: 'duration', amount: 0.7 }, { text: '+125 tầm dùng chiêu', stats: { castRange: 125 } }] },
    { level: 25, options: [{ text: '-40 giây hồi Drowning Choir', ability: 'tidesinger.choir', key: 'cooldown', amount: -40 }, { text: '+10 giáp Coral Garden', ability: 'tidesinger.coral', key: 'armor', amount: 10 }] },
  ],
  skillOrder: ['q', 'w', 'w', 'e', 'w', 'r', 'w', 'q', 'q', 'q', 'e', 'r', 'e', 'e'],
  itemOrder: ['warding-wand', 'boots', 'mana-boots', 'force-staff', 'grove-heart', 'farseer-lens', 'pipe', 'hex', 'frost-mantle'], aggression: 0.45,
};

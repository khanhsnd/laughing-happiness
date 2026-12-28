import { Ability, type AbilityDef, type CastTarget } from '../abilities/Ability';
import { area, disable } from '../abilities/tactics';
import type { BotContext } from '../ai/BotContext';
import type { Unit } from '../units/Unit';
import { dist } from '../core/math';
import { Team } from '../core/types';
import type { HeroDef } from '../units/Hero';

class PearlSkip extends Ability {
  readonly def: AbilityDef = {
    id: 'shell.pearl', name: 'Skipping Pearl', targeting: 'unit', affects: 'any', castRange: 800, castPoint: 0.25, cooldown: [10, 9.5, 9, 8.5], manaCost: [90, 100, 110, 120],
    icon: { glyph: 'pearl', color: '#c0dfc8' }, values: { damage: [80, 125, 170, 215], heal: [70, 110, 150, 190], bounces: [3, 4, 5, 6] }, description: 'Viên ngọc nảy qua {bounces} tướng và lính, hồi {heal} máu cho phe mình và gây {damage} sát thương cho kẻ địch.',
  };
  cast(t: CastTarget): void { this.skip(this.owner, t.unit!, this.val('bounces'), new Set()); }
  private skip(from: Unit, to: Unit, left: number, hit: Set<number>): void {
    const o = this.owner; hit.add(to.id);
    o.game.spawnProjectile({ visual: 'pearl', source: o, from: from.pos, speed: 1100, target: to, onHit: (u) => {
      this.fx('splash', u.pos, { radius: 70 });
      if (u.isEnemyOf(o)) this.hurt(u, this.val('damage')); else { u.heal(this.val('heal')); if (u.kind === 'hero') (o as import('../units/Hero').Hero).score.healing += this.val('heal'); }
      if (left <= 1) return;
      const next = o.game.unitsInRadius(u.pos, 600, (x) => !hit.has(x.id) && x.targetable && !x.isStructure && x.kind !== 'ward' && x.kind !== 'courier' && (x.isEnemyOf(o) || x.hp < x.stats.maxHp))
        .sort((a, b) => Number(b.kind === 'hero') - Number(a.kind === 'hero') || dist(a.pos, u.pos) - dist(b.pos, u.pos))[0];
      if (next) this.skip(u, next, left - 1, hit);
    } });
  }
  override botCast(c: BotContext): CastTarget | null {
    const hurtAlly = [c.me, ...c.allies].filter((h) => this.inRange(h) && h.hp / h.stats.maxHp < (c.enemies.length ? 0.7 : 0.5) && !h.inFountain).sort((a, b) => a.hp - b.hp)[0];
    if (hurtAlly) return { unit: hurtAlly };
    const e = c.enemies.find((x) => this.inRange(x));
    return e && (c.fighting || c.spare(this, 0.6)) ? { unit: e } : null;
  }
}
class BubbleGuard extends Ability {
  readonly def: AbilityDef = {
    id: 'shell.bubble', name: 'Bubble Guard', targeting: 'unit', affects: 'ally', castRange: 850, castPoint: 0.15, cooldown: [15, 13, 11, 9], manaCost: [80, 90, 100, 110],
    icon: { glyph: 'bubble', color: '#86bda6' }, values: { shield: [110, 180, 250, 320] }, description: 'Bọc đồng đội trong bong bóng chặn {shield} sát thương trong 8 giây, xóa làm chậm, trói chân và câm lặng.',
  };
  cast(t: CastTarget): void {
    const u = t.unit!; u.dispel('debuffs'); this.fx('bubble', u.pos, { target: u });
    const m = u.addModifier({ id: 'bubble', name: 'Bubble Guard', duration: 8, visual: 'bubble', hooks: { absorb: (c, s) => { const cut = Math.min(s.value, c.amount); s.value -= cut; if (s.value <= 0) { this.fx('bubblePop', s.owner.pos); s.owner.removeModifier(s); } return c.amount - cut; } } });
    if (m) m.value = this.val('shield');
  }
  override botCast(c: BotContext): CastTarget | null {
    const t = [c.me, ...c.allies].filter((h) => this.inRange(h) && !h.findModifier('bubble') && c.game.time - h.lastHeroDamageAt < 1.2 && h.hp / h.stats.maxHp < 0.85).sort((a, b) => a.hp - b.hp)[0];
    return t ? { unit: t } : null;
  }
}
class Geyser extends Ability {
  readonly def: AbilityDef = {
    id: 'shell.geyser', name: 'Geyser', targeting: 'point', castRange: 850, radius: 240, castPoint: 0.3, cooldown: [15, 14, 13, 12], manaCost: [100, 110, 120, 130],
    icon: { glyph: 'geyser', color: '#4f8f80' }, values: { damage: [90, 150, 210, 270], stun: [1.3, 1.6, 1.9, 2.2] }, description: 'Sau 0,8 giây, mạch nước phun lên, hất tung kẻ địch {stun} giây và gây {damage} sát thương.',
  };
  cast(t: CastTarget): void {
    this.owner.game.spawnZone({ visual: 'geyser', source: this.owner, pos: { ...t.point! }, radius: 240, delay: 0.8, duration: 0.8, dangerous: true, onStart: (z) => {
      this.fx('geyserBurst', z.pos, { radius: 240 });
      for (const u of z.enemies()) { this.hurt(u, this.val('damage')); if (u.alive) { this.stun(u, this.val('stun')); if (u.kind !== 'boss') u.mover.force(u.pos, Math.min(1, this.val('stun')), 240); } }
    } });
  }
  override botCast(c: BotContext): CastTarget | null { const t = disable(this, c, 850); return t ? { point: c.predict(t, 1.05) } : area(this, c, 220, { lead: 1, poke: false }); }
}
class ReefSanctuary extends Ability {
  readonly def: AbilityDef = {
    id: 'shell.sanctuary', name: 'Reef Sanctuary', targeting: 'point', affects: 'any', ultimate: true, castRange: 800, radius: 450, castPoint: 0.3, cooldown: [120, 105, 90], manaCost: [200, 275, 350],
    icon: { glyph: 'shell', color: '#a98aa5' }, values: { heal: [90, 130, 170], guard: [0.4, 0.5, 0.6], duration: [5, 6, 7] }, description: 'Vỏ ốc khổng lồ mở ra trong {duration} giây. Đồng đội bên trong hồi {heal} máu mỗi giây và giảm {guard%} sát thương phải chịu.',
  };
  cast(t: CastTarget): void {
    this.owner.game.spawnZone({ visual: 'sanctuary', source: this.owner, pos: { ...t.point! }, radius: 450, duration: this.val('duration'), interval: 0.25, onTick: (z) => {
      for (const u of this.alliesNear(z.pos, 450)) { u.heal(this.val('heal') / 4, true); u.addModifier({ id: 'sanctuary', name: 'Reef Sanctuary', duration: 0.5, dispellable: false, stats: { damageTakenPct: -this.val('guard') }, visual: 'barrier' }); }
    } });
  }
  override botCast(c: BotContext): CastTarget | null {
    const team = [c.me, ...c.allies].filter((h) => dist(h.pos, c.me.pos) < 1000 && c.game.time - h.lastHeroDamageAt < 2), hurt = team.filter((h) => h.hp / h.stats.maxHp < 0.6);
    if (!c.enemies.length || hurt.length === 0 || (team.length < 2 && c.hp > 0.35)) return null;
    const best = c.cluster(team, 800, 420);
    return best ? { point: best.point } : null;
  }
}

export const shellmaiden: HeroDef = {
  id: 'shellmaiden', name: 'Shellmaiden', title: 'Bếp lửa của rạn san hô', role: 'support', team: Team.Deep,
  lore: 'Mỗi viên ngọc cô mang từng là một điều ước. Cô đem chúng tặng người lạ.',
  attributes: { primary: 'int', str: 19, agi: 16, int: 25, strGain: 2.3, agiGain: 1.6, intGain: 3 },
  stats: { damageMin: 21, damageMax: 27, armor: 2, moveSpeed: 300, attackRange: 550, projectileSpeed: 950 },
  abilities: [() => new PearlSkip(), () => new BubbleGuard(), () => new Geyser(), () => new ReefSanctuary()],
  talents: [
    { level: 10, options: [{ text: '+100 tầm dùng chiêu', stats: { castRange: 100 } }, { text: '+200 máu', stats: { maxHp: 200 } }] },
    { level: 15, options: [{ text: '+60 máu hồi từ ngọc', ability: 'shell.pearl', key: 'heal', amount: 60 }, { text: '+60 sát thương ngọc', ability: 'shell.pearl', key: 'damage', amount: 60 }] },
    { level: 20, options: [{ text: '+0,6 giây choáng Geyser', ability: 'shell.geyser', key: 'stun', amount: 0.6 }, { text: '+150 lá chắn bong bóng', ability: 'shell.bubble', key: 'shield', amount: 150 }] },
    { level: 25, options: [{ text: '-35 giây hồi Sanctuary', ability: 'shell.sanctuary', key: 'cooldown', amount: -35 }, { text: '+80 máu hồi từ Sanctuary', ability: 'shell.sanctuary', key: 'heal', amount: 80 }] },
  ],
  skillOrder: ['q', 'e', 'q', 'w', 'q', 'r', 'q', 'e', 'e', 'e', 'w', 'r', 'w', 'w'],
  itemOrder: ['warding-wand', 'boots', 'mana-boots', 'force-staff', 'grove-heart', 'farseer-lens', 'pipe', 'hex', 'frost-mantle'], aggression: 0.4,
};

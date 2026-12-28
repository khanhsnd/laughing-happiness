import { Ability, type AbilityDef, type CastTarget } from '../abilities/Ability';
import type { BotContext } from '../ai/BotContext';
import type { ModifierSpec } from '../combat/Modifier';
import { disable, nuke, ultimate } from '../abilities/tactics';
import { direction, dist, toward } from '../core/math';
import { Flag, Team } from '../core/types';
import type { HeroDef } from '../units/Hero';

class Icebreaker extends Ability {
  readonly def: AbilityDef = {
    id: 'frostmaw.breaker', name: 'Icebreaker', targeting: 'point', castRange: 800, radius: 140, castPoint: 0.35, cooldown: [13, 12, 11, 10], manaCost: [90, 100, 110, 120],
    icon: { glyph: 'spikes', color: '#c0dfc8' }, values: { damage: [80, 140, 200, 260], freeze: [1, 1.2, 1.4, 1.6] }, description: 'Đấm xuống đất, một hàng gai băng mọc dài 850, gây {damage} sát thương và đóng băng kẻ địch {freeze} giây.',
  };
  cast(t: CastTarget): void {
    const o = this.owner, g = o.game, from = { ...o.pos }, dir = direction(from, t.point!), hit = new Set<number>();
    for (let i = 1; i <= 8; i++) g.after(i * 0.05, () => { const p = { x: from.x + dir.x * i * 106, y: from.y + dir.y * i * 106 }; this.fx('iceSpike', p, { radius: 110 }); for (const u of this.enemiesNear(p, 140)) { if (hit.has(u.id)) continue; hit.add(u.id); this.hurt(u, this.val('damage')); if (u.alive) this.debuff(u, { id: 'frozen', name: 'Đóng băng', duration: this.val('freeze'), flags: Flag.Stunned, visual: 'frozen' }); } });
  }
  override botCast(c: BotContext): CastTarget | null {
    const t = disable(this, c); if (t) return { point: c.predict(t, 0.35 + dist(t.pos, c.me.pos) / 2100) };
    const aim = c.creeps[0]; return aim && c.clearing && c.spare(this, 0.5) && c.onLine(c.creeps, aim.pos, 800, 130) >= 3 ? { point: { ...aim.pos } } : null;
  }
}
class SnowRoll extends Ability {
  readonly def: AbilityDef = {
    id: 'frostmaw.roll', name: 'Avalanche Roll', targeting: 'point', castRange: [800, 900, 1000, 1100], radius: 170, castPoint: 0.2, cooldown: [18, 17, 16, 15], manaCost: [85, 90, 95, 100],
    icon: { glyph: 'boulder', color: '#f6ecd2' }, values: { damage: [90, 145, 200, 255], knock: [0.8, 0.9, 1, 1.1] }, description: 'Cuộn thành quả cầu tuyết lăn đi, càng xa càng to. Cán qua kẻ địch gây tới {damage} sát thương và hất văng {knock} giây.',
  };
  cast(t: CastTarget): void {
    const o = this.owner, g = o.game, from = { ...o.pos }, to = { ...t.point! }, time = Math.max(0.25, dist(from, to) / 1050), hit = new Set<number>();
    this.fx('rollStart', from, { to, duration: time }); o.addModifier({ id: 'snowball', name: 'Avalanche Roll', duration: time, dispellable: false, flags: Flag.MagicImmune | Flag.Disarmed, visual: 'snowball' }); o.mover.force(to, time);
    for (let s = 0; s <= time; s += 0.05) g.after(s, () => { if (!o.alive) return; const k = s / time; for (const u of this.enemiesNear(o.pos, 120 + 70 * k)) { if (hit.has(u.id) || u.kind === 'boss') continue; hit.add(u.id); this.fx('snowCrash', u.pos, { radius: 160 }); this.hurt(u, this.val('damage') * (0.6 + 0.4 * k)); if (u.alive) { this.stun(u, this.val('knock')); u.mover.force(toward(u.pos, from, -220), 0.45, 120); } } });
  }
  override botCast(c: BotContext): CastTarget | null {
    if (c.retreating) return c.enemies.length && c.recentlyHurt(2) ? { point: toward(c.me.pos, c.home, this.castRange) } : null;
    const t = nuke(this, c, { poke: false }); return t && !t.hasFlag(Flag.Stunned) ? { point: toward(c.me.pos, c.predict(t, 0.5), dist(t.pos, c.me.pos) + 80) } : null;
  }
}
class ColdHide extends Ability {
  readonly def: AbilityDef = {
    id: 'frostmaw.hide', name: 'Cold Hide', targeting: 'passive', icon: { glyph: 'shell', color: '#8ea9bd' }, values: { shield: [60, 110, 160, 210], slow: [0.12, 0.18, 0.24, 0.3] },
    description: 'Cứ 12 giây mọc một lớp băng chặn {shield} sát thương. Kẻ đánh mình bị làm chậm {slow%} trong 1,5 giây.',
  };
  cast(): void {}
  protected override intrinsic(): ModifierSpec {
    let next = 0;
    return { id: 'coldHide', name: 'Cold Hide', icon: 'shell', interval: 0.5, hooks: {
      tick: (m) => { const o = m.owner; if (!o.alive || o.game.time < next || o.findModifier('iceCoat')) return; next = o.game.time + 12; let left = this.val('shield'); o.addModifier({ id: 'iceCoat', name: 'Cold Hide', visual: 'iceCoat', dispellable: false, hooks: { absorb: (c, s) => { const take = Math.min(left, c.amount); left -= take; if (left <= 0) { this.fx('iceShatter', o.pos); o.game.after(0, () => o.removeModifier(s)); } return c.amount - take; } } }); },
      damaged: (c) => { if (!c.spell && c.source?.alive && !c.source.isStructure) this.slow(c.source, this.val('slow'), 1.5); },
    } };
  }
}
class AbsoluteZero extends Ability {
  readonly def: AbilityDef = {
    id: 'frostmaw.zero', name: 'Absolute Zero', targeting: 'none', ultimate: true, radius: 600, castPoint: 0.4, cooldown: [120, 110, 100], manaCost: [175, 250, 325], piercesImmunity: true,
    icon: { glyph: 'snow', color: '#8fd0ff' }, values: { damage: [45, 65, 85], burst: [175, 275, 375], freeze: [1.6, 2, 2.4] },
    description: 'Bão tuyết bao quanh trong 3 giây, gây {damage} sát thương mỗi nửa giây và làm chậm 35%. Cuối cùng gầm lên: mọi kẻ địch chịu {burst} sát thương và bị đóng băng {freeze} giây.',
  };
  cast(): void {
    const o = this.owner; this.fx('blizzardStart', o.pos, { radius: 600 });
    o.game.spawnZone({ visual: 'blizzard', source: o, pos: { ...o.pos }, follow: o, radius: 600, duration: 3, interval: 0.5, dangerous: true, onTick: (z) => { if (!o.alive) return z.end(); for (const u of z.enemies()) { this.hurt(u, this.val('damage')); if (u.alive) this.slow(u, 0.35, 0.7); } },
      onEnd: (z) => { if (!o.alive) return; this.fx('absoluteZero', z.pos, { radius: 600 }); for (const u of z.enemies()) { this.hurt(u, this.val('burst')); if (u.alive) this.debuff(u, { id: 'frozen', name: 'Đóng băng', duration: this.val('freeze'), flags: Flag.Stunned, visual: 'frozen' }); } } });
  }
  override botCast(c: BotContext): CastTarget | null { return ultimate(c, 500, 200, 0.9, this.val('damage') * 5 + this.val('burst')) ? {} : null; }
}

export const frostmaw: HeroDef = {
  id: 'frostmaw', name: 'Frostmaw', title: 'Tuyết dưới đáy vực', role: 'offlane', team: Team.Deep,
  lore: 'Nơi sâu nhất của biển không có nước. Chỉ có băng, và cái miệng này.',
  attributes: { primary: 'str', str: 27, agi: 13, int: 17, strGain: 3.6, agiGain: 1.5, intGain: 1.8 },
  stats: { damageMin: 27, damageMax: 35, armor: 1.5, moveSpeed: 300, attackPoint: 0.45 },
  abilities: [() => new Icebreaker(), () => new SnowRoll(), () => new ColdHide(), () => new AbsoluteZero()],
  talents: [
    { level: 10, options: [{ text: '+250 máu', stats: { maxHp: 250 } }, { text: '+6 hồi máu', stats: { hpRegen: 6 } }] },
    { level: 15, options: [{ text: '+80 sát thương Icebreaker', ability: 'frostmaw.breaker', key: 'damage', amount: 80 }, { text: '+7 giáp', stats: { armor: 7 } }] },
    { level: 20, options: [{ text: '+140 lớp băng Cold Hide', ability: 'frostmaw.hide', key: 'shield', amount: 140 }, { text: '+0,6 giây đóng băng Icebreaker', ability: 'frostmaw.breaker', key: 'freeze', amount: 0.6 }] },
    { level: 25, options: [{ text: '-35 giây hồi Absolute Zero', ability: 'frostmaw.zero', key: 'cooldown', amount: -35 }, { text: '+25 Strength', stats: { str: 25 } }] },
  ],
  skillOrder: ['q', 'e', 'q', 'w', 'q', 'r', 'q', 'w', 'w', 'w', 'e', 'r', 'e', 'e'],
  itemOrder: ['bracer', 'phase-boots', 'vanguard', 'blink', 'thorn-mail', 'sanctum', 'siege-plate', 'heart', 'frost-mantle'], aggression: 0.7,
};

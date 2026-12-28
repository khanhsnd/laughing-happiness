import { Ability, type AbilityDef, type CastTarget } from '../abilities/Ability';
import type { BotContext } from '../ai/BotContext';
import type { ModifierSpec } from '../combat/Modifier';
import { nuke } from '../abilities/tactics';
import { direction, dist, toward } from '../core/math';
import { Flag, Team } from '../core/types';
import type { Unit } from '../units/Unit';
import type { HeroDef } from '../units/Hero';

class FinBlade extends Ability {
  readonly def: AbilityDef = {
    id: 'razorfin.fin', name: 'Fin Blade', targeting: 'point', castRange: 850, radius: 110, castPoint: 0.25, cooldown: [10, 9, 8, 7], manaCost: [60, 70, 80, 90],
    icon: { glyph: 'fangs', color: '#8ea9bd' }, values: { damage: [70, 125, 180, 235], slow: [0.2, 0.25, 0.3, 0.35] }, description: 'Một chiếc vây rẽ đất lao xa 950, gây {damage} sát thương và làm chậm {slow%} trong 2,5 giây.',
  };
  cast(t: CastTarget): void { const o = this.owner; o.game.spawnProjectile({ visual: 'finWave', source: o, from: o.pos, speed: 1300, dir: direction(o.pos, t.point!), distance: 950, radius: 110, pierce: true, onHit: (u) => { this.fx('bleed', u.pos); this.hurt(u, this.val('damage'), 'physical'); if (u.alive) this.slow(u, this.val('slow'), 2.5); } }); }
  override botCast(c: BotContext): CastTarget | null {
    const t = nuke(this, c); if (t) return { point: c.predict(t, 0.25 + dist(t.pos, c.me.pos) / 1300) };
    const aim = c.creeps[0]; return aim && c.clearing && c.spare(this, 0.45) && c.onLine(c.creeps, aim.pos, 950, 100) >= 3 ? { point: { ...aim.pos } } : null;
  }
}
class Submerge extends Ability {
  readonly def: AbilityDef = {
    id: 'razorfin.submerge', name: 'Submerge', targeting: 'point', castRange: [600, 700, 800, 900], radius: 230, castPoint: 0.1, cooldown: [20, 18, 16, 14], manaCost: [80, 80, 80, 80],
    icon: { glyph: 'wave', color: '#56759a' }, values: { damage: [70, 120, 170, 220], lift: [0.7, 0.85, 1, 1.15] }, description: 'Lặn xuống đất, không thể bị chạm tới, rồi trồi lên ở điểm chọn: hất tung kẻ địch {lift} giây và gây {damage} sát thương.',
  };
  cast(t: CastTarget): void {
    const o = this.owner, to = { ...t.point! }, time = Math.max(0.35, dist(o.pos, to) / 1100); this.fx('submerge', o.pos, { to, duration: time });
    o.addModifier({ id: 'submerged', name: 'Submerge', duration: time, dispellable: false, flags: Flag.Invulnerable | Flag.Phased | Flag.Disarmed, visual: 'submerged' });
    o.mover.force(to, time, 0, () => { if (!o.alive) return; this.fx('surface', o.pos, { radius: 230 }); for (const u of this.enemiesNear(o.pos, 230)) { this.hurt(u, this.val('damage')); if (u.alive && u.kind !== 'boss') { this.stun(u, this.val('lift')); u.mover.force(u.pos, this.val('lift'), 170); } } });
  }
  override botCast(c: BotContext): CastTarget | null {
    if (c.retreating) return c.enemies.length && c.recentlyHurt(1.5) ? { point: toward(c.me.pos, c.home, this.castRange) } : null;
    const t = nuke(this, c, { poke: false }); return t && !t.hasFlag(Flag.Stunned) ? { point: c.predict(t, 0.5) } : null;
  }
}
class BloodScent extends Ability {
  readonly def: AbilityDef = {
    id: 'razorfin.scent', name: 'Blood Scent', targeting: 'passive', icon: { glyph: 'heart', color: '#a32c1e' }, values: { bleed: [5, 8, 11, 14], haste: [0.06, 0.1, 0.14, 0.18], speed: [15, 30, 45, 60] },
    description: 'Đòn đánh làm chảy máu 5 giây, cộng dồn 6 lần, mỗi lần gây {bleed} sát thương mỗi giây. Khi có tướng địch dưới nửa máu trong phạm vi 1200, chạy nhanh hơn {haste%} và thêm {speed} tốc độ đánh.',
  };
  private hunting = false;
  cast(): void {}
  protected override intrinsic(): ModifierSpec {
    return { id: 'bloodScent', name: 'Blood Scent', icon: 'fangs', interval: 0.3, stats: () => (this.hunting ? { moveSpeedPct: this.val('haste'), attackSpeed: this.val('speed') } : {}), hooks: {
      tick: (m) => { const o = m.owner, now = o.alive && o.game.unitsInRadius(o.pos, 1200, (u) => u.kind === 'hero' && u.isEnemyOf(o) && u.hp < u.stats.maxHp * 0.5 && o.game.vision.canSee(o.team, u)).length > 0; if (now !== this.hunting) { this.hunting = now; o.invalidate(); } },
      attackLanded: (a) => { if (a.target.alive && !a.target.isStructure) this.debuff(a.target, { id: 'bleeding', name: 'Chảy máu', duration: 5, stacking: 'count', maxStacks: 6, interval: 1, visual: 'bleeding', hooks: { tick: (b) => { this.hurt(b.owner, this.val('bleed') * b.stacks, 'physical'); } } }); },
    } };
  }
}
class ApexHunt extends Ability {
  readonly def: AbilityDef = {
    id: 'razorfin.apex', name: 'Apex Hunt', targeting: 'unit', ultimate: true, castRange: [1000, 1200, 1400], castPoint: 0.3, cooldown: [100, 85, 70], manaCost: [125, 175, 225], piercesImmunity: true, hitsCreeps: false,
    icon: { glyph: 'skull', color: '#cf4a2a' }, values: { damage: [200, 325, 450], missing: [0.2, 0.25, 0.3], stun: [1, 1.2, 1.4] }, description: 'Một bộ hàm khổng lồ trồi lên nuốt chửng mục tiêu: gây {damage} sát thương cộng {missing%} máu đã mất, choáng {stun} giây, rồi Razorfin hiện ra ngay cạnh. Nếu mục tiêu chết, chiêu hồi lại 70%.',
  };
  cast(t: CastTarget): void {
    const o = this.owner, u = t.unit!; this.fx('jawsRise', u.pos, { target: u, radius: 220, duration: 0.45 }); this.slow(u, 0.4, 0.5);
    o.game.after(0.45, () => { if (!u.alive || !o.alive || u.hasFlag(Flag.Invulnerable)) return; this.fx('jawsSnap', u.pos, { radius: 220 }); this.hurt(u, this.val('damage') + (u.stats.maxHp - u.hp) * this.val('missing')); if (!u.alive) { this.cooldownLeft *= 0.3; } else this.stun(u, this.val('stun')); o.mover.teleport(toward(u.pos, o.pos, 90)); if (u.alive) o.issue({ type: 'attack', target: u }); });
  }
  override botCast(c: BotContext): CastTarget | null {
    const kill = (e: Unit): boolean => c.magicOn(e, this.val('damage') + (e.stats.maxHp - e.hp) * this.val('missing')) > e.hp;
    const t = c.enemies.filter((e) => this.inRange(e)).sort((a, b) => a.hp - b.hp)[0]; if (!t || c.retreating) return null;
    return kill(t) || (c.fighting && c.ratio > 0.9 && t.hp / t.stats.maxHp < 0.6) ? { unit: t } : null;
  }
}

export const razorfin: HeroDef = {
  id: 'razorfin', name: 'Razorfin', title: 'Cái vây trên mặt nước', role: 'carry', team: Team.Deep,
  lore: 'Nếu bạn thấy vây của hắn, hắn đã ngửi thấy máu của bạn từ lâu.',
  attributes: { primary: 'agi', str: 22, agi: 23, int: 14, strGain: 2.5, agiGain: 3.1, intGain: 1.5 },
  stats: { damageMin: 27, damageMax: 33, armor: 0.5, moveSpeed: 310, attackPoint: 0.36 },
  abilities: [() => new FinBlade(), () => new Submerge(), () => new BloodScent(), () => new ApexHunt()],
  talents: [
    { level: 10, options: [{ text: '+20 sát thương', stats: { damage: 20 } }, { text: '+225 máu', stats: { maxHp: 225 } }] },
    { level: 15, options: [{ text: '+20 tốc độ đánh', stats: { attackSpeed: 20 } }, { text: '+80 sát thương Fin Blade', ability: 'razorfin.fin', key: 'damage', amount: 80 }] },
    { level: 20, options: [{ text: '+8 chảy máu mỗi lần', ability: 'razorfin.scent', key: 'bleed', amount: 8 }, { text: '+15% hút máu', stats: { lifesteal: 0.15 } }] },
    { level: 25, options: [{ text: '-25 giây hồi Apex Hunt', ability: 'razorfin.apex', key: 'cooldown', amount: -25 }, { text: '+25 Agility', stats: { agi: 25 } }] },
  ],
  skillOrder: ['e', 'q', 'q', 'w', 'q', 'r', 'q', 'e', 'e', 'e', 'w', 'r', 'w', 'w'],
  itemOrder: ['wraith-band', 'wraith-band', 'phase-boots', 'ruin-blade', 'twinblade', 'sanctum', 'mirror-wing', 'abyss-hammer', 'blood-sabre'], aggression: 0.6,
};

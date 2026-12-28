import { Ability, type AbilityDef, type CastTarget } from '../abilities/Ability';
import type { BotContext } from '../ai/BotContext';
import type { ModifierSpec } from '../combat/Modifier';
import { nuke, ultimate } from '../abilities/tactics';
import { direction, dist, toward } from '../core/math';
import { Flag, Team } from '../core/types';
import type { HeroDef } from '../units/Hero';

class CycloneLance extends Ability {
  readonly def: AbilityDef = {
    id: 'galewing.lance', name: 'Cyclone Lance', targeting: 'point', castRange: 900, radius: 140, castPoint: 0.3, cooldown: [10, 9.5, 9, 8.5], manaCost: [95, 110, 125, 140],
    icon: { glyph: 'spiral', color: '#c0dfc8' }, values: { damage: [90, 155, 220, 285], stun: [0.6, 0.7, 0.8, 0.9] }, description: 'Phóng một cơn lốc bay xa 1100, nhấc bổng mọi kẻ địch trên đường {stun} giây và gây {damage} sát thương.',
  };
  cast(t: CastTarget): void {
    const o = this.owner; o.game.spawnProjectile({ visual: 'tornado', source: o, from: o.pos, speed: 1050, dir: direction(o.pos, t.point!), distance: 1100, radius: 140, pierce: true, onHit: (u) => {
      this.fx('gustHit', u.pos); this.hurt(u, this.val('damage')); if (!u.alive || u.kind === 'boss') return; this.stun(u, this.val('stun')); u.mover.force(u.pos, this.val('stun'), 190);
    } });
  }
  override botCast(c: BotContext): CastTarget | null {
    const t = nuke(this, c, { range: 1000 }); if (t) return { point: c.predict(t, 0.3 + dist(t.pos, c.me.pos) / 1050) };
    const aim = c.creeps[0]; return aim && c.clearing && c.spare(this, 0.4) && c.onLine(c.creeps, aim.pos, 1100, 130) >= 3 ? { point: { ...aim.pos } } : null;
  }
}
class FeatherStorm extends Ability {
  readonly def: AbilityDef = {
    id: 'galewing.feathers', name: 'Feather Storm', targeting: 'none', radius: 650, cooldown: [16, 15, 14, 13], manaCost: [90, 100, 110, 120],
    icon: { glyph: 'feather', color: '#8fd0ff' }, values: { damage: [35, 55, 75, 95], count: [8, 9, 10, 11] }, description: 'Lông vũ xoay quanh người rồi lần lượt lao vào kẻ địch trong phạm vi 650, ưu tiên tướng. Có {count} chiếc, mỗi chiếc gây {damage} sát thương.',
  };
  cast(): void {
    const o = this.owner, n = this.val('count');
    o.game.spawnZone({ visual: 'featherRing', source: o, pos: o.pos, follow: o, radius: 200, duration: 4, interval: 4 / n, onTick: (z) => {
      if (!o.alive) return z.end(); const near = this.enemiesNear(o.pos, 650), heroes = near.filter((u) => u.kind === 'hero'), u = heroes.length ? o.game.rng.pick(heroes) : near[0]; if (!u) return;
      o.game.spawnProjectile({ visual: 'feather', source: o, from: o.pos, speed: 1300, target: u, onHit: (x) => this.hurt(x, this.val('damage')) });
    } });
  }
  override botCast(c: BotContext): CastTarget | null { return (c.fighting && c.enemies.some((e) => dist(e.pos, c.me.pos) < 600)) || (c.clearing && c.spare(this, 0.5) && c.creeps.filter((u) => dist(u.pos, c.me.pos) < 550).length >= 3) ? {} : null; }
}
class Jetstream extends Ability {
  readonly def: AbilityDef = {
    id: 'galewing.jet', name: 'Jetstream', targeting: 'point', castRange: [550, 650, 750, 850], radius: 260, castPoint: 0.1, cooldown: [17, 15, 13, 11], manaCost: [60, 60, 60, 60],
    icon: { glyph: 'wing', color: '#8ea9bd' }, values: { damage: [60, 95, 130, 165], haste: [0.15, 0.2, 0.25, 0.3] }, description: 'Bay tới điểm chọn. Luồng gió ở chỗ vừa rời đi gây {damage} sát thương và thổi bạt kẻ địch. Tăng {haste%} tốc độ chạy trong 3 giây. Dùng chiêu khác giảm 1,5 giây hồi chiêu này.',
  };
  protected override lockedOut(): boolean { return super.lockedOut() || this.owner.hasFlag(Flag.Rooted); }
  protected override intrinsic(): ModifierSpec { return { id: 'galeForce', name: 'Jetstream', icon: 'wing', hooks: { abilityUsed: (a) => { if (a !== this && a.def.id.startsWith('galewing')) this.cooldownLeft = Math.max(0, this.cooldownLeft - 1.5); } } }; }
  cast(t: CastTarget): void {
    const o = this.owner, from = { ...o.pos }; this.fx('jetstream', from, { to: { ...t.point! }, radius: 260 });
    for (const u of this.enemiesNear(from, 260)) { this.hurt(u, this.val('damage')); if (u.alive && u.kind !== 'boss') u.mover.force(toward(u.pos, from, -260), 0.35, 60); }
    o.mover.force(t.point!, Math.max(0.15, dist(from, t.point!) / 1600), 170); o.addModifier({ id: 'tailwind', name: 'Jetstream', duration: 3, stats: { moveSpeedPct: this.val('haste') }, visual: 'windborne' });
  }
  override botCast(c: BotContext): CastTarget | null {
    if (c.retreating && c.enemies.length && c.recentlyHurt(1.5)) return { point: toward(c.me.pos, c.home, this.castRange) };
    const t = c.target; return c.fighting && t && c.ratio > 1.1 && t.hp / t.stats.maxHp < 0.45 && dist(t.pos, c.me.pos) > 750 ? { point: toward(c.me.pos, t.pos, Math.min(this.castRange, dist(t.pos, c.me.pos) - 450)) } : null;
  }
}
class HeavensEye extends Ability {
  readonly def: AbilityDef = {
    id: 'galewing.eye', name: "Heaven's Eye", targeting: 'point', ultimate: true, castRange: 900, radius: 475, castPoint: 0.4, cooldown: [105, 95, 85], manaCost: [200, 300, 400],
    icon: { glyph: 'storm', color: '#8fd0ff' }, values: { damage: [90, 130, 170], burst: [150, 225, 300] },
    description: 'Mở mắt bão trong 4 giây: hút kẻ địch vào tâm, cứ 0,5 giây sét đánh xuống một kẻ địch, gây {damage} sát thương. Khi bão tan, mọi thứ bên trong bị hất tung và chịu {burst} sát thương.',
  };
  cast(t: CastTarget): void {
    const o = this.owner, g = o.game; let n = 0;
    g.spawnZone({ visual: 'heavensEye', source: o, pos: { ...t.point! }, radius: 475, delay: 0.3, duration: 4, interval: 0.1, dangerous: true, onTick: (z) => {
      const all = z.enemies(); for (const u of all) if (u.kind !== 'boss' && !u.mover.isForced && dist(u.pos, z.pos) > 90) { const p = toward(u.pos, z.pos, 13); if (g.nav.isFree(p)) u.pos = p; }
      if (n++ % 5) return; const heroes = all.filter((u) => u.kind === 'hero'), u = heroes.length ? g.rng.pick(heroes) : all[0]; if (!u) return; this.fx('skyBolt', u.pos, { radius: 130 }); this.hurt(u, this.val('damage'));
    }, onEnd: (z) => { this.fx('eyeBurst', z.pos, { radius: 475 }); for (const u of z.enemies()) { this.hurt(u, this.val('burst')); if (u.alive && u.kind !== 'boss') { this.stun(u, 0.8); u.mover.force(toward(u.pos, z.pos, -200), 0.8, 230); } } } });
  }
  override botCast(c: BotContext): CastTarget | null { return ultimate(c, 430, 900, 0.7, this.val('damage') * 4); }
}
export const galewing: HeroDef = {
  id: 'galewing', name: 'Galewing', title: 'Người cưỡi mắt bão', role: 'mid', team: Team.Mountain,
  lore: 'Cô chưa từng xuống núi bằng chân.',
  attributes: { primary: 'int', str: 18, agi: 23, int: 26, strGain: 2.1, agiGain: 2.3, intGain: 3.4 },
  stats: { damageMin: 18, damageMax: 30, armor: 0.5, moveSpeed: 300, attackRange: 600, projectileSpeed: 1200, attackPoint: 0.42 },
  abilities: [() => new CycloneLance(), () => new FeatherStorm(), () => new Jetstream(), () => new HeavensEye()],
  talents: [
    { level: 10, options: [{ text: '+25 sát thương', stats: { damage: 25 } }, { text: '+200 máu', stats: { maxHp: 200 } }] },
    { level: 15, options: [{ text: '+3 lông vũ', ability: 'galewing.feathers', key: 'count', amount: 3 }, { text: '+100 tầm dùng chiêu', stats: { castRange: 100 } }] },
    { level: 20, options: [{ text: '+110 sát thương Cyclone Lance', ability: 'galewing.lance', key: 'damage', amount: 110 }, { text: '+12% sát thương chiêu', stats: { spellAmp: 0.12 } }] },
    { level: 25, options: [{ text: "+80 sát thương sét Heaven's Eye", ability: 'galewing.eye', key: 'damage', amount: 80 }, { text: '-6 giây hồi Feather Storm', ability: 'galewing.feathers', key: 'cooldown', amount: -6 }] },
  ],
  skillOrder: ['q', 'w', 'q', 'e', 'q', 'r', 'q', 'w', 'w', 'w', 'e', 'r', 'e', 'e'],
  itemOrder: ['mind-band', 'warding-wand', 'tread-boots', 'ember-focus', 'cyclone-scepter', 'sanctum', 'farseer-lens', 'hex', 'eightfold-core', 'sunbreaker'], aggression: 0.6,
};

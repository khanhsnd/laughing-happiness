import { Ability, type AbilityDef, type CastTarget } from '../abilities/Ability';
import type { BotContext } from '../ai/BotContext';
import { area, disable, nuke, ultimate } from '../abilities/tactics';
import { angleTo, dist, toward, vec } from '../core/math';
import { Team } from '../core/types';
import type { HeroDef } from '../units/Hero';

class ScrapCannon extends Ability {
  readonly def: AbilityDef = {
    id: 'cinderforge.cannon', name: 'Scrap Cannon', targeting: 'point', castRange: 700, radius: 90, castPoint: 0.25, cooldown: [9, 8.5, 8, 7.5], manaCost: [80, 90, 100, 110],
    icon: { glyph: 'lava', color: '#ec7d3e' }, values: { damage: [45, 70, 95, 120], slow: [0.15, 0.2, 0.25, 0.3] }, description: 'Bắn 5 mảnh thép nóng hình quạt. Mỗi mảnh gây {damage} sát thương và làm chậm {slow%}. Đứng sát thì ăn đủ nhiều mảnh.',
  };
  cast(t: CastTarget): void {
    const o = this.owner, a = angleTo(o.pos, t.point!); this.fx('cannon', o.pos, { to: { ...t.point! } });
    for (let i = -2; i <= 2; i++) o.game.spawnProjectile({ visual: 'scrap', source: o, from: o.pos, speed: 1500, dir: vec(Math.cos(a + i * 0.13), Math.sin(a + i * 0.13)), distance: 800, radius: 65, onHit: (u) => { this.fx('burn', u.pos); this.hurt(u, this.val('damage')); if (u.alive) this.slow(u, this.val('slow'), 1.8); } });
  }
  override botCast(c: BotContext): CastTarget | null { const t = nuke(this, c, { range: 520 }); return t ? { point: c.predict(t, 0.45) } : c.clearing && c.spare(this, 0.5) ? area(this, c, 250, { range: 500, poke: false }) : null; }
}
class EmberTurret extends Ability {
  readonly def: AbilityDef = {
    id: 'cinderforge.turret', name: 'Ember Turret', targeting: 'point', castRange: 500, radius: 600, castPoint: 0.2, cooldown: [20, 19, 18, 17], manaCost: [90, 100, 110, 120],
    icon: { glyph: 'tower', color: '#c0922f' }, values: { damage: [28, 42, 56, 70], duration: [10, 12, 14, 16] }, description: 'Dựng một ụ súng tồn tại {duration} giây. Cứ 0,6 giây nó bắn kẻ địch gần nhất trong phạm vi 600, gây {damage} sát thương. Ưu tiên tướng.',
  };
  cast(t: CastTarget): void {
    const o = this.owner, g = o.game; this.fx('turretUp', t.point!, { radius: 120 });
    g.spawnZone({ visual: 'emberTurret', source: o, pos: g.nav.nearestFree(t.point!), radius: 600, delay: 0.4, duration: this.val('duration'), interval: 0.6, onTick: (z) => {
      const all = z.enemies().sort((a, b) => dist(a.pos, z.pos) - dist(b.pos, z.pos)), u = all.find((x) => x.kind === 'hero' && g.vision.canSee(o.team, x)) ?? all.find((x) => g.vision.canSee(o.team, x)); if (!u) return;
      g.spawnProjectile({ visual: 'turretShot', source: o, from: z.pos, speed: 1300, target: u, onHit: (x) => this.hurt(x, this.val('damage')) });
    } });
  }
  override botCast(c: BotContext): CastTarget | null {
    if (c.fighting && c.target && dist(c.target.pos, c.me.pos) < 850) return { point: toward(c.me.pos, c.target.pos, 180) };
    return (c.pushing || c.clearing) && c.creeps.length >= 3 && c.spare(this, 0.45) ? { point: toward(c.me.pos, c.creeps[0].pos, 150) } : null;
  }
}
class FireMine extends Ability {
  readonly def: AbilityDef = {
    id: 'cinderforge.mine', name: 'Fire Mine', targeting: 'point', castRange: 650, radius: 280, castPoint: 0.2, cooldown: [13, 12, 11, 10], manaCost: [85, 95, 105, 115],
    icon: { glyph: 'star', color: '#ff5a3c' }, values: { damage: [90, 150, 210, 270], stun: [1.1, 1.4, 1.7, 2] }, description: 'Chôn một quả mìn, nằm yên 60 giây. Kẻ địch tới gần 150 thì mìn nổ, gây {damage} sát thương và choáng {stun} giây trong phạm vi 280.',
  };
  cast(t: CastTarget): void {
    const o = this.owner, g = o.game;
    g.spawnZone({ visual: 'fireMine', source: o, pos: g.nav.nearestFree(t.point!), radius: 150, delay: 0.7, duration: 60, interval: 0.1, onTick: (z) => {
      if (!z.enemies().length) return; this.fx('mineBlast', z.pos, { radius: 280 }); for (const u of this.enemiesNear(z.pos, 280)) { this.hurt(u, this.val('damage')); if (u.alive) this.stun(u, this.val('stun')); } z.end();
    } });
  }
  override botCast(c: BotContext): CastTarget | null {
    if (c.retreating && c.enemies[0] && dist(c.enemies[0].pos, c.me.pos) < 600) return { point: toward(c.me.pos, c.enemies[0].pos, 120) };
    const t = disable(this, c); return t ? { point: c.predict(t, 0.85) } : null;
  }
}
class Skyfire extends Ability {
  readonly def: AbilityDef = {
    id: 'cinderforge.skyfire', name: 'Skyfire', targeting: 'point', ultimate: true, castRange: 2200, radius: 500, castPoint: 0.4, cooldown: [100, 90, 80], manaCost: [200, 275, 350],
    icon: { glyph: 'rain', color: '#ff9a3c' }, values: { damage: [90, 130, 170], rockets: [14, 17, 20] }, description: 'Gọi {rockets} quả pháo lửa rơi xuống một vùng rộng 500 trong 3 giây, tầm rất xa. Mỗi quả gây {damage} sát thương trong phạm vi 210.',
  };
  cast(t: CastTarget): void {
    const o = this.owner, g = o.game, n = this.val('rockets'), p = { ...t.point! }; this.fx('skyfireCall', o.pos);
    g.spawnZone({ visual: 'skyfireMark', source: o, pos: p, radius: 500, delay: 0.5, duration: 3, interval: 3 / n, dangerous: true, onTick: (z) => {
      const heroes = z.enemies(true), a = g.rng.range(0, 6.283), r = Math.sqrt(g.rng.range(0, 1)) * 430, at = heroes.length && g.rng.chance(0.45) ? { ...g.rng.pick(heroes).pos } : vec(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
      this.fx('rocketFall', at, { duration: 0.45, radius: 210 }); g.after(0.45, () => { this.fx('rocketBlast', at, { radius: 210 }); for (const u of this.enemiesNear(at, 210)) this.hurt(u, this.val('damage')); });
    } });
  }
  override botCast(c: BotContext): CastTarget | null { return ultimate(c, 450, 1650, 1, this.val('damage') * 3); }
}

export const cinderforge: HeroDef = {
  id: 'cinderforge', name: 'Cinderforge', title: 'Thợ rèn không ngủ', role: 'roamer', team: Team.Mountain,
  lore: 'Ông tin mọi vấn đề đều giải quyết được bằng thêm một quả pháo.',
  attributes: { primary: 'int', str: 21, agi: 17, int: 23, strGain: 2.6, agiGain: 1.7, intGain: 2.9 },
  stats: { damageMin: 22, damageMax: 30, armor: 1.5, moveSpeed: 300, attackRange: 525, projectileSpeed: 1100, attackPoint: 0.4 },
  abilities: [() => new ScrapCannon(), () => new EmberTurret(), () => new FireMine(), () => new Skyfire()],
  talents: [
    { level: 10, options: [{ text: '+225 máu', stats: { maxHp: 225 } }, { text: '+30 sát thương', stats: { damage: 30 } }] },
    { level: 15, options: [{ text: '+30 sát thương ụ súng', ability: 'cinderforge.turret', key: 'damage', amount: 30 }, { text: '+6 giáp', stats: { armor: 6 } }] },
    { level: 20, options: [{ text: '-5 giây hồi Fire Mine', ability: 'cinderforge.mine', key: 'cooldown', amount: -5 }, { text: '+40 sát thương Scrap Cannon', ability: 'cinderforge.cannon', key: 'damage', amount: 40 }] },
    { level: 25, options: [{ text: '+8 quả pháo Skyfire', ability: 'cinderforge.skyfire', key: 'rockets', amount: 8 }, { text: '-30 giây hồi Skyfire', ability: 'cinderforge.skyfire', key: 'cooldown', amount: -30 }] },
  ],
  skillOrder: ['q', 'e', 'q', 'w', 'q', 'r', 'q', 'e', 'e', 'e', 'w', 'r', 'w', 'w'],
  itemOrder: ['warding-wand', 'boots', 'mana-boots', 'force-staff', 'farseer-lens', 'cyclone-scepter', 'hex', 'frost-mantle', 'eightfold-core'], aggression: 0.65,
};

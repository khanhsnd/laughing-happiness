import { Ability, type AbilityDef, type CastTarget } from '../abilities/Ability';
import { area, disable, nuke } from '../abilities/tactics';
import type { BotContext } from '../ai/BotContext';
import type { ModifierSpec } from '../combat/Modifier';
import { dist, direction, vec } from '../core/math';
import { Team } from '../core/types';
import type { HeroDef } from '../units/Hero';

class DragonBreath extends Ability {
  readonly def: AbilityDef = {
    id: 'emberwing.breath', name: 'Searing Breath', targeting: 'point', castRange: 850, radius: 170, castPoint: 0.35, cooldown: [9, 9, 9, 9], manaCost: [95, 110, 125, 140],
    icon: { glyph: 'flame', color: '#ec7d3e' }, values: { damage: [100, 170, 240, 310] }, description: 'Sóng lửa cuộn xa 1000, thiêu mọi thứ trên đường, gây {damage} sát thương.',
  };
  cast(t: CastTarget): void {
    const o = this.owner;
    o.game.spawnProjectile({ visual: 'fireWave', source: o, from: o.pos, speed: 1300, dir: direction(o.pos, t.point!), distance: 1000, radius: 170, pierce: true, onHit: (u) => { this.fx('burn', u.pos); this.hurt(u, this.val('damage')); } });
  }
  override botCast(c: BotContext): CastTarget | null {
    const t = nuke(this, c, { range: 950 });
    if (t) return { point: c.predict(t, 0.35 + dist(t.pos, c.me.pos) / 1300) };
    const aim = c.creeps[0];
    return aim && c.clearing && c.spare(this, 0.35) && c.onLine(c.creeps, aim.pos, 1000, 160) >= 3 ? { point: { ...aim.pos } } : null;
  }
}
class SunPillar extends Ability {
  readonly def: AbilityDef = {
    id: 'emberwing.pillar', name: 'Sun Pillar', targeting: 'point', castRange: 700, radius: 235, castPoint: 0.35, cooldown: [14, 13, 12, 11], manaCost: [100, 110, 120, 130],
    icon: { glyph: 'pillar', color: '#e6bf55' }, values: { damage: [90, 140, 190, 240], stun: [1.4, 1.7, 2, 2.3] }, description: 'Sau nửa giây, cột lửa bùng lên làm choáng {stun} giây và gây {damage} sát thương.',
  };
  cast(t: CastTarget): void {
    this.owner.game.spawnZone({ visual: 'sunPillar', source: this.owner, pos: { ...t.point! }, radius: 235, delay: 0.5, duration: 0.6, dangerous: true, onStart: (z) => { this.fx('pillarBlast', z.pos, { radius: 235 }); for (const u of z.enemies()) { this.hurt(u, this.val('damage')); this.stun(u, this.val('stun')); } } });
  }
  override botCast(c: BotContext): CastTarget | null {
    const t = disable(this, c, 700);
    if (t) return { point: c.predict(t, 0.8) };
    return area(this, c, 220, { lead: 0.8, poke: false });
  }
}
class KindledSoul extends Ability {
  readonly def: AbilityDef = {
    id: 'emberwing.soul', name: 'Kindled Soul', targeting: 'passive', icon: { glyph: 'wing', color: '#ec7d3e' }, values: { attackSpeed: [25, 40, 55, 70], move: [0.04, 0.05, 0.06, 0.07] },
    description: 'Mỗi lần dùng chiêu tăng {attackSpeed} tốc độ đánh và {move%} tốc độ chạy trong 12 giây. Cộng dồn 4 lần.',
  };
  cast(): void {}
  protected override intrinsic(): ModifierSpec {
    return { id: 'kindled', name: 'Kindled Soul', icon: 'wing', hooks: { abilityUsed: (a, m) => {
      if (a.def.id.startsWith('emberwing')) m.owner.addModifier({ id: 'kindledStacks', name: 'Kindled', duration: 12, stacking: 'count', maxStacks: 4, visual: 'kindled', stats: (s) => ({ attackSpeed: this.val('attackSpeed') * s.stacks, moveSpeedPct: this.val('move') * s.stacks }) });
    } } };
  }
}
class PhoenixDive extends Ability {
  readonly def: AbilityDef = {
    id: 'emberwing.phoenix', name: 'Phoenix Flight', targeting: 'point', ultimate: true, castRange: 1600, radius: 280, castPoint: 0.45, cooldown: [85, 70, 55], manaCost: [250, 350, 450],
    icon: { glyph: 'phoenix', color: '#cf4a2a' }, values: { damage: [400, 575, 750], burn: [50, 75, 100] },
    description: 'Thả phượng hoàng bay xa 1800, gây {damage} sát thương. Đường bay cháy trong 4 giây, gây {burn} sát thương mỗi giây.',
  };
  cast(t: CastTarget): void {
    const o = this.owner, g = o.game, d = direction(o.pos, t.point!), from = { ...o.pos };
    g.spawnProjectile({ visual: 'phoenix', source: o, from, speed: 1200, dir: d, distance: 1800, radius: 280, pierce: true, onHit: (u) => { this.fx('burn', u.pos); this.hurt(u, this.val('damage')); } });
    for (let i = 1; i <= 5; i++) g.after(i * 0.27, () => {
      g.spawnZone({ visual: 'burningGround', source: o, pos: vec(from.x + d.x * i * 330, from.y + d.y * i * 330), radius: 230, duration: 4, interval: 0.5, dangerous: true, onTick: (z) => { for (const u of z.enemies()) this.hurt(u, this.val('burn') / 2); } });
    });
  }
  override botCast(c: BotContext): CastTarget | null {
    for (const e of c.enemies) {
      const d = dist(e.pos, c.me.pos);
      if (d > 1650) continue;
      const n = c.onLine(c.enemies, e.pos, 1800, 260), p = { point: c.predict(e, 0.45 + d / 1200) };
      if (n >= 2 && c.fighting) return p;
      if (c.magicOn(e, this.val('damage')) >= e.hp && e.hp > c.attackDps(e) * 1.2) return p;
      if (c.fighting && e === c.target && e.hp / e.stats.maxHp < 0.65 && c.burst(e) > e.hp) return p;
    }
    return null;
  }
}

export const emberwing: HeroDef = {
  id: 'emberwing', name: 'Emberwing', title: 'Ngọn đèn cuối cùng', role: 'mid', team: Team.Mountain,
  lore: 'Cô giữ lửa cho ngôi đền. Khi biển dâng tới đền, cô dạy lửa biết bay.',
  attributes: { primary: 'int', str: 19, agi: 21, int: 28, strGain: 2.2, agiGain: 1.9, intGain: 3.6 },
  stats: { damageMin: 16, damageMax: 34, armor: 0.5, moveSpeed: 290, attackRange: 650, projectileSpeed: 1000, attackPoint: 0.5 },
  abilities: [() => new DragonBreath(), () => new SunPillar(), () => new KindledSoul(), () => new PhoenixDive()],
  talents: [
    { level: 10, options: [{ text: '+30 sát thương', stats: { damage: 30 } }, { text: '+200 máu', stats: { maxHp: 200 } }] },
    { level: 15, options: [{ text: '+90 sát thương Searing Breath', ability: 'emberwing.breath', key: 'damage', amount: 90 }, { text: '+100 tầm dùng chiêu', stats: { castRange: 100 } }] },
    { level: 20, options: [{ text: '+35 tốc độ đánh Kindled Soul', ability: 'emberwing.soul', key: 'attackSpeed', amount: 35 }, { text: '+12% sát thương chiêu', stats: { spellAmp: 0.12 } }] },
    { level: 25, options: [{ text: '+250 sát thương Phoenix', ability: 'emberwing.phoenix', key: 'damage', amount: 250 }, { text: '-3 giây hồi Searing Breath', ability: 'emberwing.breath', key: 'cooldown', amount: -3 }] },
  ],
  skillOrder: ['q', 'e', 'q', 'w', 'q', 'r', 'q', 'w', 'e', 'w', 'w', 'r', 'e', 'e'],
  itemOrder: ['mind-band', 'warding-wand', 'tread-boots', 'ember-focus', 'cyclone-scepter', 'sanctum', 'farseer-lens', 'hex', 'eightfold-core', 'sunbreaker'], aggression: 0.6,
};

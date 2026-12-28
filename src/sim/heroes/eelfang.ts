import { Ability, type AbilityDef, type CastTarget } from '../abilities/Ability';
import { nuke } from '../abilities/tactics';
import type { BotContext } from '../ai/BotContext';
import type { ModifierSpec } from '../combat/Modifier';
import type { Unit } from '../units/Unit';
import { dist, toward } from '../core/math';
import { Flag, Team } from '../core/types';
import type { HeroDef } from '../units/Hero';

class ShockDash extends Ability {
  readonly def: AbilityDef = {
    id: 'eelfang.dash', name: 'Shock Dash', targeting: 'unit', castRange: [650, 700, 750, 800], castPoint: 0.15, cooldown: [13, 11, 9, 7], manaCost: [60, 65, 70, 75],
    icon: { glyph: 'dash', color: '#86bda6' }, values: { damage: [80, 130, 180, 230], slow: [0.25, 0.3, 0.35, 0.4] }, description: 'Lóe ra sau lưng kẻ địch, gây {damage} sát thương và làm chậm {slow%} trong 2,5 giây.',
  };
  cast(t: CastTarget): void {
    const o = this.owner, u = t.unit!, to = toward(u.pos, o.pos, -70);
    this.fx('shockDash', o.pos, { to }); o.mover.teleport(to);
    o.facing = Math.atan2(u.pos.y - o.pos.y, u.pos.x - o.pos.x);
    this.hurt(u, this.val('damage')); this.slow(u, this.val('slow'), 2.5);
    if (u.alive) o.issue({ type: 'attack', target: u });
  }
  override botCast(c: BotContext): CastTarget | null { const t = c.retreating ? null : nuke(this, c, { poke: false }); return t ? { unit: t } : null; }
}
class InkVeil extends Ability {
  readonly def: AbilityDef = {
    id: 'eelfang.veil', name: 'Ink Veil', targeting: 'none', cooldown: [26, 23, 20, 17], manaCost: [75, 75, 75, 75], icon: { glyph: 'ghost', color: '#4b3455' }, values: { duration: [5, 6.5, 8, 9.5], bonus: [40, 80, 120, 160] },
    description: 'Tan vào làn mực trong {duration} giây và chạy nhanh hơn 20%. Đòn đánh phá tàng hình gây thêm {bonus} sát thương và câm lặng 2 giây.',
  };
  cast(): void {
    this.fx('inkVeil', this.owner.pos, { radius: 180 }); this.owner.attacker.cancel();
    this.owner.addModifier({ id: 'inkVeil', name: 'Ink Veil', duration: this.val('duration'), flags: Flag.Invisible, stats: { moveSpeedPct: 0.2 }, visual: 'invisible', hooks: { prepareAttack: (a) => {
      a.bonus.push({ amount: this.val('bonus'), type: 'magical' });
      this.debuff(a.target, { id: 'inked', name: 'Dính mực', duration: 2, flags: Flag.Silenced, visual: 'silence' });
    } } });
  }
  override botCast(c: BotContext): CastTarget | null {
    if (c.retreating && c.enemies.length && c.hp < 0.6) return {};
    const t = c.target;
    return c.fighting && t && dist(t.pos, c.me.pos) > 750 && !c.recentlyHurt(1) ? {} : null;
  }
}
class LiveWire extends Ability {
  readonly def: AbilityDef = {
    id: 'eelfang.wire', name: 'Live Wire', targeting: 'passive', icon: { glyph: 'bolt', color: '#c0dfc8' }, values: { damage: [50, 80, 110, 140], agi: [4, 8, 12, 16] }, description: 'Tăng {agi} Agility. Cứ đòn thứ ba lên cùng một kẻ địch sẽ phóng điện, gây {damage} sát thương thuần.',
  };
  private last: Unit | null = null; private count = 0;
  cast(): void {}
  protected override intrinsic(): ModifierSpec {
    return { id: 'liveWire', name: 'Live Wire', icon: 'bolt', stats: { agi: this.val('agi') }, hooks: { attackLanded: (a) => {
      if (a.target.isStructure || !a.target.alive) return;
      if (a.target !== this.last) { this.last = a.target; this.count = 0; }
      if (++this.count < 3) return;
      this.count = 0; this.fx('discharge', a.target.pos, { target: a.target }); this.hurt(a.target, this.val('damage'), 'pure');
    } } };
  }
}
class ThousandBites extends Ability {
  readonly def: AbilityDef = {
    id: 'eelfang.bites', name: 'Thousand Bites', targeting: 'unit', ultimate: true, castRange: 450, castPoint: 0.25, cooldown: [100, 90, 80], manaCost: [150, 200, 250], piercesImmunity: true, hitsCreeps: false,
    icon: { glyph: 'fangs', color: '#cf4a2a' }, values: { strikes: [7, 9, 11], damage: [60, 80, 100] }, description: 'Hóa thành tia chớp, cắn {strikes} lần vào các kẻ địch xung quanh. Mỗi lần gây {damage} sát thương và tính như một đòn đánh. Không thể bị chạm tới trong lúc đó.',
  };
  cast(t: CastTarget): void {
    const o = this.owner, g = o.game, n = this.val('strikes'); let cur: Unit = t.unit!;
    o.addModifier({ id: 'bites', name: 'Thousand Bites', duration: n * 0.24 + 0.1, dispellable: false, flags: Flag.Invulnerable | Flag.Phased | Flag.Disarmed, visual: 'lightningForm' });
    for (let i = 0; i < n; i++) g.after(0.05 + i * 0.24, () => {
      if (!o.alive) return;
      if (i > 0) {
        const near = this.enemiesNear(cur.alive ? cur.pos : o.pos, 480), heroes = near.filter((u) => u.kind === 'hero');
        const next = heroes.length ? (heroes.find((h) => h !== cur) ?? heroes[0]) : near[0];
        if (!next) { o.removeById('bites'); return; }
        cur = next;
      }
      if (!cur.alive) return;
      const at = { ...o.pos };
      o.mover.teleport(toward(cur.pos, o.pos, 60));
      this.fx('bite', at, { to: { ...cur.pos }, target: cur });
      this.hurt(cur, this.val('damage'), 'physical');
      if (cur.alive) o.attacker.launch(cur, 0.6);
    });
  }
  override botCast(c: BotContext): CastTarget | null {
    if (!c.fighting) return null;
    const t = c.enemies.filter((e) => this.inRange(e)).sort((a, b) => a.hp - b.hp)[0];
    if (!t) return null;
    const crowd = c.creeps.filter((u) => dist(u.pos, t.pos) < 450).length, dmg = c.physOn(t, this.val('damage') + c.me.stats.damageMin * 0.6) * this.val('strikes') * (crowd ? 0.7 : 1);
    return (dmg > t.hp * 0.8 && t.hp > c.attackDps(t)) || (c.hp < 0.35 && c.recentlyHurt(1)) ? { unit: t } : null;
  }
}

export const eelfang: HeroDef = {
  id: 'eelfang', name: 'Eelfang', title: 'Dòng điện trong bóng tối', role: 'roamer', team: Team.Deep,
  lore: 'Lúc bạn thấy tia lửa thì con lươn đã đi mất rồi.',
  attributes: { primary: 'agi', str: 20, agi: 24, int: 16, strGain: 2.3, agiGain: 3.1, intGain: 1.7 },
  stats: { damageMin: 24, damageMax: 28, armor: 1, moveSpeed: 315, attackPoint: 0.33 },
  abilities: [() => new ShockDash(), () => new InkVeil(), () => new LiveWire(), () => new ThousandBites()],
  talents: [
    { level: 10, options: [{ text: '+20 sát thương', stats: { damage: 20 } }, { text: '+225 máu', stats: { maxHp: 225 } }] },
    { level: 15, options: [{ text: '+80 sát thương Shock Dash', ability: 'eelfang.dash', key: 'damage', amount: 80 }, { text: '+25 tốc độ đánh', stats: { attackSpeed: 25 } }] },
    { level: 20, options: [{ text: '+60 sát thương Live Wire', ability: 'eelfang.wire', key: 'damage', amount: 60 }, { text: '+15% né tránh', stats: { evasion: 0.15 } }] },
    { level: 25, options: [{ text: 'Thousand Bites cắn thêm 5 lần', ability: 'eelfang.bites', key: 'strikes', amount: 5 }, { text: '-3 giây hồi Shock Dash', ability: 'eelfang.dash', key: 'cooldown', amount: -3 }] },
  ],
  skillOrder: ['q', 'e', 'q', 'w', 'q', 'r', 'q', 'e', 'e', 'e', 'w', 'r', 'w', 'w'],
  itemOrder: ['wraith-band', 'warding-wand', 'phase-boots', 'ruin-blade', 'skullcracker', 'sanctum', 'twinblade', 'abyss-hammer', 'mirror-wing'], aggression: 0.8,
};

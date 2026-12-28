import { Ability, type AbilityDef, type CastTarget } from '../abilities/Ability';
import type { BotContext } from '../ai/BotContext';
import type { ModifierSpec } from '../combat/Modifier';
import { nuke, ultimate } from '../abilities/tactics';
import { angleTo, direction, dist, toward, vec } from '../core/math';
import { Flag, Team } from '../core/types';
import type { Hero, HeroDef } from '../units/Hero';

class AnchorHook extends Ability {
  readonly def: AbilityDef = {
    id: 'bonehook.hook', name: 'Anchor Hook', targeting: 'point', castRange: [850, 950, 1050, 1150], radius: 85, castPoint: 0.3, cooldown: [16, 15, 14, 13], manaCost: [100, 110, 120, 130],
    icon: { glyph: 'anchor', color: '#8ea9bd' }, values: { damage: [80, 145, 210, 275] }, description: 'Quăng mỏ neo. Kẻ địch đầu tiên trúng phải chịu {damage} sát thương, bị kéo về và choáng thêm 0,5 giây.',
  };
  cast(t: CastTarget): void {
    const o = this.owner; o.game.spawnProjectile({ visual: 'anchor', source: o, from: o.pos, speed: 1500, dir: direction(o.pos, t.point!), distance: this.castRange, radius: 85, onHit: (u) => {
      this.fx('hooked', u.pos, { to: { ...o.pos } }); this.hurt(u, this.val('damage')); if (!u.alive || u.kind === 'boss') return; const time = Math.max(0.1, dist(u.pos, o.pos) / 1500); this.stun(u, time + 0.5); u.mover.force(toward(o.pos, u.pos, 120), time, 30);
    } });
  }
  override botCast(c: BotContext): CastTarget | null {
    if (c.retreating) return null; const t = c.enemies.filter((e) => this.inRange(e) && !e.hasFlag(Flag.Stunned | Flag.MagicImmune) && dist(e.pos, c.me.pos) > 220).sort((a, b) => a.hp - b.hp).find((e) => c.onLine(c.creeps, e.pos, dist(e.pos, c.me.pos), 90) === 0);
    return t && (c.fighting || (c.ratio >= 1 && c.spare(this, 0.4))) ? { point: c.predict(t, 0.3 + dist(t.pos, c.me.pos) / 1500) } : null;
  }
}
class PowderKeg extends Ability {
  readonly def: AbilityDef = {
    id: 'bonehook.keg', name: 'Powder Keg', targeting: 'point', castRange: 750, radius: 300, castPoint: 0.2, cooldown: [13, 12, 11, 10], manaCost: [85, 100, 115, 130],
    icon: { glyph: 'keg', color: '#94623a' }, values: { damage: [90, 150, 210, 270], slow: [0.25, 0.3, 0.35, 0.4] }, description: 'Lăn một thùng thuốc súng, nổ sau 1 giây trong phạm vi 300, gây {damage} sát thương và làm chậm {slow%} trong 3 giây.',
  };
  cast(t: CastTarget): void { const o = this.owner; o.game.spawnZone({ visual: 'keg', source: o, pos: { ...t.point! }, radius: 300, delay: 1, duration: 0.05, dangerous: true, onStart: (z) => { this.fx('kegBlast', z.pos, { radius: 300 }); for (const u of z.enemies()) { this.hurt(u, this.val('damage')); if (u.alive) this.slow(u, this.val('slow'), 3); } } }); }
  override botCast(c: BotContext): CastTarget | null { const t = nuke(this, c); if (t) return { point: c.predict(t, t.hasFlag(Flag.Stunned) ? 0 : 1) }; const n = c.creeps[0]; return n && c.clearing && c.spare(this, 0.5) && c.creeps.filter((u) => dist(u.pos, n.pos) < 280).length >= 3 ? { point: { ...n.pos } } : null; }
}
class Plunder extends Ability {
  readonly def: AbilityDef = {
    id: 'bonehook.plunder', name: 'Plunder', targeting: 'passive', icon: { glyph: 'crown', color: '#c0922f' }, values: { gold: [6, 9, 12, 15], damage: [12, 24, 36, 48], armor: [1, 2, 3, 4] },
    description: 'Đánh tướng địch cướp {gold} vàng (mỗi 2 giây một lần) và gây thêm {damage} sát thương. Tăng {armor} giáp.',
  };
  cast(): void {}
  protected override intrinsic(): ModifierSpec {
    let next = 0; return { id: 'plunder', name: 'Plunder', icon: 'crown', stats: { armor: this.val('armor') }, hooks: { prepareAttack: (a) => { if (a.target.kind === 'hero' && a.target.team !== a.attacker.team) a.bonus.push({ amount: this.val('damage'), type: 'magical' }); }, attackLanded: (a, m) => {
      const o = m.owner as Hero, g = o.game; if (a.target.kind !== 'hero' || g.time < next) return; next = g.time + 2; g.events.emit('gold', { hero: o, amount: o.earn(this.val('gold')), pos: a.target.pos, reason: 'bounty' });
    } } };
  }
}
class PhantomFleet extends Ability {
  readonly def: AbilityDef = {
    id: 'bonehook.fleet', name: 'Phantom Fleet', targeting: 'point', ultimate: true, castRange: 1200, radius: 230, castPoint: 0.4, cooldown: [110, 100, 90], manaCost: [175, 250, 325],
    icon: { glyph: 'ship', color: '#c0dfc8' }, values: { damage: [220, 330, 440], stun: [1, 1.25, 1.5] }, description: 'Ba con tàu ma lao tới từ sau lưng, dàn hàng ngang. Kẻ địch bị đâm trúng chịu {damage} sát thương, bị cuốn theo và choáng {stun} giây.',
  };
  cast(t: CastTarget): void {
    const o = this.owner, g = o.game, dir = direction(o.pos, t.point!), a = angleTo(o.pos, t.point!), side = vec(-Math.sin(a), Math.cos(a)), hit = new Set<number>(); this.fx('fleetCall', o.pos, { to: { ...t.point! } });
    for (let i = -1; i <= 1; i++) g.after(Math.abs(i) * 0.25, () => { const from = vec(o.pos.x - dir.x * 400 + side.x * i * 330, o.pos.y - dir.y * 400 + side.y * i * 330);
      g.spawnProjectile({ visual: 'ghostShip', source: o, from, speed: 950, dir, distance: 1900, radius: 200, pierce: true, onHit: (u) => { if (hit.has(u.id)) return; hit.add(u.id); this.fx('shipCrash', u.pos, { radius: 200 }); this.hurt(u, this.val('damage')); if (u.alive && u.kind !== 'boss') { this.stun(u, this.val('stun')); u.mover.force(vec(u.pos.x + dir.x * 260, u.pos.y + dir.y * 260), 0.35, 60); } } }); });
  }
  override botCast(c: BotContext): CastTarget | null { return ultimate(c, 420, 950, 0.8, this.val('damage')); }
}

export const bonehook: HeroDef = {
  id: 'bonehook', name: 'Bonehook', title: 'Thuyền trưởng chưa chịu chết', role: 'roamer', team: Team.Deep,
  lore: 'Tàu của hắn chìm bảy lần. Hắn vẫn đòi tiền vé.',
  attributes: { primary: 'str', str: 24, agi: 17, int: 18, strGain: 2.9, agiGain: 1.8, intGain: 2.1 },
  stats: { damageMin: 27, damageMax: 35, armor: 1, moveSpeed: 305, attackPoint: 0.42 },
  abilities: [() => new AnchorHook(), () => new PowderKeg(), () => new Plunder(), () => new PhantomFleet()],
  talents: [
    { level: 10, options: [{ text: '+225 máu', stats: { maxHp: 225 } }, { text: '+25 sát thương', stats: { damage: 25 } }] },
    { level: 15, options: [{ text: '+90 sát thương Powder Keg', ability: 'bonehook.keg', key: 'damage', amount: 90 }, { text: '+6 giáp', stats: { armor: 6 } }] },
    { level: 20, options: [{ text: '-5 giây hồi Anchor Hook', ability: 'bonehook.hook', key: 'cooldown', amount: -5 }, { text: '+12 vàng cướp được', ability: 'bonehook.plunder', key: 'gold', amount: 12 }] },
    { level: 25, options: [{ text: '-35 giây hồi Phantom Fleet', ability: 'bonehook.fleet', key: 'cooldown', amount: -35 }, { text: '+1 giây choáng Phantom Fleet', ability: 'bonehook.fleet', key: 'stun', amount: 1 }] },
  ],
  skillOrder: ['q', 'w', 'q', 'w', 'q', 'r', 'q', 'w', 'w', 'e', 'e', 'r', 'e', 'e'],
  itemOrder: ['warding-wand', 'phase-boots', 'blink', 'vanguard', 'force-staff', 'thorn-mail', 'pipe', 'sanctum', 'frost-mantle'], aggression: 0.8,
};

import { Ability, type AbilityDef, type CastTarget } from '../abilities/Ability';
import { area, nuke } from '../abilities/tactics';
import type { BotContext } from '../ai/BotContext';
import { dist, direction, toward, vec } from '../core/math';
import { Flag, Team } from '../core/types';
import type { HeroDef } from '../units/Hero';

class TridentThrow extends Ability {
  readonly def: AbilityDef = {
    id: 'king.trident', name: 'Trident Throw', targeting: 'point', castRange: 1000, radius: 90, castPoint: 0.3, cooldown: [14, 13, 12, 11], manaCost: [90, 100, 110, 120],
    icon: { glyph: 'trident', color: '#86bda6' }, values: { damage: [90, 150, 210, 270], stun: [0.8, 1, 1.2, 1.4] }, description: 'Hurls the trident. The first enemy hit takes {damage} damage, is dragged back to the king and stunned for {stun}s.',
  };
  cast(t: CastTarget): void {
    const o = this.owner;
    o.game.spawnProjectile({ visual: 'trident', source: o, from: o.pos, speed: 1500, dir: direction(o.pos, t.point!), distance: 1050, radius: 85, onHit: (u) => {
      this.fx('splash', u.pos, { radius: 120 }); this.hurt(u, this.val('damage'));
      if (!u.alive || u.kind === 'boss') return;
      this.stun(u, this.val('stun')); this.fx('chainPull', o.pos, { target: u, duration: 0.35 });
      u.mover.force(toward(o.pos, u.pos, 140), 0.35, 40);
    } });
  }
  override botCast(c: BotContext): CastTarget | null {
    if (c.retreating) return null;
    const t = nuke(this, c, { range: 980 });
    if (!t || c.onLine(c.creeps, t.pos, dist(t.pos, c.me.pos) - 80, 85) > 0) return null;
    return { point: c.predict(t, 0.3 + dist(t.pos, c.me.pos) / 1500) };
  }
}
class TidalShove extends Ability {
  readonly def: AbilityDef = {
    id: 'king.shove', name: 'Tidal Shove', targeting: 'point', castRange: 600, radius: 230, castPoint: 0.3, cooldown: [13, 12, 11, 10], manaCost: [90, 100, 110, 120],
    icon: { glyph: 'wave', color: '#4f8f80' }, values: { damage: [80, 140, 200, 260], armor: [2, 3, 4, 5] }, description: 'A wall of water crashes forward for {damage} damage, pushing enemies back and stripping {armor} armor for 5s.',
  };
  cast(t: CastTarget): void {
    const o = this.owner, d = direction(o.pos, t.point!);
    o.game.spawnProjectile({ visual: 'tidalWave', source: o, from: o.pos, speed: 1000, dir: d, distance: 750, radius: 230, pierce: true, onHit: (u) => {
      this.hurt(u, this.val('damage'));
      if (!u.alive || u.kind === 'boss') return;
      this.debuff(u, { id: 'soaked', name: 'Soaked', duration: 5, stats: { armor: -this.val('armor') }, visual: 'soaked' });
      u.mover.force(vec(u.pos.x + d.x * 230, u.pos.y + d.y * 230), 0.3, 30);
    } });
  }
  override botCast(c: BotContext): CastTarget | null {
    if (c.retreating && c.enemies[0] && dist(c.enemies[0].pos, c.me.pos) < 400) return { point: { ...c.enemies[0].pos } };
    return area(this, c, 230, { range: 620, lead: 0.4 });
  }
}
class Maelstrom extends Ability {
  readonly def: AbilityDef = {
    id: 'king.pool', name: 'Whirlpool', targeting: 'point', castRange: 750, radius: 350, castPoint: 0.3, cooldown: [20, 18, 16, 14], manaCost: [100, 110, 120, 130],
    icon: { glyph: 'spiral', color: '#33496f' }, values: { damage: [30, 50, 70, 90], slow: [0.2, 0.25, 0.3, 0.35] }, description: 'A whirlpool spins for 4s, dragging enemies to its centre. {damage} damage each second and {slow%} slow.',
  };
  cast(t: CastTarget): void {
    this.owner.game.spawnZone({ visual: 'whirlpool', source: this.owner, pos: { ...t.point! }, radius: 350, delay: 0.25, duration: 4, interval: 0.1, dangerous: true, onTick: (z) => {
      for (const u of z.enemies()) {
        this.hurt(u, this.val('damage') / 10); this.slow(u, this.val('slow'), 0.4);
        if (u.kind === 'boss' || u.mover.isForced || dist(u.pos, z.pos) < 60) continue;
        const p = toward(u.pos, z.pos, 9);
        if (u.game.nav.isFree(p)) u.pos = p;
      }
    } });
  }
  override botCast(c: BotContext): CastTarget | null { return area(this, c, 320, { lead: 0.5, poke: false }); }
}
class Leviathan extends Ability {
  readonly def: AbilityDef = {
    id: 'king.leviathan', name: 'Leviathan', targeting: 'point', ultimate: true, castRange: 1200, radius: 260, castPoint: 0.4, cooldown: [115, 100, 85], manaCost: [200, 275, 350],
    icon: { glyph: 'dragon', color: '#2e6660' }, values: { damage: [300, 425, 550], stun: [1.5, 1.9, 2.3] }, description: 'Calls a water dragon that surges 1700 units, tossing enemies up for {damage} damage and stunning them for {stun}s.',
  };
  cast(t: CastTarget): void {
    const o = this.owner;
    o.game.spawnProjectile({ visual: 'leviathan', source: o, from: o.pos, speed: 1150, dir: direction(o.pos, t.point!), distance: 1700, radius: 260, pierce: true, onHit: (u) => {
      this.fx('splash', u.pos, { radius: 220 }); this.hurt(u, this.val('damage'));
      if (u.alive) { this.stun(u, this.val('stun')); if (u.kind !== 'boss') u.mover.force(u.pos, 0.7, 260); }
    } });
  }
  override botCast(c: BotContext): CastTarget | null {
    if (!c.fighting) return null;
    for (const e of c.enemies) {
      const d = dist(e.pos, c.me.pos);
      if (d > 1400 || e.hasFlag(Flag.Stunned | Flag.MagicImmune)) continue;
      const n = c.onLine(c.enemies, e.pos, 1700, 240), share = e.hp / e.stats.maxHp;
      if (n >= 2 || (e === c.target && share < 0.8 && share > 0.2 && c.enemies.length === 1)) return { point: c.predict(e, 0.4 + d / 1150) };
    }
    return null;
  }
}

export const drownedKing: HeroDef = {
  id: 'drowned-king', name: 'Drowned King', title: 'Crown Under the Waves', role: 'offlane', team: Team.Deep,
  lore: 'His city sank in a night. He kept the crown on, and kept giving orders.',
  attributes: { primary: 'str', str: 24, agi: 16, int: 18, strGain: 3.3, agiGain: 1.6, intGain: 1.9 },
  stats: { damageMin: 28, damageMax: 34, armor: 2.5, moveSpeed: 305, attackPoint: 0.42 },
  abilities: [() => new TridentThrow(), () => new TidalShove(), () => new Maelstrom(), () => new Leviathan()],
  talents: [
    { level: 10, options: [{ text: '+6 Armor', stats: { armor: 6 } }, { text: '+250 Health', stats: { maxHp: 250 } }] },
    { level: 15, options: [{ text: '+40 Whirlpool damage', ability: 'king.pool', key: 'damage', amount: 40 }, { text: '+15% Lifesteal', stats: { lifesteal: 0.15 } }] },
    { level: 20, options: [{ text: '+0.5s Trident stun', ability: 'king.trident', key: 'stun', amount: 0.5 }, { text: '+45 Damage', stats: { damage: 45 } }] },
    { level: 25, options: [{ text: '-35s Leviathan cooldown', ability: 'king.leviathan', key: 'cooldown', amount: -35 }, { text: '+8 Tidal Shove armor loss', ability: 'king.shove', key: 'armor', amount: 8 }] },
  ],
  skillOrder: ['q', 'w', 'q', 'e', 'q', 'r', 'q', 'e', 'e', 'e', 'w', 'r', 'w', 'w'],
  itemOrder: ['bracer', 'phase-boots', 'vanguard', 'blink', 'sanctum', 'desolator', 'assault', 'heart', 'abyssal'], aggression: 0.65,
};

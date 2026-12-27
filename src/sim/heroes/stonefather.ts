import { Ability, type AbilityDef, type CastTarget } from '../abilities/Ability';
import { area, disable, ultimate } from '../abilities/tactics';
import type { BotContext } from '../ai/BotContext';
import { dist, direction, vec } from '../core/math';
import { Team } from '../core/types';
import type { HeroDef } from '../units/Hero';

class SpineOfTheEarth extends Ability {
  readonly def: AbilityDef = {
    id: 'stonefather.spine', name: 'Spine of the Earth', targeting: 'point', castRange: 1000, radius: 140, castPoint: 0.35, cooldown: [15, 14, 13, 12], manaCost: [100, 110, 120, 130],
    icon: { glyph: 'spikes', color: '#94623a' }, values: { damage: [90, 150, 210, 270], stun: [1.1, 1.4, 1.7, 2] },
    description: 'A row of stone spikes erupts towards the target point, throwing enemies up for {damage} damage and stunning them for {stun}s.',
  };
  cast(t: CastTarget): void {
    const o = this.owner, d = direction(o.pos, t.point!), from = { ...o.pos }, dmg = this.val('damage'), stun = this.val('stun'), hit = new Set<number>();
    for (let i = 1; i <= 8; i++) {
      const p = vec(from.x + d.x * i * 128, from.y + d.y * i * 128);
      o.game.after(i * 0.045, () => {
        this.fx('rockSpike', p, { radius: 90 + i * 6, duration: 1.4 });
        for (const u of this.enemiesNear(p, 135)) {
          if (hit.has(u.id)) continue;
          hit.add(u.id); this.hurt(u, dmg);
          if (u.alive && u.kind !== 'boss') { u.mover.force(u.pos, 0.45, 130); this.stun(u, stun); }
        }
      });
    }
  }
  override botCast(c: BotContext): CastTarget | null {
    const t = disable(this, c, 950);
    if (t) return { point: c.predict(t, 0.35 + dist(t.pos, c.me.pos) / 2800) };
    return c.clearing && c.spare(this, 0.6) && c.creeps.length >= 4 && c.onLine(c.creeps, c.creeps[0].pos, 1000, 130) >= 4 ? { point: { ...c.creeps[0].pos } } : null;
  }
}
class BronzeSkin extends Ability {
  readonly def: AbilityDef = {
    id: 'stonefather.skin', name: 'Bronze Skin', targeting: 'none', radius: 350, cooldown: [18, 16, 14, 12], manaCost: [70, 80, 90, 100],
    icon: { glyph: 'shield', color: '#c0922f' }, values: { shield: [120, 200, 280, 360], damage: [80, 130, 180, 230] },
    description: 'Hardens into bronze, absorbing {shield} damage for 8s. When it breaks or ends it bursts for {damage} damage nearby.',
  };
  cast(): void {
    const m = this.owner.addModifier({
      id: 'bronzeSkin', name: 'Bronze Skin', duration: 8, visual: 'bronzeSkin', icon: 'shield',
      hooks: {
        absorb: (c, self) => { const cut = Math.min(self.value, c.amount); self.value -= cut; if (self.value <= 0) self.owner.removeModifier(self); return c.amount - cut; },
        removed: (self) => { this.fx('bronzeBurst', self.owner.pos, { radius: 350 }); for (const u of this.enemiesNear(self.owner.pos, 350)) this.hurt(u, this.val('damage')); },
      },
    });
    if (m) m.value = this.val('shield');
  }
  override botCast(c: BotContext): CastTarget | null {
    if ((c.fighting && c.target && dist(c.target.pos, c.me.pos) < 500) || (c.retreating && c.recentlyHurt(1))) return {};
    return c.clearing && c.spare(this, 0.5) && c.creeps.filter((u) => dist(u.pos, c.me.pos) < 330).length >= 3 ? {} : null;
  }
}
class FaultLine extends Ability {
  readonly def: AbilityDef = {
    id: 'stonefather.fault', name: 'Fault Line', targeting: 'point', castRange: 800, radius: 300, castPoint: 0.3, cooldown: [14, 13, 12, 11], manaCost: [90, 100, 110, 120],
    icon: { glyph: 'lava', color: '#cf4a2a' }, values: { damage: [30, 50, 70, 90], slow: [0.24, 0.3, 0.36, 0.42] },
    description: 'Splits the ground into burning cracks for 5s. Enemies inside take {damage} damage each second and move {slow%} slower.',
  };
  cast(t: CastTarget): void {
    this.owner.game.spawnZone({
      visual: 'lavaField', source: this.owner, pos: { ...t.point! }, radius: 300, delay: 0.3, duration: 5, interval: 0.5, dangerous: true,
      onTick: (z) => { for (const u of z.enemies()) { this.hurt(u, this.val('damage') / 2); this.slow(u, this.val('slow'), 0.8); } },
    });
  }
  override botCast(c: BotContext): CastTarget | null { return area(this, c, 280, { lead: 0.6 }); }
}
class MountainsWrath extends Ability {
  readonly def: AbilityDef = {
    id: 'stonefather.wrath', name: "Mountain's Wrath", targeting: 'point', ultimate: true, castRange: 1000, radius: 475, castPoint: 0.2, cooldown: [110, 95, 80], manaCost: [150, 200, 250], piercesImmunity: true,
    icon: { glyph: 'mountain', color: '#e6bf55' }, values: { damage: [250, 375, 500], stun: [1.6, 2, 2.4] },
    description: 'Leaps to the target point and lands like a falling peak: {damage} damage and a {stun}s stun to everyone near. Works through magic immunity.',
  };
  cast(t: CastTarget): void {
    const o = this.owner;
    this.fx('leapWarning', t.point!, { radius: 475, duration: 0.65 });
    o.mover.force(t.point!, 0.65, 420, () => {
      this.fx('mountainSlam', o.pos, { radius: 475, duration: 2.5 });
      for (const u of this.enemiesNear(o.pos, 475)) { this.hurt(u, this.val('damage')); if (u.alive) { if (u.kind !== 'boss') u.mover.force(u.pos, 0.35, 90); this.stun(u, this.val('stun')); } }
    });
  }
  override botCast(c: BotContext): CastTarget | null { return ultimate(c, 440, 1000, 0.7, this.val('damage')); }
}

export const stonefather: HeroDef = {
  id: 'stonefather', name: 'Stonefather', title: 'Peak That Walks', role: 'offlane', team: Team.Mountain,
  lore: 'The first mountain grew tired of watching. It stood up, and picked up a hammer.',
  attributes: { primary: 'str', str: 25, agi: 14, int: 17, strGain: 3.4, agiGain: 1.4, intGain: 1.8 },
  stats: { damageMin: 27, damageMax: 35, armor: 2.5, moveSpeed: 305, attackPoint: 0.45 },
  abilities: [() => new SpineOfTheEarth(), () => new BronzeSkin(), () => new FaultLine(), () => new MountainsWrath()],
  talents: [
    { level: 10, options: [{ text: '+6 Armor', stats: { armor: 6 } }, { text: '+250 Health', stats: { maxHp: 250 } }] },
    { level: 15, options: [{ text: '+150 Bronze Skin shield', ability: 'stonefather.skin', key: 'shield', amount: 150 }, { text: '+40 Fault Line damage', ability: 'stonefather.fault', key: 'damage', amount: 40 }] },
    { level: 20, options: [{ text: '+0.6s Spine stun', ability: 'stonefather.spine', key: 'stun', amount: 0.6 }, { text: '+45 Damage', stats: { damage: 45 } }] },
    { level: 25, options: [{ text: "-35s Mountain's Wrath cooldown", ability: 'stonefather.wrath', key: 'cooldown', amount: -35 }, { text: "+250 Mountain's Wrath damage", ability: 'stonefather.wrath', key: 'damage', amount: 250 }] },
  ],
  skillOrder: ['q', 'w', 'q', 'e', 'q', 'r', 'q', 'w', 'w', 'w', 'e', 'r', 'e', 'e'],
  itemOrder: ['bracer', 'phase-boots', 'vanguard', 'blink', 'blademail', 'sanctum', 'assault', 'heart', 'shiva'], aggression: 0.65,
};

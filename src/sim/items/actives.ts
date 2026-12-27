import { Ability, type AbilityDef, type CastTarget } from '../abilities/Ability';
import type { BotContext } from '../ai/BotContext';
import { Flag, Team } from '../core/types';
import { dist, toward, type Vec2 } from '../core/math';
import type { Hero } from '../units/Hero';
import { Ward } from '../units/Ward';
import type { Item, ItemAbility } from './Item';

type Partialish = Omit<AbilityDef, 'maxLevel' | 'icon'> & { icon?: AbilityDef['icon'] };

/** Base for item actives. Silence does not stop items; stuns and hexes do. */
export abstract class ActiveItem extends Ability implements ItemAbility {
  readonly def: AbilityDef;
  item?: Item;
  constructor(def: Partialish) { super(); this.def = { maxLevel: 1, icon: { glyph: '', color: '' }, ...def }; this.level = 1; }
  protected override lockedOut(): boolean { return this.owner.hasFlag(Flag.Stunned | Flag.Hexed | Flag.Muted); }
  protected get hero(): Hero { return this.owner as Hero; }
  override ready(): boolean { return super.ready() && (!this.item || !this.item.def.charges || this.item.charges > 0); }
  protected useCharge(): void { if (this.item) this.hero.inventory.spendCharge(this.item); }
}

/** Channel, then arrive beside an allied building. */
export class Waystone extends ActiveItem {
  constructor() {
    super({ id: 'waystone', name: 'Waystone Scroll', targeting: 'point', affects: 'any', channel: 3, manaCost: [75], cooldown: [70],
      description: 'Channel for 3 seconds, then travel to an allied building near the chosen point.', icon: { glyph: 'scroll', color: '#8ea9bd' } });
  }
  private dest: Vec2 | null = null;
  override ready(): boolean { return super.ready() && this.hero.inventory.scrolls > 0; }
  static anchor(hero: Hero, p: Vec2): Vec2 {
    const g = hero.game;
    const spots = [g.map.fountains[hero.team as 0 | 1], ...g.towers.filter((t) => t.team === hero.team && t.alive).map((t) => t.pos)];
    const best = spots.reduce((a, b) => (dist(a, p) <= dist(b, p) ? a : b));
    return g.nav.nearestFree(toward(best, p, Math.min(dist(best, p), 550)));
  }
  cast(t: CastTarget): void {
    this.dest = Waystone.anchor(this.hero, t.point!);
    this.hero.inventory.scrolls--;
    this.fx('teleport', this.owner.pos, { duration: 3, to: this.dest });
  }
  override channelEnd(done: boolean): void {
    if (done && this.dest && this.owner.alive) { this.fx('teleportArrive', this.dest); this.owner.mover.teleport(this.dest); }
    else this.fx('teleportCancel', this.owner.pos);
    this.dest = null;
  }
}

export class HealingSalve extends ActiveItem {
  constructor() { super({ id: 'salve', name: 'Apply Salve', targeting: 'unit', affects: 'ally', castRange: 300, hitsCreeps: false, description: 'Restores 390 health over 13 seconds. Ends when hurt by a hero.' }); }
  cast(t: CastTarget): void {
    t.unit!.addModifier({ id: 'salve', name: 'Healing Salve', duration: 13, stats: { hpRegen: 30 }, visual: 'renewal',
      hooks: { damaged: (c, m) => { if (c.source && c.source.kind === 'hero' && c.source.team !== m.owner.team) m.owner.removeModifier(m); } } });
    this.useCharge();
  }
  override botCast(c: BotContext): CastTarget | null {
    const h = c.me;
    if (h.stats.maxHp - h.hp > 380 && !h.findModifier('salve') && c.game.time - h.lastHeroDamageAt > 4 && !h.inFountain) return { unit: h };
    return null;
  }
}
export class ClarityDraught extends ActiveItem {
  constructor() { super({ id: 'clarity', name: 'Drink Clarity', targeting: 'none', description: 'Restores 150 mana over 25 seconds. Ends when hurt by a hero.' }); }
  cast(): void {
    this.owner.addModifier({ id: 'clarity', name: 'Clarity', duration: 25, stats: { manaRegen: 6 }, visual: 'arcane',
      hooks: { damaged: (c, m) => { if (c.source && c.source.kind === 'hero' && c.source.team !== m.owner.team) m.owner.removeModifier(m); } } });
    this.useCharge();
  }
  override botCast(c: BotContext): CastTarget | null {
    const h = c.me;
    return h.stats.maxMana - h.mana > 160 && h.mana < h.stats.maxMana * 0.5 && !h.findModifier('clarity') && c.game.time - h.lastHeroDamageAt > 4 && !h.inFountain ? {} : null;
  }
}
export class PlaceWard extends ActiveItem {
  constructor(private readonly seer: boolean) {
    super({ id: seer ? 'seer' : 'watcher', name: seer ? 'Place Seer Totem' : 'Place Watcher Totem', targeting: 'point', affects: 'any', castRange: 500, cooldown: [1],
      description: seer ? 'Reveals unseen units within 900 for 7 minutes.' : 'Watches over a wide area for 6 minutes. Unseen by enemies.' });
  }
  cast(t: CastTarget): void {
    const g = this.owner.game;
    g.add(new Ward(g, this.owner.team, g.nav.nearestFree(t.point!), this.seer));
    this.useCharge();
  }
}

/** Fills with charges as enemies cast nearby; spends them to heal. */
export class WandBurst extends ActiveItem {
  constructor(private readonly max: number) { super({ id: 'wand', name: 'Release Charges', targeting: 'none', cooldown: [13], description: `Restores 15 health and mana per charge. Gains a charge when a visible enemy casts nearby. Up to ${max}.` }); }
  override ready(): boolean { return super.ready() && (this.item?.charges ?? 0) > 0; }
  gain(): void { if (this.item) this.item.charges = Math.min(this.max, this.item.charges + 1); }
  cast(): void { const n = this.item!.charges; this.owner.heal(15 * n); this.owner.mana = Math.min(this.owner.stats.maxMana, this.owner.mana + 15 * n); this.item!.charges = 0; this.fx('heal', this.owner.pos); }
  override botCast(c: BotContext): CastTarget | null { return (this.item?.charges ?? 0) >= 5 && c.hp < 0.45 && c.enemies.length > 0 ? {} : null; }
}
export class PhaseStep extends ActiveItem {
  constructor() { super({ id: 'phase', name: 'Phase', targeting: 'none', cooldown: [8], description: '+20% move speed and walk through units for 3 seconds.' }); }
  cast(): void { this.owner.addModifier({ id: 'phase', name: 'Phase', duration: 3, stats: { moveSpeedPct: 0.2 }, visual: 'haste' }); }
  override botCast(c: BotContext): CastTarget | null { return c.me.mover.moving && (c.retreating || c.fighting) ? {} : null; }
}
export class ManaBurst extends ActiveItem {
  constructor() { super({ id: 'manaboots', name: 'Replenish', targeting: 'none', radius: 1200, cooldown: [55], description: 'Restores 160 mana to allies within 1200.' }); }
  cast(): void { for (const u of this.alliesNear(this.owner.pos, 1200, true)) u.mana = Math.min(u.stats.maxMana, u.mana + 160); this.fx('mana', this.owner.pos, { radius: 500 }); }
  override botCast(c: BotContext): CastTarget | null { return c.me.stats.maxMana - c.me.mana > 190 ? {} : null; }
}
/** Short-range teleport, unusable for 3 seconds after being hurt by a hero. */
export class BlinkStep extends ActiveItem {
  constructor() { super({ id: 'blink', name: 'Blink', targeting: 'point', affects: 'any', castRange: 0, cooldown: [15], description: 'Teleport up to 1200 units away. Disabled for 3 seconds after damage from a hero.' }); }
  cast(t: CastTarget): void {
    const o = this.owner, to = toward(o.pos, t.point!, Math.min(1200, dist(o.pos, t.point!)));
    this.fx('blink', o.pos, { to }); o.mover.teleport(to);
  }
  override botCast(c: BotContext): CastTarget | null {
    if (c.retreating && c.enemies.length) return { point: toward(c.me.pos, c.home, 1200) };
    const t = c.target;
    if (!c.fighting || !t) return null;
    const d = dist(t.pos, c.me.pos);
    return d > 550 && d < 1250 && c.hp > 0.5 ? { point: toward(t.pos, c.me.pos, Math.min(150, c.me.stats.attackRange * 0.7)) } : null;
  }
}
export class ForcePush extends ActiveItem {
  constructor() { super({ id: 'force', name: 'Gale', targeting: 'unit', affects: 'any', castRange: 750, hitsCreeps: false, cooldown: [19], manaCost: [100], description: 'Pushes any hero 600 units in the direction it faces.' }); }
  cast(t: CastTarget): void {
    const u = t.unit!; this.fx('gale', u.pos, { target: u });
    u.mover.force({ x: u.pos.x + Math.cos(u.facing) * 600, y: u.pos.y + Math.sin(u.facing) * 600 }, 0.45);
  }
  override botCast(c: BotContext): CastTarget | null {
    return c.retreating && c.enemies.length && Math.cos(c.me.facing - Math.atan2(c.home.y - c.me.pos.y, c.home.x - c.me.pos.x)) > 0.6 ? { unit: c.me } : null;
  }
}
export class CycloneLift extends ActiveItem {
  constructor() { super({ id: 'cyclone', name: 'Cyclone', targeting: 'unit', affects: 'any', castRange: 575, hitsCreeps: false, cooldown: [23], manaCost: [175], description: 'Lifts a hero into the air for 2.5 seconds, untouchable and helpless. Works on yourself.' }); }
  override rejects(t: CastTarget): string | null { return t.unit && t.unit !== this.owner && !t.unit.isEnemyOf(this.owner) ? 'Enemies or yourself only' : super.rejects(t); }
  cast(t: CastTarget): void {
    const u = t.unit!, enemy = u.isEnemyOf(this.owner);
    u.dispel(enemy ? 'buffs' : 'debuffs');
    u.addModifier({ id: 'cyclone', name: 'Cyclone', duration: 2.5, source: this.owner, debuff: enemy, dispellable: false, flags: Flag.Stunned | Flag.Invulnerable, visual: 'cyclone',
      hooks: { removed: (m) => { if (enemy && m.owner.alive) this.hurt(m.owner, 50); } } });
  }
  override botCast(c: BotContext): CastTarget | null {
    if (c.hp < 0.35 && c.enemies.length && c.recentlyHurt(1)) return { unit: c.me };
    const other = c.enemies.find((e) => e !== c.target && this.inRange(e));
    if (c.fighting && other && c.enemies.length > 1) return { unit: other };
    const chan = c.enemies.find((e) => e.caster.channel && this.inRange(e));
    return chan ? { unit: chan } : null;
  }
}
export class SanctumWard extends ActiveItem {
  constructor() { super({ id: 'sanctum', name: 'Sanctum', targeting: 'none', cooldown: [90, 90], description: 'Immune to magic for 7 seconds, and shakes off slows and silences.' }); }
  cast(): void { this.owner.dispel('debuffs'); this.owner.addModifier({ id: 'sanctum', name: 'Magic Immunity', duration: 7, dispellable: false, flags: Flag.MagicImmune, visual: 'immune' }); }
  override botCast(c: BotContext): CastTarget | null { return c.fighting && c.target && dist(c.target.pos, c.me.pos) < 800 && (c.enemies.length >= 2 || c.me.hasFlag(Flag.Silenced)) && c.hp > 0.25 ? {} : null; }
}
export class ShieldWall extends ActiveItem {
  constructor() { super({ id: 'shieldwall', name: 'Shield Wall', targeting: 'none', radius: 1200, cooldown: [35], manaCost: [100], description: 'Allies within 1200 absorb 350 magic damage for 12 seconds.' }); }
  cast(): void {
    this.fx('barrier', this.owner.pos, { radius: 500 });
    for (const u of this.alliesNear(this.owner.pos, 1200, true)) {
      const m = u.addModifier({ id: 'shieldwall', name: 'Shield Wall', duration: 12, visual: 'barrier', hooks: { absorb: (c, m2) => { if (c.type !== 'magical') return c.amount; const cut = Math.min(m2.value, c.amount); m2.value -= cut; if (m2.value <= 0) m2.owner.removeModifier(m2); return c.amount - cut; } } });
      if (m) m.value = 350;
    }
  }
  override botCast(c: BotContext): CastTarget | null { return c.fighting && c.enemies.length >= 2 ? {} : null; }
}
export class GroveHeal extends ActiveItem {
  constructor() { super({ id: 'groveheal', name: 'Restore', targeting: 'none', radius: 1200, cooldown: [40], manaCost: [100], description: 'Heals allies within 1200 for 275 and grants +2 armor.' }); }
  cast(): void { this.fx('groveHeal', this.owner.pos, { radius: 600 }); for (const u of this.alliesNear(this.owner.pos, 1200)) { u.heal(275); u.addModifier({ id: 'groveheal', name: 'Restored', duration: 15, stats: { armor: 2 } }); } }
  override botCast(c: BotContext): CastTarget | null { return this.alliesNear(this.owner.pos, 1100, true).filter((h) => h.hp / h.stats.maxHp < 0.6).length >= (c.fighting ? 1 : 2) ? {} : null; }
}
export class FrostNova extends ActiveItem {
  constructor() { super({ id: 'frostnova', name: 'Frost Wave', targeting: 'none', radius: 900, cooldown: [27], manaCost: [100], description: 'Deals 200 magic damage and slows enemies within 900 by 40% for 4 seconds.' }); }
  cast(): void { this.fx('frostNova', this.owner.pos, { radius: 900 }); for (const u of this.enemiesNear(this.owner.pos, 900)) { this.hurt(u, 200); this.slow(u, 0.4, 4); } }
  override botCast(c: BotContext): CastTarget | null { return c.enemies.filter((e) => dist(e.pos, c.me.pos) < 850).length >= (c.fighting ? 1 : 2) ? {} : null; }
}
export class HexTotem extends ActiveItem {
  constructor() { super({ id: 'hex', name: 'Hex', targeting: 'unit', castRange: 800, hitsCreeps: false, cooldown: [20], manaCost: [250], description: 'Turns an enemy into a helpless frog for 2.8 seconds.' }); }
  cast(t: CastTarget): void { this.fx('hex', t.unit!.pos, { target: t.unit }); this.debuff(t.unit!, { id: 'hex', name: 'Hexed', duration: 2.8, flags: Flag.Hexed | Flag.Silenced | Flag.Disarmed, stats: { moveSpeedPct: -0.6 }, visual: 'hex' }); }
  override botCast(c: BotContext): CastTarget | null {
    const chan = c.enemies.find((e) => e.caster.channel && this.inRange(e));
    if (chan) return { unit: chan };
    const t = c.target;
    return c.fighting && t && this.inRange(t, 100) && !t.hasFlag(Flag.Stunned | Flag.Hexed) ? { unit: t } : null;
  }
}
export class SilenceSeal extends ActiveItem {
  constructor() { super({ id: 'silence', name: 'Seal', targeting: 'unit', castRange: 900, hitsCreeps: false, cooldown: [18], manaCost: [100], description: 'Silences an enemy for 5 seconds. It takes 25% of the damage dealt again at the end.' }); }
  cast(t: CastTarget): void {
    const u = t.unit!; let sum = 0;
    this.debuff(u, { id: 'seal', name: 'Sealed', duration: 5, flags: Flag.Silenced, visual: 'silence', hooks: { damaged: (c) => { sum += c.amount; }, removed: (m) => { if (m.owner.alive) this.hurt(m.owner, sum * 0.25); } } });
  }
  override botCast(c: BotContext): CastTarget | null { const t = c.target; return c.fighting && t && this.inRange(t, 100) && !t.hasFlag(Flag.Silenced | Flag.Stunned | Flag.Hexed) ? { unit: t } : null; }
}
export class StunBash extends ActiveItem {
  constructor() { super({ id: 'manacles', name: 'Manacles', targeting: 'unit', castRange: 160, hitsCreeps: false, piercesImmunity: true, cooldown: [35], manaCost: [200], description: 'Holds an enemy in place for 2.6 seconds, even through magic immunity.' }); }
  cast(t: CastTarget): void { this.stun(t.unit!, 2.6); }
  override botCast(c: BotContext): CastTarget | null { const t = c.target; return c.fighting && t && dist(t.pos, c.me.pos) < 400 && !t.hasFlag(Flag.Stunned | Flag.Hexed) ? { unit: t } : null; }
}
export class BerserkRush extends ActiveItem {
  constructor() { super({ id: 'berserk', name: 'Berserk', targeting: 'none', cooldown: [25], manaCost: [75], description: '+80 attack speed for 7 seconds.' }); }
  cast(): void { this.owner.addModifier({ id: 'berserk', name: 'Berserk', duration: 7, stats: { attackSpeed: 80 }, visual: 'fury' }); }
  override botCast(c: BotContext): CastTarget | null { return (c.fighting && c.target && c.me.attacker.inRange(c.target, 250)) || c.attackingStructure ? {} : null; }
}
export class VampiricRage extends ActiveItem {
  constructor() { super({ id: 'rage', name: 'Blood Rage', targeting: 'none', cooldown: [30], description: 'Lifesteal becomes 125% for 6 seconds, and slows and silences are shaken off.' }); }
  cast(): void { this.owner.dispel('debuffs'); this.owner.addModifier({ id: 'rage', name: 'Blood Rage', duration: 6, stats: { lifesteal: 1 }, visual: 'fury' }); }
  override botCast(c: BotContext): CastTarget | null { return c.hp < 0.45 && c.me.attacker.target && c.recentlyHurt(1.5) ? {} : null; }
}
export class ShadowWalk extends ActiveItem {
  constructor() { super({ id: 'shadowwalk', name: 'Fade', targeting: 'none', cooldown: [25], manaCost: [75], description: 'Unseen and 20% faster for 14 seconds. The next attack deals 175 bonus damage.' }); }
  cast(): void {
    this.owner.addModifier({ id: 'shadowwalk', name: 'Fade', duration: 14, flags: Flag.Invisible, stats: { moveSpeedPct: 0.2 }, visual: 'invisible', hooks: { prepareAttack: (a) => { a.bonus.push({ amount: 175, type: 'physical' }); } } });
  }
  override botCast(c: BotContext): CastTarget | null { return (c.retreating && c.enemies.length > 0) || (c.fighting && c.target && dist(c.target.pos, c.me.pos) > 900) ? {} : null; }
}
export class SpellBurst extends ActiveItem {
  constructor() { super({ id: 'spellburst', name: 'Star Lance', targeting: 'unit', castRange: 700, hitsCreeps: false, cooldown: [23], manaCost: [120], description: 'Strikes an enemy for 400 plus half your main attribute.' }); }
  cast(t: CastTarget): void {
    const s = this.owner.stats, p = this.owner.base.attributes!.primary;
    this.fx('starLance', this.owner.pos, { target: t.unit, to: { ...t.unit!.pos } });
    this.hurt(t.unit!, 400 + s[p] * 0.5);
  }
  override botCast(c: BotContext): CastTarget | null {
    const kill = c.enemies.find((e) => this.inRange(e) && c.magicOn(e, 450) >= e.hp);
    if (kill) return { unit: kill };
    return c.fighting && c.target && this.inRange(c.target) && c.target.hp / c.target.stats.maxHp < 0.6 ? { unit: c.target } : null;
  }
}
export class GhostForm extends ActiveItem {
  constructor() { super({ id: 'ghost', name: 'Ghost Form', targeting: 'none', cooldown: [22], description: 'For 4 seconds you cannot attack or be hurt by attacks, but take 40% more magic damage.' }); }
  cast(): void { this.owner.addModifier({ id: 'ghost', name: 'Ghost Form', duration: 4, flags: Flag.Disarmed, stats: { magicResist: -0.4 }, visual: 'ghost', hooks: { absorb: (c) => (c.type === 'physical' ? 0 : c.amount) } }); }
  override botCast(c: BotContext): CastTarget | null { return c.hp < 0.4 && c.recentlyHurt(0.7) && c.enemies.some((e) => e.lastAttackedHero === c.me && c.game.time - e.lastAttackedHeroAt < 1) ? {} : null; }
}
export class RiverPearl extends ActiveItem {
  constructor() { super({ id: 'pearl', name: 'Swallow Pearl', targeting: 'none', description: 'Instantly restores 2500 health and 1000 mana.' }); }
  cast(): void { this.owner.heal(2500); this.owner.mana = Math.min(this.owner.stats.maxMana, this.owner.mana + 1000); this.fx('heal', this.owner.pos); this.useCharge(); }
  override botCast(c: BotContext): CastTarget | null { return c.hp < 0.3 && c.recentlyHurt(1) ? {} : null; }
}
export class Refresh extends ActiveItem {
  constructor() { super({ id: 'refresh', name: 'Second Dawn', targeting: 'none', cooldown: [180], manaCost: [350], description: 'Resets the cooldown of every skill and item.' }); }
  cast(): void { this.fx('refresh', this.owner.pos); for (const a of this.hero.castables) if (a !== this) a.cooldownLeft = 0; }
  override botCast(c: BotContext): CastTarget | null { const ult = c.me.abilities[3]; return c.fighting && ult.cooldownLeft > 20 && c.me.mana > 350 + ult.manaCost ? {} : null; }
}
export class RevealDust extends ActiveItem {
  constructor() { super({ id: 'dust', name: 'Scatter Dust', targeting: 'none', radius: 1050, cooldown: [30], description: 'Reveals and slows unseen enemies within 1050 for 12 seconds.' }); }
  cast(): void {
    this.fx('dust', this.owner.pos, { radius: 1050 });
    for (const u of this.owner.game.unitsInRadius(this.owner.pos, 1050, (x) => x.isEnemyOf(this.owner) && x.team !== Team.Neutral && x.hasFlag(Flag.Invisible))) this.debuff(u, { id: 'dust', name: 'Revealed', duration: 12, flags: Flag.Revealed, stats: { moveSpeedPct: -0.2 } });
    this.useCharge();
  }
  override botCast(c: BotContext): CastTarget | null {
    const hid = c.game.heroes.some((h) => h.team !== c.me.team && h.alive && h.hasFlag(Flag.Invisible) && !h.hasFlag(Flag.Revealed) && (c.lastSeenWithin(h, 2.5, 800)));
    return hid ? {} : null;
  }
}

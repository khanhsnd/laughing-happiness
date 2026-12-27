import { Flag, Team } from '../core/types';
import { dist } from '../core/math';
import type { AttackContext } from '../combat/Modifier';
import type { Unit } from './Unit';

/** Range, windup, launch and landing of basic attacks. */
export class Attacker {
  target: Unit | null = null;
  private windup = 0;
  private cooldown = 0;

  constructor(private readonly unit: Unit) {}

  get swinging(): boolean { return this.windup > 0; }
  get readyIn(): number { return this.cooldown; }

  tick(dt: number): void { if (this.cooldown > 0) this.cooldown -= dt; }
  cancel(): void { this.windup = 0; this.target = null; }

  canTarget(t: Unit): boolean {
    const u = this.unit;
    if (!t.alive || t === u || t.hasFlag(Flag.Invulnerable | Flag.Unseen) || t.kind === 'fountain') return false;
    if (t.team === u.team) return this.canDeny(t);
    return u.game.vision.canSee(u.team, t);
  }
  canDeny(t: Unit): boolean {
    const share = t.hp / t.stats.maxHp;
    return (t.kind === 'creep' && share < 0.5) || (t.kind === 'tower' && share < 0.1);
  }
  inRange(t: Unit, slack = 0): boolean { return dist(t.pos, this.unit.pos) <= this.unit.stats.attackRange + this.unit.radius + t.radius + slack; }

  nearestEnemy(range: number): Unit | null {
    const u = this.unit;
    let best: Unit | null = null, bd = Infinity;
    for (const t of u.game.unitsInRadius(u.pos, range + u.radius, (x) => x.isEnemyOf(u) && this.canTarget(x) && x.kind !== 'courier')) {
      if (t.team === Team.Neutral && u.team !== Team.Neutral && u.kind !== 'hero') continue;
      const d = dist(t.pos, u.pos) + (t.kind === 'ward' || t.isStructure ? 500 : 0);
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  }
  currentOrNearest(range: number): Unit | null {
    const t = this.target;
    if (t && this.canTarget(t) && t.team !== this.unit.team && dist(t.pos, this.unit.pos) < range + 200) return t;
    return this.nearestEnemy(range);
  }

  /** Chases (if allowed) and swings at the target. */
  engage(t: Unit, dt: number, chase: boolean): void {
    const u = this.unit;
    if (this.windup > 0 && this.target === t) return this.continueSwing(t, dt);
    this.target = t; this.windup = 0;
    if (!this.inRange(t)) { if (chase) u.mover.goTo(t.pos, dt, 10); return; }
    u.mover.stop();
    if (!u.isStructure && !u.face(t.pos, dt)) return;
    if (this.cooldown > 0 || u.hasFlag(Flag.Disarmed | Flag.Hexed)) return;
    this.windup = Math.max(0.02, u.base.attackPoint / (u.stats.attackSpeed / 100));
    u.game.events.emit('attackStart', { unit: u, target: t, windup: this.windup });
  }

  private continueSwing(t: Unit, dt: number): void {
    const u = this.unit;
    if (!this.canTarget(t) || !this.inRange(t, 250)) { this.windup = 0; return; }
    if (!u.isStructure) u.face(t.pos, dt);
    this.windup -= dt;
    if (this.windup > 0) return;
    this.windup = 0;
    this.cooldown = u.stats.attackInterval - u.base.attackPoint / (u.stats.attackSpeed / 100);
    this.launch(t);
  }

  /** Fires one attack right now, ignoring cooldown. Skills use it for extra shots. */
  launch(t: Unit, damageScale = 1, procs = true): void {
    const u = this.unit, s = u.stats;
    if (t.kind === 'hero' && t.team !== u.team) { u.lastAttackedHeroAt = u.game.time; u.lastAttackedHero = t; }
    const ctx: AttackContext = {
      attacker: u, target: t, damage: u.game.rng.range(s.damageMin, s.damageMax) * damageScale, crit: 1,
      trueStrike: u.hasFlag(Flag.TrueStrike), missed: false, bonus: [],
    };
    if (procs) for (const m of u.modifiers) m.spec.hooks?.prepareAttack?.(ctx, m);
    if (u.hasFlag(Flag.Invisible)) for (const m of [...u.modifiers]) if (m.flags & Flag.Invisible && m.id !== 'veil') u.removeModifier(m);
    if (!u.isRanged) { this.land(ctx, procs); return; }
    u.game.spawnProjectile({
      visual: `${u.visual}.attack`, source: u, from: u.pos, speed: u.base.projectileSpeed, target: t, isAttack: true,
      onHit: () => this.land(ctx, procs),
    });
  }

  private land(ctx: AttackContext, procs: boolean): void {
    const { target: t } = ctx, u = this.unit, g = u.game;
    if (!t.alive) return;
    const uphill = u.isRanged && !u.isStructure && g.vision.elevationAt(u.pos) < g.vision.elevationAt(t.pos) && !t.isStructure;
    if (!ctx.trueStrike && (g.rng.chance(t.stats.evasion) || (uphill && g.rng.chance(0.25)))) { ctx.missed = true; g.events.emit('miss', { target: t, source: u }); return; }
    const scale = attackScale(u, t);
    const dealt = g.damage({ source: u, target: t, amount: ctx.damage * ctx.crit * scale, type: 'physical', crit: ctx.crit > 1 });
    for (const b of ctx.bonus) g.damage({ source: u, target: t, amount: b.amount, type: b.type, spell: b.type !== 'physical', noAmp: true });
    if (u.stats.lifesteal > 0 && !t.isStructure && t.team !== u.team) u.heal(dealt * u.stats.lifesteal, true);
    g.events.emit('attackLanded', { unit: u, target: t, ranged: u.isRanged });
    if (procs) for (const m of [...u.modifiers]) m.spec.hooks?.attackLanded?.(ctx, m);
  }
}

/** How well a kind of attacker does against a kind of target. */
export function attackScale(a: Unit, t: Unit): number {
  const siege = a.visual.endsWith('siege');
  if (t.kind === 'barracks' || t.kind === 'tower' || t.kind === 'ancient') return siege ? 2.5 : a.kind === 'creep' ? 0.7 : 1;
  if (t.kind === 'hero' && a.kind === 'creep') return a.isRanged && !siege ? 0.5 : 0.75;
  if (a.kind === 'tower' && t.kind === 'creep' && t.visual.endsWith('siege')) return 1.5;
  if (a.kind === 'hero' && t.visual.endsWith('siege')) return 0.5;
  if (a.isRanged && a.kind === 'creep' && t.kind === 'creep') return 1.5;
  return 1;
}

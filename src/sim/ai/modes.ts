import type { BotContext } from './BotContext';
import type { BotController } from './BotController';
import type { CampTier } from '../map/MapDefinition';
import type { Hero } from '../units/Hero';
import type { Unit } from '../units/Unit';
import type { Vec2 } from '../core/math';
import { dist, toward } from '../core/math';
import { LANES, Team, type LaneId } from '../core/types';
import { attackScale } from '../units/Attacker';
import { pointOn, shareOn } from './TeamBrain';
import { power } from './BotContext';
import { Flag } from '../core/types';

/** One thing a bot can be busy with. The keenest mode wins. */
export interface BotMode {
  readonly id: string;
  desire(c: BotContext, b: BotController): number;
  run(c: BotContext, b: BotController): void;
}

/** Enemy towers that would shoot at this point. */
const towersOver = (c: BotContext, p: Vec2, slack = 60) => c.game.towers.filter((t) => t.team !== c.me.team && t.alive && dist(t.pos, p) < 700 + 110 + slack);
const tanked = (c: BotContext, tower: Unit) => c.game.unitsInRadius(tower.pos, 780, (u) => u.team === c.me.team && u.kind === 'creep').length;

// ---------------------------------------------------------------- staying alive
export class RetreatMode implements BotMode {
  readonly id = 'retreat';
  private healing = false;
  desire(c: BotContext, b: BotController): number {
    const me = c.me;
    if (me.inFountain && (c.hp < 0.92 || c.mana < 0.75)) return 0.96;
    if (c.hp > 0.85) this.healing = false;
    const near = c.enemies.filter((e) => dist(e.pos, me.pos) < 1100), salve = me.findModifier('salve');
    if (this.healing) return 0.95;
    if (c.hp < 0.24 || (c.hp < 0.34 && c.mana < 0.2 && !near.length)) { if (!salve || near.length) { this.healing = !me.inventory.has('salve') || near.length > 0; return 0.95; } }
    const over = towersOver(c, me.pos, 0)[0];
    if (over && c.recentlyHurt(0.8) && over.order.type === 'attack' && over.order.target === me && !(c.target && c.target.hp < c.attackDps(c.target) * 1.5)) return 0.93;
    if (near.length && c.hp < 0.4 && (c.ratio < 1.5 || c.recentlyHurt(1.5))) return 0.9;
    if (near.length && c.ratio < 0.62 && b.brain.plan.type !== 'defend') return 0.88;
    if (near.length && c.ratio < 0.8 && c.recentlyHurt(2)) return 0.8;
    // Unseen enemies while deep in their territory: respect the map.
    const deep = c.game.age > 420 && dist(me.pos, c.game.map.ancients[1 - me.team]) < 7600 && c.allies.length < 2;
    if (deep && b.brain.plan.type !== 'push') { const missing = c.game.heroes.filter((h) => h.team !== me.team && h.alive && !c.game.vision.canSee(me.team, h)).length; if (missing >= 4) return 0.62; }
    return 0;
  }
  run(c: BotContext, b: BotController): void {
    const me = c.me, near = c.enemies.filter((e) => dist(e.pos, me.pos) < 1200);
    c.retreating = true;
    if (me.inFountain) { b.moveTo(toward(c.home, { x: 0, y: 0 }, 200)); return; }
    if (this.healing && !near.length && !c.recentlyHurt(3) && dist(me.pos, c.home) > 5000 && me.inventory.waystone.ready()) { b.cast(me.inventory.waystone, { point: { ...c.home } }); return; }
    b.moveTo(c.home);
  }
}

// ---------------------------------------------------------------- fighting heroes
export class FightMode implements BotMode {
  readonly id = 'fight';
  desire(c: BotContext, b: BotController): number {
    const me = c.me;
    c.target = this.choose(c, b);
    const t = c.target;
    if (!t) return 0;
    const d = dist(t.pos, me.pos), reach = me.stats.attackRange + 550;
    const kill = c.burst(t) + c.attackDps(t) * 3.2, mates = c.allies.filter((a) => dist(a.pos, t.pos) < 1000);
    const together = kill + mates.reduce((s, a) => s + ((a.stats.damageMin + a.stats.damageMax) / 2 / a.stats.attackInterval) * 3 * (1 / (1 + 0.05 * Math.max(0, t.stats.armor))) + a.level * 22, 0);
    const dive = towersOver(c, t.pos, -40)[0];
    if (dive && c.game.age < 1800) { const safe = together > t.hp * 1.35 && c.hp > 0.6 && me.level >= 5 && d < 900; if (!safe && tanked(c, dive) < 2) return 0; }
    let want = 0;
    if (together > t.hp) want = 0.86;
    else if (c.ratio > 1.35 - me.def.aggression * 0.4) want = 0.6 + Math.min(0.2, (c.ratio - 1) * 0.2);
    if (mates.some((m) => m.lastAttackedHero && c.game.time - m.lastAttackedHeroAt < 1.5) && c.ratio > 0.8) want = Math.max(want, 0.8);
    if (c.recentlyHurt(1.5) && d < 700 && c.ratio > 0.85) want = Math.max(want, 0.72);
    const plan = b.brain.plan.type;
    if (plan === 'defend' || plan === 'push' || plan === 'boss') want = c.ratio > 0.8 ? Math.max(want, 0.78) : want;
    if (d > reach && !mates.length && want < 0.85) want -= 0.25;
    if (d > 1300) want -= 0.15;
    if (t.hasFlag(Flag.Stunned | Flag.Rooted) && c.ratio > 0.7) want += 0.1;
    return want;
  }
  private choose(c: BotContext, b: BotController): Hero | null {
    let best: Hero | null = null, bs = -Infinity;
    for (const e of c.enemies) {
      if (e.hasFlag(Flag.Invulnerable)) continue;
      const d = dist(e.pos, c.me.pos), ttk = e.hp / Math.max(20, c.attackDps(e));
      const focus = c.allies.filter((a) => a.lastAttackedHero === e && c.game.time - a.lastAttackedHeroAt < 2).length;
      const s = 6 / (1 + ttk * 0.35) - Math.max(0, d - c.me.stats.attackRange) / 260 + focus * 1.2 + power(e) / 900 + (e === b.lastTarget ? 0.8 : 0) + (e.caster.channel ? 2 : 0) + (1 - e.hp / e.stats.maxHp) * 2.5;
      if (s > bs) { bs = s; best = e; }
    }
    return best;
  }
  run(c: BotContext, b: BotController): void {
    const me = c.me, t = c.target!;
    c.fighting = true; b.lastTarget = t;
    const d = dist(t.pos, me.pos), range = me.stats.attackRange + me.radius + t.radius;
    const swinging = me.attacker.swinging, wait = me.attacker.readyIn;
    if (!swinging && wait > 0.18 && me.isRanged) {
      // Step back from brawlers between shots, close in on runners.
      const brawler = c.enemies.find((e) => !e.isRanged && dist(e.pos, me.pos) < 330);
      if (brawler) { b.moveTo(toward(me.pos, brawler.pos, -260)); return; }
      if (d > range * 0.75) { b.moveTo(toward(me.pos, t.pos, 200)); return; }
    }
    if (!swinging && wait > 0.18 && !me.isRanged && t.mover.moving && d > range * 0.8) { b.moveTo(c.predict(t, 0.4)); return; }
    b.attack(t);
  }
}

// ---------------------------------------------------------------- last hits
/** Health a creep will have when my attack lands, judging by who is hitting it. */
function forecast(c: BotContext, u: Unit): { hp: number; eta: number } {
  const me = c.me, s = me.stats, flight = me.isRanged ? dist(me.pos, u.pos) / me.base.projectileSpeed : 0;
  const eta = Math.max(0, me.attacker.readyIn) + me.base.attackPoint / (s.attackSpeed / 100) + flight + 0.05;
  let dps = 0;
  for (const a of c.game.unitsInRadius(u.pos, 750, (x) => x.team !== u.team && (x.kind === 'creep' || x.kind === 'tower') && x.attacker.target === u)) dps += (((a.stats.damageMin + a.stats.damageMax) / 2) * attackScale(a, u) * (1 - (0.06 * u.stats.armor) / (1 + 0.06 * u.stats.armor))) / a.stats.attackInterval;
  return { hp: u.hp - dps * eta * 0.85, eta };
}
export function lastHit(c: BotContext, b: BotController, reach = 350): boolean {
  const me = c.me, s = me.stats, err = 1 - c.difficulty.lastHitError * c.game.rng.next();
  let best: Unit | null = null, bs = -Infinity;
  for (const u of c.game.unitsInRadius(me.pos, s.attackRange + reach, (x) => x.kind === 'creep')) {
    const foe = u.team !== me.team;
    if (!foe && (!me.attacker.canDeny(u) || c.hp < 0.4)) continue;
    if (foe && !me.attacker.canTarget(u)) continue;
    const hit = c.physOn(u, s.damageMin) * attackScale(me, u) * err, f = forecast(c, u);
    if (f.hp > hit || f.hp < -hit * 0.6) continue;
    const over = towersOver(c, u.pos, -250)[0];
    if (over && tanked(c, over) < 2) continue;
    const v = (foe ? 10 : 3) + (u.visual.endsWith('siege') ? 4 : 0) + (u.isRanged ? 2 : 0) - dist(u.pos, me.pos) / 200;
    if (v > bs) { bs = v; best = u; }
  }
  if (!best) return false;
  b.attack(best);
  return true;
}
/** A creep that is nearly in last-hit range: walk up to it early. */
function approachDying(c: BotContext, b: BotController): boolean {
  const me = c.me, dying = c.creeps.filter((u) => u.kind === 'creep' && u.hp < c.physOn(u, me.stats.damageMin) * 2.4).sort((a, z) => a.hp - z.hp)[0];
  if (!dying || me.attacker.inRange(dying)) return false;
  if (towersOver(c, dying.pos, -200).length) return false;
  b.moveTo(toward(dying.pos, me.pos, me.stats.attackRange * 0.85));
  return true;
}

export class LaneMode implements BotMode {
  readonly id = 'lane';
  desire(c: BotContext, b: BotController): number { return b.brain.plan.type === 'lane' ? 0.4 : 0; }
  run(c: BotContext, b: BotController): void {
    const me = c.me, lane = b.brain.laneOf(me), line = b.brain.path(lane), front = b.brain.front(lane), support = me.def.role === 'support' || me.def.role === 'roamer';
    c.farming = true;
    if (c.game.time < 3) { const t1 = c.game.towers.find((t) => t.team === me.team && t.lane === lane && t.tier === 1); if (t1) b.moveTo(pointOn(line, shareOn(line, t1.pos) + 0.02)); return; }
    if (dist(me.pos, front.pos) > 4200 && b.travel(front.pos)) return;
    const back = me.isRanged ? 0.022 : 0.012, danger = c.enemies.length > c.allies.length + 1 ? 0.03 : 0;
    const post = pointOn(line, Math.max(0.05, front.share - back - danger - (support ? 0.008 : 0)));
    if (dist(me.pos, front.pos) > 1400) { b.moveTo(post); return; }
    // Supports leave farm to their core while one is there.
    const core = support && c.allies.some((a) => (a.def.role === 'carry' || a.def.role === 'offlane') && dist(a.pos, me.pos) < 900);
    if (!core && (lastHit(c, b) || approachDying(c, b))) return;
    if (core && c.creeps.length && denyOnly(c, b)) return;
    if (this.harass(c, b)) return;
    if (dist(me.pos, post) > 140) b.moveTo(post); else b.hold();
  }
  private harass(c: BotContext, b: BotController): boolean {
    const me = c.me, e = c.enemies[0];
    if (!e || c.hp < 0.5 || me.attacker.readyIn > 0.05 || c.ratio < 0.8) return false;
    const d = dist(e.pos, me.pos) - me.radius - e.radius;
    if (d > me.stats.attackRange + (me.isRanged ? 60 : 180)) return false;
    if (towersOver(c, me.pos, 150).length || towersOver(c, e.pos, -120).length) return false;
    const angry = c.creeps.filter((u) => u.kind === 'creep' && dist(u.pos, me.pos) < 480).length;
    if (angry > (me.level < 6 ? 2 : 4)) return false;
    b.attack(e);
    return true;
  }
}
function denyOnly(c: BotContext, b: BotController): boolean {
  const me = c.me, u = c.game.unitsInRadius(me.pos, me.stats.attackRange + 200, (x) => x.kind === 'creep' && x.team === me.team && me.attacker.canDeny(x) && forecast(c, x).hp < c.physOn(x, me.stats.damageMin))[0];
  if (!u) return false;
  b.attack(u);
  return true;
}

// ---------------------------------------------------------------- farming the map
export class FarmMode implements BotMode {
  readonly id = 'farm';
  desire(c: BotContext): number { return c.game.time > 240 ? 0.3 : 0.1; }
  run(c: BotContext, b: BotController): void {
    const me = c.me, g = c.game; c.farming = true;
    // Finish what is in front of us.
    const wave = c.creeps.filter((u) => u.kind === 'creep' && !towersOver(c, u.pos, -150).some((t) => tanked(c, t) < 2));
    if (wave.length) { if (!lastHit(c, b, 500)) b.attackMove(wave.sort((a, z) => dist(a.pos, me.pos) - dist(z.pos, me.pos))[0].pos); return; }
    const beasts = c.creeps.filter((u) => u.kind === 'neutral');
    if (beasts.length && c.hp > 0.45) { b.attack(beasts.sort((a, z) => a.hp - z.hp)[0]); return; }

    type Spot = { pos: Vec2; score: number };
    const spots: Spot[] = [], taken = (p: Vec2) => g.heroes.some((h) => h !== me && h.team === me.team && h.alive && dist(h.pos, p) < 1100);
    const support = me.def.role === 'support' || me.def.role === 'roamer';
    for (const lane of LANES) {
      const f = b.brain.front(lane), deep = f.share > (g.age > 1500 ? 0.62 : 0.55);
      if (deep && c.allies.length < 2) continue;
      const line = b.brain.path(lane), post = pointOn(line, f.share - 0.02);
      const n = g.unitsInRadius(f.pos, 900, (u) => u.kind === 'creep' && u.team !== me.team).length;
      const lure = 170 + n * 45 + (0.5 - f.share) * 300;
      spots.push({ pos: post, score: lure / (6 + dist(me.pos, post) / me.stats.moveSpeed) * (taken(post) ? (support ? 0.7 : 0.35) : 1) });
    }
    const tiers: CampTier[] = me.level >= 13 ? ['small', 'medium', 'large', 'ancient', 'guardian'] : me.level >= 11 ? ['small', 'medium', 'large', 'ancient'] : me.level >= 7 ? ['small', 'medium', 'large'] : ['small', 'medium'];
    const camp = g.jungle.nearestCamp(me.pos, me.team, tiers);
    if (camp && c.hp > 0.5) spots.push({ pos: camp.pos, score: 210 / (9 + dist(me.pos, camp.pos) / me.stats.moveSpeed) * (taken(camp.pos) ? 0.3 : 1) });
    const best = spots.sort((a, z) => z.score - a.score)[0];
    if (!best) { b.moveTo(pointOn(b.brain.path('mid'), 0.3)); return; }
    if (dist(me.pos, best.pos) > 5500 && b.travel(best.pos)) return;
    b.moveTo(best.pos);
  }
}

// ---------------------------------------------------------------- team objectives
export class PushMode implements BotMode {
  readonly id = 'push';
  desire(c: BotContext, b: BotController): number {
    if (b.brain.plan.type === 'push') return c.hp > 0.4 ? 0.58 : 0.2;
    // Alone at an exposed building with creeps in front: take the free damage.
    const t = this.free(c);
    return t && c.game.age > 420 ? 0.45 : 0;
  }
  private free(c: BotContext): Unit | null {
    if (c.enemies.length > c.allies.length || c.hp < 0.45) return null;
    const near = c.game.unitsInRadius(c.me.pos, 1300, (u) => u.isStructure && u.kind !== 'fountain' && u.team !== c.me.team && u.targetable);
    return near.find((t) => (t.kind !== 'tower' ? !towersOver(c, t.pos, 0).length || tanked(c, t) >= 2 : tanked(c, t) >= 2)) ?? null;
  }
  run(c: BotContext, b: BotController): void {
    const me = c.me, plan = b.brain.plan; c.pushing = true;
    const open = c.game.unitsInRadius(me.pos, 1200, (u) => u.isStructure && u.kind !== 'fountain' && u.team !== me.team && u.targetable)
      .sort((x, y) => priority(y) - priority(x) || dist(x.pos, me.pos) - dist(y.pos, me.pos))[0];
    const mates = c.allies.length + 1, cover = open ? tanked(c, open) : 0;
    const strong = mates >= 3 && c.ratio >= 1.4 && me.level >= 12;
    if (open && (cover >= 1 || strong || open.kind !== 'tower')) {
      const guard = towersOver(c, me.pos, 0).find((t) => t.order.type === 'attack' && t.order.target === me);
      if (!(guard && c.hp < 0.55)) { c.attackingStructure = me.attacker.inRange(open, 100); b.attack(open); return; }
    }
    const creep = c.creeps.find((u) => u.kind === 'creep');
    if (creep && !towersOver(c, creep.pos, -200).some((t) => tanked(c, t) < 1)) { if (!lastHit(c, b, 300)) b.attackMove(creep.pos); return; }
    if (plan.type !== 'push') { b.hold(); return; }
    const line = b.brain.path(plan.lane), share = b.brain.front(plan.lane).share, meet = pointOn(line, share - 0.03);
    if (dist(me.pos, meet) > 5000 && b.travel(meet)) return;
    if (towersOver(c, meet, 60).length && !strong) { b.moveTo(pointOn(line, share - 0.07)); return; }
    b.moveTo(meet);
  }
}
const priority = (u: Unit) => (u.kind === 'ancient' ? 4 : u.kind === 'barracks' ? 2 : 3);

export class DefendMode implements BotMode {
  readonly id = 'defend';
  desire(c: BotContext, b: BotController): number { return b.brain.plan.type === 'defend' && c.hp > 0.35 ? 0.66 : 0; }
  run(c: BotContext, b: BotController): void {
    const plan = b.brain.plan; if (plan.type !== 'defend') return;
    c.pushing = true;
    if (dist(c.me.pos, plan.pos) > 3600 && b.travel(plan.pos)) return;
    const foe = c.creeps.find((u) => u.kind === 'creep' && dist(u.pos, plan.pos) < 1300);
    if (foe) { if (!lastHit(c, b, 400)) b.attackMove(foe.pos); return; }
    b.moveTo(plan.pos);
  }
}
export class BossMode implements BotMode {
  readonly id = 'boss';
  desire(c: BotContext, b: BotController): number { return b.brain.plan.type === 'boss' && c.hp > 0.35 ? 0.64 : 0; }
  run(c: BotContext, b: BotController): void {
    const plan = b.brain.plan; if (plan.type !== 'boss' || !plan.boss.alive) return; const boss = plan.boss;
    const ready = c.game.heroes.filter((h) => h.team === c.me.team && h.alive && dist(h.pos, boss.pos) < 1500).length;
    if (dist(c.me.pos, boss.pos) > 6500 && b.travel(boss.pos)) return;
    if (ready >= 4 || boss.hp < boss.stats.maxHp * 0.7) { c.attackingStructure = true; if (c.me.attacker.canTarget(boss)) b.attack(boss); else b.moveTo(boss.pos); }
    else b.moveTo(toward(boss.pos, { x: 0, y: 0 }, 750));
  }
}
/** Goes with the crew the captain picked. They gather out of sight and jump together. */
export class RaidMode implements BotMode {
  readonly id = 'raid';
  desire(c: BotContext, b: BotController): number {
    const r = b.brain.raids.raid; if (!r || !r.crew.has(c.me) || c.hp < 0.4) return 0;
    return dist(c.me.pos, r.pos) > 250 ? 0.63 : 0;
  }
  run(c: BotContext, b: BotController): void {
    const r = b.brain.raids.raid!, me = c.me, d = dist(me.pos, r.pos);
    if (!r.ready && d < WAIT + 150) { if (d < WAIT - 150) b.moveTo(toward(me.pos, r.pos, -300)); else b.hold(); return; }
    const visible = c.game.vision.canSee(me.team, r.target);
    b.moveTo(r.ready ? (visible ? c.predict(r.target, Math.min(1.5, d / me.stats.moveSpeed / 2)) : r.pos) : toward(r.pos, me.pos, WAIT));
  }
}
const WAIT = 1250;
/** Runs to help a teammate whose fight can be turned, or to finish an exposed enemy. */
export class GankMode implements BotMode {
  readonly id = 'gank';
  private goal: Vec2 | null = null;
  private until = 0;
  desire(c: BotContext, b: BotController): number {
    const me = c.me, g = c.game;
    if (c.hp < 0.6 || c.mana < 0.3 || g.time < 180 || c.enemies.length) return 0;
    if (this.goal && g.time < this.until && dist(me.pos, this.goal) > 300) return 0.52;
    this.goal = null;
    const roams = me.def.role === 'roamer' || me.def.role === 'mid' || g.age > LATE;
    const reach = roams ? 4200 : 2300;
    if (me.level < 5) return 0;
    let best = 0;
    for (const e of g.heroes) {
      if (e.team === me.team || !e.alive || !g.vision.canSee(me.team, e) || dist(e.pos, me.pos) > reach) continue;
      if (g.towers.some((t) => t.team === e.team && t.alive && dist(t.pos, e.pos) < 1000)) continue;
      const mates = g.heroes.filter((h) => h.team === me.team && h.alive && dist(h.pos, e.pos) < 1600), foes = g.heroes.filter((h) => h.team === e.team && h.alive && g.vision.canSee(me.team, h) && dist(h.pos, e.pos) < 1600);
      const r = (power(me) + mates.reduce((s, h) => s + power(h), 0)) / Math.max(1, foes.reduce((s, h) => s + power(h), 0));
      const s = r - dist(e.pos, me.pos) / 5200 + (1 - e.hp / e.stats.maxHp);
      if (r > 1.35 && s > 1 && s > best) { best = s; this.goal = { ...e.pos }; this.until = g.time + 14; }
    }
    void b;
    return this.goal ? 0.52 : 0;
  }
  run(c: BotContext, b: BotController): void { b.moveTo(this.goal!); }
}
const LATE = 900;

export class RuneMode implements BotMode {
  readonly id = 'rune';
  private rune: { pos: Vec2 } | null = null;
  desire(c: BotContext): number {
    const me = c.me, g = c.game;
    if (c.hp < 0.4 || (c.enemies.length && c.ratio < 1)) return 0;
    let best: { pos: Vec2; type: string } | null = null, bd = Infinity;
    for (const r of g.runes.active) {
      const reach = r.type === 'bounty' ? 2300 : me.def.role === 'mid' ? 3200 : 1600, d = dist(r.pos, me.pos);
      if (d < reach && d < bd && !g.heroes.some((h) => h !== me && h.team === me.team && h.alive && dist(h.pos, r.pos) < d)) { bd = d; best = r; }
    }
    this.rune = best;
    return best ? 0.5 : 0;
  }
  run(_c: BotContext, b: BotController): void { b.moveTo(this.rune!.pos); }
}
export class WardMode implements BotMode {
  readonly id = 'ward';
  private spot: Vec2 | null = null;
  private next = 40;
  desire(c: BotContext): number {
    const me = c.me, g = c.game, item = me.inventory.find('watcher');
    if (!item || g.time < this.next || c.enemies.length || c.hp < 0.5) return 0;
    const free = g.map.wardSpots.filter((p) => dist(p, me.pos) < 4200 && !g.units.some((u) => u.kind === 'ward' && u.alive && u.team === me.team && dist(u.pos, p) < 1500));
    this.spot = free.sort((a, b) => dist(a, me.pos) - dist(b, me.pos))[0] ?? null;
    return this.spot ? 0.48 : 0;
  }
  run(c: BotContext, b: BotController): void {
    const item = c.me.inventory.find('watcher')!, p = this.spot!;
    if (dist(c.me.pos, p) < 480 && item.ability!.ready()) { b.cast(item.ability!, { point: p }); this.next = c.game.time + 45; } else b.moveTo(p);
  }
}
export type { LaneId };
export const isNeutral = (u: Unit) => u.team === Team.Neutral;

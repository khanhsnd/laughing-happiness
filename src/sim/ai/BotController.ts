import type { Ability, CastTarget } from '../abilities/Ability';
import type { Hero } from '../units/Hero';
import type { Controller, Unit } from '../units/Unit';
import { dist, type Vec2 } from '../core/math';
import { Waystone } from '../items/actives';
import { BotContext } from './BotContext';
import type { Difficulty } from './Difficulty';
import { Dodger } from './Dodger';
import { BossMode, DefendMode, FarmMode, FightMode, GankMode, LaneMode, PushMode, RaidMode, RetreatMode, RuneMode, WardMode, type BotMode } from './modes';
import { Shopper } from './Shopper';
import { Skiller } from './Skiller';
import type { TeamBrain } from './TeamBrain';

/** Plays one hero through the same orders a person gives: move, attack, cast, buy. */
export class BotController implements Controller {
  readonly context: BotContext;
  lastTarget: Hero | null = null;
  mode: BotMode | null = null;
  private readonly modes: BotMode[];
  private readonly shopper: Shopper; private readonly skiller: Skiller; private readonly dodger = new Dodger();
  private thinkIn: number;

  constructor(readonly hero: Hero, readonly brain: TeamBrain, readonly difficulty: Difficulty) {
    this.context = new BotContext(hero, difficulty);
    this.shopper = new Shopper(hero); this.skiller = new Skiller(hero);
    this.modes = [new RetreatMode(), new FightMode(), new DefendMode(), new BossMode(), new PushMode(), new RaidMode(), new GankMode(), new RuneMode(), new WardMode(), new LaneMode(), new FarmMode()];
    this.thinkIn = hero.game.rng.range(0, difficulty.think);
  }

  update(dt: number): void {
    this.skiller.update(); this.shopper.update(dt);
    const h = this.hero;
    if (!h.alive) { this.considerBuyback(); return; }
    this.thinkIn -= dt;
    if (this.thinkIn > 0) return;
    this.thinkIn = this.difficulty.think * h.game.rng.range(0.85, 1.15);
    this.think();
  }

  private think(): void {
    const h = this.hero, c = this.context;
    c.fighting = c.retreating = c.pushing = c.farming = c.attackingStructure = false;
    c.refresh();
    if (h.caster.channel) { if (h.caster.channel.ability instanceof Waystone && c.recentlyHurt(1) && c.enemies.length && c.hp < 0.5) h.issue({ type: 'idle' }); return; }
    if (h.caster.busy) return;
    let best: BotMode | null = null, want = 0;
    for (const m of this.modes) { let d = m.desire(c, this); if (m === this.mode) d += 0.03; if (d > want) { want = d; best = m; } }
    this.mode = best;
    if (!best) return;
    // Modes set the flags skills look at, so note the order, then let skills override it.
    let chosen: (() => void) | null = null;
    this.defer = (fn) => { chosen = fn; };
    best.run(c, this);
    this.defer = null;
    const out = this.dodger.escape(c);
    if (this.useSkills(c)) return;
    if (out) { h.issue({ type: 'move', pos: out }); return; }
    (chosen as (() => void) | null)?.();
  }

  private useSkills(c: BotContext): boolean {
    const h = this.hero;
    if (h.attacker.swinging && c.fighting && c.target && c.target.hp < c.physOn(c.target, h.stats.damageMin)) return false;
    if (h.modifiers.some((m) => m.id === 'inkVeil' || m.id === 'shadowwalk') && c.fighting && c.target && dist(c.target.pos, h.pos) > 300) return false;
    for (const a of h.castables) {
      if (!a.ready()) continue;
      const t = a.botCast(c);
      if (!t || a.rejects(t)) continue;
      const at = t.unit?.pos ?? t.point;
      if (at && t.unit !== h && a.castRange > 0 && dist(at, h.pos) > a.castRange + 120) continue;
      h.issue({ type: 'cast', ability: a, target: t });
      return true;
    }
    return false;
  }
  private considerBuyback(): void {
    const h = this.hero, g = h.game;
    if (h.respawnIn < 25 || g.time < 1500 || this.brain.plan.type !== 'defend' || h.buybackIn > 0) return;
    const home = g.map.ancients[h.team as 0 | 1], foes = g.heroes.filter((e) => e.team !== h.team && e.alive && dist(e.pos, home) < 3200).length;
    if (foes >= 2) h.buyback();
  }

  // --- the vocabulary modes speak
  private defer: ((fn: () => void) => void) | null = null;
  private say(fn: () => void): void { if (this.defer) this.defer(fn); else fn(); }
  moveTo(p: Vec2): void { this.say(() => { const o = this.hero.order; if (o.type === 'move' && dist(o.pos, p) < 50) return; if (dist(this.hero.pos, p) > 25) this.hero.issue({ type: 'move', pos: { ...p } }); }); }
  attack(u: Unit): void { this.say(() => { const o = this.hero.order; if (o.type !== 'attack' || o.target !== u) this.hero.issue({ type: 'attack', target: u }); }); }
  attackMove(p: Vec2): void { this.say(() => { const o = this.hero.order; if (o.type !== 'attackMove' || dist(o.pos, p) > 200) this.hero.issue({ type: 'attackMove', pos: { ...p } }); }); }
  hold(): void { this.say(() => { if (this.hero.order.type === 'move' || this.hero.order.type === 'attack') this.hero.issue({ type: 'idle' }); }); }
  cast(a: Ability, t: CastTarget): void { this.say(() => { if (a.ready() && !a.rejects(t)) this.hero.issue({ type: 'cast', ability: a, target: t }); }); }
  /** Takes a Waystone when it saves a real walk. True if it was used. */
  travel(p: Vec2): boolean {
    const h = this.hero, w = h.inventory.waystone;
    if (!w.ready() || this.context.enemies.length) return false;
    const at = Waystone.anchor(h, p);
    if (dist(h.pos, p) - dist(at, p) < 3000) return false;
    this.cast(w, { point: at });
    return true;
  }
}

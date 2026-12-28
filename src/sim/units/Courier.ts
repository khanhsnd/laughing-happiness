import type { Game } from '../Game';
import { Flag, SIDE } from '../core/types';
import { dist, toward, type Vec2 } from '../core/math';
import { CREEP_BASE } from './Creep';
import type { Hero } from './Hero';
import { Unit } from './Unit';

/** Flies purchases from the base to its hero, and can be shot down on the way. */
export class Courier extends Unit {
  readonly kind = 'courier' as const;
  private state: 'home' | 'deliver' | 'return' = 'home';
  deadFor = 0;
  /** Its own perch beside the fountain, so five of them do not sit on one spot. */
  private readonly home: Vec2;

  constructor(game: Game, readonly hero: Hero) {
    super(game, { team: hero.team, pos: game.map.fountains[hero.team as 0 | 1], name: `Thú đưa đồ của ${hero.name}`, visual: `courier.${SIDE[hero.team]}`, radius: 20,
      base: { ...CREEP_BASE, maxHp: 90, moveSpeed: 420, dayVision: 300, nightVision: 300 } });
    const f = this.pos, n = game.units.filter((u) => u.kind === 'courier' && u.team === hero.team).length, a = Math.atan2(-f.y, -f.x) + (n - 2) * 0.4;
    this.home = { x: f.x + Math.cos(a) * 400, y: f.y + Math.sin(a) * 400 }; this.pos = { ...this.home }; this.facing = a;
    this.addModifier({ id: 'flying', flags: Flag.Phased, dispellable: false }, true);
  }
  /** Units per second right now. Couriers get quicker as the match goes on. */
  get speed(): number { return (this.stats.moveSpeed + this.game.time * 0.05) * this.game.pace.courier; }
  get carrying(): boolean { return this.alive && this.state === 'deliver'; }
  get returning(): boolean { return this.alive && this.state === 'return'; }

  tickCourier(dt: number): void {
    const home = this.home, h = this.hero; this.mover.moving = false;
    if (!this.alive) {
      this.deadFor -= dt;
      if (this.deadFor <= 0) { this.alive = true; this.state = 'home'; this.pos = { ...home }; this.invalidate(); this.hp = this.stats.maxHp; this.game.events.emit('unitSpawned', { unit: this }); }
      return;
    }
    if (this.state === 'home') { if (h.alive && !h.inFountain && h.inventory.deliverable()) this.state = 'deliver'; else return; }
    if (this.state === 'deliver') {
      if (!h.alive || !h.inventory.deliverable()) this.state = 'return';
      else if (dist(this.pos, h.pos) < 150) { h.inventory.collectStash(); this.state = 'return'; }
    }
    if (this.state === 'return' && dist(this.pos, home) < 60) { this.state = 'home'; return; }
    const goal = this.state === 'deliver' ? h.pos : home;
    this.facing = Math.atan2(goal.y - this.pos.y, goal.x - this.pos.x);
    this.pos = toward(this.pos, goal, Math.min(dist(this.pos, goal), this.speed * dt));
    this.mover.moving = true;
  }
  protected override onDeath(): void { this.deadFor = 60 + this.hero.level * 5; }
  protected override act(): void {}
}

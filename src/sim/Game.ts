import { EventBus } from './core/EventBus';
import { NavGrid } from './core/NavGrid';
import { SpatialHash } from './core/SpatialHash';
import { Rng, type Vec2 } from './core/math';
import { Team, TEAM_NAMES } from './core/types';
import { dealDamage, type DamageSpec } from './combat/damage';
import { Projectile, type ProjectileSpec } from './combat/Projectile';
import { Zone, type ZoneSpec } from './combat/Zone';
import type { MapDefinition } from './map/MapDefinition';
import { RiverCrossing } from './map/RiverCrossing';
import { Ancient, Barracks, Fountain, Tower } from './units/Building';
import { Courier } from './units/Courier';
import { Hero, type HeroDef } from './units/Hero';
import { NeutralCreep } from './units/Creep';
import type { Unit } from './units/Unit';
import { BossLair } from './systems/BossLair';
import { Economy } from './systems/Economy';
import { Echoes } from './systems/Echoes';
import { Jungle } from './systems/Jungle';
import { Runes } from './systems/Runes';
import { Shop } from './systems/Shop';
import type { System } from './systems/System';
import { PACES, type Pace } from './Pace';
import { Vision } from './systems/Vision';
import { WaveSpawner } from './systems/WaveSpawner';

export const TICK = 1 / 30;
export const PREP_TIME = 30;
const DAY_LENGTH = 300;

export interface MatchConfig { mountain: HeroDef[]; deep: HeroDef[]; seed?: number; map?: MapDefinition; pace?: Pace['id'] }

/** One match. Knows nothing about rendering, input or who controls the heroes. */
export class Game {
  readonly events = new EventBus();
  readonly map: MapDefinition;
  readonly nav: NavGrid;
  readonly rng: Rng;
  readonly pace: Pace;
  readonly dt = TICK;
  /** Seconds since the first creep wave. Negative while preparing. */
  time = -PREP_TIME;
  winner: Team | null = null;

  units: Unit[] = [];
  readonly heroes: Hero[] = [];
  neutrals: NeutralCreep[] = [];
  readonly towers: Tower[] = [];
  readonly barracks: Barracks[] = [];
  readonly ancients: Ancient[] = [];
  readonly projectiles: Projectile[] = [];
  readonly zones: Zone[] = [];
  readonly glyphReadyAt: [number, number] = [0, 0];

  readonly vision: Vision;
  readonly waves: WaveSpawner;
  readonly jungle: Jungle;
  readonly lair: BossLair;
  readonly runes: Runes;
  readonly shop: Shop;
  private readonly systems: System[];
  private readonly hash: SpatialHash;
  private readonly delayed: { at: number; fn: () => void }[] = [];

  private lastId = 0;
  /** Counted per match, so the same seed always plays out the same way. */
  newId(): number { return ++this.lastId; }

  constructor(config: MatchConfig) {
    this.map = config.map ?? new RiverCrossing();
    this.pace = PACES[config.pace ?? 'normal'];
    this.rng = new Rng(config.seed ?? 1);
    this.nav = new NavGrid(this.map);
    this.hash = new SpatialHash(this.map.half);
    this.vision = new Vision(this);
    this.waves = new WaveSpawner(this); this.jungle = new Jungle(this); this.lair = new BossLair(this); this.runes = new Runes(this); this.shop = new Shop(this);
    this.systems = [this.waves, this.jungle, this.lair, this.runes, this.shop, new Economy(this), new Echoes(this)];
    this.buildBases();
    for (const [team, defs] of [[Team.Mountain, config.mountain], [Team.Deep, config.deep]] as const) {
      const f = this.map.fountains[team];
      defs.forEach((d, i) => {
        const h = new Hero(this, d, { x: f.x * 0.93 + (i - 2) * 90, y: f.y * 0.93 + (i - 2) * 90 }, team);
        this.heroes.push(h); this.add(h);
        h.courier = new Courier(this, h); this.add(h.courier);
      });
    }
    this.hash.rebuild(this.units);
  }

  private buildBases(): void {
    for (const team of [Team.Mountain, Team.Deep] as const) {
      this.add(new Fountain(this, team, this.map.fountains[team]));
      const towers = this.map.towers.filter((t) => t.team === team).sort((a, b) => a.tier - b.tier);
      const mine: Tower[] = [];
      for (const t of towers) {
        const guards = t.tier === 1 ? [] : t.tier === 4 ? mine.filter((m) => m.tier === 3) : mine.filter((m) => m.lane === t.lane && m.tier === t.tier - 1);
        const tower = new Tower(this, team, t.pos, t.lane, t.tier, guards);
        mine.push(tower); this.towers.push(tower); this.add(tower);
      }
      for (const b of this.map.barracks) {
        if (b.team !== team) continue;
        const bar = new Barracks(this, team, b.pos, b.lane, b.ranged, mine.filter((m) => m.tier === 3 && m.lane === b.lane));
        this.barracks.push(bar); this.add(bar);
      }
      const a = new Ancient(this, team, this.map.ancients[team], mine.filter((m) => m.tier === 4));
      this.ancients.push(a); this.add(a);
    }
  }

  // --- world queries and changes
  add(u: Unit): void { this.units.push(u); if (u instanceof NeutralCreep) this.neutrals.push(u); this.events.emit('unitSpawned', { unit: u }); }
  unitsInRadius(p: Vec2, r: number, test?: (u: Unit) => boolean): Unit[] { return this.hash.query(p, r, test); }
  damage(spec: DamageSpec): number { return dealDamage(spec); }
  spawnProjectile(spec: ProjectileSpec): Projectile { const p = new Projectile(this, spec); this.projectiles.push(p); this.events.emit('projectileSpawned', { projectile: p }); return p; }
  spawnZone(spec: ZoneSpec): Zone { const z = new Zone(this, spec); this.zones.push(z); this.events.emit('zoneSpawned', { zone: z }); return z; }
  /** Runs `fn` after `seconds` of game time. */
  after(seconds: number, fn: () => void): void { this.delayed.push({ at: this.time + seconds, fn }); }
  heroesOf(team: Team): Hero[] { return this.heroes.filter((h) => h.team === team); }

  /** How mature the match is, in seconds of a normal match. */
  get age(): number { return this.time * this.pace.aging; }
  get isDay(): boolean { return this.time < 0 || Math.floor(this.time / DAY_LENGTH) % 2 === 0; }
  /** 0 at noon, 1 at midnight, with a soft change at dusk and dawn. */
  get night(): number {
    if (this.time < 0) return 0;
    const t = this.time % (DAY_LENGTH * 2), fade = 12;
    if (t < DAY_LENGTH) return this.time < DAY_LENGTH ? 0 : Math.max(0, 1 - t / fade);
    return Math.min(1, (t - DAY_LENGTH) / fade);
  }
  /** Makes a team's buildings untouchable for a few seconds. */
  fortify(team: Team): boolean {
    if (team === Team.Neutral || this.time < this.glyphReadyAt[team]) return false;
    this.glyphReadyAt[team] = this.time + 300;
    for (const b of [...this.towers, ...this.barracks, ...this.ancients]) if (b.team === team) b.fortifiedUntil = this.time + 6;
    this.events.emit('announce', { text: `${TEAM_NAMES[team]} vừa gia cố công trình`, team, tone: 'neutral' });
    return true;
  }

  step(): void {
    if (this.winner !== null) return;
    const dt = TICK;
    this.time += dt;
    this.hash.rebuild(this.units);
    this.vision.update();
    for (const s of this.systems) s.update(dt);
    for (let i = this.delayed.length - 1; i >= 0; i--) if (this.delayed[i].at <= this.time) { const [d] = this.delayed.splice(i, 1); d.fn(); }
    for (const u of [...this.units]) if (u instanceof Courier) u.tickCourier(dt); else u.update(dt);
    this.separate();
    for (const p of [...this.projectiles]) p.update(dt);
    for (const z of [...this.zones]) z.update(dt);
    this.sweep();
    const fallen = this.ancients.find((a) => !a.alive);
    if (fallen) { this.winner = fallen.team === Team.Mountain ? Team.Deep : Team.Mountain; this.events.emit('gameOver', { winner: this.winner }); }
  }

  /** Units gently push each other apart instead of blocking. */
  private separate(): void {
    for (const u of this.units) {
      if (!u.alive || u.isStructure || u.kind === 'courier' || u.kind === 'ward' || u.kind === 'boss' || u.mover.isForced) continue;
      if ((u.id + Math.round(this.time * 30)) % 2) continue;
      for (const o of this.hash.query(u.pos, 26)) {
        if (o === u || o.isStructure || o.kind === 'courier' || o.kind === 'ward' || o.mover.isForced) continue;
        const dx = u.pos.x - o.pos.x, dy = u.pos.y - o.pos.y, d = Math.hypot(dx, dy) || 1, gap = (u.radius + o.radius) * 0.95 - d;
        if (gap <= 0) continue;
        const k = Math.min(6, gap * 0.35), p = { x: u.pos.x + (dx / d) * k + (u.id % 3) - 1, y: u.pos.y + (dy / d) * k };
        if (this.nav.isFree(p)) u.pos = p;
      }
    }
  }

  private sweep(): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) if (this.projectiles[i].done) this.events.emit('projectileRemoved', { projectile: this.projectiles.splice(i, 1)[0] });
    for (let i = this.zones.length - 1; i >= 0; i--) if (this.zones[i].done) this.events.emit('zoneRemoved', { zone: this.zones.splice(i, 1)[0] });
    if (this.units.some((u) => !u.alive && u.kind !== 'hero' && u.kind !== 'courier')) {
      const gone = this.units.filter((u) => !u.alive && u.kind !== 'hero' && u.kind !== 'courier');
      this.units = this.units.filter((u) => u.alive || u.kind === 'hero' || u.kind === 'courier');
      this.neutrals = this.neutrals.filter((u) => u.alive);
      for (const unit of gone) this.events.emit('unitRemoved', { unit });
    }
  }
}

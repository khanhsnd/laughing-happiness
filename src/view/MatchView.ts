import * as T from 'three';
import type { Match } from '../sim/Match';
import type { Projectile } from '../sim/combat/Projectile';
import type { Unit } from '../sim/units/Unit';
import type { FxEvent } from '../sim/core/EventBus';
import type { Vec2 } from '../sim/core/math';
import type { Zone } from '../sim/combat/Zone';
import { Team } from '../sim/core/types';
import type { SkinRegistry } from '../skins/SkinRegistry';
import type { StackLibrary } from './stacks/StackLibrary';
import { StackRenderer } from './stacks/StackRenderer';
import { FxKit } from './fx/FxKit';
import { PixelPipeline } from './PixelPipeline';
import { Camera } from './Camera';
import { DEATH_TIME, UnitView } from './UnitView';
import { Scenery } from './world/Scenery';
import { Terrain, UNIT } from './world/Terrain';

interface Shot { p: Projectile; age: number; x: number; z: number; px: number; pz: number }

/** Draws a match. It listens to the simulation and asks the skin what each thing looks like; it knows no hero or spell by name. */
export class MatchView {
  readonly scene = new T.Scene(); readonly pipeline: PixelPipeline; readonly camera: Camera; readonly fx: FxKit;
  readonly units = new Map<number, UnitView>();
  readonly stacks: StackRenderer;
  private readonly terrain: Terrain; private readonly scenery: Scenery;
  private readonly shots = new Map<number, Shot>(); private readonly zones = new Map<number, { z: Zone; run: ((dt: number, age: number) => void) | void }>();
  private readonly runes = new Map<number, { type: string; pos: Vec2 }>();
  private time = 0; hovered: Unit | null = null; selected: Unit | null = null;
  /** Ground circle drawn while aiming. */
  aim: { range: number; at: Vec2; radius: number; ok: boolean; line: boolean } | null = null;
  private readonly aimMarks: { range: { kill(): void } | null; spot: { kill(): void } | null; key: string } = { range: null, spot: null, key: '' };

  private readonly marks: Record<'foe' | 'sel', { unit: Unit | null; decal: { kill(): void } | null }> = { foe: { unit: null, decal: null }, sel: { unit: null, decal: null } };

  constructor(canvas: HTMLCanvasElement, readonly match: Match, readonly skins: SkinRegistry, library: StackLibrary, readonly team: Team | null) {
    const g = match.game;
    this.terrain = new Terrain(g.map, skins.map); this.scene.add(this.terrain.group);
    this.scenery = new Scenery(g.map, skins.map, this.terrain);
    this.stacks = new StackRenderer(this.scene, library);
    const ground = (x: number, z: number) => this.terrain.heightAt(x, z);
    this.fx = new FxKit(this.scene, this.stacks, ground);
    this.pipeline = new PixelPipeline(canvas, g.map.half / UNIT); this.camera = new Camera(g.map.half / UNIT, ground);
    for (const u of g.units) this.add(u);
    this.listen();
  }

  /** Null shows both sides, for watching bots. */
  canSee(u: Unit): boolean { return this.team === null || this.match.game.vision.canSee(this.team, u); }
  private sees(p: Vec2): boolean { if (this.team === null) return true; const n = 96, h = this.match.game.map.half, i = Math.floor(((p.y + h) / (2 * h)) * n) * n + Math.floor(((p.x + h) / (2 * h)) * n); return this.match.game.vision.revealAll || this.match.game.vision.fog[this.team as 0 | 1][i] > 0; }
  private near(p: Vec2, margin = 700): boolean { return Math.abs(p.x - this.camera.x * UNIT) < this.camera.spanX * UNIT / 2 + margin && Math.abs(p.y - this.camera.z * UNIT) < this.camera.spanZ * UNIT / 2 + margin; }
  private add(u: Unit): void { const v = this.units.get(u.id); if (v) v.revive(); else this.units.set(u.id, new UnitView(u, this.skins, this.stacks)); }

  play(e: FxEvent): void { if (this.near(e.pos) || (e.to && this.near(e.to))) if (this.sees(e.pos) || (e.to && this.sees(e.to))) this.skins.effect(e.name)?.(this.fx, e); }

  private listen(): void {
    const ev = this.match.game.events;
    ev.on('unitSpawned', ({ unit }) => this.add(unit));
    ev.on('unitDied', ({ unit }) => { this.units.get(unit.id)?.die(); if (this.canSee(unit)) this.play({ name: unit.isStructure ? 'view.collapse' : unit.kind === 'hero' ? 'view.heroDeath' : 'view.death', pos: { ...unit.pos }, unit, radius: unit.radius * 1.4 }); });
    ev.on('attackStart', ({ unit, windup }) => this.units.get(unit.id)?.attack(windup));
    ev.on('castStart', ({ unit, ability }) => this.units.get(unit.id)?.cast(ability.castPoint));
    ev.on('damage', ({ target, source, amount }) => { if (amount > 3) this.units.get(target.id)?.hit(amount, (source?.pos.x ?? target.pos.x) / UNIT, (source?.pos.y ?? target.pos.y) / UNIT); });
    ev.on('attackLanded', ({ target }) => this.play({ name: 'view.hit', pos: { ...target.pos } }));
    ev.on('levelUp', ({ hero }) => { if (this.canSee(hero)) this.play({ name: 'view.levelUp', pos: { ...hero.pos }, unit: hero }); });
    ev.on('fx', (e) => { if (e.unit && !e.unit.isStructure && e.unit.isEnemyOf({ team: this.team } as Unit) && !this.canSee(e.unit) && !this.sees(e.pos)) return; this.play(e); });
    ev.on('projectileSpawned', ({ projectile: p }) => { const x = p.pos.x / UNIT, z = p.pos.y / UNIT; this.shots.set(p.id, { p, age: 0, x, z, px: x, pz: z }); });
    ev.on('projectileRemoved', ({ projectile }) => this.shots.delete(projectile.id));
    ev.on('zoneSpawned', ({ zone }) => { this.zones.set(zone.id, { z: zone, run: this.skins.zone(zone.spec.visual)?.(this.fx, zone) }); });
    ev.on('zoneRemoved', ({ zone }) => this.zones.delete(zone.id));
    ev.on('runeSpawned', (r) => this.runes.set(r.id, r)); ev.on('runeTaken', (r) => this.runes.delete(r.id));
  }
  /** After each simulation step. */
  capture(): void { for (const v of this.units.values()) v.capture(); for (const s of this.shots.values()) { s.px = s.x; s.pz = s.z; s.x = s.p.pos.x / UNIT; s.z = s.p.pos.y / UNIT; } }

  /** Slides the camera onto a unit. A unit far outside the picture is not being drawn, so jump to where it really is. */
  follow(u: Unit, dt: number): void {
    const v = this.units.get(u.id), c = this.camera, x = u.pos.x / UNIT, z = u.pos.y / UNIT; if (!v?.onScreen) { c.x = x; c.z = z; return; }
    const k = Math.min(1, dt * 14); c.x += (v.x - c.x) * k; c.z += (v.z - c.z) * k;
  }
  private outline(u: Unit): number { return u === this.hovered ? 5 : u === this.match.player ? 4 : u.isStructure || u.team === Team.Neutral ? 3 : u.team + 1; }

  render(alpha: number, dt: number): void {
    const g = this.match.game, cam = this.camera, fx = this.fx; this.time += dt;
    fx.focus = { x: cam.x * UNIT, y: cam.z * UNIT };
    cam.width = this.pipeline.width; cam.height = this.pipeline.height; if (dt > 0) { cam.shakeX = (Math.random() - 0.5) * fx.shakeAmount; cam.shakeY = (Math.random() - 0.5) * fx.shakeAmount; } cam.update();
    this.stacks.begin(); fx.measure(this.camera.ppu, this.pipeline.width, this.pipeline.height); fx.update(dt); this.terrain.update(this.time);
    for (const { z, run } of this.zones.values()) if (run && this.near(z.pos, 900)) run(dt, z.age);
    const cover: { x: number; z: number }[] = [];
    for (const [id, v] of this.units) {
      const u = v.unit; v.seen = this.canSee(u);
      if (v.deadFor > DEATH_TIME) { if (u.kind !== 'hero' && u.kind !== 'courier') this.units.delete(id); continue; }
      v.onScreen = this.near(u.pos, u.isStructure ? 900 : 200) && (v.seen || v.deadFor >= 0);
      if (!v.onScreen) continue;
      v.draw(alpha, dt, fx, (x, z) => this.terrain.heightAt(x, z), this.outline(u)); if (u.kind === 'hero' && u.alive) cover.push(v);
    }
    for (const r of this.runes.values()) if (this.near(r.pos)) { const s = this.skins.rune(r.type), x = r.pos.x / UNIT, z = r.pos.y / UNIT, y = Math.max(-0.42, this.terrain.heightAt(x, z)); this.stacks.draw(s.stack, 'unit', { x, z, y: y + (s.hover ?? 0) + Math.sin(this.time * 2.4) * (s.bob ?? 0), rot: this.time * (s.spin ?? 0), frame: 0, scale: s.scale ?? 1, outline: 3 }, y); if (s.light && this.sees(r.pos)) fx.lights.push({ x, y: y + 1, z, radius: s.light.radius, r: s.light.color[0], g: s.light.color[1], b: s.light.color[2] }); }
    for (const s of this.shots.values()) this.drawShot(s, alpha, dt);
    this.scenery.draw(this.stacks, cam.x, cam.z, cam.spanX, cam.spanZ, this.time, cover);
    this.drawAim(); this.drawMarks();
    this.stacks.end();
    // Nearest and brightest first, in case there are more lights than fit.
    fx.lights.sort((a, b) => weight(b, cam) - weight(a, cam));
    const v = g.vision, t = this.team as 0 | 1 | null, dead = this.match.player && !this.match.player.alive ? 1 : 0;
    this.pipeline.render(this.scene, cam.three, { fog: t === null || v.revealAll ? null : v.fog[t], explored: t === null ? null : v.explored[t], night: g.night, time: this.time, lights: fx.lights, desaturate: dead * 0.75, ambientDay: this.skins.map.ambient.day, ambientNight: this.skins.map.ambient.night, moods: [this.skins.map.mood.mountain, this.skins.map.mood.deep], haze: this.skins.map.haze, flare: fx.flare, stroke: cam.stroke });
  }

  private drawShot(s: Shot, alpha: number, dt: number): void {
    s.age += dt; const p = s.p; if (!this.near(p.pos) || !this.sees(p.pos)) return;
    const k = this.skins.projectile(p.spec.visual), x = s.px + (s.x - s.px) * alpha, z = s.pz + (s.z - s.pz) * alpha, src = p.spec.source, h0 = k.height ?? (src.isStructure ? 4.6 : 0.95), h1 = p.linear ? h0 : 0.8;
    const total = p.spec.target ? Math.hypot(p.spec.target.pos.x - p.start.x, p.spec.target.pos.y - p.start.y) : 1, done = Math.min(1, Math.hypot(p.pos.x - p.start.x, p.pos.y - p.start.y) / Math.max(1, total)), g = Math.max(-0.42, this.terrain.heightAt(x, z)), y = g + h0 + (h1 - h0) * (p.linear ? 0 : done);
    const rot = k.spin ? s.age * k.spin : p.spec.dir ? Math.atan2(p.spec.dir.y, p.spec.dir.x) : Math.atan2((p.spec.target?.pos.y ?? 0) - p.pos.y, (p.spec.target?.pos.x ?? 0) - p.pos.x);
    if (k.stack) this.stacks.draw(k.stack, 'effect', { x, y, z, rot, frame: 0, scale: k.scale ?? 1, reveal: Math.min(1, s.age * 8 + 0.3) }, g);
    if (k.trail) { const want = (k.trailRate ?? 30) * dt, n = Math.floor(want) + (Math.random() < want % 1 ? 1 : 0); if (n) this.fx.burst({ pos: { x: x * UNIT, y: z * UNIT }, n, colors: k.trail, spread: Math.max(6, (p.spec.radius ?? 0) * 0.7), speed: 0.7, up: 1, gravity: 1.2, life: 0.45, size: 2.2, y: y - g }); }
    if (k.light) this.fx.lights.push({ x, y: y + 0.2, z, radius: k.light.radius, r: k.light.color[0], g: k.light.color[1], b: k.light.color[2] });
    k.update?.(this.fx, p, dt, s.age);
  }
  private drawAim(): void {
    const a = this.aim, m = this.aimMarks, me = this.match.player, key = a ? `${a.range}|${a.radius}|${a.ok}` : '';
    if (key !== m.key) {
      m.range?.kill(); m.spot?.kill(); m.range = m.spot = null; m.key = key;
      if (a && me) { if (a.range > 0 && a.range < 4000) m.range = this.fx.decal({ pos: () => me.pos, radius: a.range + me.radius, kind: 'select', a: 'aca491' }); if (a.radius > 0) m.spot = this.fx.decal({ pos: () => this.aim?.at ?? me.pos, radius: a.radius, kind: 'select', a: a.ok ? 'ffe08a' : 'ff5a3c' }); }
    }
  }

  /**
   * The unit under a game pixel, or the closest one within `grace` pixels of its body.
   * A direct hit beats a near miss, and small things win over larger ones behind them.
   */
  pick(px: number, py: number, test: (u: Unit) => boolean = () => true, grace = 0): Unit | null {
    let best: Unit | null = null, bs = Infinity; const ppu = this.camera.ppu;
    for (const v of this.units.values()) {
      const u = v.unit; if (!v.onScreen || v.deadFor >= 0 || !u.alive || !test(u)) continue;
      const foot = this.camera.project(v.x, v.y, v.z), w = Math.max(6, v.radius * ppu * 1.1), h = Math.min(v.top, 4.5) * ppu * 0.71;
      const off = Math.hypot(Math.max(0, Math.abs(px - foot.x) - w), Math.max(0, py - foot.y - w * 0.6, foot.y - h - 4 - py)); if (off > (u.isStructure ? 0 : grace)) continue;
      const s = off * 6 + Math.abs(px - foot.x) + Math.abs(py - (foot.y - h * 0.45)) * 0.6 + (u.isStructure ? 30 : 0) + (u.kind === 'hero' ? -4 : 0); if (s < bs) { bs = s; best = u; }
    }
    return best;
  }
  /** Rings under what the player is attacking and what is selected. */
  private drawMarks(): void {
    const o = this.match.player?.order, foe = o?.type === 'attack' && o.target.alive && this.canSee(o.target) ? o.target : null, sel = this.selected?.alive && this.selected !== foe ? this.selected : null;
    for (const [k, u, color] of [['foe', foe, 'ff5a3c'], ['sel', sel, 'ffe08a']] as const) { const m = this.marks[k]; if (m.unit === u) continue; m.decal?.kill(); m.unit = u; m.decal = u ? this.fx.decal({ pos: () => u.pos, radius: u.radius * 1.5 + 22, kind: 'select', a: color }) : null; }
  }
}
const weight = (l: { x: number; z: number; radius: number; r: number; g: number; b: number }, c: Camera): number => l.radius * (l.r + l.g + l.b) - (Math.abs(l.x - c.x) + Math.abs(l.z - c.z)) * 0.8;

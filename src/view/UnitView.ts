import type { Unit } from '../sim/units/Unit';
import type { SkinRegistry } from '../skins/SkinRegistry';
import type { Rgb, StatusSkin, UnitSkin } from '../skins/types';
import { Flag } from '../sim/core/types';
import type { FxKit } from './fx/FxKit';
import type { StackRenderer } from './stacks/StackRenderer';
import type { StackData } from './stacks/VoxelModel';
import { VOXEL } from './stacks/StackBatch';
import { UNIT } from './world/Terrain';

/** Where in the attack clip the blow lands. */
const HIT_AT = 0.5;
export const DEATH_TIME = 1.7;
/** People and beasts are drawn this much taller, because the camera looks down on them. */
const STANDING = 1.3;

/** What one unit looks like right now. Reads the unit, never changes it. */
export class UnitView {
  x: number; z: number; y = 0; rot: number;
  private px: number; private pz: number; private cx: number; private cz: number; private ph = 0; private ch = 0;
  private clip = 'idle'; private clipAge = 0; private clipLength = 1; private clipUntil = -1;
  private time = Math.random() * 9; private flashLeft = 0; private lean = 0; private leanDir = 0;
  deadFor = -1; private shown: number;
  readonly skin: UnitSkin; readonly data: StackData;
  onScreen = false; seen = true;
  private readonly statusTime = new Map<string, number>();

  constructor(readonly unit: Unit, private readonly skins: SkinRegistry, private readonly r: StackRenderer) {
    this.skin = skins.unit(unit.visual); this.data = r.library.get(this.skin.stack);
    this.x = this.px = this.cx = unit.pos.x / UNIT; this.z = this.pz = this.cz = unit.pos.y / UNIT; this.rot = unit.facing; this.shown = unit.hp / unit.stats.maxHp;
  }
  get top(): number { return this.skin.barHeight ?? this.data.layers * VOXEL * (this.skin.scale ?? 1) * this.tall + (this.skin.hover ?? 0) + 0.25; }
  get tall(): number { const k = this.unit.kind; return k === 'hero' || k === 'creep' || k === 'neutral' ? STANDING : 1; }
  get radius(): number { return Math.max(0.42, this.unit.radius / UNIT); }

  /** Called after each simulation step. */
  capture(): void {
    this.px = this.cx; this.pz = this.cz; this.ph = this.ch; this.cx = this.unit.pos.x / UNIT; this.cz = this.unit.pos.y / UNIT; this.ch = this.unit.height / UNIT;
    if (Math.abs(this.cx - this.px) + Math.abs(this.cz - this.pz) > 4) { this.px = this.cx; this.pz = this.cz; }
  }
  play(clip: string, seconds: number): void { if (!this.data.anims[clip]) return; this.clip = clip; this.clipAge = 0; this.clipLength = seconds; this.clipUntil = seconds; }
  attack(windup: number): void { this.play('attack', windup / HIT_AT); }
  cast(seconds: number): void { this.play(this.data.anims.cast ? 'cast' : 'attack', Math.max(0.3, seconds + 0.25)); }
  hit(amount: number, fromX: number, fromZ: number): void { this.flashLeft = Math.min(0.12, 0.05 + amount / 3000); this.leanDir = Math.atan2(this.z - fromZ, this.x - fromX); this.lean = Math.min(0.02, 0.004 + amount / 20000); }
  die(): void { this.deadFor = 0; }
  revive(): void { this.deadFor = -1; this.clipUntil = -1; this.px = this.cx = this.unit.pos.x / UNIT; this.pz = this.cz = this.unit.pos.y / UNIT; }

  private frame(dt: number): number {
    const a = this.data.anims, pick = (n: string, share: number): number => { const [s, c] = a[n] ?? a.idle ?? [0, 1]; return s + Math.min(c - 1, Math.floor(share * c)); };
    if (this.deadFor >= 0) return a.death ? pick('death', this.deadFor / 0.55) : 0;
    if (this.clipUntil > 0) { this.clipAge += dt; if (this.clipAge < this.clipUntil) return pick(this.clip, this.clipAge / this.clipLength); this.clipUntil = -1; }
    const u = this.unit;
    if (u.hasFlag(Flag.Stunned)) return pick('idle', 0);
    if (u.mover.moving && a.run) return pick('run', (this.time * u.stats.moveSpeed) / 300 * 1.55 % 1);
    return pick('idle', (this.time * 0.75) % 1);
  }

  draw(alpha: number, dt: number, fx: FxKit, ground: (x: number, z: number) => number, outline: number): void {
    const u = this.unit, s = this.skin; this.time += dt;
    this.x = this.px + (this.cx - this.px) * alpha; this.z = this.pz + (this.cz - this.pz) * alpha;
    let d = u.facing - this.rot; d = Math.atan2(Math.sin(d), Math.cos(d)); this.rot += d * Math.min(1, dt * 16);
    const g = Math.max(-0.42, ground(this.x, this.z)), lift = this.ph + (this.ch - this.ph) * alpha; this.y = g + lift + (s.hover ?? 0) + (s.bob ? Math.sin(this.time * 2.4) * s.bob : 0);
    this.flashLeft = Math.max(0, this.flashLeft - dt); this.lean *= Math.max(0, 1 - dt * 9);
    let peel = 0; if (this.deadFor >= 0) { this.deadFor += dt; peel = Math.max(0, (this.deadFor - (this.data.anims.death ? 0.6 : 0)) / (DEATH_TIME - 0.6)); }
    this.shown += (u.hp / u.stats.maxHp - this.shown) * Math.min(1, dt * 5);

    let tint: Rgb | undefined = s.tint, wash = s.wash ?? 0, ghost = 0, stack = s.stack, light: Rgb | null = null;
    if (u.alive) for (const m of u.modifiers) {
      if (!m.spec.visual) continue; const st = this.skins.status(m.spec.visual); if (!st) continue;
      if (st.wash && st.wash >= wash) { tint = st.tint; wash = st.wash; } ghost = Math.max(ghost, st.ghost ?? 0); if (st.replace) stack = st.replace; if (st.light) light = st.light;
      this.status(m.spec.visual, st, dt, fx, g);
    }
    const base = { x: this.x, y: this.y, z: this.z, rot: s.spin ? this.time * s.spin : this.rot, scale: s.scale ?? 1, tall: this.tall, peel, flash: this.flashLeft > 0 ? 0.45 : 0, ghost, outline, tint, wash, leanX: Math.cos(this.leanDir) * this.lean, leanZ: Math.sin(this.leanDir) * this.lean };
    this.r.draw(stack, 'unit', { ...base, frame: stack === s.stack ? this.frame(dt) : 0, reveal: s.crumbles ? 0.42 + 0.58 * Math.max(0, this.shown) : 1 }, g);
    const L = s.light; if (L && this.deadFor < 0) { const f = 0.9 + 0.1 * Math.sin(this.time * 7 + u.id); fx.lights.push({ x: this.x, y: g + L.height, z: this.z, radius: L.radius, r: L.color[0] * f, g: L.color[1] * f, b: L.color[2] * f }); }
    if (light) fx.lights.push({ x: this.x, y: g + 1, z: this.z, radius: 3, r: light[0], g: light[1], b: light[2] });
  }
  private status(id: string, st: StatusSkin, dt: number, fx: FxKit, g: number): void {
    const t = this.statusTime.get(id) ?? 0; this.statusTime.set(id, t + dt);
    if (st.stack) { const full = st.stackHeight === -99; this.r.draw(st.stack, 'effect', { x: this.x, y: full ? this.y : this.y + this.top + (st.stackHeight ?? 0) - 0.3, z: this.z, rot: this.time * (st.spin ?? 0), frame: 0, scale: st.stackScale ?? 1, tall: full ? this.tall : 1 }, g); }
    if (st.sparks && Math.random() < (st.rate ?? 8) * dt) fx.burst({ pos: this.unit.pos, n: 1, colors: st.sparks, spread: 34, speed: 0.4, up: 2.2, gravity: 0, life: 0.6, size: 2, y: 0.3 + Math.random() * 0.9 });
  }
}

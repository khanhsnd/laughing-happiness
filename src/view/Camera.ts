import * as T from 'three';
import type { Vec2 } from '../sim/core/math';
import { UNIT } from './world/Terrain';

const PITCH = (45 * Math.PI) / 180, S = Math.sin(PITCH), C = Math.cos(PITCH);
/** Screen pixels per world unit on a picture 1080 pixels high, widest view first. */
export const ZOOMS = [24, 29, 36, 48, 58, 72, 84, 96];
export const DEFAULT_ZOOM = 3;
/** At multiples of this a voxel of a hero covers whole pixels, which is the sharpest a stack can look. */
const CRISP = 24;

/** A tilted, flat camera that only ever rests on whole pixels, so nothing shimmers while it moves. */
export class Camera {
  readonly three = new T.OrthographicCamera();
  /** Centre of the view, in world units. */
  x = 0; z = 0;
  zoom = DEFAULT_ZOOM;
  width = 640; height = 360;
  shakeX = 0; shakeY = 0;
  constructor(private readonly limit: number, private readonly groundAt: (x: number, z: number) => number) {}

  /** Pixels per world unit. */
  get ppu(): number {
    const want = (i: number): number => (ZOOMS[i] * this.height) / 1080, mine = want(this.zoom), c = Math.max(1, Math.round(mine / CRISP)) * CRISP, off = Math.abs(mine - c);
    const closest = ZOOMS.every((_, i) => i === this.zoom || Math.abs(want(i) - c) > off); return closest && off < c * 0.16 ? c : Math.max(8, Math.round(mine));
  }
  /** Thickness of outlines and bolts in pixels, so they keep their weight at any size. */
  get stroke(): number { return Math.max(1, Math.round(this.ppu / 24)); }
  get spanX(): number { return this.width / this.ppu; }
  get spanZ(): number { return this.height / this.ppu / S; }
  /** World position the camera is centred on after pixel snapping. */
  private sx = 0; private sz = 0;

  lookAt(p: Vec2): void { this.x = p.x / UNIT; this.z = p.y / UNIT; }
  update(): void {
    const l = this.limit; this.x = Math.max(-l, Math.min(l, this.x)); this.z = Math.max(-l, Math.min(l, this.z));
    const px = 1 / this.ppu; this.sx = Math.round((this.x + this.shakeX * px) / px) * px; this.sz = Math.round((this.z + this.shakeY * px) / (px / S)) * (px / S);
    const c = this.three, w = this.width / this.ppu / 2, h = this.height / this.ppu / 2;
    c.left = -w; c.right = w; c.top = h; c.bottom = -h; c.near = 1; c.far = 120; c.position.set(this.sx, 60 * S, this.sz + 60 * C); c.rotation.set(-PITCH, 0, 0); c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
  /** World point to low-resolution pixels. */
  project(x: number, y: number, z: number): { x: number; y: number } { return { x: this.width / 2 + (x - this.sx) * this.ppu, y: this.height / 2 + ((z - this.sz) * S - y * C) * this.ppu }; }
  toScreen(p: Vec2, y = 0): { x: number; y: number } { const x = p.x / UNIT, z = p.y / UNIT; return this.project(x, this.groundAt(x, z) + y, z); }
  /** Low-resolution pixel to the ground point under it. */
  toGround(px: number, py: number): Vec2 {
    const x = (px - this.width / 2) / this.ppu + this.sx, v = (py - this.height / 2) / this.ppu; let y = 0, z = 0;
    for (let i = 0; i < 5; i++) { z = this.sz + (v + y * C) / S; y = this.groundAt(x, z); }
    return { x: x * UNIT, y: z * UNIT };
  }
}

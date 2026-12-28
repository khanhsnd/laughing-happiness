import * as T from 'three';
import type { Vec2 } from '../sim/core/math';
import { UNIT } from './world/Terrain';

const PITCH = (45 * Math.PI) / 180, S = Math.sin(PITCH), C = Math.cos(PITCH);
/** How much of the world fits on screen from top to bottom, widest first. */
export const ZOOMS = [46, 38, 32, 26, 21, 17, 13, 10];
export const DEFAULT_ZOOM = 3;
/** At these sizes one voxel covers whole pixels, which is the sharpest a stack can look. */
const CRISP = [16, 32, 48];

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
  get ppu(): number { const want = Math.max(6, Math.round(this.height / ZOOMS[this.zoom])); return CRISP.find((c) => Math.abs(c - want) <= c * 0.14) ?? want; }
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

import type { StackData } from './VoxelModel';

/** World units per voxel at scale 1. One game unit is 1/80 of a world unit. */
export const VOXEL = 0.0625;
/** Numbers kept per slice: where its contents start, how large they are, and where they sit in the atlas. */
export const RECT = 6;
export interface StackMeta { size: number; layers: number; frames: number; anims: Record<string, [number, number]>; /** Voxel size against the normal one. Below 1 is finer. */ voxel?: number }

/** A stack with the empty space around every slice left out, so detailed ones stay small. */
export class PackedStack {
  readonly size: number; readonly layers: number; readonly frames: number; readonly anims: Record<string, [number, number]>; readonly voxel: number;
  constructor(meta: StackMeta, readonly atlas: Uint8Array, readonly width: number, readonly height: number, /** x, z, w, d, atlas x, atlas y for each slice of each frame. */ readonly rects: Int16Array) { this.size = meta.size; this.layers = meta.layers; this.frames = meta.frames; this.anims = meta.anims; this.voxel = VOXEL * (meta.voxel ?? 1); }
  /** Size of one voxel compared with the normal one. */
  get grain(): number { return this.voxel / VOXEL; }
  /** Palette index + 1 at a voxel, or 0 where there is nothing. */
  at(frame: number, x: number, y: number, z: number): number {
    if (y < 0 || y >= this.layers) return 0; const o = (frame * this.layers + y) * RECT, R = this.rects, i = x - R[o], j = z - R[o + 1];
    return i < 0 || j < 0 || i >= R[o + 2] || j >= R[o + 3] ? 0 : this.atlas[(R[o + 5] + j) * this.width + R[o + 4] + i];
  }

  static from(s: StackData): PackedStack {
    const n = s.size, total = s.layers * s.frames, rects = new Int16Array(total * RECT), same = new Map<string, number>(), order: number[] = [];
    for (let k = 0; k < total; k++) {
      const o = k * n * n; let x0 = n, x1 = -1, z0 = n, z1 = -1; for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) if (s.data[o + z * n + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
      if (x1 < 0) continue; rects.set([x0, z0, x1 - x0 + 1, z1 - z0 + 1], k * RECT); order.push(k);
    }
    // Slices that repeat between frames are stored once.
    const print = (k: number): string => { const [x, z, w, d] = rects.subarray(k * RECT, k * RECT + 4); let a = 2166136261, b = 5381; for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { const v = s.data[k * n * n + (z + j) * n + x + i]; a = Math.imul(a ^ v, 16777619); b = (Math.imul(b, 33) + v) | 0; } return `${w}x${d}:${a}:${b}`; };
    order.sort((a, b) => rects[b * RECT + 3] - rects[a * RECT + 3]); const width = total > 40 ? 2048 : 512; let ax = 0, ay = 0, row = 0; const put: number[] = [];
    for (const k of order) { const key = print(k), twin = same.get(key), o = k * RECT; if (twin !== undefined) { rects[o + 4] = rects[twin * RECT + 4]; rects[o + 5] = rects[twin * RECT + 5]; continue; } same.set(key, k); const w = rects[o + 2], d = rects[o + 3]; if (ax + w > width) { ax = 0; ay += row; row = 0; } rects[o + 4] = ax; rects[o + 5] = ay; ax += w; row = Math.max(row, d); put.push(k); }
    const height = Math.max(1, ay + row), atlas = new Uint8Array(width * height);
    for (const k of put) { const [x, z, w, d, u, v] = rects.subarray(k * RECT, k * RECT + RECT); for (let j = 0; j < d; j++) { const q = k * n * n + (z + j) * n + x; atlas.set(s.data.subarray(q, q + w), (v + j) * width + u); } }
    return new PackedStack(s, atlas, width, height, rects);
  }
}

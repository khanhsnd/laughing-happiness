import { ink, nearest } from '../palette';

/** A block of palette indexes: x, z across a slice, y up the stack. 0 is empty. */
export interface StackData { size: number; layers: number; frames: number; anims: Record<string, [number, number]>; /** Voxel size against the normal one. */ voxel?: number; data: Uint8Array }

type Paint = string | string[] | ((x: number, y: number, z: number) => string | null);

/** Small drawing kit for building stacks in code. Coordinates are centred on the slice. */
export class VoxelModel {
  readonly data: Uint8Array;
  private readonly inks = new Map<string, number>();
  constructor(readonly size: number, readonly layers: number, private readonly seed = 1) { this.data = new Uint8Array(size * size * layers); }

  noise(x: number, y: number, z = 0): number { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 2147483647) + Math.imul(this.seed, 1274126177)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  smooth(x: number, y: number, s: number): number {
    const X = x / s, Y = y / s, i = Math.floor(X), j = Math.floor(Y), f = X - i, g = Y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
    return (this.noise(i, j) * (1 - u) + this.noise(i + 1, j) * u) * (1 - v) + (this.noise(i, j + 1) * (1 - u) + this.noise(i + 1, j + 1) * u) * v;
  }
  private color(p: Paint, x: number, y: number, z: number): number {
    const hex = typeof p === 'string' ? p : Array.isArray(p) ? p[Math.floor(this.noise(x, y, z) * p.length)] : p(x, y, z);
    if (hex === null) return 0;
    let i = this.inks.get(hex);
    if (i === undefined) this.inks.set(hex, (i = ink(hex)));
    return i;
  }
  set(x: number, y: number, z: number, p: Paint): void {
    const h = this.size >> 1, X = Math.round(x) + h, Z = Math.round(z) + h, Y = Math.round(y);
    if (X < 0 || Z < 0 || Y < 0 || X >= this.size || Z >= this.size || Y >= this.layers) return;
    const c = this.color(p, Math.round(x), Y, Math.round(z));
    if (c) this.data[(Y * this.size + Z) * this.size + X] = c;
  }
  clear(test: (x: number, y: number, z: number) => boolean): this {
    const h = this.size >> 1;
    for (let y = 0; y < this.layers; y++) for (let z = 0; z < this.size; z++) for (let x = 0; x < this.size; x++) if (test(x - h, y, z - h)) this.data[(y * this.size + z) * this.size + x] = 0;
    return this;
  }
  /** One slab of a shape given by its radius at each angle and height. */
  lathe(y0: number, y1: number, radius: (y: number, a: number) => number, p: Paint, cx = 0, cz = 0): this {
    for (let y = y0; y < y1; y++) for (let z = -(this.size >> 1); z < this.size >> 1; z++) for (let x = -(this.size >> 1); x < this.size >> 1; x++) {
      const d = Math.hypot(x, z); if (d <= radius(y, Math.atan2(z, x))) this.set(x + cx, y, z + cz, p);
    }
    return this;
  }
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, p: Paint): this { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.set(x, y, z, p); return this; }
  ball(cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, p: Paint, rough = 0): this {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let z = Math.floor(cz - rz); z <= cz + rz; z++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2;
      if (d <= 1 - rough * this.noise(x, y, z)) this.set(x, y, z, p);
    }
    return this;
  }
  /** A tapering limb through the given points. */
  limb(pts: number[][], r0: number, r1: number, p: Paint): this {
    for (let i = 0; i + 1 < pts.length; i++) {
      const [a, b] = [pts[i], pts[i + 1]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 1.5);
      for (let k = 0; k <= n; k++) { const t = k / n, r = r0 + (r1 - r0) * ((i + t) / (pts.length - 1)), c = [0, 1, 2].map((q) => a[q] + (b[q] - a[q]) * t); this.ball(c[0], c[1], c[2], Math.max(0.6, r), Math.max(0.6, r), Math.max(0.6, r), p); }
    }
    return this;
  }
  toStack(): StackData { let top = 1; const n = this.size ** 2; for (let y = this.layers - 1; y > 0; y--) if (this.data.subarray(y * n, (y + 1) * n).some((v) => v)) { top = y + 1; break; } return { size: this.size, layers: top, frames: 1, anims: { idle: [0, 1] }, data: this.data.subarray(0, top * n) }; }
}

/** Reads MagicaVoxel files, so a unit can be redrawn in a free editor. Each model in the file is one frame. */
export function parseVox(buffer: ArrayBuffer): StackData {
  const v = new DataView(buffer), tag = (o: number) => String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3));
  if (tag(0) !== 'VOX ') throw new Error('Not a MagicaVoxel file');
  const models: { s: [number, number, number]; o: number; n: number }[] = []; let size: [number, number, number] = [1, 1, 1], pal: number[] | null = null;
  for (let o = 20; o < buffer.byteLength;) {
    const id = tag(o), len = v.getInt32(o + 4, true), at = o + 12;
    if (id === 'SIZE') size = [v.getInt32(at, true), v.getInt32(at + 4, true), v.getInt32(at + 8, true)];
    if (id === 'XYZI') models.push({ s: size, o: at + 4, n: v.getInt32(at, true) });
    if (id === 'RGBA') { pal = [0]; for (let i = 0; i < 255; i++) pal.push(nearest(v.getUint8(at + i * 4), v.getUint8(at + i * 4 + 1), v.getUint8(at + i * 4 + 2)) + 1); }
    o = at + len;
  }
  if (!models.length || !pal) throw new Error('The file needs at least one model and a palette');
  const n = Math.max(...models.map((m) => Math.max(m.s[0], m.s[1]))), h = Math.max(...models.map((m) => m.s[2])), data = new Uint8Array(n * n * h * models.length);
  models.forEach((m, f) => { const px = (n - m.s[0]) >> 1, pz = (n - m.s[1]) >> 1; for (let i = 0; i < m.n; i++) { const q = m.o + i * 4, x = v.getUint8(q) + px, z = m.s[1] - 1 - v.getUint8(q + 1) + pz, y = v.getUint8(q + 2); data[((f * h + y) * n + z) * n + x] = pal![v.getUint8(q + 3)]; } });
  return { size: n, layers: h, frames: models.length, anims: { idle: [0, models.length] }, data };
}

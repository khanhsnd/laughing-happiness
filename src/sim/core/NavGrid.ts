import type { MapDefinition } from '../map/MapDefinition';
import { dist, type Vec2 } from './math';

export const CELL = 96;

/** Walkability grid with A* and line-of-walk smoothing. */
export class NavGrid {
  readonly size: number;
  readonly half: number;
  /** 0 = free. Static terrain is 255, everything else counts temporary blockers. */
  readonly blocked: Uint8Array;
  readonly opaque: Uint8Array;
  readonly elevation: Uint8Array;
  private g: Float32Array; private from: Int32Array; private stamp: Int32Array; private closed: Int32Array;
  private run = 0;
  private heap: number[] = []; private keys: Float32Array;

  constructor(map: MapDefinition) {
    this.half = map.half;
    this.size = Math.ceil((map.half * 2) / CELL);
    const n = this.size * this.size;
    this.blocked = new Uint8Array(n); this.opaque = new Uint8Array(n); this.elevation = new Uint8Array(n);
    this.g = new Float32Array(n); this.from = new Int32Array(n); this.stamp = new Int32Array(n); this.closed = new Int32Array(n);
    this.keys = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const p = this.center(i);
      const ok = map.isWalkable(p);
      this.blocked[i] = ok ? 0 : 255;
      this.opaque[i] = ok ? 0 : 1;
      this.elevation[i] = map.elevation(p);
    }
  }

  index(p: Vec2): number {
    const cx = Math.min(this.size - 1, Math.max(0, Math.floor((p.x + this.half) / CELL)));
    const cy = Math.min(this.size - 1, Math.max(0, Math.floor((p.y + this.half) / CELL)));
    return cy * this.size + cx;
  }
  center(i: number): Vec2 {
    return { x: ((i % this.size) + 0.5) * CELL - this.half, y: (Math.floor(i / this.size) + 0.5) * CELL - this.half };
  }
  isFree(p: Vec2): boolean { return this.blocked[this.index(p)] === 0; }

  cellsInRadius(p: Vec2, r: number): number[] {
    const out: number[] = [];
    const n = Math.ceil(r / CELL) + 1, c = this.index(p), cx = c % this.size, cy = Math.floor(c / this.size);
    for (let y = cy - n; y <= cy + n; y++) for (let x = cx - n; x <= cx + n; x++) {
      if (x < 0 || y < 0 || x >= this.size || y >= this.size) continue;
      const i = y * this.size + x;
      if (dist(this.center(i), p) <= r) out.push(i);
    }
    return out;
  }
  block(cells: readonly number[]): void { for (const i of cells) if (this.blocked[i] < 254) this.blocked[i]++; }
  unblock(cells: readonly number[]): void { for (const i of cells) if (this.blocked[i] > 0 && this.blocked[i] < 255) this.blocked[i]--; }

  nearestFree(p: Vec2): Vec2 {
    if (this.isFree(p)) return p;
    const c = this.index(p), cx = c % this.size, cy = Math.floor(c / this.size);
    for (let r = 1; r < 40; r++) {
      let best: Vec2 | null = null, bd = Infinity;
      for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
        if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== r || x < 0 || y < 0 || x >= this.size || y >= this.size) continue;
        const i = y * this.size + x;
        if (this.blocked[i]) continue;
        const q = this.center(i), d = dist(q, p);
        if (d < bd) { bd = d; best = q; }
      }
      if (best) return best;
    }
    return p;
  }

  lineFree(a: Vec2, b: Vec2): boolean {
    const d = dist(a, b), n = Math.ceil(d / 40);
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      if (!this.isFree({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })) return false;
    }
    return true;
  }

  findPath(start: Vec2, goal: Vec2): Vec2[] {
    const target = this.nearestFree(goal);
    if (this.lineFree(start, target)) return [target];
    const s = this.index(this.nearestFree(start)), t = this.index(target), n = this.size;
    if (s === t) return [target];
    this.run++;
    const run = this.run, tx = t % n, ty = Math.floor(t / n);
    const h = (i: number) => { const dx = Math.abs((i % n) - tx), dy = Math.abs(Math.floor(i / n) - ty); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
    this.heap.length = 0;
    this.g[s] = 0; this.stamp[s] = run; this.from[s] = -1; this.push(s, h(s));
    let found = false;
    while (this.heap.length) {
      const cur = this.pop();
      if (cur === t) { found = true; break; }
      if (this.closed[cur] === run) continue;
      this.closed[cur] = run;
      const cx = cur % n, cy = Math.floor(cur / n);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const x = cx + dx, y = cy + dy;
        if (x < 0 || y < 0 || x >= n || y >= n) continue;
        const i = y * n + x;
        if (this.blocked[i] || this.closed[i] === run) continue;
        if (dx && dy && (this.blocked[cy * n + x] || this.blocked[y * n + cx])) continue;
        const g = this.g[cur] + (dx && dy ? 1.414 : 1);
        if (this.stamp[i] === run && g >= this.g[i]) continue;
        this.g[i] = g; this.stamp[i] = run; this.from[i] = cur; this.push(i, g + h(i));
      }
    }
    if (!found) return [target];
    const cells: Vec2[] = [target];
    for (let i = this.from[t]; i !== -1 && i !== s; i = this.from[i]) cells.push(this.center(i));
    cells.reverse();
    return this.smooth(start, cells);
  }

  private smooth(start: Vec2, pts: Vec2[]): Vec2[] {
    const out: Vec2[] = [];
    let at = start, i = 0;
    while (i < pts.length) {
      let j = Math.min(pts.length - 1, i + 24);
      while (j > i && !this.lineFree(at, pts[j])) j--;
      out.push(pts[j]); at = pts[j]; i = j + 1;
    }
    return out;
  }

  private push(i: number, k: number): void {
    const h = this.heap; this.keys[i] = k; h.push(i);
    let c = h.length - 1;
    while (c > 0) { const p = (c - 1) >> 1; if (this.keys[h[p]] <= this.keys[h[c]]) break; [h[p], h[c]] = [h[c], h[p]]; c = p; }
  }
  private pop(): number {
    const h = this.heap, top = h[0], last = h.pop()!;
    if (h.length) {
      h[0] = last; let p = 0;
      for (;;) {
        let c = p * 2 + 1; if (c >= h.length) break;
        if (c + 1 < h.length && this.keys[h[c + 1]] < this.keys[h[c]]) c++;
        if (this.keys[h[p]] <= this.keys[h[c]]) break;
        [h[p], h[c]] = [h[c], h[p]]; p = c;
      }
    }
    return top;
  }
}

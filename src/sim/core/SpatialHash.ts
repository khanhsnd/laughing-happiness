import type { Unit } from '../units/Unit';
import type { Vec2 } from './math';

const SIZE = 480;

/** Buckets units by position so range queries do not scan the whole map. Rebuilt every tick. */
export class SpatialHash {
  private readonly n: number;
  private readonly cells: Unit[][];
  constructor(private readonly half: number) {
    this.n = Math.ceil((half * 2) / SIZE);
    this.cells = Array.from({ length: this.n * this.n }, () => []);
  }
  private c(v: number): number { return Math.min(this.n - 1, Math.max(0, Math.floor((v + this.half) / SIZE))); }

  rebuild(units: Iterable<Unit>): void {
    for (const c of this.cells) c.length = 0;
    for (const u of units) if (u.alive) this.cells[this.c(u.pos.y) * this.n + this.c(u.pos.x)].push(u);
  }

  /** Units whose edge is inside the circle. */
  query(p: Vec2, r: number, test?: (u: Unit) => boolean): Unit[] {
    const out: Unit[] = [];
    const x0 = this.c(p.x - r - 150), x1 = this.c(p.x + r + 150), y0 = this.c(p.y - r - 150), y1 = this.c(p.y + r + 150);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) for (const u of this.cells[y * this.n + x]) {
      const dx = u.pos.x - p.x, dy = u.pos.y - p.y, rr = r + u.radius;
      if (u.alive && dx * dx + dy * dy <= rr * rr && (!test || test(u))) out.push(u);
    }
    return out;
  }
}

import type { Game } from '../Game';
import { ITEMS } from '../items/catalog';
import type { ItemDef } from '../items/Item';
import type { Team } from '../core/types';
import type { System } from './System';

/** Limited stock, such as watcher totems. Everything else is always available. */
export class Shop implements System {
  private readonly stock = [new Map<string, number>(), new Map<string, number>()];
  private readonly timers = new Map<string, number>();
  constructor(private readonly game: Game) {
    for (const d of Object.values(ITEMS)) if (d.stock) { this.stock.forEach((s) => s.set(d.id, d.stock!.start)); this.timers.set(d.id, d.stock.every); }
  }
  count(team: Team, id: string): number { return this.stock[team as 0 | 1].get(id) ?? Infinity; }
  takeStock(team: Team, d: ItemDef): boolean {
    const n = this.count(team, d.id);
    if (n <= 0) return false;
    this.stock[team as 0 | 1].set(d.id, n - 1);
    return true;
  }
  returnStock(team: Team, d: ItemDef): void { this.stock[team as 0 | 1].set(d.id, this.count(team, d.id) + 1); }
  update(): void {
    for (const [id, at] of this.timers) {
      if (this.game.time < at) continue;
      const s = ITEMS[id].stock!;
      this.timers.set(id, at + s.every);
      for (const m of this.stock) m.set(id, Math.min(s.max, m.get(id)! + 1));
    }
  }
}

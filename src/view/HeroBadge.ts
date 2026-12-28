import type { SkinRegistry } from '../skins/SkinRegistry';
import type { StackLibrary } from './stacks/StackLibrary';
import { paintBust } from '../ui/portrait';

/** Small face pictures for the health bars, painted once per hero. */
export class HeroBadge {
  static readonly SIZE = 44;
  private readonly made = new Map<string, HTMLCanvasElement>();
  constructor(private readonly skins: SkinRegistry, private readonly lib: StackLibrary) {}
  get(visual: string): HTMLCanvasElement {
    let c = this.made.get(visual); if (c) return c;
    const n = HeroBadge.SIZE, s = this.lib.get(this.skins.unit(visual).stack); c = document.createElement('canvas'); c.width = c.height = n;
    paintBust(c, s, Math.PI / 2 - 0.35, 0.95); this.made.set(visual, c); return c;
  }
}

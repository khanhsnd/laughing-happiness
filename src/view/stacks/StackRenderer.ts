import type * as T from 'three';
import type { StackSource } from '../../skins/types';
import { StackBatch, type StackInstance } from './StackBatch';
import type { StackLibrary } from './StackLibrary';

/** Owns one batch per stack and collects this frame's instances. */
export class StackRenderer {
  private readonly batches = new Map<string, StackBatch>();
  private readonly ids = new Map<StackSource, number>();
  constructor(private readonly scene: T.Scene, readonly library: StackLibrary) {}

  batch(source: StackSource, kind: 'unit' | 'prop' | 'effect'): StackBatch {
    if (!this.ids.has(source)) this.ids.set(source, this.ids.size);
    const key = `${this.ids.get(source)}|${kind}`; let b = this.batches.get(key);
    if (!b) { b = new StackBatch(this.library.get(source), kind === 'prop' ? 700 : kind === 'effect' ? 260 : 120, kind); this.batches.set(key, b); this.scene.add(b.mesh, b.shadow); b.begin(); }
    return b;
  }
  begin(): void { for (const b of this.batches.values()) b.begin(); }
  draw(source: StackSource, kind: 'unit' | 'prop' | 'effect', i: StackInstance, ground?: number): void { this.batch(source, kind).push(i, ground); }
  end(): void { for (const b of this.batches.values()) b.end(); }
}

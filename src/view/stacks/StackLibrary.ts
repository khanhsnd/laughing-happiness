import type { SkinRegistry } from '../../skins/SkinRegistry';
import type { StackSource } from '../../skins/types';
import { nearest } from '../palette';
import { PackedStack, type StackMeta } from './PackedStack';
import { parseVox } from './VoxelModel';

/** Loads or builds each stack once, whatever form its skin gives it in. */
export class StackLibrary {
  private readonly ready = new Map<StackSource, PackedStack>();
  constructor(private readonly base = `${import.meta.env.BASE_URL}assets/stacks/`) {}

  get(source: StackSource): PackedStack { let d = this.ready.get(source); if (!d && typeof source === 'function') this.ready.set(source, (d = PackedStack.from(source()))); if (!d) throw new Error(`Stack not loaded: ${String(source)}`); return d; }

  async loadAll(skins: SkinRegistry, progress: (share: number) => void): Promise<void> {
    const list = skins.allStacks(); let done = 0;
    await Promise.all(list.map(async (s) => { if (!this.ready.has(s)) this.ready.set(s, await this.load(s)); progress(++done / list.length); if (done % 4 === 0) await new Promise((r) => setTimeout(r)); }));
  }
  private async load(s: StackSource): Promise<PackedStack> {
    if (typeof s === 'function') return PackedStack.from(s());
    if (s.endsWith('.vox')) return PackedStack.from(parseVox(await (await fetch(this.base + s)).arrayBuffer()));
    const [meta, img] = await Promise.all([fetch(`${this.base}${s}.json`).then((r) => r.json()) as Promise<StackMeta & { rects?: number[] }>, image(`${this.base}${s}.png`)]);
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(img, 0, 0);
    const px = x.getImageData(0, 0, c.width, c.height).data, seen = new Map<number, number>();
    const color = (q: number): number => { if (px[q + 3] < 128) return 0; const key = (px[q] << 16) | (px[q + 1] << 8) | px[q + 2]; let v = seen.get(key); if (v === undefined) seen.set(key, (v = nearest(px[q], px[q + 1], px[q + 2]) + 1)); return v; };
    if (meta.rects) { const atlas = new Uint8Array(c.width * c.height); for (let i = 0; i < atlas.length; i++) atlas[i] = color(i * 4); return new PackedStack(meta, atlas, c.width, c.height, Int16Array.from(meta.rects)); }
    // Drawn by hand: one row per frame and one column per slice, bottom slice first.
    const n = meta.size, data = new Uint8Array(n * n * meta.layers * meta.frames);
    for (let f = 0; f < meta.frames; f++) for (let y = 0; y < meta.layers; y++) for (let z = 0; z < n; z++) for (let i = 0; i < n; i++) data[((f * meta.layers + y) * n + z) * n + i] = color(((f * n + z) * c.width + y * n + i) * 4);
    return PackedStack.from({ ...meta, data });
  }
}
function image(url: string): Promise<HTMLImageElement> { return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(`Could not load ${url}`)); i.src = url; }); }

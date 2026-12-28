import type { SkinRegistry } from '../../skins/SkinRegistry';
import type { StackSource } from '../../skins/types';
import { nearest } from '../palette';
import { parseVox, type StackData } from './VoxelModel';

/** Loads or builds each stack once, whatever form its skin gives it in. */
export class StackLibrary {
  private readonly ready = new Map<StackSource, StackData>();
  constructor(private readonly base = `${import.meta.env.BASE_URL}assets/stacks/`) {}

  get(source: StackSource): StackData { let d = this.ready.get(source); if (!d && typeof source === 'function') this.ready.set(source, (d = source())); if (!d) throw new Error(`Stack not loaded: ${String(source)}`); return d; }

  async loadAll(skins: SkinRegistry, progress: (share: number) => void): Promise<void> {
    const list = skins.allStacks(); let done = 0;
    await Promise.all(list.map(async (s) => { if (!this.ready.has(s)) this.ready.set(s, await this.load(s)); progress(++done / list.length); if (done % 4 === 0) await new Promise((r) => setTimeout(r)); }));
  }
  private async load(s: StackSource): Promise<StackData> {
    if (typeof s === 'function') return s();
    if (s.endsWith('.vox')) return parseVox(await (await fetch(this.base + s)).arrayBuffer());
    const [meta, img] = await Promise.all([fetch(`${this.base}${s}.json`).then((r) => r.json()) as Promise<Omit<StackData, 'data'>>, image(`${this.base}${s}.png`)]);
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(img, 0, 0);
    const px = x.getImageData(0, 0, c.width, c.height).data, n = meta.size, data = new Uint8Array(n * n * meta.layers * meta.frames), seen = new Map<number, number>();
    // The sheet has one row per frame and one column per slice, bottom slice first.
    for (let f = 0; f < meta.frames; f++) for (let y = 0; y < meta.layers; y++) for (let z = 0; z < n; z++) for (let i = 0; i < n; i++) {
      const q = ((f * n + z) * c.width + y * n + i) * 4; if (px[q + 3] < 128) continue;
      const key = (px[q] << 16) | (px[q + 1] << 8) | px[q + 2]; let v = seen.get(key);
      if (v === undefined) seen.set(key, (v = nearest(px[q], px[q + 1], px[q + 2]) + 1));
      data[((f * meta.layers + y) * n + z) * n + i] = v;
    }
    // Heroes keep every voxel: their eyes and trinkets are single specks too.
    if (!s.startsWith('heroes/')) declutter(data, n, meta.layers, meta.frames); return { ...meta, data };
  }
}
/**
 * Baked textures leave lone specks of colour that turn to noise at game size. Each surface voxel that matches
 * almost none of its neighbours takes the colour most of them share, so shapes read as clean patches.
 */
function declutter(d: Uint8Array, n: number, layers: number, frames: number): void {
  const src = d.slice(), at: number[] = []; for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) for (const x of [-1, 0, 1]) if (x || y || z) at.push((y * n + z) * n + x);
  const count = new Uint8Array(256), one = n * n * layers;
  for (let f = 0; f < frames; f++) for (let k = f * one + n * n; k < (f + 1) * one - n * n; k++) {
    const own = src[k]; if (!own) continue; let best = own, most = 0; for (const o of at) { const v = src[k + o]; if (v && ++count[v] > most) { most = count[v]; best = v; } }
    if (best !== own && count[own] <= 3 && most >= 5) d[k] = best; for (const o of at) count[src[k + o]] = 0;
  }
}
function image(url: string): Promise<HTMLImageElement> { return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(`Could not load ${url}`)); i.src = url; }); }

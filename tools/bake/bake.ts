import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { GLOW_START, PALETTE, nearest, rgb } from '../../src/view/palette';
import { PackedStack } from '../../src/view/stacks/PackedStack';
import { RECIPES, type Recipe } from './recipes';
import { declutter } from './declutter';

const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const cache = new Map<string, ReturnType<typeof loader.loadAsync>>();
const load = (p: string) => { if (!cache.has(p)) cache.set(p, loader.loadAsync(`/art/${p}.glb`)); return cache.get(p)!; };

// --- colour
const pixels = new Map<unknown, ImageData>();
function imageOf(t: T.Texture): ImageData {
  if (!pixels.has(t.image)) { const c = document.createElement('canvas'), i = t.image as ImageBitmap; c.width = i.width; c.height = i.height; const x = c.getContext('2d')!; x.drawImage(i, 0, 0); pixels.set(t.image, x.getImageData(0, 0, c.width, c.height)); }
  return pixels.get(t.image)!;
}
const partOf = (m: T.Object3D, names: readonly string[]): string | undefined => names.find((n) => { for (let x: T.Object3D | null = m; x; x = x.parent) if (x.name === n || x.name.startsWith(n + '_')) return true; return false; });
function dyed(r: number, g: number, b: number, hex: string): number { const k = 0.55 + (0.3 * r + 0.59 * g + 0.11 * b) / 200, c = rgb(hex); return nearest(Math.min(255, c[0] * k), Math.min(255, c[1] * k), Math.min(255, c[2] * k)) + 1; }
function recolour(r: number, g: number, b: number, o: Recipe, gear: boolean): number {
  const c = new T.Color(r / 255, g / 255, b / 255), h = { h: 0, s: 0, l: 0 }; c.getHSL(h, T.LinearSRGBColorSpace);
  const skinOrWood = h.h > 0.015 && h.h < 0.125 && h.s > 0.2;
  if (!gear && o.hue !== undefined && !skinOrWood && h.s > 0.25) h.h = o.hue + (h.h - Math.floor(h.h * 6) / 6) * 0.1;
  c.setHSL(((h.h % 1) + 1) % 1, Math.min(1, h.s * (o.sat ?? 1) * 0.92), Math.min(1, h.l * (o.val ?? 1)), T.LinearSRGBColorSpace);
  let [R, G, B] = [c.r * 255, c.g * 255, c.b * 255];
  if (o.tint && !gear) { const t = rgb(o.tint); R *= t[0] / 235; G *= t[1] / 235; B *= t[2] / 235; }
  return nearest(R, G, B) + 1;
}

// --- voxels
class Grid {
  readonly votes = new Map<number, Map<number, number>>();
  constructor(readonly n: number, readonly h: number) {}
  add(x: number, y: number, z: number, c: number, w = 1): void {
    if (x < 0 || z < 0 || y < 0 || x >= this.n || z >= this.n || y >= this.h) return;
    const k = (y * this.n + z) * this.n + x; let v = this.votes.get(k);
    if (!v) this.votes.set(k, (v = new Map()));
    v.set(c, (v.get(c) ?? 0) + w);
  }
  solid(): Uint8Array {
    const { n, h } = this, out = new Uint8Array(n * n * h);
    for (const [k, v] of this.votes) { let best = 0, bw = 0; for (const [c, w] of v) if (w > bw) { bw = w; best = c; } out[k] = best; }
    // Fill the inside, so a unit that comes apart shows its core instead of being hollow.
    const core = ['6e1a17', 'a32c1e', '6e1a17', '3d0f10'].map((c) => PALETTE.indexOf(c) + 1);
    for (let y = 0; y < h; y++) {
      const o = y * n * n, seen = new Uint8Array(n * n), stack: number[] = [];
      for (let i = 0; i < n; i++) stack.push(i, (n - 1) * n + i, i * n, i * n + n - 1);
      while (stack.length) { const p = stack.pop()!; if (seen[p] || out[o + p]) continue; seen[p] = 1; const x = p % n, z = (p / n) | 0; if (x) stack.push(p - 1); if (x < n - 1) stack.push(p + 1); if (z) stack.push(p - n); if (z < n - 1) stack.push(p + n); }
      for (let p = 0; p < n * n; p++) if (!seen[p] && !out[o + p]) out[o + p] = core[y % 4];
    }
    return out;
  }
}
const A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), P = new T.Vector3(), W = new T.Vector3();
function voxelise(root: T.Object3D, o: Recipe, k: { scale: number; ox: number; oy: number; oz: number }): Uint8Array {
  const grid = new Grid(o.size, o.layers); root.updateMatrixWorld(true);
  root.traverse((node) => {
    const m = node as T.SkinnedMesh; if (!m.isMesh || !m.visible) return; const own = m.userData.gear !== true; if (own && partOf(m, o.hide ?? [])) return; const dye = own ? o.dye?.[partOf(m, Object.keys(o.dye ?? {})) ?? ''] : undefined;
    if (m.isSkinnedMesh) m.skeleton.update();
    const g = m.geometry, pos = g.attributes.position, uv = g.attributes.uv, col = g.attributes.color, idx = g.index, mats = Array.isArray(m.material) ? m.material : [m.material];
    const gear = m.userData.gear === true, eyes = /eye/i.test(m.name) && o.eyes ? PALETTE.indexOf(o.eyes) + 1 : 0, cache2 = new Map<number, number>();
    const v = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) { P.fromBufferAttribute(pos, i); if (m.isSkinnedMesh) m.applyBoneTransform(i, P); P.applyMatrix4(m.matrixWorld); v.set([P.x * k.scale + k.ox, P.y * k.scale + k.oy, P.z * k.scale + k.oz], i * 3); }
    const groups = g.groups.length ? g.groups : [{ start: 0, count: idx ? idx.count : pos.count, materialIndex: 0 }];
    for (const gr of groups) {
      const mt = (mats[gr.materialIndex ?? 0] ?? mats[0]) as T.MeshStandardMaterial, img = mt.map ? imageOf(mt.map) : null, flat = mt.color.clone().convertLinearToSRGB();
      const eyeMat = !eyes && o.eyes && /eye/i.test(mt.name) ? PALETTE.indexOf(o.eyes) + 1 : 0;
      const paint = (u: number, w: number, cr: number, cg: number, cb: number): number => {
        if (eyes || eyeMat) return eyes || eyeMat;
        let r = flat.r * 255, gg = flat.g * 255, b = flat.b * 255;
        if (img) { const x = Math.min(img.width - 1, Math.floor((((u % 1) + 1) % 1) * img.width)), y = Math.min(img.height - 1, Math.floor((((w % 1) + 1) % 1) * img.height)), q = (y * img.width + x) * 4; r = img.data[q] * flat.r; gg = img.data[q + 1] * flat.g; b = img.data[q + 2] * flat.b; }
        r *= cr; gg *= cg; b *= cb;
        const key = (Math.round(r) << 16) | (Math.round(gg) << 8) | Math.round(b); let c = cache2.get(key);
        if (c === undefined) { c = dye ? dyed(r, gg, b, dye) : m.userData.raw ? nearest(r, gg, b) + 1 : recolour(r, gg, b, o, gear); cache2.set(key, c); }
        return c;
      };
      for (let t = gr.start; t + 2 < gr.start + gr.count; t += 3) {
        const [a, b, c] = idx ? [idx.getX(t), idx.getX(t + 1), idx.getX(t + 2)] : [t, t + 1, t + 2];
        A.fromArray(v, a * 3); B.fromArray(v, b * 3); C.fromArray(v, c * 3);
        const steps = Math.min(200, Math.ceil(Math.max(A.distanceTo(B), B.distanceTo(C), C.distanceTo(A)) / 0.45) + 1);
        for (let i = 0; i <= steps; i++) for (let j = 0; j <= steps - i; j++) {
          const s = i / steps, q = j / steps, r = 1 - s - q;
          W.set(0, 0, 0).addScaledVector(A, r).addScaledVector(B, s).addScaledVector(C, q);
          const u = uv ? uv.getX(a) * r + uv.getX(b) * s + uv.getX(c) * q : 0, w = uv ? uv.getY(a) * r + uv.getY(b) * s + uv.getY(c) * q : 0;
          const cc = col ? [col.getX(a) * r + col.getX(b) * s + col.getX(c) * q, col.getY(a) * r + col.getY(b) * s + col.getY(c) * q, col.getZ(a) * r + col.getZ(b) * s + col.getZ(c) * q].map((x) => Math.pow(Math.max(0, x), 1 / 2.2)) : [1, 1, 1];
          const ci = paint(u, w, cc[0], cc[1], cc[2]);
          grid.add(Math.floor(W.x), Math.floor(W.y), Math.floor(W.z), ci, ci > GLOW_START ? 4 : 1);
        }
      }
    }
  });
  return grid.solid();
}

/** Voxels are this much finer than those drawn in code. Recipes are written in the coarse size. */
const FINE = 1.5;
export interface Baked { atlas: string; width: number; height: number; palette: string[]; json: object }
export async function bake(r: Recipe): Promise<Baked> {
  const o: Recipe = { ...r, size: Math.ceil((r.size * FINE) / 2) * 2, layers: Math.ceil(r.layers * FINE), scale: r.scale * FINE };
  const base = await load(o.model), root = base.scene; root.position.set(0, 0, 0); root.rotation.y = o.yaw ?? 0;
  const libs = new Map<string, T.AnimationClip[]>(); libs.set('', base.animations);
  for (const c of Object.values(o.clips)) if (c.clip.includes(':')) { const f = c.clip.split(':')[0]; if (!libs.has(f)) libs.set(f, (await load(`animations/rig-${f}`)).animations); }
  const find = (name: string) => { const [f, c] = name.includes(':') ? name.split(':') : ['', name]; const clip = libs.get(f)!.find((x) => x.name === c); if (!clip) throw new Error(`${o.id}: no clip ${name}`); return clip; };
  const mixer = new T.AnimationMixer(root), pose = (name: string, t: number) => { mixer.stopAllAction(); const c = find(name); const a = mixer.clipAction(c); a.setLoop(T.LoopOnce, 1); a.clampWhenFinished = true; a.play(); mixer.setTime(Math.min(c.duration * 0.999, c.duration * t)); root.updateMatrixWorld(true); };
  for (const [bone, what] of Object.entries(o.gear ?? {})) {
    if (bone === ':fit') continue;
    const n = root.getObjectByName(bone); if (!n) throw new Error(`${o.id}: no bone ${bone}`);
    const g = typeof what === 'string' ? (await load(what)).scene.clone(true) : what(); g.traverse((m) => { m.userData.gear = true; if (typeof what !== 'string') m.userData.raw = true; }); n.add(g);
  }
  // Fit models whose size we did not state by their standing pose.
  const first = Object.values(o.clips)[0]; pose(first.clip, 0);
  const box = new T.Box3(), p = new T.Vector3();
  root.traverse((x) => { const m = x as T.SkinnedMesh; if (!m.isMesh) return; m.skeleton?.update(); for (let i = 0; i < m.geometry.attributes.position.count; i += 3) { p.fromBufferAttribute(m.geometry.attributes.position, i); if (m.isSkinnedMesh) m.applyBoneTransform(i, p); box.expandByPoint(p.applyMatrix4(m.matrixWorld)); } });
  const dim = box.getSize(new T.Vector3());
  const scale = o.scale || Math.min((o.size * 0.86) / Math.max(dim.x, dim.z), (o.layers * (o.gear?.[':fit'] ? 0.5 : 0.92)) / dim.y);
  const mid = box.getCenter(new T.Vector3());
  const k = o.scale ? { scale, ox: o.size / 2, oy: 0.5, oz: o.size / 2 } : { scale, ox: o.size / 2 - mid.x * scale, oy: 0.5 - box.min.y * scale, oz: o.size / 2 - mid.z * scale };
  const fit = o.gear?.[':fit'] as (() => T.Object3D) | undefined; let extra: T.Object3D | null = null;
  if (fit) { extra = fit(); const u = dim.z / 4.4; extra.scale.setScalar(u); extra.position.set(mid.x, box.min.y, mid.z); extra.traverse((m) => { m.userData.gear = m.userData.raw = true; }); }

  const frames: Uint8Array[] = [], anims: Record<string, [number, number]> = {};
  for (const [name, c] of Object.entries(o.clips)) {
    anims[name] = [frames.length, c.n]; const from = c.from ?? 0, to = c.to ?? 1, loop = name === 'idle' || name === 'run';
    for (let i = 0; i < c.n; i++) {
      pose(c.clip, from + (to - from) * (loop ? i / c.n : i / (c.n - 1)));
      const holder = new T.Group(); const parent = root.parent; holder.add(root); if (extra) { holder.add(extra); extra.rotation.z = name === 'death' ? i * 0.09 : 0; extra.position.y = box.min.y - (name === 'death' ? i * dim.y * 0.06 : Math.sin((i / c.n) * 6.28) * dim.y * 0.015); }
      frames.push(voxelise(holder, o, k)); if (parent) parent.add(root); else root.removeFromParent();
    }
  }
  for (const bone of Object.keys(o.gear ?? {})) { const n = root.getObjectByName(bone); if (n) for (const ch of [...n.children]) if (ch.userData.gear) n.remove(ch); }
  // Trim empty layers at the top.
  let top = 1; for (const f of frames) for (let y = o.layers - 1; y >= top; y--) if (f.subarray(y * o.size ** 2, (y + 1) * o.size ** 2).some((x) => x)) { top = y + 1; break; }
  const slice = o.size ** 2, data = new Uint8Array(slice * top * frames.length); frames.forEach((f, i) => data.set(f.subarray(0, slice * top), i * slice * top));
  // Heroes keep every voxel: their eyes and trinkets are single specks too.
  if (!o.id.startsWith('heroes/')) declutter(data, o.size, top, frames.length);
  const meta = { size: o.size, layers: top, frames: frames.length, anims, voxel: 1 / FINE }, p2 = PackedStack.from({ ...meta, data }); let bin = ''; for (let i = 0; i < p2.atlas.length; i += 8192) bin += String.fromCharCode(...p2.atlas.subarray(i, i + 8192));
  return { atlas: btoa(bin), width: p2.width, height: p2.height, palette: PALETTE, json: { ...meta, rects: [...p2.rects] } };
}
Object.assign(window, { bake: (id: string) => bake(RECIPES.find((r) => r.id === id)!), recipeIds: RECIPES.map((r) => r.id) }); document.title = 'ready';

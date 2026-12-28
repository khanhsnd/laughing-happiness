import type { PackedStack } from '../view/stacks/PackedStack';
import { GLOW_START, PALETTE, rgb } from '../view/palette';

const INK = PALETTE.map(rgb);
/** Paints a stack onto a small canvas without the game's renderer, for menus and portraits. */
export function paintStack(c: HTMLCanvasElement, s: PackedStack, o: { rot?: number; frame?: number; scale?: number; tilt?: number; dx?: number; dy?: number; tint?: readonly number[]; wash?: number } = {}): void {
  const { rot = Math.PI / 2, frame = 0, tilt = 0.42, dx = 0, dy = 0, tint = [0, 0, 0], wash = 0 } = o, scale = (o.scale ?? 1) * s.grain, x = c.getContext('2d')!, w = c.width, h = c.height, img = x.createImageData(w, h), n = s.size, up = Math.sqrt(1 - tilt * tilt), ca = Math.cos(rot), sa = Math.sin(rot), half = n / 2, step = Math.max(1, up * scale);
  const at = (i: number, j: number, l: number) => s.at(frame, i, l, j);
  for (let l = 0; l < s.layers; l++) for (let sub = 0; sub < step; sub++) {
    const lift = (l + sub / step) * up * scale, cy = h * 0.86 - lift + dy, r = half * scale * 1.42;
    for (let py = Math.max(0, Math.floor(cy - r * tilt)); py < Math.min(h, cy + r * tilt); py++) for (let px = Math.max(0, Math.floor(w / 2 + dx - r)); px < Math.min(w, w / 2 + dx + r); px++) {
      const wx = (px - w / 2 - dx) / scale, wz = (py - cy) / tilt / scale, i = Math.floor(wx * sa - wz * ca + half), j = Math.floor(wx * ca + wz * sa + half), v = at(i, j, l); if (!v) continue;
      const top = !at(i, j, l + 1), lit = !at(i - Math.round(sa), j - Math.round(ca), l), k = v > GLOW_START ? 1 : (top ? 1.12 : lit ? 0.95 : 0.7) * (0.75 + 0.3 * Math.min(1, l / s.layers + 0.2)), q = (py * w + px) * 4, m = INK[v - 1];
      for (let e = 0; e < 3; e++) img.data[q + e] = (m[e] + (tint[e] - m[e]) * wash) * k; img.data[q + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
}

const heads = new WeakMap<PackedStack, number>();
/** The layer where the head ends, ignoring horns, wings and raised weapons. */
function headTop(s: PackedStack): number {
  let top = heads.get(s); if (top !== undefined) return top;
  const c = s.size / 2, r = Math.round(s.size * 0.11); top = s.layers;
  for (let l = s.layers - 1; l > 0; l--) { let n = 0; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (s.at(0, Math.round(c + i), l, Math.round(c + j))) n++; if (n > r * r * 1.1) { top = l + 1; break; } }
  heads.set(s, top); return top;
}
/** Head and shoulders, filling the canvas whatever the size of the hero. `zoom` 1 shows the head and chest. */
export function paintBust(c: HTMLCanvasElement, s: PackedStack, rot: number, zoom = 1): void {
  const top = headTop(s) * s.grain, scale = (c.height / 30) * zoom; paintStack(c, s, { rot, scale, dy: top * 0.907 * scale + c.height * (0.2 - 0.86) });
}

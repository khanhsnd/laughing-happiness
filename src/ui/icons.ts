import { rgb } from '../view/palette';

type Tone = 0 | 1 | 2 | 3;
/** A 16x16 pad with a few pens. Tone 1 is the icon's colour, 2 lighter, 3 darker, 0 rubs out. */
class Pad {
  readonly d = new Uint8Array(256);
  dot(x: number, y: number, t: Tone = 1): this { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < 16 && y < 16) this.d[y * 16 + x] = t; return this; }
  line(x0: number, y0: number, x1: number, y1: number, w = 1, t: Tone = 1): this { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2) || 1; for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n; if (w === 1) this.dot(x, y, t); else this.disc(x, y, w / 2, t); } return this; }
  disc(cx: number, cy: number, r: number, t: Tone = 1, ry = r): this { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (((x - cx) / r) ** 2 + ((y - cy) / ry) ** 2 <= 1.02) this.d[y * 16 + x] = t; return this; }
  box(x: number, y: number, w: number, h: number, t: Tone = 1): this { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.dot(x + i, y + j, t); return this; }
  poly(p: number[], t: Tone = 1): this { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > y !== p[j + 1] > y && x < ((p[j] - p[i]) * (y - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; if (c) this.d[y * 16 + x] = t; } return this; }
  arc(cx: number, cy: number, r: number, a: number, b: number, w = 1, t: Tone = 1): this { for (let k = a; k <= b; k += 0.08) this.disc(cx + Math.cos(k) * r, cy + Math.sin(k) * r, w / 2 + 0.01, t); return this; }
}
const wavy = (p: Pad, y: number, t: Tone, w = 2): Pad => { for (let x = 1; x < 15; x++) p.box(x, y + Math.round(Math.sin(x * 0.9) * 1.4), 1, w, t); return p; };
const bolt = (p: Pad, x: number, t: Tone = 1): Pad => p.poly([x + 4, 1, x - 1, 9, x + 2, 9, x, 15, x + 7, 6, x + 4, 6, x + 7, 1], t);
const blade = (p: Pad, w: number): Pad => p.line(4, 11, 13, 2, w).line(5, 9, 13, 1, 1, 2).line(3, 8, 8, 13, 2, 3).line(2, 14, 4, 12, 2, 3);

const GLYPHS: Record<string, (p: Pad) => Pad> = {
  bell: (p) => p.poly([6, 3, 10, 3, 12, 6, 12, 10, 15, 13, 1, 13, 4, 10, 4, 6]).box(1, 12, 14, 2, 3).line(6, 5, 6, 10, 1, 2).disc(8, 14.5, 1.4, 2).disc(8, 2, 1, 3), sun: (p) => { for (let i = 0; i < 8; i++) p.line(8, 8, 8 + Math.cos(i * 0.785) * 7, 8 + Math.sin(i * 0.785) * 7, 1.3, i % 2 ? 3 : 1); return p.disc(8, 8, 4.2).disc(7, 7, 2, 2); },
  quill: (p) => { for (let i = -1; i < 2; i++) p.line(3 + i * 3, 13, 9 + i * 3, 3, 1.8, i ? 1 : 2).line(2 + i * 3, 15, 3 + i * 3, 13, 1, 3); return p; }, tentacle: (p) => p.arc(9, 6, 4, 2.6, 6.8, 2.6).line(5, 8, 6, 15, 3.4).line(13, 8, 11, 9, 2).dot(7, 5, 2).dot(9, 3, 2).dot(6, 9, 2).dot(7, 12, 2), drop: (p) => p.poly([8, 1, 13, 9, 8, 15, 3, 9]).disc(8, 10, 4.6).line(6, 8, 5, 11, 1, 2),
  kraken: (p) => p.disc(8, 5, 4.4).line(5, 8, 2, 14, 2).line(7, 9, 6, 15, 2).line(9, 9, 10, 15, 2).line(11, 8, 14, 14, 2).disc(6, 6, 1, 2).disc(10, 6, 1, 2).line(5, 2, 8, 1, 1, 2), boulder: (p) => p.disc(8, 8, 6.6).arc(8, 8, 6, 0.4, 2.4, 1.4, 3).disc(6, 5, 1.8, 2).line(9, 8, 12, 7, 1, 3).line(5, 10, 8, 12, 1, 3), anchor: (p) => p.arc(8, 3, 1.8, 0, 6.3, 1.2, 2).line(8, 5, 8, 14, 2).line(4, 7, 12, 7, 1.4, 3).arc(8, 8, 6, 0.3, 2.84, 2).poly([1, 8, 4, 8, 2, 12], 2).poly([12, 8, 15, 8, 14, 12], 2),
  keg: (p) => p.disc(8, 9, 5.4, 1, 6).box(3, 6, 11, 1, 3).box(3, 11, 11, 1, 3).line(6, 5, 6, 13, 1, 2).line(9, 3, 12, 1, 1).disc(13, 1, 1.2, 2), ship: (p) => p.poly([1, 10, 15, 10, 12, 15, 4, 15]).line(8, 1, 8, 10, 1, 3).poly([9, 2, 14, 8, 9, 8], 2).poly([7, 3, 7, 8, 3, 8], 2).line(2, 11, 13, 11, 1, 3), note: (p) => p.disc(5, 12, 2.6).disc(12, 10, 2.4).line(7, 12, 7, 3, 1.4).line(14, 10, 14, 1, 1.4).line(7, 3, 14, 1, 2.4, 2),
  coral: (p) => p.line(8, 15, 8, 5, 2.4).line(8, 10, 3, 5, 2).line(8, 8, 13, 4, 2).line(3, 5, 3, 2, 1.6).line(13, 4, 13, 1, 1.6).line(5, 7, 6, 3, 1.4).dot(3, 2, 2).dot(13, 1, 2).dot(8, 4, 2).dot(6, 3, 2).line(4, 15, 12, 15, 1.6, 3),
  armor: (p) => p.poly([2, 2, 6, 2, 8, 4, 10, 2, 14, 2, 15, 7, 12, 7, 12, 15, 4, 15, 4, 7, 1, 7]).line(8, 5, 8, 14, 1, 3).line(5, 8, 5, 13, 1, 2),
  arrow: (p) => p.line(3, 13, 12, 4, 2, 3).poly([15, 1, 8, 3, 13, 8], 2).line(1, 12, 3, 14, 2).line(3, 10, 5, 12, 1),
  axe: (p) => p.line(4, 15, 10, 2, 2, 3).poly([8, 1, 15, 2, 14, 9, 10, 9, 7, 5]).line(14, 3, 13, 9, 1, 2),
  banner: (p) => p.line(3, 1, 3, 15, 2, 3).poly([4, 2, 14, 2, 14, 12, 9, 9, 4, 12]).disc(9, 6, 2, 2),
  bolt: (p) => bolt(p, 5).line(8, 2, 5, 8, 1, 2), boot: (p) => p.poly([4, 1, 9, 1, 9, 9, 15, 11, 15, 14, 4, 14]).box(4, 13, 11, 2, 3).box(4, 2, 5, 2, 2),
  branch: (p) => p.line(3, 14, 12, 3, 2, 3).line(7, 9, 5, 4, 1).line(9, 7, 14, 8, 1).disc(12, 3, 2, 2).disc(5, 4, 1.5).disc(14, 9, 1.5), bubble: (p) => p.arc(8, 8, 6, 0, 6.3, 1.6).disc(6, 5, 1.6, 2).disc(10, 10, 1, 3),
  cage: (p) => { for (let x = 3; x < 14; x += 3) p.line(x, 3, x, 13, 1.4); return p.box(2, 2, 13, 2, 3).box(2, 13, 13, 2, 3).disc(8, 8, 2, 2); }, cloak: (p) => p.poly([6, 1, 10, 1, 14, 15, 2, 15]).poly([7, 4, 9, 4, 11, 15, 8, 12, 5, 15], 3).box(6, 1, 5, 2, 2),
  crescent: (p) => p.disc(7, 8, 6.4).disc(10, 6, 5.2, 0).disc(12, 3, 1, 2), crown: (p) => p.poly([1, 4, 5, 8, 8, 2, 11, 8, 15, 4, 14, 13, 2, 13]).box(2, 12, 12, 2, 3).disc(8, 9, 1, 2),
  dagger: (p) => p.line(6, 9, 12, 3, 2).dot(13, 2, 2).line(4, 9, 7, 12, 2, 3).line(3, 13, 4, 12, 2, 3), dash: (p) => p.poly([6, 3, 15, 8, 6, 13, 9, 8], 2).line(1, 5, 5, 5).line(0, 8, 6, 8).line(1, 11, 5, 11),
  dragon: (p) => p.arc(7, 10, 4.5, 0.5, 4.6, 3).poly([5, 3, 12, 3, 15, 7, 9, 9, 5, 7]).line(5, 3, 2, 1, 1, 2).disc(10, 5, 1, 2).line(8, 9, 14, 8, 1, 3), dust: (p) => { for (let i = 0; i < 16; i++) p.disc(3 + ((i * 7) % 11), 3 + ((i * 5) % 11), i % 3 ? 0.6 : 1.3, i % 3 ? 1 : 2); return p; },
  eclipse: (p) => p.disc(8, 8, 7, 2).disc(8, 8, 5.4, 3).arc(8, 8, 7, 3.4, 5, 2, 1), eye: (p) => p.poly([0, 8, 5, 3, 11, 3, 16, 8, 11, 13, 5, 13]).disc(8, 8, 3.2, 3).disc(7, 7, 1.1, 2),
  fangs: (p) => p.box(1, 2, 14, 3, 3).poly([2, 4, 7, 4, 5, 14], 2).poly([9, 4, 14, 4, 11, 14], 2).poly([7, 4, 9, 4, 8, 8]), feather: (p) => p.poly([14, 1, 14, 6, 6, 13, 3, 12, 6, 5]).line(2, 15, 13, 3, 1, 3).line(8, 5, 12, 2, 1, 2),
  fist: (p) => p.box(3, 4, 10, 8).box(3, 11, 8, 4, 3).box(4, 3, 2, 4, 2).box(7, 3, 2, 4, 2).box(10, 3, 2, 4, 2).line(3, 8, 12, 8, 1, 3), flame: (p) => p.poly([8, 0, 13, 7, 13, 12, 9, 15, 5, 15, 2, 11, 4, 6, 6, 8]).poly([8, 7, 11, 11, 9, 14, 6, 14, 5, 11], 2),
  flask: (p) => p.box(6, 1, 4, 5, 3).disc(8, 10, 5).box(4, 9, 9, 2, 2).box(5, 1, 6, 1, 2), flower: (p) => { for (let i = 0; i < 5; i++) p.disc(8 + Math.cos(i * 1.257 - 1.57) * 4, 7 + Math.sin(i * 1.257 - 1.57) * 4, 2.6); return p.disc(8, 7, 2, 2).line(8, 11, 8, 15, 1, 3); },
  frog: (p) => p.disc(8, 10, 6, 1, 4.5).disc(4, 5, 2.2).disc(12, 5, 2.2).dot(4, 5, 3).dot(12, 5, 3).line(4, 11, 12, 11, 1, 3).disc(8, 8, 1, 2), gem: (p) => p.poly([4, 2, 12, 2, 15, 6, 8, 15, 1, 6]).poly([5, 3, 8, 3, 6, 6, 3, 6], 2).line(1, 6, 14, 6, 1, 3).line(8, 14, 10, 6, 1, 3),
  geyser: (p) => p.poly([6, 15, 7, 5, 9, 5, 10, 15]).disc(4, 4, 2.4, 2).disc(12, 4, 2.4, 2).disc(8, 2.5, 2.6, 2).box(2, 14, 12, 2, 3), ghost: (p) => p.disc(8, 6, 5).box(3, 6, 11, 7).poly([3, 12, 5, 15, 7, 12]).poly([8, 12, 10, 15, 13, 12]).box(5, 5, 2, 3, 3).box(10, 5, 2, 3, 3),
  hammer: (p) => p.line(4, 15, 8, 6, 2, 3).box(3, 2, 11, 5).box(3, 2, 11, 1, 2).box(3, 6, 11, 1, 3), heart: (p) => p.disc(5, 5, 3.6).disc(11, 5, 3.6).poly([1, 6, 15, 6, 8, 15]).disc(5, 4, 1.2, 2), horn: (p) => p.poly([1, 9, 9, 6, 15, 1, 15, 14, 9, 11, 1, 11]).box(13, 2, 2, 12, 2).box(5, 11, 2, 4, 3),
  lava: (p) => p.poly([0, 15, 5, 6, 11, 6, 16, 15], 3).poly([7, 6, 9, 6, 10, 10, 8, 12, 10, 15, 5, 15, 7, 11], 1).disc(8, 3, 1.4, 2).dot(5, 3).dot(11, 2), leaf: (p) => p.poly([14, 1, 14, 8, 8, 14, 3, 13, 2, 8, 8, 2]).line(1, 15, 12, 4, 1, 3).line(7, 4, 11, 2, 1, 2),
  mask: (p) => p.poly([2, 2, 14, 2, 14, 9, 8, 15, 2, 9]).poly([4, 6, 7, 7, 6, 9, 4, 8], 3).poly([12, 6, 9, 7, 10, 9, 12, 8], 3).box(3, 2, 10, 2, 2), moonbeam: (p) => p.poly([6, 0, 10, 0, 13, 15, 3, 15]).poly([7, 0, 9, 0, 10, 15, 6, 15], 2).disc(8, 14, 6, 1, 1.5),
  mountain: (p) => p.poly([0, 15, 8, 1, 16, 15]).poly([8, 1, 11, 7, 8, 5, 5, 7], 2).poly([8, 6, 16, 15, 9, 15], 3), mushroom: (p) => p.disc(8, 7, 7, 1, 5.5).box(0, 9, 16, 5, 0).box(6, 9, 5, 6, 2).disc(5, 5, 1.2, 2).disc(10, 4, 1.4, 2).box(1, 8, 14, 1, 3),
  net: (p) => { for (let i = 1; i < 16; i += 4) p.line(i, 1, i, 14).line(1, i, 14, i); return p.arc(8, 8, 7, 0, 6.3, 1.4, 2); }, orb: (p) => p.disc(8, 8, 6.4).disc(9, 9, 4.6, 3).disc(8, 8, 4).disc(6, 5, 1.6, 2), pearl: (p) => p.poly([0, 10, 16, 10, 12, 15, 4, 15], 3).disc(8, 7, 4.6).disc(6.5, 5.5, 1.5, 2),
  phoenix: (p) => p.poly([8, 5, 0, 1, 2, 8, 7, 11]).poly([8, 5, 16, 1, 14, 8, 9, 11]).poly([8, 2, 10, 9, 8, 15, 6, 9], 2).line(6, 12, 4, 15).line(10, 12, 12, 15), pillar: (p) => p.box(5, 0, 6, 13).box(7, 0, 2, 13, 2).disc(8, 13, 7, 3, 2.4).disc(8, 12.5, 4, 1, 1.4),
  rain: (p) => { p.disc(5, 4, 3).disc(10, 4, 3.6).box(3, 4, 11, 3); for (let i = 0; i < 4; i++) p.line(4 + i * 3, 9, 3 + i * 3, 13, 1, 2); return p; }, ring: (p) => p.arc(8, 10, 4.6, 0, 6.3, 2).poly([5, 2, 11, 2, 12, 5, 8, 8, 4, 5], 2), robe: (p) => p.poly([5, 1, 11, 1, 15, 8, 12, 9, 13, 15, 3, 15, 4, 9, 1, 8]).line(8, 2, 8, 14, 1, 2).box(4, 9, 9, 1, 3),
  roots: (p) => p.line(8, 0, 8, 6, 3).line(8, 6, 2, 14, 2).line(8, 6, 14, 14, 2).line(8, 6, 7, 15, 2, 3).line(5, 10, 1, 10).line(11, 10, 15, 9), scroll: (p) => p.box(3, 3, 10, 10).box(2, 1, 12, 3, 2).box(2, 12, 12, 3, 2).line(5, 6, 10, 6, 1, 3).line(5, 8, 10, 8, 1, 3).line(5, 10, 8, 10, 1, 3),
  shell: (p) => { p.disc(8, 9, 7, 1, 6.5).box(0, 14, 16, 2, 0); for (let i = 0; i < 5; i++) p.line(8, 14, 2 + i * 3, 4, 1, 3); return p.box(5, 13, 6, 2, 2); }, shield: (p) => p.poly([1, 2, 8, 0, 15, 2, 14, 9, 8, 15, 2, 9]).poly([3, 3, 8, 2, 8, 13, 3, 8], 2).line(8, 2, 8, 13, 1, 3),
  skull: (p) => p.disc(8, 6, 6, 1, 5.5).box(5, 10, 7, 4).disc(5.5, 7, 1.6, 3).disc(10.5, 7, 1.6, 3).box(6, 12, 1, 2, 3).box(9, 12, 1, 2, 3).disc(6, 3, 1, 2), snow: (p) => { for (let i = 0; i < 3; i++) { const a = i * 1.047; p.line(8 - Math.cos(a) * 6.5, 8 - Math.sin(a) * 6.5, 8 + Math.cos(a) * 6.5, 8 + Math.sin(a) * 6.5, 1.4); } return p.arc(8, 8, 3.6, 0, 6.3, 1, 2); },
  spear: (p) => p.line(1, 15, 11, 5, 1.6, 3).poly([15, 1, 13, 7, 9, 3]).line(8, 5, 11, 8, 1.4, 2), spikes: (p) => p.poly([0, 15, 3, 6, 6, 15]).poly([4, 15, 8, 1, 12, 15]).poly([10, 15, 13, 7, 16, 15]).line(8, 2, 6, 13, 1, 2).line(9, 4, 11, 14, 1, 3), spiral: (p) => { for (let a = 0; a < 14; a += 0.1) p.disc(8 + Math.cos(a) * a * 0.5, 8 + Math.sin(a) * a * 0.5, 0.8, a > 9 ? 2 : 1); return p; },
  staff: (p) => p.line(3, 15, 10, 5, 1.8, 3).arc(11, 4, 3, 0, 6.3, 1.4).disc(11, 4, 1.4, 2), star: (p) => { const q: number[] = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 3 : 7.6, a = i * 0.628 - 1.57; q.push(8 + Math.cos(a) * r, 8.4 + Math.sin(a) * r); } return p.poly(q).disc(8, 8, 1.8, 2); },
  step: (p) => p.disc(5, 11, 2.6, 1, 3.6).disc(11, 5, 2.6, 1, 3.6).disc(5, 6, 1.2, 2).disc(11, 1, 1.2, 2), storm: (p) => bolt(p.disc(5, 4, 3, 3).disc(11, 4, 3.6, 3).box(3, 4, 11, 3, 3), 5, 2), sword: (p) => blade(p, 2.4), thorn: (p) => p.line(1, 13, 14, 4, 2, 3).poly([4, 12, 3, 5, 7, 10], 1).poly([8, 9, 9, 2, 11, 7], 1).poly([9, 8, 13, 13, 12, 6], 2),
  tree: (p) => p.box(7, 9, 3, 6, 3).disc(8, 5, 5).disc(4, 7, 3).disc(12, 7, 3).disc(7, 3, 1.6, 2), trident: (p) => p.line(2, 14, 9, 7, 1.6, 3).line(6, 4, 12, 10, 1.6).line(6, 4, 9, 1, 1.4, 2).line(9, 7, 14, 2, 1.4, 2).line(12, 10, 15, 7, 1.4, 2), tusk: (p) => p.arc(9, 3, 9, 1, 2.9, 3, 1).arc(9, 3, 8.4, 1.4, 2.8, 1, 2).box(11, 8, 4, 5, 3),
  wave: (p) => wavy(wavy(wavy(p, 3, 2), 7, 1, 3), 12, 3, 3), wing: (p) => p.poly([1, 2, 14, 1, 15, 5, 12, 6, 13, 9, 9, 9, 9, 13, 5, 11, 2, 7]).line(3, 3, 13, 2, 1, 2).line(5, 6, 11, 5, 1, 3).line(6, 9, 9, 8, 1, 3),
  plus: (p) => p.box(6, 2, 4, 12).box(2, 6, 12, 4), coin: (p) => p.disc(8, 8, 6.5).disc(8, 8, 4.4, 3).disc(7, 7, 3.4, 2), tower: (p) => p.poly([5, 5, 11, 5, 12, 15, 4, 15]).poly([1, 6, 8, 1, 15, 6], 2).box(7, 8, 2, 3, 3),
};
const cache = new Map<string, string>();
const css = (c: number[]): string => `rgb(${c.map((v) => Math.max(0, Math.min(255, Math.round(v)))).join(',')})`;

/** A pixel icon as an image address. `ground` false leaves the background clear. */
export function icon(glyph: string, color: string, ground = true): string {
  const key = `${glyph}|${color}|${ground}`; let url = cache.get(key); if (url) return url;
  const p = (GLYPHS[glyph] ?? GLYPHS.orb)(new Pad()), c = rgb(color.replace('#', '')), l = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2], k = l < 90 ? 1.45 : 1, tone = [[0, 0, 0], c.map((v) => v * k), c.map((v) => v * k * 0.6 + 246 * 0.4 + 20), c.map((v) => v * k * 0.5)];
  const cv = document.createElement('canvas'); cv.width = cv.height = 20; const x = cv.getContext('2d')!;
  if (ground) for (let y = 0; y < 20; y++) { x.fillStyle = css(c.map((v, i) => [13, 11, 16][i] + v * (0.12 + 0.26 * (Math.floor(y / 4) / 5)))); x.fillRect(0, y, 20, 1); }
  for (let y = -1; y < 17; y++) for (let i = -1; i < 17; i++) { const at = (a: number, b: number) => (a < 0 || b < 0 || a > 15 || b > 15 ? 0 : p.d[b * 16 + a]), t = at(i, y); if (t) { x.fillStyle = css(tone[t]); x.fillRect(i + 2, y + 2, 1, 1); } else if (at(i - 1, y) || at(i + 1, y) || at(i, y - 1) || at(i, y + 1)) { x.fillStyle = '#0d0b10'; x.fillRect(i + 2, y + 2, 1, 1); } }
  url = cv.toDataURL(); cache.set(key, url); return url;
}
export const glyphNames = Object.keys(GLYPHS);

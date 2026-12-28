/** The only colours in the game. Matte colours first, then the ones that shine on their own. */
const BASE = ('0d0b10 1a1519 2a2126 3d2f30 55504e 807a70 aca491 f6ecd2 2b1d14 4a2f1c 6e4526 94623a b98a54 d8b47c eedcb0 5a4316 8a6a22 c0922f e6bf55 '
  + '3d0f10 6e1a17 a32c1e cf4a2a ec7d3e 1c2216 303a20 4c5530 717a44 9ba066 0c1c20 10262a 1b4244 2e6660 4f8f80 86bda6 c0dfc8 11172b 1f2c4a 33496f 56759a 8ea9bd 2a1c33 4b3455 775a7c a98aa5').split(' ');
/** Dark to light runs in the list above. A step halfway between neighbours makes shading smooth without new hues. */
const RUNS = [8, 7, 4, 5, 5, 7, 5, 4], STEPS: string[] = [];
RUNS.reduce((at, n) => { for (let i = at; i + 1 < at + n; i++) { const [a, b] = [BASE[i], BASE[i + 1]].map((h) => parseInt(h, 16)); STEPS.push([16, 8, 0].map((s) => ((((a >> s) & 255) + ((b >> s) & 255)) >> 1).toString(16).padStart(2, '0')).join('')); } return at + n; }, 0);
export const MATTE = [...BASE, ...STEPS.filter((h) => !BASE.includes(h))];
/** Drawn at full brightness and picked up by the glow pass. */
export const GLOWS = 'ff9a3c ffe08a 5ff0d0 8fd0ff d59bff ff5a3c c8ff7a ffffff ff7ab8'.split(' ');
export const PALETTE = [...MATTE, ...GLOWS];
export const GLOW_START = MATTE.length;
export const rgb = (hex: string): [number, number, number] => [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
const RGB = PALETTE.map(rgb);

const luma = (r: number, g: number, b: number): number => 0.3 * r + 0.59 * g + 0.11 * b;
/** Nearest palette entry. Glowing colours only match when nearly exact, so they are always deliberate. */
export function nearest(r: number, g: number, b: number): number {
  let best = 0, bd = Infinity;
  for (let i = 0; i < RGB.length; i++) {
    const [R, G, B] = RGB[i], dr = r - R, dg = g - G, db = b - B;
    if (i >= GLOW_START) { if (Math.abs(dr) + Math.abs(dg) + Math.abs(db) < 9) return i; continue; }
    const dl = luma(dr, dg, db), d = 0.36 * dr * dr + 0.44 * dg * dg + 0.2 * db * db + dl * dl * 0.8;
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}
/** Palette index by hex, for drawing code. 1-based storage keeps 0 free for "nothing here". */
export const ink = (hex: string): number => { const i = PALETTE.indexOf(hex.replace('#', '')); if (i < 0) throw new Error(`#${hex} is not in the palette`); return i + 1; };

import * as THREE from 'three';
import { Rng, clamp, lerp, smooth } from '../core/math.js';

/** Paints seamless ground textures (albedo, normal + roughness, emissive cracks) in memory. */
export class GroundPainter {
  constructor(size = 512) { this.size = size; }

  #cells(n, seed) { const r = new Rng(seed); return Array.from({ length: n * n }, () => [r.next(), r.next(), r.next()]); }
  #voronoi(cells, n, u, v) {
    const x = u * n, y = v * n, cx = Math.floor(x), cy = Math.floor(y);
    let a = 9, b = 9, id = 0;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
      const c = cells[((cy + j + n) % n) * n + ((cx + i + n) % n)];
      const d = Math.hypot(cx + i + c[0] - x, cy + j + c[1] - y);
      if (d < a) { b = a; a = d; id = c[2]; } else if (d < b) b = d;
    }
    return [b - a, id];
  }
  #fbm(grids, u, v) {
    let s = 0, amp = 0.5;
    for (const { n, g } of grids) {
      const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y); let f = x - i, k = y - j;
      f = f * f * (3 - 2 * f); k = k * k * (3 - 2 * k);
      const at = (a, b) => g[((b + n) % n) * n + ((a + n) % n)][0];
      s += amp * lerp(lerp(at(i, j), at(i + 1, j), f), lerp(at(i, j + 1), at(i + 1, j + 1), f), k); amp /= 2;
    }
    return s;
  }

  paint({ stone, dirt, crack, stoneCells = 9, cover = 0.5, crackGlow = 0 }) {
    const n = this.size, H = new Float32Array(n * n), col = new Uint8Array(n * n * 4), nor = new Uint8Array(n * n * 4), emi = new Uint8Array(n * n * 4), rough = new Uint8Array(n * n * 4);
    const cells = this.#cells(stoneCells, 7), grids = [6, 12, 24, 48, 96].map((k, i) => ({ n: k, g: this.#cells(k, 31 + i) }));
    const S = new THREE.Color(stone), D = new THREE.Color(dirt), K = new THREE.Color(crack), c = new THREE.Color();
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const u = x / n, v = y / n, f = this.#fbm(grids, u, v), i = y * n + x;
      const [edge, id] = this.#voronoi(cells, stoneCells, u + (f - 0.5) * 0.06, v + (f - 0.5) * 0.05);
      const slab = smooth(0.03, 0.14, edge) * smooth(cover - 0.16, cover + 0.06, f * 0.75 + id * 0.32);
      H[i] = slab * (0.55 + id * 0.3) + f * 0.45;
      c.copy(D).lerp(S, slab).multiplyScalar(0.55 + f * 0.75 + (id - 0.5) * 0.25 * slab);
      c.convertLinearToSRGB();
      col.set([clamp(c.r) * 255, clamp(c.g) * 255, clamp(c.b) * 255, 255], i * 4);
      rough.set([0, clamp(0.96 - slab * 0.4 - f * 0.12) * 255, 0, 255], i * 4);
      const g = crackGlow * smooth(0.055, 0, edge) * smooth(0.42, 0.62, f);
      emi.set([K.r * g * 255, K.g * g * 255, K.b * g * 255, 255], i * 4);
    }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const at = (a, b) => H[((b + n) % n) * n + ((a + n) % n)];
      const dx = (at(x - 1, y) - at(x + 1, y)) * 3.4, dy = (at(x, y - 1) - at(x, y + 1)) * 3.4, l = 1 / Math.hypot(dx, dy, 1);
      nor.set([(dx * l * 0.5 + 0.5) * 255, (dy * l * 0.5 + 0.5) * 255, (l * 0.5 + 0.5) * 255, 255], (y * n + x) * 4);
    }
    const tex = (data, srgb) => {
      const t = new THREE.DataTexture(data, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(20, 20);
      t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
    };
    return { map: tex(col, true), normalMap: tex(nor), roughnessMap: tex(rough), emissiveMap: tex(emi) };
  }
}

/**
 * Baked textures leave lone specks of colour that turn to noise at game size. Each surface voxel that matches
 * almost none of its neighbours takes the colour most of them share, so shapes read as clean patches.
 */
export function declutter(d: Uint8Array, n: number, layers: number, frames: number): void {
  const src = d.slice(), at: number[] = []; for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) for (const x of [-1, 0, 1]) if (x || y || z) at.push((y * n + z) * n + x);
  const count = new Uint8Array(256), one = n * n * layers;
  for (let f = 0; f < frames; f++) for (let k = f * one + n * n; k < (f + 1) * one - n * n; k++) {
    const own = src[k]; if (!own) continue; let best = own, most = 0; for (const o of at) { const v = src[k + o]; if (v && ++count[v] > most) { most = count[v]; best = v; } }
    if (best !== own && count[own] <= 3 && most >= 5) d[k] = best; for (const o of at) count[src[k + o]] = 0;
  }
}

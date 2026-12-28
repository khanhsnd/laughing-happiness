import { expect, it } from 'vitest';
import { parseVox } from '../src/view/stacks/VoxelModel';
it('reads a MagicaVoxel file, so new art can be dropped in', () => {
  const chunk = (id: string, body: number[]) => [...id].map((c) => c.charCodeAt(0)).concat([body.length & 255, body.length >> 8, 0, 0, 0, 0, 0, 0], body), i32 = (n: number) => [n & 255, n >> 8, 0, 0];
  const kids = [...chunk('SIZE', [...i32(4), ...i32(4), ...i32(6)]), ...chunk('XYZI', [...i32(3), 0, 0, 0, 1, 1, 1, 2, 1, 2, 2, 5, 1]), ...chunk('RGBA', Array.from({ length: 1024 }, (_, i) => (i % 4 === 3 ? 255 : 180)))];
  const main = [...'MAIN'].map((c) => c.charCodeAt(0)).concat([0, 0, 0, 0], i32(kids.length), kids), file = new Uint8Array([...'VOX '].map((c) => c.charCodeAt(0)).concat(i32(150), main));
  const s = parseVox(file.buffer); expect(s.layers).toBeGreaterThanOrEqual(6);
});

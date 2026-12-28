import type { StackData } from '../../view/stacks/VoxelModel';
import { VoxelModel } from '../../view/stacks/VoxelModel';

/** Everything not made from a 3D model is laid down here, slice by slice, like rock or shell. */
type Build = () => StackData;
const EMBER = 'ff9a3c', GOLD = 'ffe08a', JADE = '5ff0d0', SKY = '8fd0ff', VIOLET = 'd59bff', WHITE = 'ffffff';
const strata = ['4a2f1c', '6e4526', '6e4526', '94623a', '55504e', '4a2f1c', '807a70', '6e4526'];
const reef = ['1b4244', '2e6660', '2e6660', '4f8f80', '4b3455', '1b4244', '775a7c', '2e6660'];
const band = (list: string[], step = 2) => (_x: number, y: number, _z: number) => list[Math.floor(y / step) % list.length];

// ---------------------------------------------------------------- woods
export const autumnTree = (seed: number, crown: string[]): Build => () => {
  const m = new VoxelModel(44, 58, seed), lean = (m.noise(1, 2) - 0.5) * 8;
  m.limb([[0, 0, 0], [lean * 0.3, 14, 0], [lean, 30, lean * 0.4]], 3.4, 1.6, ['4a2f1c', '2b1d14', '4a2f1c', '6e4526']);
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + seed; m.limb([[0, 1, 0], [Math.cos(a) * 6, 0, Math.sin(a) * 6]], 1.8, 0.8, ['2b1d14', '4a2f1c']); m.limb([[lean * 0.6, 20, 0], [lean + Math.cos(a) * 10, 30, Math.sin(a) * 10]], 1.3, 0.7, '4a2f1c'); }
  // The crown is separate plates with air between them, so it reads as layers from the side.
  const plates = 6;
  for (let p = 0; p < plates; p++) {
    const y = 24 + p * 5, r = [15, 19, 18, 15, 11, 6][p], ox = lean + (m.noise(p, 3) - 0.5) * 6, oz = (m.noise(p, 5) - 0.5) * 6;
    m.lathe(y, y + 3, (_y, a) => r * (0.72 + 0.38 * m.smooth(Math.cos(a) * 9 + 40 + p * 17, Math.sin(a) * 9 + 40, 4)), (x, yy, z) => (m.noise(x, yy, z) < 0.2 ? null : crown[Math.min(crown.length - 1, Math.floor((yy - y) * 0.7 + m.noise(x, z, p) * 2 + p * 0.25))]), ox, oz);
  }
  return m.toStack();
};
export const pine = (seed: number): Build => () => {
  const m = new VoxelModel(34, 62, seed);
  m.limb([[0, 0, 0], [0, 56, 0]], 2.6, 0.7, ['2b1d14', '4a2f1c']);
  for (let p = 0; p < 9; p++) { const y = 10 + p * 5.4, r = 14 - p * 1.4; m.lathe(Math.round(y), Math.round(y) + 3, (yy, a) => (r - (yy - y) * 1.6) * (0.75 + 0.25 * Math.cos(a * 7 + p * 2)), ['1c2216', '303a20', '303a20', '4c5530']); }
  return m.toStack();
};
export const deadTree = (seed: number): Build => () => {
  const m = new VoxelModel(38, 46, seed), c = ['2a2126', '3d2f30', '55504e'];
  m.limb([[0, 0, 0], [2, 16, 1], [-1, 30, 2]], 3, 1.2, c);
  for (let i = 0; i < 7; i++) { const a = i * 2.4 + seed, y = 14 + i * 3; m.limb([[1, y, 1], [Math.cos(a) * 9, y + 7, Math.sin(a) * 9], [Math.cos(a + 0.5) * 14, y + 13, Math.sin(a + 0.5) * 14]], 1.3, 0.6, c); }
  return m.toStack();
};
export const coralTree = (seed: number, c: string[]): Build => () => {
  const m = new VoxelModel(44, 48, seed);
  const grow = (x: number, y: number, z: number, a: number, r: number, d: number): void => { const nx = x + Math.cos(a) * 6, nz = z + Math.sin(a) * 6, ny = y + 8 + m.noise(d, seed) * 3; m.limb([[x, y, z], [nx, ny, nz]], r, r * 0.8, (_x, yy) => c[Math.min(c.length - 1, Math.floor(yy / 11))]); if (d < 3) { grow(nx, ny, nz, a + 0.8, r * 0.75, d + 1); grow(nx, ny, nz, a - 0.9, r * 0.75, d + 1); } else m.ball(nx, ny, nz, 2.4, 1.6, 2.4, [c[c.length - 1], 'c0dfc8']); };
  for (let i = 0; i < 3; i++) grow(0, 0, 0, i * 2.1 + seed, 3.2, 0);
  return m.toStack();
};
export const tableCoral = (seed: number): Build => () => {
  const m = new VoxelModel(46, 38, seed); m.limb([[0, 0, 0], [1, 28, 0]], 4, 3, ['1b4244', '10262a']);
  [[12, 14, 5], [19, 20, 0], [15, 27, -3], [9, 33, 2]].forEach(([r, y, o], i) => m.lathe(y, y + 3, (yy, a) => r * (0.82 + 0.2 * m.smooth(Math.cos(a) * 8 + 30, Math.sin(a) * 8 + 30 + i * 9, 3)) - (y + 2 - yy) * 2.4, (x, yy, z) => (yy === y + 2 ? (m.noise(x, z) < 0.3 ? '86bda6' : '4f8f80') : i % 2 ? '4b3455' : '2e6660'), o, o * 0.6));
  return m.toStack();
};
export const kelp = (seed: number): Build => () => {
  const m = new VoxelModel(30, 56, seed);
  for (let i = 0; i < 7; i++) { const a = i * 0.9 + seed, r = 3 + m.noise(i, 1) * 7, h = 34 + m.noise(i, 2) * 20; for (let y = 0; y < h; y++) { const x = Math.cos(a) * r + Math.sin(y * 0.17 + i) * 2.5, z = Math.sin(a) * r + Math.cos(y * 0.15 + i) * 2.5; m.box(Math.round(x) - 1, y, Math.round(z), Math.round(x) + (y % 6 < 3 ? 1 : 0), y, Math.round(z) + (y % 6 > 2 ? 1 : 0), y > h - 8 ? '717a44' : ['1b4244', '303a20', '2e6660'][i % 3]); } }
  return m.toStack();
};
export const boulder = (seed: number, c = strata, moss = '4c5530'): Build => () => {
  const m = new VoxelModel(40, 30, seed), h = 16 + m.noise(3, 3) * 12;
  m.lathe(0, h, (y, a) => (15 - (y / h) ** 2 * 9) * (0.7 + 0.45 * m.smooth(Math.cos(a) * 6 + 20 + Math.floor(y / 4) * 0.8, Math.sin(a) * 6 + 20, 3)), (x, y, z) => (y > h - 3 && m.noise(x, z) < 0.7 ? moss : c[Math.floor(y / 2.5 + m.smooth(x + 40, z + 40, 9)) % c.length]));
  return m.toStack();
};
export const ruin = (seed: number, sea: boolean): Build => () => {
  const m = new VoxelModel(40, 46, seed), c = sea ? ['4f8f80', '2e6660', '807a70'] : ['807a70', 'aca491', '55504e'], h = 20 + m.noise(1, 1) * 20;
  m.box(-9, 0, -9, 8, 3, 8, c[2]);
  m.lathe(4, h, (y, a) => (y % 9 === 0 ? 5.4 : 6.4) - (Math.cos(a * 8) > 0.6 ? 0.9 : 0) - (y > h - 5 ? m.noise(Math.round(a * 4), 1) * 6 : 0), (x, y, z) => c[m.noise(x, y, z) < 0.25 ? 2 : (Math.floor(y / 9) % 2)]);
  m.lathe(0, 6, () => 4.5, c, 13, 11);
  return m.toStack();
};
export const tuft = (seed: number, c: string[], h = 7): Build => () => {
  const m = new VoxelModel(16, 12, seed);
  for (let i = 0; i < 12; i++) { const x = (m.noise(i, 1) - 0.5) * 11, z = (m.noise(i, 2) - 0.5) * 11, k = 2 + m.noise(i, 3) * h, l = (m.noise(i, 4) - 0.5) * 4; for (let y = 0; y < k; y++) m.set(x + (l * y) / h, y, z, c[Math.min(c.length - 1, Math.floor((y / k) * c.length))]); }
  return m.toStack();
};
export const pebbles = (seed: number, c: string[]): Build => () => { const m = new VoxelModel(22, 6, seed); for (let i = 0; i < 6; i++) m.ball((m.noise(i, 1) - 0.5) * 16, 0, (m.noise(i, 2) - 0.5) * 16, 1.5 + m.noise(i, 3) * 2.5, 1.5 + m.noise(i, 4) * 3, 1.5 + m.noise(i, 5) * 2, c); return m.toStack(); };
export const lily = (seed: number): Build => () => { const m = new VoxelModel(24, 9, seed); for (let i = 0; i < 4; i++) { const x = (m.noise(i, 1) - 0.5) * 14, z = (m.noise(i, 2) - 0.5) * 14; m.lathe(2, 3, (_y, a) => (Math.abs(a - 1) < 0.35 ? 0 : 3.5 + m.noise(i, 5) * 1.5), ['4c5530', '717a44'], x, z); } m.lathe(3, 7, (y, a) => 3.6 - Math.abs(y - 5) * 0.6 - (Math.cos(a * 5) > 0.2 ? 0 : 1.4), (_x, y) => (y > 5 ? 'f6ecd2' : 'a98aa5')); m.set(0, 7, 0, 'e6bf55'); return m.toStack(); };

// ---------------------------------------------------------------- buildings
export const mountainTower: Build = () => {
  const m = new VoxelModel(56, 104, 7);
  m.box(-20, 0, -20, 19, 3, 19, ['55504e', '4a2f1c', '55504e']); m.box(-17, 4, -17, 16, 7, 16, ['807a70', '55504e', '807a70']);
  m.lathe(8, 58, (y, a) => 12.5 - y * 0.055 + (y % 10 < 2 ? 1.4 : 0) + (m.smooth(Math.cos(a) * 9 + 20, y, 5) - 0.5) * 2.2, band(strata, 3));
  for (const y of [18, 38, 56]) m.lathe(y, y + 3, () => 14.2 - y * 0.05, (x, yy, z) => (Math.abs(x) + Math.abs(z)) % 7 === 0 && yy === y + 1 ? EMBER : 'c0922f');
  for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; for (let y = 24; y < 34; y++) for (let k = -1; k <= 1; k++) m.set(Math.cos(a) * 12.4 - Math.sin(a) * k, y, Math.sin(a) * 12.4 + Math.cos(a) * k, y > 31 && k ? 'c0922f' : EMBER); }
  // Two swept roofs with a lantern room between.
  const roof = (y: number, r: number) => { for (let i = 0; i < 8; i++) { const w = Math.round(r - i * 2.3 + (i === 0 ? 0 : -1)); for (let x = -w; x <= w; x++) for (let z = -w; z <= w; z++) { const corner = Math.max(0, Math.abs(x) + Math.abs(z) - w * 1.55); m.set(x, y + i + Math.floor(corner * 0.35), z, (Math.abs(x) + Math.abs(z)) % 4 === 0 ? '6e1a17' : i === 0 ? 'c0922f' : 'a32c1e'); } } };
  roof(60, 21); m.lathe(68, 80, () => 8, (x, _y, z) => (Math.abs(x) > 5 && Math.abs(z) > 5 ? '6e4526' : GOLD)); m.lathe(68, 80, () => 6, EMBER); roof(80, 16);
  m.lathe(88, 100, (y) => 3.4 - (y - 88) * 0.25, 'e6bf55'); m.ball(0, 98, 0, 2.6, 3.2, 2.6, EMBER);
  return m.toStack();
};
export const deepTower: Build = () => {
  const m = new VoxelModel(56, 104, 9);
  m.lathe(0, 6, (y, a) => 21 - y * 0.8 + Math.cos(a * 9) * 1.6, ['1b4244', '10262a', '2e6660']);
  // A shell wound upwards: each slice a little smaller and turned a little further.
  for (let y = 4; y < 92; y++) {
    const r = 14.5 * (1 - (y / 100) ** 1.35) + 2, t = y * 0.16, rib = y % 8 < 2 ? 1.6 : 0;
    m.lathe(y, y + 1, (_y, a) => r + rib + 1.8 * Math.max(0, Math.cos(a - t)) * 1.6, (x, yy, z) => { const a = Math.atan2(z, x), s = Math.cos(a - t); return s > 0.93 ? (yy % 5 < 3 ? JADE : '86bda6') : rib ? 'eedcb0' : reef[Math.floor(yy / 4 + s + 8) % reef.length]; });
  }
  for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.4; m.limb([[Math.cos(a) * 12, 4, Math.sin(a) * 12], [Math.cos(a) * 20, 16, Math.sin(a) * 20], [Math.cos(a + 0.4) * 17, 28 + i * 3, Math.sin(a + 0.4) * 17]], 2.6, 1, ['775a7c', '4b3455', 'a98aa5']); m.ball(Math.cos(a + 0.4) * 17, 29 + i * 3, Math.sin(a + 0.4) * 17, 2, 2, 2, SKY); }
  m.ball(0, 95, 0, 5, 5, 5, [JADE, 'c0dfc8']); for (let i = 0; i < 5; i++) { const a = i * 1.257; m.limb([[Math.cos(a) * 3, 88, Math.sin(a) * 3], [Math.cos(a) * 8, 94, Math.sin(a) * 8], [Math.cos(a) * 6, 103, Math.sin(a) * 6]], 1.4, 0.6, 'eedcb0'); }
  return m.toStack();
};
export const mountainBarracks = (ranged: boolean): Build => () => {
  const m = new VoxelModel(68, 48, 3);
  m.box(-28, 0, -24, 27, 3, 23, ['55504e', '807a70']); m.box(-22, 4, -17, 21, 18, 16, (x, y, z) => (Math.abs(x) % 11 === 0 || Math.abs(z) % 11 === 0 ? '4a2f1c' : strata[(y >> 2) % strata.length]));
  m.box(-6, 4, 14, 5, 15, 18, (x, y) => (Math.abs(x + 0.5) > 4 || y > 13 ? 'c0922f' : '0d0b10')); for (const x of [-15, 14]) m.box(x - 2, 9, 16, x + 2, 13, 17, EMBER);
  for (let i = 0; i < 12; i++) m.box(-28 + i * 2, 19 + i, -23 + Math.round(i * 1.9), 27 - i * 2, 19 + i, 22 - Math.round(i * 1.9), (x) => (Math.abs(x) % 4 === 0 ? '6e1a17' : i === 0 ? 'c0922f' : ranged ? '94623a' : 'a32c1e'));
  if (ranged) { m.lathe(30, 44, () => 2, '6e4526'); m.ball(0, 44, 0, 4, 3, 4, EMBER); } else for (const s of [-1, 1]) m.limb([[s * 8, 30, 0], [s * 14, 38, 0], [s * 10, 46, 0]], 2, 0.8, 'eedcb0');
  return m.toStack();
};
export const deepBarracks = (ranged: boolean): Build => () => {
  const m = new VoxelModel(68, 46, 5), c = ranged ? ['4b3455', '775a7c', 'a98aa5'] : ['2e6660', '4f8f80', '86bda6'];
  m.lathe(0, 4, (_y, a) => 30 + Math.cos(a * 11) * 1.5, ['1b4244', '10262a']);
  // A half-buried scallop.
  for (let y = 4; y < 34; y++) { const k = 1 - ((y - 4) / 31) ** 2; m.lathe(y, y + 1, (_y, a) => 25 * Math.sqrt(k) * (0.9 + 0.1 * Math.cos(a * 16)), (x, yy, z) => (Math.cos(Math.atan2(z, x) * 16) > 0.55 ? 'eedcb0' : c[Math.floor(yy / 5) % 3])); }
  m.box(-6, 4, 12, 5, 16, 26, (x, y) => (y > 14 || Math.abs(x + 0.5) > 4 ? 'eedcb0' : '0d0b10')); m.box(-3, 5, 25, 2, 12, 26, JADE);
  for (let i = 0; i < 3; i++) { const a = -0.6 - i; m.limb([[Math.cos(a) * 20, 8, Math.sin(a) * 20], [Math.cos(a) * 24, 30 + i * 4, Math.sin(a) * 20]], 2.4, 1, c); m.ball(Math.cos(a) * 24, 32 + i * 4, Math.sin(a) * 20, 2.6, 2.6, 2.6, ranged ? VIOLET : JADE); }
  return m.toStack();
};
export const mountainAncient: Build = () => {
  const m = new VoxelModel(132, 116, 11);
  [[60, 0, 6], [52, 6, 12], [43, 12, 19], [34, 19, 26]].forEach(([r, a, b]) => m.box(-r, a, -r, r - 1, b - 1, r - 1, (x, y, z) => (y === b - 1 ? ((x + z) % 9 === 0 ? '55504e' : '807a70') : strata[Math.floor(y / 2) % strata.length])));
  for (let i = 0; i < 4; i++) for (let y = 0; y < 26; y++) { const d = 62 - y; for (let k = -8; k <= 8; k++) { const [x, z] = [[k, d], [-k, -d], [d, k], [-d, -k]][i]; m.set(x, y, z, Math.abs(k) > 6 ? 'c0922f' : 'aca491'); m.set(x * 0.98, Math.max(0, y - 1), z * 0.98, '807a70'); } }
  // The bronze drum, struck once for every age of the mountain.
  m.lathe(26, 62, (y) => 24 - 5 * Math.sin(((y - 26) / 36) * Math.PI) + (y > 57 ? 3 : 0), (x, y, z) => { const a = Math.atan2(z, x); return y % 9 === 0 ? 'e6bf55' : y % 9 > 5 && Math.cos(a * 18 + (y % 18 > 8 ? 1.5 : 0)) > 0.35 ? '5a4316' : Math.cos(a * 6) > 0.96 && y > 34 && y < 54 ? EMBER : 'c0922f'; });
  m.lathe(62, 64, () => 26, (x, _y, z) => { const r = Math.hypot(x, z), a = Math.atan2(z, x); return r < 4 || (r < 17 && Math.cos(a * 14) > 0.75 - (17 - r) * 0.03) ? GOLD : Math.floor(r) % 5 === 0 ? 'e6bf55' : '8a6a22'; });
  for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785, x = Math.cos(a) * 46, z = Math.sin(a) * 46; m.lathe(12, 52, (y) => 5 - (y > 46 ? 0 : 1), band(strata, 3), x, z); m.lathe(52, 56, () => 8, 'c0922f', x, z); m.ball(x, 59, z, 5, 5, 5, [EMBER, GOLD]); }
  for (let y = 64; y < 114; y++) { const k = (y - 64) / 50; m.lathe(y, y + 1, (_y, a) => (13 * Math.sin(Math.min(1, k * 1.5 + 0.25) * 2.6) + 2) * (1 - k * 0.6) * (0.8 + 0.3 * Math.sin(a * 4 + y * 0.35)), (x, _yy, z) => (Math.hypot(x, z) < 6 * (1 - k) ? GOLD : m.noise(x, y, z) < 0.2 ? 'ff5a3c' : EMBER)); }
  return m.toStack();
};
export const deepAncient: Build = () => {
  const m = new VoxelModel(132, 112, 13);
  m.lathe(0, 8, (y, a) => 60 - y + Math.cos(a * 13) * 2, band(reef, 2)); m.lathe(8, 14, (y, a) => 48 - y * 0.5 + Math.cos(a * 9) * 2.5, ['4f8f80', '2e6660', '86bda6']);
  // Petals of a giant shell standing open around the pearl.
  for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283, c = i % 3 ? ['4b3455', '775a7c', 'a98aa5'] : ['2e6660', '4f8f80', '86bda6']; for (let t = 0; t < 1; t += 0.012) { const r = 20 + Math.sin(t * 2.5) * 26, y = 12 + t * (i % 2 ? 62 : 50), w = Math.sin(Math.min(1, t * 1.05 + 0.1) * Math.PI) * 14 + 1; for (let k = -w; k <= w; k += 0.7) { const q = a + k / r; for (const d of [0, 1.2]) m.set(Math.cos(q) * (r + d), y, Math.sin(q) * (r + d), Math.abs(k) > w - 1.4 ? 'eedcb0' : Math.abs(k) % 5 < 1 ? c[0] : c[1 + (Math.floor(t * 12) % 2)]); } } }
  m.lathe(14, 34, (y) => 13 - (y - 14) * 0.3, ['1b4244', '4f8f80']); m.ball(0, 50, 0, 18, 18, 18, (x, y, z) => (x + y - 50 + z > 14 ? WHITE : m.noise(x, y, z) < 0.35 ? 'c0dfc8' : JADE));
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3; m.limb([[Math.cos(a) * 12, 66, Math.sin(a) * 12], [Math.cos(a + 0.9) * 9, 84, Math.sin(a + 0.9) * 9], [Math.cos(a + 1.8) * 3, 106, Math.sin(a + 1.8) * 3]], 1.8, 0.7, [JADE, '86bda6']); }
  return m.toStack();
};
export const fountain = (sea: boolean): Build => () => {
  const m = new VoxelModel(76, 60, 15), s = sea ? reef : strata, g = sea ? JADE : EMBER;
  m.lathe(0, 5, (_y, a) => 35 + (Math.cos(a * 8) > 0.7 ? 1 : 0), band(s, 2)); m.lathe(5, 9, () => 31, ['807a70', '55504e']); m.clear((x, y, z) => y > 5 && Math.hypot(x, z) < 26); m.lathe(6, 7, () => 26, (x, _y, z) => (Math.floor(Math.hypot(x, z)) % 7 < 2 ? g : sea ? '4f8f80' : 'cf4a2a'));
  m.lathe(5, 30, (y) => 7 - (y - 5) * 0.12, band(s, 3)); m.lathe(30, 34, (y) => 12 + (y - 30), 'c0922f'); m.ball(0, 42, 0, 7, 10, 7, [g, sea ? 'c0dfc8' : GOLD]);
  return m.toStack();
};
// ---------------------------------------------------------------- small things
export const siege = (sea: boolean): Build => () => {
  const m = new VoxelModel(56, 40, 17), w = sea ? ['1b4244', '2e6660'] : ['4a2f1c', '6e4526'], t = sea ? '86bda6' : 'c0922f';
  m.box(-10, 6, -18, 9, 11, 14, w); for (const x of [-13, 12]) for (const z of [-12, 9]) for (let a = 0; a < 6.3; a += 0.1) for (let r = 0; r <= 6; r++) if (r > 4 || Math.cos(a * 4) > 0.8) for (const d of [0, 1]) m.set(x + d, 6 + Math.sin(a) * r, z + Math.cos(a) * r, r > 5 ? t : '2b1d14');
  m.limb([[0, 12, -10], [0, 24, 4], [0, 33, 16]], 2.6, 1.8, w); m.ball(0, 35, 18, 5, 4, 5, sea ? JADE : EMBER); m.box(-8, 12, -6, -6, 24, -3, w); m.box(5, 12, -6, 7, 24, -3, w); m.box(-8, 24, -6, 7, 25, -3, t);
  return m.toStack();
};
export const rune = (c: string, shape: number): Build => () => {
  const m = new VoxelModel(26, 34, shape);
  for (let y = 3; y < 31; y++) { const k = Math.sin(((y - 3) / 28) * Math.PI); m.lathe(y, y + 1, (_y, a) => k * (6 + 3 * Math.cos(a * (3 + shape) + y * 0.2)), (_x, yy, _z) => (yy % 5 === shape % 5 ? WHITE : c)); }
  return m.toStack();
};
export const bounty: Build = () => { const m = new VoxelModel(24, 18, 3); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = i < 6 ? 6 : 2; m.lathe((i % 3) * 3 + (i > 5 ? 6 : 0), (i % 3) * 3 + 3 + (i > 5 ? 6 : 0), () => 3.8, (_x, y) => (y % 3 === 2 ? GOLD : 'c0922f'), Math.cos(a) * r, Math.sin(a) * r); } return m.toStack(); };
export const ward = (seer: boolean, sea: boolean): Build => () => { const m = new VoxelModel(20, 40, 4); m.limb([[0, 0, 0], [0, 28, 0]], 2, 1.5, ['4a2f1c', '6e4526']); for (let i = 0; i < 3; i++) m.lathe(6 + i * 7, 8 + i * 7, () => 3.6 + i * 0.5, sea ? '4f8f80' : 'a32c1e'); m.ball(0, 32, 0, 6, 5, 6, sea ? '2e6660' : '6e4526'); m.ball(0, 32, 3, 4, 3.4, 4, seer ? SKY : GOLD); m.ball(0, 32, 6, 1.6, 2.6, 1.6, '0d0b10'); return m.toStack(); };
/** Straight layered lumps used by projectiles and spells. */
export const orb = (c: string[], r = 6): Build => () => { const m = new VoxelModel(r * 2 + 6, r * 2 + 4, 2); m.ball(0, r + 1, 0, r, r, r, c); return m.toStack(); };
export const spike = (seed: number, c = strata, glow: string | null = null): Build => () => { const m = new VoxelModel(34, 60, seed), lx = (m.noise(1, 1) - 0.5) * 14, lz = (m.noise(2, 1) - 0.5) * 14; for (let y = 0; y < 58; y++) { const k = y / 58; m.lathe(y, y + 1, (_y, a) => (11 * (1 - k) ** 0.8 + 0.4) * (0.78 + 0.3 * Math.cos(a * 3 + seed)), (x, yy, z) => (glow && m.noise(x, yy >> 1, z) < 0.07 ? glow : c[Math.floor(yy / 3) % c.length]), lx * k * k, lz * k * k); } return m.toStack(); };
export const arrow: Build = () => { const m = new VoxelModel(34, 5, 2); m.box(0, 2, -14, 0, 2, 12, '94623a'); m.box(-1, 2, 11, 1, 2, 13, 'eedcb0'); m.set(0, 2, 15, WHITE); m.set(0, 2, 14, WHITE); m.box(-2, 2, -15, 2, 2, -12, 'cf4a2a'); m.box(0, 1, -15, 0, 4, -12, 'cf4a2a'); return m.toStack(); };
export const greatArrow: Build = () => { const m = new VoxelModel(64, 13, 2); m.limb([[0, 6, -28], [0, 6, 20]], 1.6, 1.6, ['6e4526', '4c5530']); for (let i = 0; i < 12; i++) m.box(-Math.round((12 - i) * 0.6), 6, 18 + i, Math.round((12 - i) * 0.6), 6, 18 + i, 'c8ff7a'); for (let i = 0; i < 9; i++) { const z = -26 + i * 5; m.limb([[0, 6, z], [Math.cos(i * 2.3) * 5, 6 + Math.sin(i * 2.3) * 5, z - 3]], 1, 0.6, '717a44'); } return m.toStack(); };
export const tridentStack: Build = () => { const m = new VoxelModel(64, 9, 2); m.limb([[0, 4, -30], [0, 4, 14]], 1.4, 1.4, 'c0922f'); m.box(-8, 4, 13, 8, 5, 15, 'e6bf55'); for (const x of [-8, 0, 8]) { m.limb([[x, 4, 14], [x, 4, x ? 26 : 30]], 1.6, 0.7, JADE); } return m.toStack(); };
export const crescent: Build = () => { const m = new VoxelModel(24, 5, 2); for (let z = -10; z < 11; z++) for (let x = -10; x < 11; x++) if (Math.hypot(x, z) < 9.5 && Math.hypot(x - 5, z) > 8) m.box(x, 1, z, x, 3, z, Math.hypot(x, z) > 8 ? WHITE : SKY); return m.toStack(); };
export const phoenix: Build = () => {
  const m = new VoxelModel(116, 34, 5);
  m.limb([[0, 12, -14], [0, 14, 10], [0, 20, 24], [0, 19, 32]], 7, 2.4, [EMBER, GOLD]); m.limb([[0, 19, 32], [0, 17, 39]], 1.6, 0.6, WHITE); m.limb([[0, 22, 25], [0, 30, 16]], 1.5, 0.6, GOLD);
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const t = i / 8; m.limb([[s * 5, 14, 8 - i * 2], [s * (24 + i), 22 - t * 6, 12 - i * 4], [s * (54 - i * 4), 27 - t * 14, 2 - i * 5]], 3, 0.8, i % 3 === 0 ? GOLD : i % 2 ? EMBER : 'ff5a3c'); }
  for (let i = -2; i <= 2; i++) m.limb([[i, 12, -12], [i * 5, 9, -34], [i * 8, 12, -54]], 2.4, 0.7, i % 2 ? GOLD : 'ff5a3c');
  return m.toStack();
};
export const dragonHead: Build = () => {
  const m = new VoxelModel(80, 56, 6), c = ['4f8f80', '86bda6', JADE];
  m.ball(0, 24, 0, 13, 13, 17, c); m.ball(0, 19, 18, 9, 7, 13, c); m.ball(0, 10, 15, 7, 3.4, 13, ['2e6660', '4f8f80']); m.box(-6, 12, 14, 6, 13, 29, '0d0b10');
  for (const s of [-1, 1]) { m.ball(s * 8, 30, 8, 3, 3, 4, WHITE); m.limb([[s * 7, 34, -4], [s * 14, 45, -18], [s * 13, 54, -30]], 3, 0.8, 'c0dfc8'); for (let i = 0; i < 4; i++) { m.limb([[s * 10, 26 - i * 4, -8], [s * (20 + i * 2), 30 - i * 5, -22]], 2.2, 0.7, [JADE, 'c0dfc8']); m.box(s * 6, 11, 16 + i * 4, s * 6, 14, 16 + i * 4, 'f6ecd2'); } m.limb([[s * 7, 18, 28], [s * 18, 14, 30], [s * 24, 20, 18]], 1.2, 0.6, JADE); }
  return m.toStack();
};
export const dragonCoil: Build = () => { const m = new VoxelModel(40, 34, 7); m.ball(0, 15, 0, 13, 13, 13, (x, y, z) => (y > 24 ? 'c0dfc8' : m.noise(x, y, z) < 0.15 ? JADE : y % 6 < 3 ? '4f8f80' : '2e6660')); m.limb([[0, 26, 4], [0, 33, -5]], 2.6, 0.7, 'c0dfc8'); return m.toStack(); };
export const waveWall: Build = () => { const m = new VoxelModel(76, 42, 8); for (let x = -35; x < 36; x++) { const h = 36 * Math.sqrt(1 - (x / 38) ** 2); for (let y = 0; y < h; y++) { const k = y / h, z = -10 + k * k * 22; m.box(x, y, Math.round(z), x, y, Math.round(z) + Math.max(2, Math.round((1 - k) * 12)), k > 0.86 ? (m.noise(x, y) < 0.5 ? 'f6ecd2' : 'c0dfc8') : m.noise(x >> 1, y >> 1) < 0.2 ? JADE : ['1b4244', '2e6660', '4f8f80', '86bda6'][Math.floor(k * 4)]); } } return m.toStack(); };
export const fireWave: Build = () => { const m = new VoxelModel(64, 34, 8); for (let x = -28; x < 29; x++) { const h = (12 + m.smooth(x + 40, 3, 5) * 20) * Math.sqrt(1 - (x / 32) ** 2); for (let y = 0; y < h; y++) { const k = y / h, z = -Math.abs(x) * 0.35 + k * 6; m.box(x, y, Math.round(z) - 4, x, y, Math.round(z) + 5 - Math.round(k * 5), k < 0.35 ? GOLD : k < 0.75 ? EMBER : 'ff5a3c'); } } return m.toStack(); };
export const pearl = orb([WHITE, 'c0dfc8', 'eedcb0'], 6);
export const pod: Build = () => { const m = new VoxelModel(28, 26, 9); m.limb([[0, 0, 0], [0, 14, 0]], 3, 2.4, 'eedcb0'); m.lathe(12, 22, (y) => 11 - ((y - 12) / 10) ** 2 * 9, (x, _y, z) => (m.noise(x >> 1, z >> 1) < 0.22 ? VIOLET : '775a7c')); return m.toStack(); };
export const rootClaw: Build = () => { const m = new VoxelModel(40, 34, 10); for (let i = 0; i < 6; i++) { const a = i * 1.047; m.limb([[Math.cos(a) * 15, 0, Math.sin(a) * 15], [Math.cos(a + 0.2) * 17, 14, Math.sin(a + 0.2) * 17], [Math.cos(a + 0.5) * 8, 28, Math.sin(a + 0.5) * 8], [Math.cos(a + 0.9) * 2, 32, Math.sin(a + 0.9) * 2]], 2.8, 0.8, ['4a2f1c', '6e4526', '4c5530']); } return m.toStack(); };
export const shellDome: Build = () => { const m = new VoxelModel(150, 46, 11); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; for (let t = 0; t < 1; t += 0.018) { const r = 72 - t * t * 34, y = t * 42, w = (1 - t) * 11 + 1; for (let k = -w; k <= w; k += 0.8) { const q = a + k / r; m.set(Math.cos(q) * r, y, Math.sin(q) * r, Math.abs(k) > w - 1.5 ? 'eedcb0' : i % 2 ? 'a98aa5' : '86bda6'); } } } return m.toStack(); };
export const ironStar: Build = () => { const m = new VoxelModel(16, 8, 3); for (let i = 0; i < 5; i++) { const a = i * 1.257; m.limb([[0, 3, 0], [Math.cos(a) * 6, 3, Math.sin(a) * 6]], 1.6, 0.6, GOLD); } return m.toStack(); };
export const crystalCage: Build = () => { const m = new VoxelModel(104, 40, 12); for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283, x = Math.cos(a) * 48, z = Math.sin(a) * 48; for (let y = 0; y < 34; y++) m.box(Math.round(x + Math.sin(y * 0.9 + i) * 1.4), y, Math.round(z), Math.round(x + Math.sin(y * 0.9 + i) * 1.4) + 1, y, Math.round(z) + 1, y % 7 === 0 ? WHITE : SKY); m.ball(x, 35, z, 2.4, 2.4, 2.4, VIOLET); } return m.toStack(); };
export const bubbleShell: Build = () => { const m = new VoxelModel(56, 52, 13); for (let y = 0; y < 50; y++) { const r = Math.sqrt(Math.max(0, 25 ** 2 - (y - 24) ** 2)); for (let a = 0; a < 6.283; a += 0.035) if (m.noise(Math.round(a * 14), y) < 0.34 || y % 12 === 0) m.set(Math.cos(a) * r, y, Math.sin(a) * r, y > 38 && a < 2 ? WHITE : y % 12 === 0 ? 'c0dfc8' : JADE); } return m.toStack(); };

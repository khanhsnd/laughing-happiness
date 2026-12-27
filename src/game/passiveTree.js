import { mod } from './stats.js';
import { TAU } from '../core/math.js';

/** Six constellations around one star. small = path nodes, big = notables, key = keystone. */
const BRANCHES = [
  { id: 'blood', name: 'Huyết', color: '#ff5a5f', small: [mod('physical', 10), mod('life', 6, 'inc'), mod('leech', 0.5)], big: [['Khát Chiến', [mod('physical', 25), mod('leech', 2)]], ['Tim Sắt', [mod('life', 18, 'inc'), mod('lifeRegen', 3)]]], key: ['Huyết Thệ', 'Sát thương khủng khiếp, đổi bằng sinh lực.', [mod('damage', 45, 'more'), mod('life', -25, 'more')]] },
  { id: 'storm', name: 'Lôi', color: '#8fb0ff', small: [mod('lightning', 10), mod('haste', 5), mod('mana', 8, 'inc')], big: [['Thần Kinh Điện', [mod('haste', 16), mod('move', 5)]], ['Điện Tích', [mod('lightning', 28), mod('crit', 5)]]], key: ['Tâm Bão', 'Ra chiêu nhanh hơn hẳn.', [mod('haste', 45), mod('cooldown', 20)]] },
  { id: 'echo', name: 'Vọng', color: '#5ff5d2', small: [mod('echoPower', 12), mod('echoGain', 10), mod('cooldown', 4)], big: [['Dư Âm', [mod('echoPower', 35)]], ['Ký Ức Sâu', [mod('echoGain', 35)]]], key: ['Song Ảnh', 'Mỗi lần gọi có thêm hai Vọng Ảnh.', [mod('echoCount', 2)]] },
  { id: 'wind', name: 'Phong', color: '#8df0ff', small: [mod('cold', 10), mod('crit', 3), mod('move', 3)], big: [['Mắt Ưng', [mod('crit', 9), mod('critMulti', 20)]], ['Gió Cuốn', [mod('move', 10), mod('cold', 20)]]], key: ['Vạn Tiễn', 'Mọi chiêu bắn có thêm hai đạn.', [mod('count', 2), mod('damage', -12, 'more')]] },
  { id: 'soul', name: 'Hồn', color: '#86ff9d', small: [mod('void', 10), mod('area', 5), mod('manaRegen', 10)], big: [['Mở Cõi', [mod('area', 18)]], ['Đại Hồn', [mod('void', 28), mod('mana', 20, 'inc')]]], key: ['Vô Biên', 'Chiêu thức phủ rộng gần gấp rưỡi.', [mod('area', 45)]] },
  { id: 'flame', name: 'Hoả', color: '#ffa04d', small: [mod('fire', 10), mod('damage', 5, 'inc'), mod('armour', 8, 'inc')], big: [['Lò Rèn', [mod('damage', 14, 'inc'), mod('armour', 20, 'inc')]], ['Thiêu Đốt', [mod('fire', 30), mod('damage', 8, 'inc')]]], key: ['Tàn Tro', 'Chí mạng gây sát thương khổng lồ.', [mod('critMulti', 90), mod('crit', 5)]] },
];

function buildNodes() {
  const nodes = [{ id: 'core', x: 0, y: 0, kind: 'core', color: '#fff3d6', name: 'Tàn Nguyệt', mods: [], links: [] }], at = (a, r) => ({ x: Math.sin(a) * r, y: -Math.cos(a) * r });
  const link = (a, b) => { const A = nodes.find((n) => n.id === a), B = nodes.find((n) => n.id === b); A.links.push(b); B.links.push(a); };
  BRANCHES.forEach((b, i) => {
    const a = (i / 6) * TAU, id = (k) => `${b.id}-${k}`, put = (k, da, r, o) => nodes.push({ id: id(k), ...at(a + da, r), color: b.color, links: [], ...o }), small = (k, da, r, m) => put(k, da, r, { kind: 'small', name: b.name, mods: [b.small[m % 3]] });
    const big = (k, da, r, m) => put(k, da, r, { kind: 'big', name: b.big[m][0], mods: b.big[m][1] });
    small('a', 0, 90, 0); small('b', -0.12, 150, 1); small('c', -0.24, 215, 0); big('n1', -0.3, 285, 0); small('d', 0.14, 160, 2); small('e', 0.26, 225, 0); big('n2', 0.32, 295, 1);
    small('f', -0.14, 345, 1); small('g', 0.15, 350, 2); put('key', 0, 415, { kind: 'key', name: b.key[0], text: b.key[1], mods: b.key[2] }); small('ring', TAU / 12, 235, 1);
  });
  BRANCHES.forEach((b, i) => {
    const n = BRANCHES[(i + 1) % 6].id; link('core', `${b.id}-a`);
    for (const [x, y] of ['ab', 'bc', 'ad', 'de', 'cn1', 'en2', 'n1f', 'n2g'].map((s) => { const m = s.match(/^(n\d|.)(.*)$/); return [m[1], m[2]]; })) link(`${b.id}-${x}`, `${b.id}-${y}`);
    link(`${b.id}-f`, `${b.id}-key`); link(`${b.id}-g`, `${b.id}-key`); link(`${b.id}-e`, `${b.id}-ring`); link(`${b.id}-ring`, `${n}-c`);
  });
  return nodes;
}
export const TREE = buildNodes();
const byId = new Map(TREE.map((n) => [n.id, n]));

export class PassiveTree {
  constructor(taken = []) { this.taken = new Set(['core', ...taken.filter((id) => byId.has(id))]); }
  get spent() { return this.taken.size - 1; }
  reachable(id) { return !this.taken.has(id) && byId.get(id).links.some((l) => this.taken.has(l)); }
  take(id) { if (!this.reachable(id)) return false; this.taken.add(id); return true; }
  reset() { this.taken = new Set(['core']); }
  mods() { return [...this.taken].flatMap((id) => byId.get(id).mods); }
}

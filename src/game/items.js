import { mod } from './stats.js';
import { pick, rand, weighted } from '../core/math.js';

export const growth = (level, k = 1.13) => k ** (level - 1);
export const SLOTS = { weapon: 'Vũ khí', helm: 'Mũ', armor: 'Áo giáp', boots: 'Giày', ring: 'Nhẫn', amulet: 'Dây chuyền' };
export const RARITY = {
  common: { name: 'Thường', color: '#c9c6bb', affixes: 0, weight: 46, rank: 0 }, magic: { name: 'Phép thuật', color: '#6fb6ff', affixes: 2, weight: 34, rank: 1 },
  rare: { name: 'Hiếm', color: '#ffe066', affixes: 4, weight: 16, rank: 2 }, unique: { name: 'Độc nhất', color: '#ff7a3c', affixes: 3, weight: 4, rank: 3 },
};
const NAMES = {
  weapon: ['Nguyệt Nhận', 'Gậy Sấm', 'Cung Xương', 'Liềm Hồn', 'Đại Đao'], helm: ['Mũ Sừng', 'Vương Miện Gỉ', 'Mặt Nạ Tro'], armor: ['Giáp Cốt', 'Áo Choàng Đêm', 'Hộ Tâm Kính'],
  boots: ['Giày Gió', 'Hài Lửa', 'Ủng Đá'], ring: ['Nhẫn Máu', 'Nhẫn Pha Lê', 'Nhẫn Mắt Quỷ'], amulet: ['Bùa Thời Gian', 'Răng Sói', 'Lệ Trăng'],
};
const EPITHET = ['Khát Máu', 'Vĩnh Dạ', 'Tàn Nguyệt', 'Phá Quân', 'Vọng Âm', 'Lãng Quên', 'Cuồng Phong', 'Thiên Phạt', 'Bất Diệt', 'Hư Không'];

/** make(level) returns the modifier with a freshly rolled value. */
const roll = (stat, a, b, scale = false) => (l) => mod(stat, Math.round(rand(a, b) * (scale ? growth(l) : 1 + Math.min(l, 40) * 0.02)));
const AFFIXES = {
  weapon: [roll('damage', 2, 5, true), roll('haste', 8, 18), roll('crit', 4, 9), roll('critMulti', 15, 35), roll('physical', 12, 28), roll('fire', 12, 28), roll('cold', 12, 28), roll('lightning', 12, 28), roll('void', 12, 28), roll('leech', 1, 3)],
  helm: [roll('life', 14, 30, true), roll('mana', 12, 30), roll('area', 8, 16), roll('cooldown', 8, 15), roll('echoGain', 12, 28), roll('find', 15, 35)],
  armor: [roll('life', 20, 42, true), roll('armour', 8, 20, true), roll('lifeRegen', 1, 3, true), roll('echoPower', 12, 28), roll('area', 6, 14)],
  boots: [roll('move', 5, 12), roll('life', 10, 22, true), roll('haste', 5, 12), roll('cooldown', 6, 12), roll('armour', 5, 14, true)],
  ring: [roll('crit', 3, 8), roll('damage', 1, 3, true), roll('haste', 5, 12), roll('physical', 10, 22), roll('fire', 10, 22), roll('cold', 10, 22), roll('lightning', 10, 22), roll('void', 10, 22), roll('leech', 1, 2), roll('find', 15, 35)],
  amulet: [roll('echoPower', 15, 35), roll('echoGain', 15, 35), roll('critMulti', 15, 40), roll('area', 8, 18), roll('mana', 15, 35), roll('cooldown', 8, 16)],
};
const IMPLICIT = { weapon: roll('damage', 3, 5, true), helm: roll('life', 12, 20, true), armor: roll('armour', 12, 20, true), boots: roll('move', 6, 10), ring: roll('crit', 3, 5), amulet: roll('echoPower', 10, 18) };
const UNIQUES = [
  { slot: 'weapon', name: 'Răng Của Mặt Trăng', lore: 'Nó vẫn cắn, dù trăng đã chết.', mods: () => [mod('count', 2), mod('damage', 20, 'more')] },
  { slot: 'helm', name: 'Miện Kẻ Lặp Lại', lore: 'Tôi đã nói câu này với bạn rồi.', mods: () => [mod('echoCount', 1), mod('echoGain', 40)] },
  { slot: 'armor', name: 'Tim Địa Tâm', lore: 'Nóng, và không chịu ngừng đập.', mods: () => [mod('life', 30, 'inc'), mod('leech', 3)] },
  { slot: 'boots', name: 'Bước Trước Bóng', lore: 'Bóng bạn đang đuổi theo.', mods: () => [mod('move', 22), mod('haste', 25)] },
  { slot: 'ring', name: 'Vòng Nhật Thực', lore: 'Trong một khắc, mọi thứ đều là lưỡi dao.', mods: () => [mod('crit', 15), mod('critMulti', 60)] },
  { slot: 'amulet', name: 'Đồng Hồ Cát Vỡ', lore: 'Cát rơi ngược.', mods: () => [mod('echoPower', 80), mod('cooldown', 20)] },
];
let uid = Date.now() % 1e9;

export class ItemFactory {
  /** luck shifts the odds towards better rarities. */
  create(level, luck = 0, minRank = 0) {
    const pool = Object.entries(RARITY).filter(([, r]) => r.rank >= minRank).map(([id, r]) => ({ id, weight: r.weight * (1 + (luck / 100) * r.rank) }));
    const rarity = weighted(pool).id;
    if (rarity === 'unique') { const u = pick(UNIQUES); return this.#finish({ slot: u.slot, rarity, level, name: u.name, lore: u.lore, mods: [IMPLICIT[u.slot](level), ...u.mods(), ...this.#affixes(u.slot, level, 2)] }); }
    const slot = pick(Object.keys(SLOTS));
    return this.#finish({ slot, rarity, level, name: `${pick(NAMES[slot])}${rarity === 'common' ? '' : ` ${pick(EPITHET)}`}`, mods: [IMPLICIT[slot](level), ...this.#affixes(slot, level, RARITY[rarity].affixes)] });
  }
  #affixes(slot, level, n) { return [...AFFIXES[slot]].sort(() => Math.random() - 0.5).slice(0, n).map((f) => f(level)); }
  #finish(item) { return { id: uid++, kind: 'item', ...item }; }
}
const WEIGHT = { life: 0.55, damage: 9, armour: 0.3, lifeRegen: 3, mana: 0.12, count: 45, echoCount: 40, haste: 1.5, crit: 2.4, critMulti: 0.55, move: 1.2, area: 0.9, leech: 7, cooldown: 1.1, echoPower: 0.5, echoGain: 0.5, find: 0.25 };
/** Rough power of an item, used for comparison arrows and auto-equip. */
export function itemScore(item, element) {
  if (!item) return 0; const g = growth(item.level);
  return item.mods.reduce((s, m) => { const el = ['physical', 'fire', 'cold', 'lightning', 'void'].includes(m.stat); const w = el ? (m.stat === element ? 1.1 : 0.12) : WEIGHT[m.stat] ?? 0.5; return s + (['life', 'damage', 'armour', 'lifeRegen'].includes(m.stat) && m.kind === 'flat' ? m.value * w : m.value * w * g * (m.kind === 'more' ? 1.5 : 0.5)); }, 0);
}

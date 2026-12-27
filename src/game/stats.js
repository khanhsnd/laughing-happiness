export const STAT_NAMES = {
  life: 'Sinh lực', mana: 'Năng lượng', lifeRegen: 'Hồi máu mỗi giây', manaRegen: 'Hồi năng lượng', damage: 'Sát thương', haste: 'Tốc độ ra chiêu', move: 'Tốc độ di chuyển',
  crit: 'Tỉ lệ chí mạng', critMulti: 'Sát thương chí mạng', armour: 'Giáp', area: 'Phạm vi kỹ năng', count: 'Đạn bắn thêm', leech: 'Hút máu', cooldown: 'Hồi chiêu nhanh',
  echoPower: 'Sức mạnh Vọng Ảnh', echoGain: 'Tích Vọng Ảnh', echoCount: 'Số Vọng Ảnh', find: 'May mắn tìm đồ',
  physical: 'Sát thương vật lý', fire: 'Sát thương lửa', cold: 'Sát thương băng', lightning: 'Sát thương sét', void: 'Sát thương linh hồn',
};
/** Stats stored as whole numbers rather than percentages. */
const FLAT = new Set(['life', 'mana', 'lifeRegen', 'damage', 'armour', 'count', 'echoCount']);
export const mod = (stat, value, kind = FLAT.has(stat) ? 'flat' : 'inc') => ({ stat, value, kind });
export function describe({ stat, value, kind }) {
  const v = Math.round(value * 10) / 10, n = STAT_NAMES[stat];
  if (kind === 'more') return `${v > 0 ? 'Nhân thêm' : 'Giảm'} ${Math.abs(v)}% ${n.toLowerCase()}`;
  return kind === 'flat' && FLAT.has(stat) ? `${v > 0 ? '+' : ''}${v} ${n}` : `${v > 0 ? '+' : ''}${v}% ${n}`;
}

/** (base + flat) x (1 + increased) x more. Modifiers are grouped by the source that granted them. */
export class StatSheet {
  #sources = new Map(); #cache = new Map();
  constructor(base = {}) { this.base = base; }
  setBase(base) { this.base = { ...this.base, ...base }; this.#cache.clear(); }
  setSource(id, mods) { if (mods?.length) this.#sources.set(id, mods); else this.#sources.delete(id); this.#cache.clear(); }
  get(stat) {
    if (this.#cache.has(stat)) return this.#cache.get(stat);
    let flat = this.base[stat] ?? 0, inc = 0, more = 1;
    for (const mods of this.#sources.values()) for (const m of mods) if (m.stat === stat) { if (m.kind === 'flat') flat += m.value; else if (m.kind === 'inc') inc += m.value; else more *= 1 + m.value / 100; }
    // Percentages with no base (crit, area...) add up; everything else is scaled by them.
    const v = (stat in ADDITIVE ? flat + inc : flat * (1 + inc / 100)) * more;
    this.#cache.set(stat, v); return v;
  }
}
const ADDITIVE = { crit: 1, critMulti: 1, area: 1, leech: 1, cooldown: 1, echoPower: 1, echoGain: 1, find: 1, haste: 1, physical: 1, fire: 1, cold: 1, lightning: 1, void: 1 };

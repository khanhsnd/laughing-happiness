import type { Ability } from '../sim/abilities/Ability';
import type { StatMods } from '../sim/combat/stats';
import type { ItemDef } from '../sim/items/Item';

const NAMES: Partial<Record<keyof StatMods, [string, boolean?]>> = {
  str: ['Strength'], agi: ['Agility'], int: ['Intelligence'], maxHp: ['Máu'], maxMana: ['Năng lượng'], hpRegen: ['Hồi máu'], hpRegenPct: ['Hồi máu', true], manaRegen: ['Hồi năng lượng'], armor: ['Giáp'], damage: ['Sát thương'], damagePct: ['Sát thương', true],
  attackSpeed: ['Tốc độ đánh'], attackRange: ['Tầm đánh'], moveSpeed: ['Tốc độ chạy'], moveSpeedPct: ['Tốc độ chạy', true], castRange: ['Tầm dùng chiêu'], spellAmp: ['Sát thương chiêu', true], lifesteal: ['Hút máu', true], spellLifesteal: ['Hút máu từ chiêu', true], block: ['Chặn sát thương'],
  healAmp: ['Lượng hồi máu', true], magicResist: ['Kháng phép', true], evasion: ['Né tránh', true], cooldownReduction: ['Giảm hồi chiêu', true], statusResist: ['Kháng khống chế', true], damageTakenPct: ['Sát thương phải nhận', true], vision: ['Tầm nhìn'],
};
export const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export function statLines(m: StatMods): string[] { return Object.entries(m).map(([k, v]) => { const [n, pct] = NAMES[k as keyof StatMods] ?? [k]; return `<b>${v > 0 ? '+' : ''}${pct ? Math.round(v * 100) + '%' : v}</b> ${n}`; }); }

const trim = (n: number): string => String(Math.round(n * 100) / 100);
function perLevel(a: Ability, list: number[], pct = false): string { return list.map((v, i) => { const t = pct ? `${Math.round(v * 100)}%` : trim(v); return list.length > 1 && i === a.level - 1 ? `<b>${t}</b>` : list.length === 1 ? `<b>${t}</b>` : t; }).join(' / '); }
export function abilityText(a: Ability, key = ''): string {
  const d = a.def, text = esc(d.description).replace(/\{(\w+)(%?)\}/g, (_m, k: string, p: string) => perLevel(a, d.values?.[k] ?? [0], p === '%')), row = (n: string, l: number | number[] | undefined): string => (l === undefined || (Array.isArray(l) && !l.some((v) => v)) ? '' : `<i>${n}</i> ${perLevel(a, Array.isArray(l) ? l : [l])}<br>`);
  const how = { passive: 'Bị động', none: 'Dùng ngay', point: 'Chọn điểm', unit: a.affects === 'ally' ? 'Chọn đồng đội' : a.affects === 'any' ? 'Chọn mục tiêu' : 'Chọn kẻ địch', toggle: 'Bật tắt' }[d.targeting];
  return `<h4>${esc(d.name)}${key ? ` <kbd>${key}</kbd>` : ''}</h4><small>${how}${d.ultimate ? ' · Chiêu cuối' : ''}${d.piercesImmunity ? ' · Xuyên miễn nhiễm phép' : ''}</small><p>${text}</p><div class="nums">${row('Hồi chiêu', d.cooldown)}${row('Năng lượng', d.manaCost)}${row('Tầm', d.castRange)}</div>`;
}
export function itemText(d: ItemDef, cost: number, active?: Ability | null): string {
  return `<h4>${esc(d.name)} <em>${cost}</em></h4>${d.stats ? `<p>${statLines(d.stats).join('<br>')}</p>` : ''}${d.description ? `<p>${esc(d.description)}</p>` : ''}${active ? `<p><i>Dùng: ${esc(active.def.name)}.</i> ${esc(active.def.description).replace(/\{(\w+)(%?)\}/g, (_m, k: string, p: string) => { const v = active.def.values?.[k]?.[0] ?? 0; return p ? `${Math.round(v * 100)}%` : trim(v); })}</p><div class="nums">${active.def.cooldown?.[0] ? `<i>Hồi chiêu</i> ${active.def.cooldown[0]}<br>` : ''}${active.def.manaCost?.[0] ? `<i>Năng lượng</i> ${active.def.manaCost[0]}` : ''}</div>` : ''}`;
}
export const clock = (t: number): string => { const s = Math.max(0, Math.floor(Math.abs(t))); return `${t < 0 ? '-' : ''}${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

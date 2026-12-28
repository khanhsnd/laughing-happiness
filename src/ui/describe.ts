import type { Ability } from '../sim/abilities/Ability';
import type { StatMods } from '../sim/combat/stats';
import type { ItemDef } from '../sim/items/Item';

const NAMES: Partial<Record<keyof StatMods, [string, boolean?]>> = {
  str: ['Strength'], agi: ['Agility'], int: ['Intelligence'], maxHp: ['Health'], maxMana: ['Mana'], hpRegen: ['Health regeneration'], hpRegenPct: ['Health regeneration', true], manaRegen: ['Mana regeneration'], armor: ['Armor'], damage: ['Damage'], damagePct: ['Damage', true],
  attackSpeed: ['Attack speed'], attackRange: ['Attack range'], moveSpeed: ['Move speed'], moveSpeedPct: ['Move speed', true], castRange: ['Cast range'], spellAmp: ['Spell damage', true], lifesteal: ['Lifesteal', true], spellLifesteal: ['Spell lifesteal', true], block: ['Damage block'],
  healAmp: ['Healing', true], magicResist: ['Magic resistance', true], evasion: ['Evasion', true], cooldownReduction: ['Cooldown reduction', true], statusResist: ['Status resistance', true],
};
export const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export function statLines(m: StatMods): string[] { return Object.entries(m).map(([k, v]) => { const [n, pct] = NAMES[k as keyof StatMods] ?? [k]; return `<b>${v > 0 ? '+' : ''}${pct ? Math.round(v * 100) + '%' : v}</b> ${n}`; }); }

const trim = (n: number): string => String(Math.round(n * 100) / 100);
function perLevel(a: Ability, list: number[], pct = false): string { return list.map((v, i) => { const t = pct ? `${Math.round(v * 100)}%` : trim(v); return list.length > 1 && i === a.level - 1 ? `<b>${t}</b>` : list.length === 1 ? `<b>${t}</b>` : t; }).join(' / '); }
export function abilityText(a: Ability, key = ''): string {
  const d = a.def, text = esc(d.description).replace(/\{(\w+)(%?)\}/g, (_m, k: string, p: string) => perLevel(a, d.values?.[k] ?? [0], p === '%')), row = (n: string, l: number | number[] | undefined): string => (l === undefined || (Array.isArray(l) && !l.some((v) => v)) ? '' : `<i>${n}</i> ${perLevel(a, Array.isArray(l) ? l : [l])}<br>`);
  const how = { passive: 'Passive', none: 'Instant', point: 'Target a point', unit: a.affects === 'ally' ? 'Target an ally' : a.affects === 'any' ? 'Target a unit' : 'Target an enemy', toggle: 'Toggle' }[d.targeting];
  return `<h4>${esc(d.name)}${key ? ` <kbd>${key}</kbd>` : ''}</h4><small>${how}${d.ultimate ? ' · Ultimate' : ''}${d.piercesImmunity ? ' · Works through magic immunity' : ''}</small><p>${text}</p><div class="nums">${row('Cooldown', d.cooldown)}${row('Mana', d.manaCost)}${row('Range', d.castRange)}</div>`;
}
export function itemText(d: ItemDef, cost: number, active?: Ability | null): string {
  return `<h4>${esc(d.name)} <em>${cost}</em></h4>${d.stats ? `<p>${statLines(d.stats).join('<br>')}</p>` : ''}${d.description ? `<p>${esc(d.description)}</p>` : ''}${active ? `<p><i>Active: ${esc(active.def.name)}.</i> ${esc(active.def.description).replace(/\{(\w+)(%?)\}/g, (_m, k: string, p: string) => { const v = active.def.values?.[k]?.[0] ?? 0; return p ? `${Math.round(v * 100)}%` : trim(v); })}</p><div class="nums">${active.def.cooldown?.[0] ? `<i>Cooldown</i> ${active.def.cooldown[0]}<br>` : ''}${active.def.manaCost?.[0] ? `<i>Mana</i> ${active.def.manaCost[0]}` : ''}</div>` : ''}`;
}
export const clock = (t: number): string => { const s = Math.max(0, Math.floor(Math.abs(t))); return `${t < 0 ? '-' : ''}${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

import { Flag } from '../sim/core/types';
import type { Modifier } from '../sim/combat/Modifier';
import type { Unit } from '../sim/units/Unit';
import { HEROES } from '../sim/heroes';
import { ITEMS } from '../sim/items/catalog';
import { esc, statLines } from './describe';
import { icon } from './icons';

type Picture = readonly [glyph: string, color: string];
/** Effects that belong to no single spell. Everything else borrows the picture of the spell or item it is named after. */
const PICTURES: Record<string, Picture> = {
  stun: ['star', '#ffe08a'], hex: ['frog', '#717a44'], root: ['roots', '#94623a'], seal: ['mask', '#a98aa5'], taunt: ['horn', '#cf4a2a'], caged: ['cage', '#8fd0ff'], cyclone: ['spiral', '#c0dfc8'], maim: ['boot', '#a32c1e'], corrode: ['armor', '#cf4a2a'],
  chill: ['snow', '#8fd0ff'], soaked: ['wave', '#56759a'], inked: ['eye', '#4b3455'], dust: ['dust', '#e6bf55'], 'boss.slow': ['hammer', '#2e6660'], reviving: ['heart', '#ffe08a'], groveheal: ['heart', '#9ba066'], ghost: ['ghost', '#c0dfc8'],
  'rune.arcane': ['orb', '#d59bff'], 'rune.fury': ['sword', '#ff5a3c'], 'rune.haste': ['boot', '#cf4a2a'], 'rune.renewal': ['flask', '#c8ff7a'], 'rune.shroud': ['ghost', '#d59bff'], kindledStacks: ['flame', '#ec7d3e'], charged: ['bolt', '#d59bff'],
  grasped: ['tentacle', '#d59bff'], bleeding: ['drop', '#cf4a2a'], lured: ['note', '#ff7ab8'], asleep: ['note', '#d59bff'], frozen: ['snow', '#8fd0ff'], avatarWard: ['shield', '#cf4a2a'], venom: ['drop', '#c8ff7a'], gash: ['fangs', '#a32c1e'], bogged: ['drop', '#717a44'], scorched: ['flame', '#ff5a3c'], emberBurn: ['flame', '#ff9a3c'],
  howled: ['horn', '#cf4a2a'], bloomed: ['heart', '#9ba066'], 'guardian.ember': ['flame', '#ff5a3c'], 'guardian.tide': ['drop', '#5ff0d0'],
  phase: ['boot', '#e6bf55'], shadowwalk: ['ghost', '#775a7c'], sanctum: ['shield', '#ffe08a'], salve: ['flask', '#9ba066'], clarity: ['flask', '#56759a'], berserk: ['axe', '#cf4a2a'], rage: ['fangs', '#a32c1e'], shieldwall: ['shield', '#8fd0ff'],
};
const CONTROL: readonly (readonly [flag: number, text: string, picture: Picture])[] = [
  [Flag.Stunned, 'Không làm được gì', PICTURES.stun], [Flag.Hexed, 'Bị biến ếch: không đánh, không dùng chiêu', PICTURES.hex], [Flag.Silenced, 'Không dùng được chiêu', PICTURES.seal],
  [Flag.Rooted, 'Không di chuyển được', PICTURES.root], [Flag.Disarmed, 'Không đánh thường được', ['sword', '#807a70']], [Flag.Muted, 'Không dùng được đồ', ['cloak', '#807a70']],
];
const BENEFITS: readonly (readonly [number, string])[] = [[Flag.Invisible, 'Tàng hình'], [Flag.MagicImmune, 'Miễn nhiễm phép'], [Flag.Invulnerable, 'Không nhận sát thương']];

let named: Map<string, Picture> | null = null;
function byName(name: string): Picture | undefined {
  if (!named) {
    named = new Map(); for (const d of Object.values(ITEMS)) named.set(d.name, [d.icon.glyph, d.icon.color]);
    for (const hero of HEROES) for (const make of hero.abilities) { const a = make().def; named.set(a.name, [a.icon.glyph, a.icon.color]); }
  }
  return named.get(name);
}
export function statusIcon(m: Modifier): string {
  const p = PICTURES[m.id] ?? byName(m.spec.name ?? '') ?? CONTROL.find(([f]) => m.flags & f)?.[2] ?? (m.isDebuff ? ['step', '#56759a'] : ['star', '#9ba066']); return icon(p[0], p[1]);
}
/** Takes away control of the unit, so it matters more than anything else on it. */
export const isControl = (m: Modifier): boolean => m.isDebuff && CONTROL.some(([f]) => m.flags & f);
/** Auras renew themselves constantly, so a countdown would only flicker. */
export const isTimed = (m: Modifier): boolean => m.duration > 1 || isControl(m);
/** What is worth showing on a unit: loss of control first, then other harm, then help. */
export function statuses(u: Unit, limit: number): Modifier[] {
  const rank = (m: Modifier): number => (isControl(m) ? 0 : m.isDebuff ? 1 : 2), seen = new Set<string>();
  return u.modifiers.filter((m) => m.spec.name && m.duration !== Infinity).sort((a, b) => rank(a) - rank(b) || b.remaining - a.remaining).filter((m) => !seen.has(m.id) && seen.add(m.id)).slice(0, limit);
}
export function statusText(m: Modifier): string {
  const lines = [...CONTROL.filter(([f]) => m.isDebuff && m.flags & f).map(([, t]) => t), ...BENEFITS.filter(([f]) => m.flags & f).map(([, t]) => t), ...statLines(m.stats() ?? {})];
  return `<h4>${esc(m.spec.name!)}${m.stacks > 1 ? ` <em>×${m.stacks}</em>` : ''}</h4><small>${m.isDebuff ? 'Bất lợi' : 'Có lợi'}${m.isDebuff && m.dispellable ? ' · Giải được' : ''}</small>${lines.length ? `<p>${lines.join('<br>')}</p>` : ''}`;
}

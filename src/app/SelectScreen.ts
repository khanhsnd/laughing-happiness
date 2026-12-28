import { heroById, heroesOf, ROLES as ROLES_IN_ORDER } from '../sim/heroes';
import type { HeroDef } from '../sim/units/Hero';
import { PACES } from '../sim/Pace';
import { DIFFICULTIES } from '../sim/ai/Difficulty';
import type { SkinRegistry } from '../skins/SkinRegistry';
import type { StackLibrary } from '../view/stacks/StackLibrary';
import { icon } from '../ui/icons';
import { abilityText } from '../ui/describe';
import { h } from '../ui/dom';
import { paintBust, paintStack } from '../ui/portrait';
import { Tooltip } from '../ui/Tooltip';
import { label, KEYS } from '../input/bindings';
import type { Settings } from './Settings';

const ROLES = { carry: 'Chủ lực. Đầu trận yếu, cuối trận gánh đội.', mid: 'Đường giữa. Dồn sát thương, đi hỗ trợ.', offlane: 'Đường khó. Mở giao tranh.', roamer: 'Đi săn. Có mặt khắp bản đồ.', support: 'Hỗ trợ. Giữ mạng cả đội.' };
const JOBS = { carry: 'Chủ lực', mid: 'Đường giữa', offlane: 'Đường khó', roamer: 'Đi săn', support: 'Hỗ trợ' };
/** Pick a hero; the hero brings its side with it. */
export class SelectScreen {
  readonly el: HTMLElement; private readonly stage = h('canvas', { width: 460, height: 400 }); private readonly info = h('div.stagebox'); private readonly picks = new Map<string, HTMLElement>(); private raf = 0; private at = 0;
  constructor(private readonly s: Settings, private readonly skins: SkinRegistry, private readonly lib: StackLibrary, start: () => void) {
    const card = (t: 0 | 1, d: HeroDef) => { const c = h('canvas', { width: 116, height: 92 }), st = lib.get(skins.unit(`hero.${d.id}`).stack); paintBust(c, st, Math.PI / 2 + (t ? 0.4 : -0.4), 0.85); const b = h('button', { onclick: () => this.pick(d.id), ondblclick: start }, c, h('span', {}, d.name, h('small', {}, d.title))); this.picks.set(d.id, b); return b; };
    // One row per role, so a side reads as five jobs with a choice for each.
    const camp = (t: 0 | 1, name: string) => h(`div.camp.${t ? 'deep' : 'mountain'}` as 'div', {}, h('h2', {}, name), ...ROLES_IN_ORDER.map((role) => h('section', {}, h('h3', {}, JOBS[role]), ...heroesOf(t).filter((d) => d.role === role).map((d) => card(t, d)))));
    const choice = <T extends string>(title: string, list: readonly { id: T; name: string; description: string }[], get: () => T, set: (v: T) => void) => { const row = h('div'), draw = () => row.replaceChildren(...list.map((d) => { const b = h('button', { onclick: () => { set(d.id); draw(); }, 'aria-pressed': String(get() === d.id) }, d.name); this.tip.on(b, () => `<h4>${d.name}</h4><p>${d.description}</p>`); return b; })); draw(); return h('div.choice', {}, h('span', {}, title), row); };
    const levels = Object.values(DIFFICULTIES);
    this.el = h('main.select', {}, h('header', {}, h('h1', {}, 'Tide & Stone')), camp(0, 'Phe Núi'), this.info, camp(1, 'Phe Biển'), h('footer', {}, choice('Đội bạn', levels, () => s.ally, (v) => (s.ally = v)), choice('Đội địch', levels, () => s.enemy, (v) => (s.enemy = v)), choice('Nhịp trận', Object.values(PACES), () => s.pace, (v) => (s.pace = v)), h('button.primary', { onclick: start }, 'Vào trận')));
    this.el.append(this.tipRoot);
    this.pick(s.hero); this.spin(0);
  }
  private readonly tipRoot = h('div'); private readonly tip = new Tooltip(this.tipRoot);
  private pick(id: string): void {
    this.s.hero = id; for (const [k, b] of this.picks) b.setAttribute('aria-pressed', String(k === id)); const d = heroById(id);
    this.info.replaceChildren(this.stage, h('h2', {}, d.name), h('div.title', {}, ROLES[d.role]), h('p', {}, `Chỉ số chính: ${{ str: 'Strength', agi: 'Agility', int: 'Intelligence' }[d.attributes.primary]}`), h('p', {}, d.lore), h('div.kit', {}, ...d.abilities.map((make, i) => { const a = make(), b = h('button.slot', { 'aria-label': a.def.name }, h('img', { src: icon(a.def.icon.glyph, a.def.icon.color), alt: '' }), h('kbd', {}, label(KEYS.skills[i]))); this.tip.on(b, () => abilityText(a, label(KEYS.skills[i]))); return b; })));
  }
  private spin(now: number): void { this.raf = requestAnimationFrame((t) => this.spin(t)); if (now - this.at < 90) return; this.at = now; const s = this.lib.get(this.skins.unit(`hero.${this.s.hero}`).stack), [a, n] = s.anims.idle, still = matchMedia('(prefers-reduced-motion:reduce)').matches; paintStack(this.stage, s, { rot: still ? 1.3 : Math.PI / 2 + Math.sin(now / 1900) * 0.9, frame: a + (Math.floor(now / 260) % n), scale: 6.2, tilt: 0.38, dy: 26 }); }
  close(): void { cancelAnimationFrame(this.raf); this.el.remove(); }
}

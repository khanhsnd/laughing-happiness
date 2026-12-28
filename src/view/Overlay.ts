import type { MatchView } from './MatchView';
import type { Unit } from '../sim/units/Unit';
import type { Hero } from '../sim/units/Hero';
import type { Modifier } from '../sim/combat/Modifier';
import { isControl, isTimed, statuses, statusIcon } from '../ui/status';
import { HeroBadge } from './HeroBadge';
import { Team } from '../sim/core/types';

interface Pop { text: string; x: number; y: number; z: number; age: number; life: number; color: string; size: number; vx: number }
const INKS = { ally: '#717a44', me: '#9ba066', foe: '#cf4a2a', neutral: '#b98a54', mana: '#56759a', back: '#0d0b10', shell: '#eedcb0' };

/** Finds each hero's bar a free spot straight above the hero, so bars in a crowd stack like shelves. */
class BarLayout {
  private readonly taken: { x: number; top: number; bottom: number }[] = [];
  /** How far up the bar has to move. Gives up after a while: a bar far from its hero says nothing. */
  place(x: number, y: number, marked: boolean): number {
    const width = 56, height = marked ? 34 : 21; let up = 0;
    for (let i = 0; i < 12; i++) { const hit = this.taken.find((t) => Math.abs(t.x - x) < width && y - up > t.top && y - up - height < t.bottom); if (!hit) break; const next = y - hit.top + 1; if (next > 96) break; up = next; }
    this.taken.push({ x, top: y - up - height, bottom: y - up }); return up;
  }
}

/** Health bars, names and floating numbers. Sits above the pixel world on its own canvas so text stays sharp. */
export class Overlay {
  private readonly x: CanvasRenderingContext2D; private readonly pops: Pop[] = [];
  private readonly badges: HeroBadge;
  constructor(readonly canvas: HTMLCanvasElement, private readonly view: MatchView) {
    this.badges = new HeroBadge(view.skins, view.stacks.library);
    this.x = canvas.getContext('2d')!; const ev = view.match.game.events, me = view.match.player;
    ev.on('damage', ({ target, source, amount, type, crit }) => { if (!me || amount < 1) return; if (source === me && target !== me) this.pop(target, String(Math.round(amount)) + (crit ? '!' : ''), crit ? '#ff5a3c' : type === 'physical' ? '#f6ecd2' : type === 'pure' ? '#ffe08a' : '#8fd0ff', crit ? 34 : 22); else if (target === me && amount > 25) this.pop(target, `-${Math.round(amount)}`, '#cf4a2a', 22); });
    ev.on('heal', ({ target, amount }) => { if (target === me && amount > 15) this.pop(target, `+${Math.round(amount)}`, '#c8ff7a', 22); }); ev.on('miss', ({ target, source }) => { if (source === me || target === me) this.pop(target, 'trượt', '#aca491', 22); });
    ev.on('gold', ({ hero, amount, pos }) => { if (hero === me && amount >= 5) this.pops.push({ text: `+${Math.round(amount)}`, x: pos.x / 80, y: 1.6, z: pos.y / 80, age: 0, life: 1.1, color: '#ffe08a', size: 24, vx: 0 }); }); ev.on('deny', ({ unit }) => this.pop(unit, 'từ chối', '#d59bff', 22));
  }
  private pop(u: Unit, text: string, color: string, size: number): void { const v = this.view.units.get(u.id); if (!v?.onScreen || this.pops.length > 60) return; this.pops.push({ text, x: v.x + (Math.random() - 0.5) * 0.7, y: v.top * 0.7, z: v.z, age: 0, life: 0.85, color, size, vx: (Math.random() - 0.5) * 1.2 }); }

  draw(dt: number): void {
    const { view: V, x } = this, s = this.unit, big = V.pipeline.scale / s, W = V.pipeline.width * V.pipeline.scale, H = V.pipeline.height * V.pipeline.scale, me = V.match.player, c = V.camera;
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; const k = V.pipeline.density; this.canvas.style.width = `${W / k}px`; this.canvas.style.height = `${H / k}px`; }
    x.clearRect(0, 0, W, H); x.textAlign = 'center'; x.textBaseline = 'middle';
    const rect = (a: number, b: number, w: number, h: number, color: string) => { x.fillStyle = color; x.fillRect(Math.round(a) * s, Math.round(b) * s, Math.round(w) * s, Math.round(h) * s); };
    const grow = (q: { x: number; y: number }) => ({ x: q.x * big, y: q.y * big });
    const list = [...V.units.values()].filter((v) => v.onScreen && v.deadFor < 0 && v.unit.alive && v.unit.kind !== 'fountain' && !(v.unit.kind === 'ward' && v.unit !== V.hovered)).sort((a, b) => Number(a.unit.kind === 'hero') - Number(b.unit.kind === 'hero') || a.z - b.z);
    const spread = new BarLayout();
    // Whoever stands in front keeps their place; the bars behind step up out of the way.
    const seats = new Map<Unit, number>(); for (const v of [...list].reverse().sort((a, b) => Number(b.unit === me) - Number(a.unit === me))) if (v.unit.kind === 'hero') { const q = grow(c.project(v.x, v.y + v.top, v.z)); seats.set(v.unit, spread.place(q.x, q.y, statuses(v.unit, 1).length > 0)); }
    for (const v of list) {
      const u = v.unit, hero = u.kind === 'hero', p = grow(c.project(v.x, v.y + (u.isStructure ? v.top * (0.45 + 0.55 * (u.hp / u.stats.maxHp)) : v.top), v.z)), share = Math.max(0, u.hp / u.stats.maxHp), full = share >= 0.999; p.y -= seats.get(u) ?? 0;
      if (u.kind === 'courier' && u === me?.courier) { x.font = `${8 * s}px VT323`; this.label(u.hp < u.stats.maxHp ? `Thú đưa đồ ${Math.ceil(share * 100)}%` : 'Thú đưa đồ', p.x * s, (p.y - 4) * s, '#ffe08a'); continue; }
      if (!hero && full && u.kind !== 'boss' && !u.isStructure && u !== V.hovered) continue; if (u.isStructure && full && u !== V.hovered) continue;
      const ally = me ? u.team === me.team : u.team === Team.Mountain, color = u === me ? INKS.me : u.team === Team.Neutral ? INKS.neutral : ally ? INKS.ally : INKS.foe, w = hero ? 34 : u.isStructure || u.kind === 'boss' ? 40 : 16, h = hero ? 4 : u.isStructure || u.kind === 'boss' ? 4 : 2, X = p.x - w / 2, Y = p.y - (hero ? 8 : 4);
      rect(X - 1, Y - 1, w + 2, h + 2 + (hero ? 2 : 0), INKS.back); rect(X, Y, Math.max(1, w * share), h, color);
      if (h > 2) { x.fillStyle = 'rgba(255,255,255,.22)'; x.fillRect(Math.round(X) * s, Math.round(Y) * s, Math.round(w * share) * s, s); x.fillStyle = 'rgba(13,11,16,.75)'; const step = u.stats.maxHp > 5000 ? 1000 : 250; for (let k = step; k < u.hp; k += step) x.fillRect(Math.round(X + (w * k) / u.stats.maxHp) * s, Math.round(Y) * s, s * (k % 1000 === 0 ? 1 : 0.5), h * s); }
      if (hero) {
        rect(X, Y + h, w * Math.min(1, u.mana / Math.max(1, u.stats.maxMana)), 1, INKS.mana); const L = (u as Hero).level; const bx = Math.round(X) - 19, by = Math.round(Y) - 9, B = 17;
        rect(bx - 1, by - 1, B + 2, B + 2, INKS.back); rect(bx, by, B, B, color); rect(bx + 1, by + 1, B - 2, B - 2, ally ? '#4a2f1c' : '#1f2c4a'); x.imageSmoothingEnabled = false; x.drawImage(this.badges.get(u.visual), (bx + 1) * s, (by + 1) * s, (B - 2) * s, (B - 2) * s);
        x.font = `${7 * s}px VT323`; const lw = L > 9 ? 9 : 6; rect(bx + B - lw + 1, by + B - 5, lw, 7, INKS.back); x.fillStyle = '#e6bf55'; x.fillText(String(L), (bx + B + 1 - lw / 2) * s, (by + B - 1.4) * s);
        x.font = `${Math.round(8 * s)}px VT323`; const marks = statuses(u, 6), held = marks.find(isControl); const title = held ? held.spec.name! : u === me ? 'Bạn' : u.name; this.label(title, X * s + Math.max(w * s, x.measureText(title).width) / 2, (Y - 6) * s, held ? '#ffe08a' : ally ? '#eedcb0' : '#ec7d3e'); this.marks(marks, p.x, Y - 12);
        const ch = u.caster.channel; if (ch) { rect(X, Y + h + 3, w, 2, INKS.back); rect(X, Y + h + 3, w * (ch.elapsed / ch.total), 2, '#e6bf55'); }
      }
    }
    for (let i = this.pops.length - 1; i >= 0; i--) { const o = this.pops[i]; o.age += dt; if (o.age > o.life) { this.pops.splice(i, 1); continue; } const p = grow(c.toScreen({ x: (o.x + o.vx * o.age) * 80, y: o.z * 80 }, o.y + o.age * 1.6 - o.age * o.age)); x.globalAlpha = o.age > o.life * 0.75 ? 0.5 : 1; x.font = `${Math.round((o.size / 3) * s * (o.age < 0.08 ? 1.35 : 1))}px VT323`; this.label(o.text, Math.round(p.x) * s, Math.round(p.y) * s, o.color); }
    x.globalAlpha = 1;
  }
  /** Effects on a hero: red frame for harm, green for help, and a strip that runs out with the time left. */
  private marks(list: readonly Modifier[], cx: number, bottom: number): void {
    const x = this.x, s = this.unit, size = 11, gap = 2; let a = Math.round(cx - (list.length * (size + gap) - gap) / 2); const b = Math.round(bottom - size - 2); x.imageSmoothingEnabled = false;
    for (const m of list) {
      const url = statusIcon(m); let img = this.pictures.get(url); if (!img) { img = new Image(); img.src = url; this.pictures.set(url, img); }
      x.fillStyle = m.isDebuff ? '#ff5a3c' : '#9ba066'; x.fillRect((a - 1) * s, (b - 1) * s, (size + 2) * s, (size + 2) * s); if (img.complete) x.drawImage(img, a * s, b * s, size * s, size * s);
      if (isTimed(m)) { x.fillStyle = INKS.back; x.fillRect(a * s, (b + size - 2) * s, size * s, 2 * s); x.fillStyle = m.isDebuff ? '#ffe08a' : '#c8ff7a'; x.fillRect(a * s, (b + size - 2) * s, Math.round(size * s * Math.min(1, m.remaining / m.duration)), 2 * s); }
      a += size + gap;
    }
  }
  private readonly pictures = new Map<string, HTMLImageElement>();
  /** Screen pixels per overlay pixel. Independent of how finely the world is drawn, so bars and names keep their size. */
  private get unit(): number { return Math.max(1, Math.round((innerHeight < 760 ? 2 : 2.4) * this.view.pipeline.density)); }
  private label(t: string, a: number, b: number, color: string): void { const x = this.x, s = this.unit; x.fillStyle = '#0d0b10'; for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]]) x.fillText(t, a + (i * s) / 2, b + (j * s) / 2); x.fillStyle = color; x.fillText(t, a, b); }
}

import type { MatchView } from '../view/MatchView';
import type { MapSkin } from '../skins/types';
import type { Hero } from '../sim/units/Hero';
import type { Vec2 } from '../sim/core/math';
import { shareOn, pointOn } from '../sim/ai/TeamBrain';
import { FOG_N } from '../sim/systems/Vision';
import { rgb } from '../view/palette';
import { UNIT } from '../view/world/Terrain';
import { h } from './dom';

const N = 192, SIDE_INK = ['#ff9a3c', '#5ff0d0', '#b98a54'];
/** The whole map, drawn small. Built from the map definition, so any map gets one. */
export class Minimap {
  readonly el = h('div.minimap'); private readonly c = h('canvas', { width: N, height: N }); private readonly x = this.c.getContext('2d')!; private readonly base = h('canvas', { width: N, height: N }); private readonly fog = h('canvas', { width: FOG_N, height: FOG_N }); private readonly pings: { p: Vec2; t: number; color: string }[] = [];
  onClick: (p: Vec2, button: number, alt: boolean, shift: boolean) => void = () => {};
  constructor(private readonly view: MatchView, skin: MapSkin) {
    this.el.append(this.c); this.paint(skin); let held = -1;
    const at = (e: PointerEvent): Vec2 => { const r = this.c.getBoundingClientRect(), H = this.view.match.game.map.half; return { x: ((e.clientX - r.left) / r.width) * 2 * H - H, y: ((e.clientY - r.top) / r.height) * 2 * H - H }; };
    this.c.addEventListener('pointerdown', (e) => { held = e.button; this.c.setPointerCapture(e.pointerId); this.onClick(at(e), e.button, e.altKey, e.shiftKey); }); this.c.addEventListener('pointermove', (e) => { if (held === 0 && !e.altKey) this.onClick(at(e), 0, false, false); }); this.c.addEventListener('pointerup', () => (held = -1));
  }
  ping(p: Vec2, color = '#ffe08a'): void { this.pings.push({ p, t: 0, color }); }
  private paint(skin: MapSkin): void {
    const m = this.view.match.game.map, x = this.base.getContext('2d')!, img = x.createImageData(N, N), g = skin.ground, lanes = Object.values(m.lanes);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const p = { x: ((i + 0.5) / N) * 2 * m.half - m.half, y: ((j + 0.5) / N) * 2 * m.half - m.half }, e = m.elevation(p), w = m.isWalkable(p), ours = p.x < p.y, road = lanes.some((l) => { const q = pointOn(l, shareOn(l, p)); return Math.hypot(q.x - p.x, q.y - p.y) < 190; }), n = ((i * 7 + j * 13) % 5) / 8;
      const ramp = !w ? (ours ? ['1c2216', '1a1519'] : ['0c1c20', '0d0b10']) : e === 0 && !road ? skin.water : e >= 2 ? g.base[ours ? 0 : 1] : road ? g.road : ours ? g.mountain : g.deep, c = rgb(ramp[Math.min(ramp.length - 1, Math.floor((0.35 + n * 0.5) * ramp.length))]), k = !w ? 0.8 : e === 0 && !road ? 0.62 : road ? 1.25 : 0.95, day = (ours ? 1.25 : 0.72); img.data.set([c[0] * k * day, c[1] * k * day, c[2] * k * day, 255], (j * N + i) * 4);
    }
    x.putImageData(img, 0, 0);
  }
  draw(dt: number): void {
    const { x, view: V } = this, g = V.match.game, H = g.map.half, me = V.match.player, s = (v: number) => ((v + H) / (2 * H)) * N;
    x.imageSmoothingEnabled = false; x.drawImage(this.base, 0, 0);
    if (V.team !== null && !g.vision.revealAll) { const f = g.vision.fog[V.team as 0 | 1], fx = this.fog.getContext('2d')!, im = fx.createImageData(FOG_N, FOG_N); for (let i = 0; i < f.length; i++) im.data[i * 4 + 3] = f[i] ? 0 : 118; fx.putImageData(im, 0, 0); x.drawImage(this.fog, 0, 0, N, N); }
    const box = (p: Vec2, r: number, c: string) => { const a = Math.round(s(p.x) - r / 2), b = Math.round(s(p.y) - r / 2); x.fillStyle = '#0d0b10'; x.fillRect(a - 1, b - 1, r + 2, r + 2); x.fillStyle = c; x.fillRect(a, b, r, r); };
    for (const c of g.map.camps) if (g.neutrals.some((n) => n.camp === c && n.alive)) { const big = c.tier === 'guardian'; x.fillStyle = big ? '#d59bff' : '#b98a54'; x.fillRect(Math.round(s(c.pos.x)) - 1, Math.round(s(c.pos.y)) - 1, big ? 4 : 2, big ? 4 : 2); }
    for (const b of g.lair.bosses) box(b.pos, 5, b.def.id === 'drake' ? '#ff9a3c' : '#5ff0d0'); for (const r of g.runes.active) box(r.pos, 3, r.type === 'bounty' ? '#ffe08a' : '#d59bff');
    for (const b of [...g.barracks, ...g.towers, ...g.ancients]) if (b.alive) box(b.pos, b.kind === 'ancient' ? 9 : b.kind === 'tower' ? 5 : 4, SIDE_INK[b.team]);
    for (const u of g.units) if (u.alive && (u.kind === 'creep' || u.kind === 'ward' || (u.kind === 'courier' && u.mover.moving && u !== me?.courier)) && V.canSee(u)) { x.fillStyle = u.kind === 'ward' ? '#e6bf55' : SIDE_INK[u.team]; x.fillRect(Math.round(s(u.pos.x)) - 1, Math.round(s(u.pos.y)) - 1, 2, 2); }
    if (me?.courier.alive && me.courier.mover.moving) box(me.courier.pos, 4, '#ffe08a');
    for (const u of g.heroes) if (u.alive && u !== me && V.canSee(u)) this.hero(u, SIDE_INK[u.team], s, 4); if (me?.alive) this.hero(me, '#ffffff', s, 5);
    for (let i = this.pings.length - 1; i >= 0; i--) { const q = this.pings[i]; q.t += dt; if (q.t > 2.4) { this.pings.splice(i, 1); continue; } x.strokeStyle = q.color; x.lineWidth = 2; const r = 4 + ((q.t * 2.2) % 1) * 14; x.strokeRect(s(q.p.x) - r, s(q.p.y) - r, r * 2, r * 2); }
    const c = V.camera, w = (c.spanX * UNIT * N) / (2 * H), d = (c.spanZ * UNIT * N) / (2 * H); x.strokeStyle = '#f6ecd2'; x.lineWidth = 1; x.strokeRect(Math.round(s(c.x * UNIT) - w / 2) + 0.5, Math.round(s(c.z * UNIT) - d / 2) + 0.5, Math.round(w), Math.round(d));
  }
  private hero(u: Hero, color: string, s: (v: number) => number, r: number): void { const x = this.x, a = s(u.pos.x), b = s(u.pos.y), f = u.facing; x.beginPath(); for (const [k, m] of [[0, 1.9], [2.3, 1.4], [Math.PI, 0.4], [-2.3, 1.4]]) x.lineTo(a + Math.cos(f + k) * r * m, b + Math.sin(f + k) * r * m); x.closePath(); x.lineWidth = 2.5; x.strokeStyle = '#0d0b10'; x.stroke(); x.fillStyle = color; x.fill(); }
}

import { clamp, rand, dist } from '../core/math.js';
import { ELEMENT_COLORS } from '../game/combat.js';

const css = (c) => `#${c.toString(16).padStart(6, '0')}`, FONT = '"Alegreya Sans",sans-serif';
/** One 2D canvas above the 3D view: damage numbers, health bars, names, loot labels and the guide arrow. */
export class Overlay {
  constructor(canvas, stage, bus) {
    Object.assign(this, { canvas, stage, c: canvas.getContext('2d'), numbers: [], bubbles: [] }); this.resize(); addEventListener('resize', () => this.resize());
    bus.on('damage', (e) => this.#number(e)); bus.on('chat', (e) => { this.bubbles = this.bubbles.filter((b) => b.hero !== e.hero); this.bubbles.push({ ...e, t: 0 }); });
  }
  resize() { this.k = Math.min(devicePixelRatio, 1.5); this.canvas.width = innerWidth * this.k; this.canvas.height = innerHeight * this.k; }
  #number({ target, dmg, crit, element, owner, dot }) {
    if (this.numbers.length > 70) this.numbers.shift(); const mine = owner && !owner.isBot && target.team === 'monster', hurt = target.team === 'hero'; if (hurt && target.isBot) return; if (!mine && !hurt && dot) return;
    this.numbers.push({ x: target.x + rand(-0.4, 0.4), y: target.view.height + 0.3, z: target.z, vx: rand(-40, 40), t: 0, text: dmg >= 1e4 ? `${(dmg / 1000).toFixed(1)}k` : `${Math.max(1, Math.round(dmg))}`, size: hurt ? 22 : mine ? (crit ? 34 : 20) : 13, color: hurt ? '#ff5348' : crit && mine ? '#ffe27a' : css(ELEMENT_COLORS[element]), alpha: mine || hurt ? 1 : 0.5, crit: crit && mine });
  }
  #bar(x, y, w, h, k, color) { const c = this.c; c.fillStyle = 'rgba(6,8,9,.8)'; c.fillRect(x - w / 2 - 1, y - 1, w + 2, h + 2); c.fillStyle = color; c.fillRect(x - w / 2, y, w * clamp(k), h); }
  #text(s, x, y, size, color, weight = 700) { const c = this.c; c.font = `${weight} ${size}px ${FONT}`; c.lineWidth = Math.max(3, size / 6); c.strokeStyle = 'rgba(5,6,7,.85)'; c.strokeText(s, x, y); c.fillStyle = color; c.fillText(s, x, y); }

  draw(dt, world) {
    const c = this.c, P = {}, at = (x, y, z) => this.stage.project(x, y, z, P); c.setTransform(this.k, 0, 0, this.k, 0, 0); c.clearRect(0, 0, innerWidth, innerHeight); if (!world?.player) return; c.textAlign = 'center'; c.lineJoin = 'round';
    const boxes = []; // labels that would overlap are stacked upwards
    for (const d of world.loot.drops) { if (!d.label || !at(d.x, 0.2, d.z).on) continue; c.font = `700 14px ${FONT}`; const w = c.measureText(d.label).width + 16; while (boxes.some((b) => Math.abs(b.x - P.x) < (b.w + w) / 2 && Math.abs(b.y - P.y) < 22)) P.y -= 23; boxes.push({ x: P.x, y: P.y, w }); c.fillStyle = 'rgba(8,10,11,.82)'; c.fillRect(P.x - w / 2, P.y + 8, w, 21); c.strokeStyle = d.color; c.lineWidth = 1; c.strokeRect(P.x - w / 2, P.y + 8, w, 21); c.fillStyle = d.color; c.fillText(d.label, P.x, P.y + 23); }
    for (const m of world.monsters) { if (!m.alive || !m.shown || m.rank === 'boss' || (m.life >= m.maxLife && m.rank === 'normal') || !at(m.x, m.view.height + 0.35, m.z).on) continue; const e = m.rank === 'elite'; this.#bar(P.x, P.y, e ? 76 : 38, e ? 6 : 4, m.life / m.maxLife, e ? css(m.affix.color) : '#c9302f'); if (e) this.#text(m.name, P.x, P.y - 6, 13, css(m.affix.color)); }
    for (const h of world.heroes) { if (!at(h.x, h.alive ? 2.55 : 0.8, h.z).on) continue; if (h.alive) { this.#bar(P.x, P.y, 52, 5, h.life / h.maxLife, h.isBot ? '#5fbf7c' : '#e8413f'); if (h.isBot) this.#text(h.name, P.x, P.y - 6, 13, '#d9e6df', 500); } else this.#text(`${h.isBot ? h.name : 'Bạn'} dậy sau ${Math.ceil(h.downed)}`, P.x, P.y, 15, '#ffb3a8'); }
    this.bubbles = this.bubbles.filter((b) => { b.t += dt; if (b.t > 3 || !b.hero.alive) return b.t <= 3; if (!at(b.hero.x, 3.2, b.hero.z).on) return true; c.globalAlpha = clamp(Math.min(b.t * 6, (3 - b.t) * 2)); c.font = `500 15px ${FONT}`; const w = c.measureText(b.text).width + 20; c.fillStyle = '#e9dfcf'; c.beginPath(); c.roundRect(P.x - w / 2, P.y - 26, w, 25, 7); c.moveTo(P.x - 6, P.y - 2); c.lineTo(P.x, P.y + 6); c.lineTo(P.x + 6, P.y - 2); c.fill(); c.fillStyle = '#1a1615'; c.fillText(b.text, P.x, P.y - 9); c.globalAlpha = 1; return true; });
    this.numbers = this.numbers.filter((n) => { n.t += dt; const L = n.crit ? 1 : 0.75; if (n.t > L) return false; if (!at(n.x, n.y, n.z).on) return true; const k = n.t / L, pop = n.crit ? 1 + 1.1 * Math.max(0, 1 - n.t * 7) : 1 + 0.5 * Math.max(0, 1 - n.t * 9); c.globalAlpha = n.alpha * clamp((1 - k) * 2.5); this.#text(n.text, P.x + n.vx * k, P.y - 58 * k * (2 - k), n.size * pop, n.color, 800); c.globalAlpha = 1; return true; });
    this.#arrow(world, at, P);
  }
  #arrow(world, at, P) {
    const p = world.player, w = world.director?.waypoint(p); if (!w || !p.alive || dist(w, p) < 7) return; const c = this.c, yaw = Math.atan2(w.x - p.x, w.z - p.z), b = 2.7 + Math.sin(world.time * 4) * 0.15;
    const q = (d, s) => { at(p.x + Math.sin(yaw) * d + Math.cos(yaw) * s, 0.1, p.z + Math.cos(yaw) * d - Math.sin(yaw) * s); return [P.x, P.y]; };
    c.fillStyle = 'rgba(255,214,130,.9)'; c.beginPath(); c.moveTo(...q(b + 0.8, 0)); c.lineTo(...q(b, 0.42)); c.lineTo(...q(b + 0.2, 0)); c.lineTo(...q(b, -0.42)); c.fill(); const [x, y] = q(b + 1.5, 0); this.#text(`${Math.round(dist(w, p))} m`, x, y + 4, 13, '#ffd682');
  }
}

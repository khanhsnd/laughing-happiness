import { icon } from './icons.js';
import { xpNeeded } from '../game/hero.js';
import { ECHO_COST } from '../game/echo.js';
import { RARITY } from '../game/items.js';
import { ARENA } from '../world/zoneBuilder.js';
import { clamp } from '../core/math.js';

const $ = (id) => document.getElementById(id), css = (c) => `#${c.toString(16).padStart(6, '0')}`;
const KEYS = [['Digit1', 'Chuột trái'], ['KeyQ', 'Q'], ['KeyE', 'E'], ['KeyR', 'R'], ['KeyX', 'X']];

/** Glass globe with moving liquid. */
class Orb {
  constructor(canvas, a, b) { this.c = canvas.getContext('2d'); this.n = canvas.width; this.a = a; this.b = b; this.k = 1; }
  draw(k, t) {
    const { c, n } = this, r = n / 2; this.k += (clamp(k) - this.k) * 0.12; const y0 = n * (1 - this.k * 0.92) - 2; c.clearRect(0, 0, n, n); c.save(); c.beginPath(); c.arc(r, r, r - 6, 0, 7); c.clip(); c.fillStyle = '#0c0f10'; c.fillRect(0, 0, n, n);
    for (const [ph, al, d] of [[0, 0.5, 5], [2, 1, 0]]) { c.globalAlpha = al; const g = c.createLinearGradient(0, y0, 0, n); g.addColorStop(0, this.a); g.addColorStop(1, this.b); c.fillStyle = g; c.beginPath(); c.moveTo(0, n); for (let x = 0; x <= n; x += 6) c.lineTo(x, y0 - d + Math.sin(x * 0.045 + t * 2.4 + ph) * 4 + Math.sin(x * 0.09 - t * 1.7 + ph) * 2); c.lineTo(n, n); c.fill(); }
    c.globalAlpha = 1; const s = c.createRadialGradient(r * 0.66, r * 0.5, 2, r, r, r); s.addColorStop(0, 'rgba(255,255,255,.5)'); s.addColorStop(0.25, 'rgba(255,255,255,.08)'); s.addColorStop(0.75, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,.75)'); c.fillStyle = s; c.fillRect(0, 0, n, n); c.restore();
  }
}
class Minimap {
  constructor(canvas) { this.c = canvas.getContext('2d'); this.n = canvas.width; }
  draw(w) {
    const { c, n } = this, p = w.player, k = n / 2 / 34, X = (x) => n / 2 + (x - p.x) * k, Y = (z) => n / 2 + (z - p.z) * k, dot = (o, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(X(o.x), Y(o.z), r, 0, 7); c.fill(); };
    c.save(); c.beginPath(); c.arc(n / 2, n / 2, n / 2 - 2, 0, 7); c.clip(); c.fillStyle = 'rgba(8,12,13,.86)'; c.fillRect(0, 0, n, n); c.fillStyle = 'rgba(110,132,130,.24)'; c.beginPath(); c.arc(X(0), Y(0), ARENA * k, 0, 7); c.fill();
    c.fillStyle = 'rgba(180,196,190,.4)'; for (const s of w.terrain.solids) c.fillRect(X(s.x) - 1.5, Y(s.z) - 1.5, 3, 3); for (const s of w.director.seals) if (s.state !== 'done') { const a = Math.min(1, (n / 2 - 9) / (Math.hypot(s.x - p.x, s.z - p.z) * k)); dot({ x: p.x + (s.x - p.x) * a, z: p.z + (s.z - p.z) * a }, 6, '#ffd682'); }
    for (const m of w.monsters) if (m.alive && (m.shown || m.awake)) dot(m, m.rank === 'boss' ? 8 : m.rank === 'elite' ? 4.5 : 2.5, m.rank === 'normal' ? '#e0463f' : '#ff9a3c'); for (const d of w.loot.drops) if (d.rank >= 2) dot(d, 3.5, d.color); if (w.director.portal) dot(w.director.portal, 7, '#5ff5e0'); for (const h of w.heroes) if (h.alive) dot(h, h.isBot ? 4 : 5, h.isBot ? '#7fd69a' : '#ffffff'); c.restore();
  }
}

export class Hud {
  constructor(input, bus, audio) {
    this.input = input; this.life = new Orb($('lifeOrb'), '#ff4a4a', '#5c0710'); this.mana = new Orb($('manaOrb'), '#4fb6ff', '#0b2766'); this.map = new Minimap($('minimap')); this.t = 0; this.slow = 0;
    input.bindStick($('stick'), $('knob')); this.#listen(bus, audio);
  }
  bind(world) {
    this.world = world; const h = world.player;
    const cell = (id, code, key, ic, color, title, cls = '') => `<button class="slot ${cls}" id="${id}" data-code="${code}" title="${title}" aria-label="${title}">${icon(ic, color)}<i class="cool"></i><b class="cd"></b><kbd>${key}</kbd></button>`;
    $('skills').innerHTML = h.skills.map((s, i) => cell(`sk${i}`, KEYS[i][0], i ? KEYS[i][1] : 'LMB', s.def.icon, i === 4 ? 0xffd682 : h.fxColor, `${s.def.name}: ${s.def.text}`, i === 4 ? 'ult' : '')).join('') + cell('skEcho', 'KeyF', 'F', 'echo', '#5ff5e0', 'Vọng Ảnh: gọi bản sao lặp lại sáu giây vừa qua của bạn', 'echo') + cell('skDodge', 'Space', 'Space', 'dodge', '#e9dfcf', 'Lăn né, bất tử trong tích tắc') + cell('skPot', 'KeyC', 'C', 'potion', '#ff6a6a', 'Bình máu');
    for (const b of $('skills').children) { const on = (e) => { e.preventDefault(); if (e.pointerType === 'touch') this.input.setTouch(); b.setPointerCapture(e.pointerId); this.input.virtual(b.dataset.code, true); }, off = () => this.input.virtual(b.dataset.code, false); b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); }
    $('party').innerHTML = world.heroes.map((x, i) => `<li><span class="face" style="--c:${css(x.fxColor)}">${icon(x.def.skills[0].icon, x.fxColor)}</span><div><strong>${x.name}${x.isBot ? ' <em>BOT</em>' : ''}</strong><span class="bar"><i id="ph${i}"></i></span><small id="pd${i}"></small></div></li>`).join(''); $('feed').innerHTML = '';
  }
  #listen(bus, audio) {
    bus.on('chat', ({ hero, text }) => this.log(`<b style="color:${css(hero.fxColor)}">${hero.name}</b> ${text}`));
    bus.on('loot', ({ item, rune }) => this.log(item ? `Nhặt <b style="color:${RARITY[item.rarity].color}">${item.name}</b>` : `Nhặt <b style="color:${css(rune.color)}">Ngọc ${rune.name}</b>`));
    bus.on('level', ({ hero }) => this.banner(`Cấp ${hero.level}`, 'Bạn có thêm một điểm Tinh Đồ', 'small')); bus.on('seal', () => this.banner('Phong ấn rung chuyển', 'Trụ vững ba đợt quái')); bus.on('sealDone', ({ n }) => this.banner(`Phá phong ấn ${n}/3`, 'Nhận đồ, hồi thêm hai bình máu', 'gold'));
    bus.on('bossSoon', () => this.banner('Mặt đất đang nứt', 'Trùm sắp thức giấc ở trung tâm')); bus.on('boss', ({ boss }) => this.banner(boss.name, boss.title, 'boss')); bus.on('phase', ({ boss }) => this.banner('Cuồng nộ', `${boss.name} mạnh lên`, 'boss')); bus.on('victory', ({ boss }) => this.banner('Chiến thắng', `${boss.name} đã gục`, 'gold'));
    bus.on('rewind', () => this.banner('Tua ngược', 'Vọng Ảnh đã chết thay bạn', 'echo')); bus.on('down', ({ hero }) => { if (!hero.isBot) this.banner('Gục ngã', 'Đồng đội sẽ gọi bạn dậy sau năm giây', 'boss'); }); bus.on('notready', ({ mana }) => { if (mana) this.log('Không đủ năng lượng'); });
    bus.on('rune', () => audio.play('ui'));
  }
  log(html) { const f = $('feed'), d = document.createElement('div'); d.innerHTML = html; f.append(d); while (f.children.length > 5) f.firstChild.remove(); setTimeout(() => d.classList.add('out'), 5200); setTimeout(() => d.remove(), 6000); }
  banner(title, sub = '', cls = '') { const b = $('banner'); b.className = ''; void b.offsetWidth; b.innerHTML = `<strong>${title}</strong><span>${sub}</span>`; b.className = `show ${cls}`; }

  update(dt) {
    const w = this.world, h = w.player; this.t += dt; this.life.draw(h.life / h.maxLife, this.t); this.mana.draw(h.mana / h.maxMana, this.t + 5);
    h.skills.forEach((s, i) => this.#cell($(`sk${i}`), s.cd, s.cdMax, h.mana < s.def.cost)); this.#cell($('skDodge'), h.dodgeCd, 1.1); this.#cell($('skPot'), h.potCd, 1, h.pots <= 0, h.pots);
    const e = $('skEcho'); e.style.setProperty('--k', h.echo / 100); e.classList.toggle('ready', h.echo >= ECHO_COST); e.classList.toggle('full', h.echo >= 100); e.querySelector('.cd').textContent = h.echo >= ECHO_COST ? '' : `${Math.floor(h.echo)}`;
    if ((this.slow -= dt) > 0) return; this.slow = 0.12; this.map.draw(w);
    $('lifeText').textContent = Math.ceil(h.life); $('manaText').textContent = Math.floor(h.mana); $('xp').style.width = `${(h.xp / xpNeeded(h.level)) * 100}%`; $('level').textContent = `Cấp ${h.level}`;
    const total = w.heroes.reduce((s, x) => s + x.dealt, 0) || 1; w.heroes.forEach((x, i) => { $(`ph${i}`).style.width = `${(x.life / x.maxLife) * 100}%`; $(`pd${i}`).textContent = x.alive ? `${Math.round((x.dealt / total) * 100)}% sát thương` : 'Đang gục'; });
    const o = w.director.objective; $('goalTitle').textContent = o.title; $('goalDetail').textContent = o.detail; const b = w.director.boss, on = b?.alive; $('boss').hidden = !on; if (on) { $('bossName').textContent = b.name; $('bossBar').style.width = `${(b.life / b.maxLife) * 100}%`; }
    $('points').textContent = h.points || ''; $('points').hidden = !h.points; document.body.classList.toggle('dying', h.alive && h.life < h.maxLife * 0.28);
  }
  #cell(el, cd, max, off = false, n = null) { el.style.setProperty('--cd', max ? clamp(cd / max) : 0); el.classList.toggle('off', off); el.querySelector('.cd').textContent = cd > 0.25 && max > 1.05 ? (cd < 1 ? cd.toFixed(1) : Math.ceil(cd)) : n ?? ''; }
}

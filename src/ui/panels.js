import { icon, runeIcon } from './icons.js';
import { SLOTS, RARITY, itemScore } from '../game/items.js';
import { describe, STAT_NAMES } from '../game/stats.js';
import { TREE } from '../game/passiveTree.js';
import { RUNES, runeById } from '../game/runes.js';
import { clamp } from '../core/math.js';

const $ = (id) => document.getElementById(id), css = (c) => (typeof c === 'number' ? `#${c.toString(16).padStart(6, '0')}` : c);

/** Base for the full-screen sheets: owns its element and redraws itself on demand. */
class Panel {
  constructor(id, ctx) { this.el = $(id); this.ctx = ctx; this.el.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) { this.ctx.audio.play('ui'); this.act(b.dataset.act, b.dataset.arg); } }); }
  get hero() { return this.ctx.hero(); } get profile() { return this.ctx.profile(); }
  open() { this.el.hidden = false; this.render(); } close() { this.el.hidden = true; } act() {} render() {}
}

export class InventoryPanel extends Panel {
  act(a, arg) {
    const p = this.profile, h = this.hero, find = (id) => p.bag.find((i) => i.id === +id);
    if (a === 'pick') this.sel = { id: +arg }; if (a === 'worn') this.sel = { slot: arg };
    if (a === 'equip') { p.equip(h, find(arg)); this.sel = { slot: this.lastSlot }; } if (a === 'salvage') { p.salvage(h, find(arg)); this.sel = null; }
    if (a === 'best') p.equipBest(h); if (a === 'junk') p.salvageJunk(h); this.render(); this.ctx.changed();
  }
  #card(item, other) {
    if (!item) return '<p class="hint">Chọn một món đồ để xem chi tiết.</p>'; const r = RARITY[item.rarity]; this.lastSlot = item.slot;
    return `<h3 style="color:${r.color}">${item.name}</h3><p class="sub">${SLOTS[item.slot]}, ${r.name.toLowerCase()}, cấp ${item.level}</p><ul>${item.mods.map((m) => `<li>${describe(m)}</li>`).join('')}</ul>${item.lore ? `<p class="lore">${item.lore}</p>` : ''}${other !== undefined ? `<p class="sub">${other ? `Đang mặc: <b style="color:${RARITY[other.rarity].color}">${other.name}</b>` : 'Ô này đang trống'}</p>${other ? `<ul class="old">${other.mods.map((m) => `<li>${describe(m)}</li>`).join('')}</ul>` : ''}<div class="row"><button class="go" data-act="equip" data-arg="${item.id}">Trang bị</button><button data-act="salvage" data-arg="${item.id}">Phân rã</button></div>` : ''}`;
  }
  render() {
    const p = this.profile, h = this.hero, el = h.def.skills[0].element, sel = this.sel?.slot ? h.equipment[this.sel.slot] : p.bag.find((i) => i.id === this.sel?.id), g = (s) => Math.round(h.stats.get(s) * 10) / 10;
    const tile = (it, act, arg, slot) => { const up = act === 'pick' && itemScore(it, el) > itemScore(h.equipment[it.slot], el) * 1.02; return `<button class="tile${sel && sel === it ? ' on' : ''}" data-act="${act}" data-arg="${arg}" style="--c:${it ? RARITY[it.rarity].color : '#4b4a45'}" aria-label="${it?.name ?? SLOTS[slot]}">${icon(slot ?? it.slot, it ? RARITY[it.rarity].color : '#4b4a45')}${up ? '<i class="up"></i>' : ''}</button>`; };
    this.el.querySelector('.body').innerHTML = `<section class="worn"><h3>Đang mặc</h3><div class="grid six">${Object.keys(SLOTS).map((s) => `<div>${tile(h.equipment[s], 'worn', s, s)}<small>${SLOTS[s]}</small></div>`).join('')}</div>
      <dl>${[['life', ''], ['damage', ''], ['armour', ''], ['crit', '%'], ['critMulti', '%'], ['haste', '%'], ['leech', '%'], ['echoPower', '%']].map(([s, u]) => `<div><dt>${STAT_NAMES[s]}</dt><dd>${s === 'critMulti' ? g(s) + 150 : g(s)}${u}</dd></div>`).join('')}</dl></section>
      <section class="bagbox"><h3>Túi đồ, ${p.bag.length} trên ${p.capacity}</h3><div class="grid">${p.bag.map((i) => tile(i, 'pick', i.id)).join('') || '<p class="hint">Chưa có gì. Hạ quái tinh anh và phá phong ấn để có đồ.</p>'}</div><div class="row"><button class="go" data-act="best">Mặc đồ mạnh nhất</button><button data-act="junk">Phân rã đồ yếu hơn</button></div></section>
      <section class="card">${this.#card(sel, this.sel?.slot ? undefined : sel && (h.equipment[sel.slot] ?? null))}</section>`;
  }
}

export class RunePanel extends Panel {
  act(a, arg) {
    const p = this.profile, h = this.hero; if (a === 'socket') { const [s, i] = arg.split(':').map(Number); this.sel = { s, i }; }
    if (a === 'put' && this.sel) p.socket(h, this.sel.s, this.sel.i, runeById(arg)); if (a === 'out' && this.sel) p.socket(h, this.sel.s, this.sel.i, null); this.render(); this.ctx.changed();
  }
  render() {
    const p = this.profile, h = this.hero; this.sel ??= { s: 0, i: 0 }; const cur = h.skills[this.sel.s], held = cur.runes[this.sel.i];
    this.el.querySelector('.body').innerHTML = `<section><ul class="skills">${h.skills.map((s, k) => `<li class="${k === this.sel.s ? 'on' : ''}"><span class="face" style="--c:${css(h.fxColor)}">${icon(s.def.icon, h.fxColor)}</span><div><strong>${s.def.name}</strong><p>${s.def.text}</p></div><div class="sockets">${s.runes.map((r, i) => `<button class="socket${k === this.sel.s && i === this.sel.i ? ' on' : ''}" data-act="socket" data-arg="${k}:${i}" aria-label="Ô ngọc ${i + 1} của ${s.def.name}">${r ? runeIcon(r) : ''}</button>`).join('')}</div></li>`).join('')}</ul></section>
      <section class="runes"><h3>Ngọc cho ${cur.def.name}</h3>${held ? `<div class="row"><button data-act="out">Tháo Ngọc ${held.name}</button></div>` : ''}<ul>${RUNES.map((r) => { const n = p.runes[r.id] ?? 0, fits = r.fits(cur.def), dup = cur.runes.includes(r); return `<li class="${n && fits && !dup ? '' : 'no'}"><button data-act="put" data-arg="${r.id}" ${n && fits && !dup ? '' : 'disabled'}>${runeIcon(r)}<span><strong>${r.name}</strong><small>${fits ? (dup ? 'Đã gắn vào chiêu này' : r.text) : 'Không hợp với chiêu này'}</small></span><b>${n}</b></button></li>`; }).join('')}</ul></section>`;
  }
}

export class TreePanel extends Panel {
  constructor(id, ctx) {
    super(id, ctx); this.cv = $('treeCanvas'); this.c = this.cv.getContext('2d'); this.view = { x: 0, y: 0, k: 1 }; let d = null;
    const local = (e) => { const r = this.cv.getBoundingClientRect(); return { x: (e.clientX - r.left - r.width / 2 - this.view.x) / this.view.k, y: (e.clientY - r.top - r.height / 2 - this.view.y) / this.view.k }; };
    const near = (e) => { const p = local(e); return TREE.find((n) => Math.hypot(n.x - p.x, n.y - p.y) < (n.kind === 'small' ? 15 : 25) + 4 / this.view.k); };
    this.cv.addEventListener('pointerdown', (e) => { d = { x: e.clientX, y: e.clientY, vx: this.view.x, vy: this.view.y, moved: false }; this.cv.setPointerCapture(e.pointerId); });
    this.cv.addEventListener('pointermove', (e) => { if (d) { const dx = e.clientX - d.x, dy = e.clientY - d.y; if (Math.hypot(dx, dy) > 5) d.moved = true; if (d.moved) { this.view.x = d.vx + dx; this.view.y = d.vy + dy; } } else { const n = near(e); if (n) this.#pick(n); this.cv.style.cursor = n ? 'pointer' : 'grab'; } });
    this.cv.addEventListener('pointerup', (e) => { const n = d && !d.moved && near(e); if (n) { const again = this.sel === n; this.#pick(n); if (again || e.pointerType === 'mouse') this.act('take'); } d = null; });
    addEventListener('resize', () => { if (this.run) this.#fit(); });
    this.cv.addEventListener('wheel', (e) => { e.preventDefault(); this.view.k = clamp(this.view.k * (e.deltaY > 0 ? 0.88 : 1.13), 0.35, 2.2); }, { passive: false });
  }
  open() { super.open(); this.sel ??= TREE[0]; this.#info(); this.#fit(); this.run = true; this.#loop(); } close() { super.close(); this.run = false; }
  #fit() { const r = this.cv.getBoundingClientRect(), k = Math.min(devicePixelRatio, 2); this.cv.width = r.width * k; this.cv.height = r.height * k; this.dpr = k; this.w = r.width; this.h = r.height; this.view = { x: 0, y: 0, k: clamp(Math.min(r.width, r.height) / 900, 0.36, 1.2) }; }
  #pick(n) { if (this.sel === n) return; this.sel = n; this.#info(); }
  act(a) {
    const h = this.hero; if (a === 'take' && h.points > 0 && h.tree.take(this.sel.id)) { h.points--; h.refresh(); this.ctx.audio.play('level', 0.5); this.pulse = 1; this.ctx.changed(); } if (a === 'reset') { h.points += h.tree.spent; h.tree.reset(); h.refresh(); this.ctx.changed(); } this.#info();
  }
  #info() {
    const h = this.hero, n = this.sel, own = h.tree.taken.has(n.id), can = h.tree.reachable(n.id) && h.points > 0;
    $('treeInfo').innerHTML = `<p class="pts">${h.points} điểm chưa dùng</p><h3 style="color:${n.color}">${n.name}</h3>${n.text ? `<p class="lore">${n.text}</p>` : ''}<ul>${n.mods.map((m) => `<li>${describe(m)}</li>`).join('') || '<li>Mọi con đường bắt đầu từ đây</li>'}</ul><div class="row">${own ? '<span class="sub">Đã sáng</span>' : `<button class="go" data-act="take" ${can ? '' : 'disabled'}>Thắp sao</button>`}<button data-act="reset" ${h.tree.spent ? '' : 'disabled'}>Đặt lại</button></div>`;
  }
  #loop() {
    if (!this.run) return; requestAnimationFrame(() => this.#loop()); const { c, view: v, w, h } = this, T = this.hero.tree, t = performance.now() / 1000; c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.fillStyle = '#080d0f'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) { c.globalAlpha = 0.25 + 0.3 * Math.sin(t * (0.5 + (i % 5) * 0.2) + i); c.fillStyle = '#cfe2df'; c.fillRect((((i * i * 37.7 + v.x * 0.2) % w) + w) % w, (((i * i * 91.3 + v.y * 0.2) % h) + h) % h, 1.4, 1.4); } c.globalAlpha = 1; c.translate(w / 2 + v.x, h / 2 + v.y); c.scale(v.k, v.k);
    for (const r of [90, 220, 415]) { c.strokeStyle = 'rgba(180,200,190,.08)'; c.lineWidth = 1; c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); }
    for (const n of TREE) for (const l of n.links) { if (l < n.id) continue; const m = TREE.find((q) => q.id === l), on = T.taken.has(n.id) && T.taken.has(l), half = T.taken.has(n.id) || T.taken.has(l); c.strokeStyle = on ? n.color : half ? 'rgba(233,223,207,.42)' : 'rgba(150,165,160,.2)'; c.lineWidth = on ? 5 : 2; c.beginPath(); c.moveTo(n.x, n.y); c.lineTo(m.x, m.y); c.stroke(); }
    for (const n of TREE) {
      const on = T.taken.has(n.id), can = T.reachable(n.id), r = { small: 10, big: 18, key: 25, core: 26 }[n.kind]; if (on || (can && this.hero.points)) { const g = c.createRadialGradient(n.x, n.y, 2, n.x, n.y, r * 2.8); g.addColorStop(0, n.color); g.addColorStop(1, 'transparent'); c.globalAlpha = on ? 0.6 : 0.2 + 0.18 * Math.sin(t * 4); c.fillStyle = g; c.beginPath(); c.arc(n.x, n.y, r * 2.8, 0, 7); c.fill(); c.globalAlpha = 1; }
      c.fillStyle = on ? n.color : '#141b1d'; c.strokeStyle = on ? '#fff3d6' : can ? n.color : '#4d5956'; c.lineWidth = n === this.sel ? 4 : 2; c.beginPath(); if (n.kind === 'key') { for (let i = 0; i < 6; i++) c.lineTo(n.x + Math.sin(i * 1.047) * r, n.y - Math.cos(i * 1.047) * r); c.closePath(); } else if (n.kind === 'big') { for (let i = 0; i < 4; i++) c.lineTo(n.x + Math.sin(i * 1.571) * r, n.y - Math.cos(i * 1.571) * r); c.closePath(); } else c.arc(n.x, n.y, r, 0, 7); c.fill(); c.stroke();
      if (n.kind !== 'small') { c.font = '700 17px "Alegreya Sans",sans-serif'; c.textAlign = 'center'; c.fillStyle = on ? n.color : '#aeb8b2'; if (n.kind !== 'core') c.fillText(n.name, n.x, n.y + r + 19); }
    }
  }
}

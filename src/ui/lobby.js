import { icon } from './icons.js';
import { HEROES } from '../data/heroes.js';
import { ZONES } from '../data/zones.js';

const $ = (id) => document.getElementById(id), css = (c) => `#${c.toString(16).padStart(6, '0')}`, wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** Hero select and the bot matchmaking screen. */
export class Lobby {
  constructor({ scene, store, audio, onStart }) {
    Object.assign(this, { scene, store, audio, onStart }); const last = store.load().last; this.index = Math.max(0, HEROES.findIndex((h) => h.id === last)); this.#loadSkins();
    $('lobby').addEventListener('click', (e) => { audio.unlock(); const b = e.target.closest('button'); if (!b) return; audio.play('ui'); if (b.dataset.hero) this.#hero(+b.dataset.hero); else if (b.dataset.skin) this.#skin(+b.dataset.skin); else if (b.id === 'play') this.onStart(HEROES[this.index], this.skins[this.index]); });
    addEventListener('keydown', (e) => { if ($('lobby').hidden) return; if (e.code === 'ArrowRight') this.#hero((this.index + 1) % 4); if (e.code === 'ArrowLeft') this.#hero((this.index + 3) % 4); });
  }
  #loadSkins() { this.skins = HEROES.map((h) => h.skins.find((s) => s.id === this.store.hero(h.id)?.skin) ?? h.skins[0]); }
  show() { $('lobby').hidden = false; this.#loadSkins(); this.scene.enter(this.index, this.skins); this.render(); }
  hide() { $('lobby').hidden = true; }
  #hero(i) { this.index = i; this.scene.select(i); this.render(); }
  #skin(i) { this.skins[this.index] = HEROES[this.index].skins[i]; this.scene.setSkin(this.index, this.skins[this.index]); this.audio.play('echo', 0.5); this.render(); }
  render() {
    const h = HEROES[this.index], s = this.skins[this.index], save = this.store.hero(h.id); document.documentElement.style.setProperty('--hero', css(s.glow));
    $('heroInfo').innerHTML = `<h2>${h.name}</h2><p class="title">${h.title}</p><p>${h.blurb}</p><dl>${['Sức bền', 'Sát thương', 'Tầm đánh'].map((n, i) => `<div><dt>${n}</dt><dd><i style="width:${h.bars[i] * 20}%"></i></dd></div>`).join('')}</dl>`;
    $('heroKit').innerHTML = `<h3>Trang phục</h3><div class="skins">${h.skins.map((k, i) => `<button data-skin="${i}" class="${k === s ? 'on' : ''}"><i style="background:linear-gradient(135deg,${css(k.cloth)} 0 42%,${css(k.trim)} 42% 58%,${css(k.glow)} 58%)"></i>${k.name}</button>`).join('')}</div><h3>Bộ chiêu</h3><ul>${h.skills.map((k, i) => `<li>${icon(k.icon, i === 4 ? '#ffd682' : s.glow)}<div><strong>${k.name}</strong><small>${k.text}</small></div></li>`).join('')}</ul>`;
    $('heroes').innerHTML = HEROES.map((x, i) => `<button data-hero="${i}" class="${i === this.index ? 'on' : ''}" style="--c:${css(this.skins[i].glow)}">${icon(x.skills[0].icon, this.skins[i].glow)}<span><strong>${x.name}</strong><small>${x.role}</small></span></button>`).join('');
    $('play').textContent = save?.level > 1 ? `Chơi tiếp, cấp ${save.level}` : 'Vào trận'; $('where').textContent = `${ZONES[(save?.zone ?? 0) % 3].name}. Đội 4 người, 3 bot`;
  }
  async matchmake(def, skin, bots) {
    const box = $('match'), cell = (d, k, name, tag) => `<li class="in" style="--c:${css(k.glow)}"><span class="face">${icon(d.skills[0].icon, k.glow)}</span><strong>${name}</strong><small>${d.name}</small><em>${tag}</em></li>`; box.hidden = false; const slots = [cell(def, skin, 'Bạn', 'Đội trưởng')];
    const draw = (msg) => { box.innerHTML = `<h2>${msg}</h2><ul>${[0, 1, 2, 3].map((i) => slots[i] ?? '<li><span class="face wait"></span><strong>Đang tìm</strong></li>').join('')}</ul>`; };
    draw('Đang ghép đội'); for (const b of bots) { await wait(480); slots.push(cell(b.def, b.skin, b.name, 'BOT')); this.audio.play('pickup'); draw('Đang ghép đội'); } await wait(350); draw('Đủ đội, mở cổng'); await wait(500);
  }
}

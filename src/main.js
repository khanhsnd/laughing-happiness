import { EventBus } from './core/events.js';
import { Input } from './core/input.js';
import { AudioEngine } from './core/audio.js';
import { SaveStore } from './core/storage.js';
import { Stage } from './render/stage.js';
import { Particles } from './render/particles.js';
import { Vfx } from './render/vfx.js';
import { SurfaceClock } from './render/surface.js';
import { LobbyScene } from './render/lobbyScene.js';
import { ZoneBuilder } from './world/zoneBuilder.js';
import { Game } from './game/game.js';
import { HEROES } from './data/heroes.js';
import { Lobby } from './ui/lobby.js';
import { Hud } from './ui/hud.js';
import { Overlay } from './ui/overlay.js';
import { InventoryPanel, RunePanel, TreePanel } from './ui/panels.js';

const $ = (id) => document.getElementById(id), wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Composition root: the only place that knows every concrete class. */
class App {
  constructor() {
    this.bus = new EventBus(); this.audio = new AudioEngine(); this.store = new SaveStore(); this.input = new Input($('view'));
    this.stage = new Stage($('view')); this.particles = new Particles(this.stage.scene); this.vfx = new Vfx(this.stage, this.particles, this.audio);
    this.game = new Game({ ...this, builder: new ZoneBuilder(this.stage) }); this.overlay = new Overlay($('overlay'), this.stage, this.bus); this.hud = new Hud(this.input, this.bus, this.audio);
    const ctx = { audio: this.audio, hero: () => this.game.player, profile: () => this.game.profile, changed: () => this.game.save() };
    this.panels = { bag: new InventoryPanel('bag', ctx), runes: new RunePanel('runes', ctx), tree: new TreePanel('tree', ctx), pause: { el: $('pause'), open() { this.el.hidden = false; }, close() { this.el.hidden = true; } } }; this.open = null;
    this.lobbyScene = new LobbyScene(this.stage, this.particles, HEROES); this.lobby = new Lobby({ scene: this.lobbyScene, store: this.store, audio: this.audio, onStart: (d, s) => this.play(d, s) });
    this.#wire(); this.lobby.show(); $('boot').classList.add('done'); setTimeout(() => $('boot').remove(), 900); this.last = performance.now(); requestAnimationFrame((t) => this.frame(t));
  }
  #wire() {
    document.addEventListener('click', (e) => { const b = e.target.closest('[data-open],[data-close],[data-do]'); if (!b) return; this.audio.unlock(); this.audio.play('ui'); if (b.dataset.open) this.toggle(b.dataset.open); else if (b.dataset.close !== undefined) this.toggle(this.open); else this.command(b.dataset.do, b); });
    addEventListener('keydown', (e) => { if (!this.game.running || e.repeat) return; const p = { KeyI: 'bag', KeyB: 'bag', KeyK: 'runes', KeyP: 'tree', Escape: this.open ?? 'pause' }[e.code]; if (p) this.toggle(p); if (e.code === 'KeyT') this.command('auto'); if (e.code === 'KeyM') this.command('mute'); });
    this.bus.on('portal', () => this.travel()); this.bus.on('changed', () => { if (this.open) this.panels[this.open].render?.(); }); this.bus.on('zone', ({ zone, loop }) => this.hud.banner(zone.name, loop ? `Vòng lặp ${loop + 1}` : zone.tagline)); document.addEventListener('visibilitychange', () => { if (document.hidden) this.game.save(); });
  }
  toggle(name) { if (!name || !this.game.running) return; if (this.open) this.panels[this.open].close(); this.open = this.open === name ? null : name; if (this.open) this.panels[name].open(); this.input.reset(); }
  command(what) {
    if (what === 'auto') { this.game.controller.auto = !this.game.controller.auto; $('auto').classList.toggle('on', this.game.controller.auto); this.hud.log(this.game.controller.auto ? 'Bật tự đánh' : 'Tắt tự đánh'); }
    if (what === 'mute') { const m = this.audio.toggle(); document.querySelectorAll('[data-do=mute]').forEach((b) => { b.textContent = m ? 'Bật âm thanh' : 'Tắt âm thanh'; }); }
    if (what === 'full') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => this.hud.log('Trình duyệt không cho toàn màn hình ở đây')); }
    if (what === 'quit') { this.toggle(this.open); this.game.leave(); this.vfx.clear(); $('hud').hidden = true; document.body.classList.remove('dying'); this.lobby.show(); }
  }
  async fade(work) { $('fade').classList.add('on'); await wait(420); work(); await wait(150); $('fade').classList.remove('on'); }
  async play(def, skin) {
    if (this.busy) return; this.busy = true; const bots = this.game.lineup(def.id); await this.lobby.matchmake(def, skin, bots);
    await this.fade(() => { this.lobby.hide(); $('match').hidden = true; this.lobbyScene.leave(); this.game.start(def.id, skin, bots); this.hud.bind(this.game.world); $('hud').hidden = false; }); this.busy = false;
    const tip = $('tip'); tip.hidden = false; setTimeout(() => { tip.hidden = true; }, 14000);
  }
  travel() { this.fade(() => this.game.nextZone()); }

  frame(now) {
    requestAnimationFrame((t) => this.frame(t)); const real = Math.min(0.05, (now - this.last) / 1000); this.last = now; this.tick(real);
  }
  tick(real) {
    let dt = real; SurfaceClock.value += real;
    if (this.lobbyScene.active) this.lobbyScene.update(real); else if (this.game.running) { if (this.open) dt = 0; else { dt = this.game.update(real); this.hud.update(real); } this.overlay.draw(this.open ? 0 : real, this.game.world); }
    if (!this.game.running) this.overlay.draw(0, null); this.particles.update(dt, this.stage.renderer); this.vfx.update(dt, SurfaceClock.value); this.stage.render(real); this.input.endFrame();
  }
}
try { window.app = new App(); } catch (e) { console.error(e); $('boot').querySelector('p').textContent = 'Trình duyệt này không mở được WebGL 2. Hãy thử Chrome, Edge hoặc Firefox bản mới và bật tăng tốc phần cứng.'; }

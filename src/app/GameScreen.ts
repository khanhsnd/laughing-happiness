import { Match } from '../sim/Match';
import { TICK } from '../sim/Game';
import { Rng } from '../sim/core/math';
import { heroById, lineup } from '../sim/heroes';
import { Shopper } from '../sim/ai/Shopper';
import { Skiller } from '../sim/ai/Skiller';
import type { Plan } from '../sim/ai/TeamBrain';
import type { Vec2 } from '../sim/core/math';
import type { SkinRegistry } from '../skins/SkinRegistry';
import type { StackLibrary } from '../view/stacks/StackLibrary';
import { MatchView } from '../view/MatchView';
import { ZOOMS } from '../view/Camera';
import { Overlay } from '../view/Overlay';
import { Hud } from '../ui/Hud';
import { clock } from '../ui/describe';
import { h } from '../ui/dom';
import { PlayerInput, planAt, type InputHost } from '../input/PlayerInput';
import type { Sound } from '../audio/Sound';
import { save, type Settings } from './Settings';

/** Screen pixels per game pixel at each level of detail, on a screen 1080 pixels high. */
const COARSE = [1, 2, 3];
/** One match from start to end: runs the clock, connects simulation, view, HUD and input. */
export class GameScreen implements InputHost {
  readonly match: Match; readonly view: MatchView; readonly hud: Hud; readonly input: PlayerInput;
  private readonly stage = h('canvas', { id: 'stage' }); private readonly overlay: Overlay; private readonly over = h('canvas', { id: 'over' });
  private readonly shopper: Shopper; private readonly skiller: Skiller; private menu: HTMLElement | null = null;
  private acc = 0; private last = 0; private raf = 0; private paused = false; private ended = false; private frame = 0; private slowFor = 0; private quality = 0;
  speed = 1;

  constructor(private readonly root: HTMLElement, private readonly s: Settings, skins: SkinRegistry, lib: StackLibrary, private readonly audio: Sound, private readonly leave: () => void, seed = Date.now() % 1e6) {
    const hero = heroById(s.hero), draw = new Rng(seed ^ 0x5bd1); this.match = new Match({ mountain: lineup(0, draw, s.hero), deep: lineup(1, draw, s.hero), seed, playerHero: s.hero, playerTeam: hero.team, allyDifficulty: s.ally, enemyDifficulty: s.enemy, pace: s.pace }); const me = this.match.player!;
    this.match.game.vision.fogFor = me.team; this.view = new MatchView(this.stage, this.match, skins, lib, me.team); this.overlay = new Overlay(this.over, this.view); this.shopper = new Shopper(me); this.skiller = new Skiller(me);
    root.replaceChildren(this.stage, this.over); this.view.camera.lookAt(me.pos); this.view.camera.zoom = Math.max(0, Math.min(ZOOMS.length - 1, s.zoom)); this.quality = s.detail === 'low' ? 2 : 0; this.resize(); this.warm();
    this.hud = new Hud(this.match, this.view, skins, lib, { cast: (a, self) => { if (!this.blocked) this.input.begin(a, self); }, waystone: () => this.input.useWaystone(), plan: (p) => this.ping(me.pos, p), allMid: () => this.ping(this.match.brains[me.team as 0 | 1].front('mid').pos, 'push', 'Cả đội all mid'), sound: (n) => this.sound(n), menu: () => this.openMenu(), watch: (u) => { this.input.following = false; if (this.view.canSee(u)) this.view.camera.lookAt(u.pos); } });
    this.hudSize(); root.append(this.hud.el); this.input = new PlayerInput(this.stage, this.match, this.view, this); this.hud.map.onClick = (p, b, alt, shift) => { if (!this.blocked) this.input.mapClick(p, b, alt, shift); };
    audio.follow(this.match, this.view); this.match.game.events.on('gameOver', () => { this.ended = true; setTimeout(() => this.finish(), 3200); }); window.addEventListener('resize', this.resize); this.raf = requestAnimationFrame(this.loop);
    this.hud.announce('Phá nhà chính của địch', 'epic');
  }
  /** Draws once with everything that may appear, so the first spell does not stall. */
  private warm(): void { this.view.stacks.begin(); for (const st of this.view.skins.allStacks()) this.view.stacks.batch(st, 'effect'); this.view.stacks.end(); this.view.pipeline.renderer.compile(this.view.scene, this.view.camera.three); }
  private readonly resize = (): void => { this.view.pipeline.resize(innerWidth, innerHeight, devicePixelRatio || 1, COARSE[this.quality]); this.view.pipeline.shadowsOn = this.quality < 2; this.view.pipeline.bloomOn = this.quality < 2; };

  private readonly loop = (now: number): void => {
    this.raf = requestAnimationFrame(this.loop); const passed = (now - this.last) / 1000 || 0, real = Math.min(0.1, passed); this.last = now; this.adapt(passed);
    if (!this.paused) {
      this.acc += real * this.speed; let n = 0; while (this.acc >= TICK && n < 8 * Math.max(1, this.speed)) { this.assist(); this.match.step(); this.view.capture(); this.acc -= TICK; n++; } if (this.acc > TICK) this.acc = 0;
      this.input.update(real, innerWidth, innerHeight);
    }
    if (this.s.zoom !== this.view.camera.zoom) { this.s.zoom = this.view.camera.zoom; save(this.s); }
    this.audio.update(); this.view.render(this.acc / TICK, this.paused ? 0 : real); this.overlay.draw(this.paused ? 0 : real); this.hud.update(this.frozen ? 0 : real); const over = this.view.hovered; this.stage.className = this.input.aim ? 'cast' : over && over.isEnemyOf(this.match.player!) ? 'foe' : ''; this.frame++;
  };
  private assist(): void { if (this.s.autoBuy) this.shopper.update(TICK); if (this.s.autoSkill) this.skiller.update(); }
  /** Steps the picture down on machines that cannot keep up. Rules and speed never change. */
  private adapt(dt: number): void { if (this.s.detail !== 'auto' || this.frame < 20 || dt > 1 || this.paused) return; this.slowFor = Math.max(0, this.slowFor + (dt > 0.026 ? Math.min(dt, 0.25) : -dt * 1.5)); if (this.slowFor > 3 && this.quality < 2) { this.quality++; this.slowFor = 0; this.resize(); } }

  // ---- what input and HUD may ask for
  get quickCast(): boolean { return this.s.quickCast; } get edgePan(): boolean { return this.s.edgePan; } get blocked(): boolean { return this.paused || this.ended; }
  say(t: string): void { this.hud.say(t); this.audio.play('deniedClick'); }
  sound(n: string): void { this.audio.play(n); }
  toggleShop(): void { this.hud.shop.toggle(); } toggleScores(on: boolean): void { this.hud.scores(on); } toggleTalents(): void { this.hud.toggleTalents(); }
  togglePause(): void { if (this.menu) this.closeMenu(); else this.openMenu(); } toggleHelp(): void { this.togglePause(); }
  back(): boolean { if (this.menu) { this.closeMenu(); return true; } if (this.hud.back()) return true; this.openMenu(); return true; }
  ping(p: Vec2, want: Plan['type'], text?: string): void {
    const me = this.match.player!, team = me.team as 0 | 1, plan = planAt(this.match, team, p, want); if (want === 'boss' && plan.type !== 'boss') { this.say('Chưa có boss nào xuất hiện'); return; }
    this.match.brains[team].order(plan, 40); this.hud.map.ping('pos' in plan ? plan.pos : p); this.view.play({ name: 'view.move', pos: p }); this.sound('ping'); this.hud.say(text ?? { push: 'Cả đội đi đẩy đường', defend: 'Cả đội về thủ', boss: 'Cả đội đi đánh boss', gather: 'Cả đội tập hợp ở đây', lane: '', farm: '' }[plan.type]);
  }

  // ---- menus
  private openMenu(): void {
    if (this.ended || this.menu) return; this.paused = true; const s = this.s, done = () => { save(s); this.audio.setVolume(s.volume, s.music); };
    const range = (n: string, k: 'volume' | 'music') => h('label', {}, n, h('input', { id: k, type: 'range', min: '0', max: '1', step: '0.05', value: String(s[k]), oninput: (e: Event) => { s[k] = Number((e.target as HTMLInputElement).value); done(); } })), check = (n: string, k: 'quickCast' | 'edgePan' | 'autoBuy' | 'autoSkill') => h('label', {}, n, h('input', { id: k, type: 'checkbox', checked: s[k], onchange: (e: Event) => { s[k] = (e.target as HTMLInputElement).checked; done(); } }));
    const detail = h('div.btns'), draw = () => detail.replaceChildren(...(['auto', 'high', 'low'] as const).map((d) => h('button', { 'aria-pressed': String(s.detail === d), onclick: () => { s.detail = d; this.quality = d === 'low' ? 2 : 0; this.resize(); done(); draw(); } }, { auto: 'Tự chỉnh', high: 'Đầy đủ', low: 'Nhẹ máy' }[d]))); draw();
    const sizes = h('div.btns'), drawSizes = () => sizes.replaceChildren(...([['Nhỏ', 0.7], ['Vừa', 0.8], ['To', 1]] as const).map(([n, v]) => h('button', { 'aria-pressed': String(s.hud === v), onclick: () => { s.hud = v; this.hudSize(); done(); drawSizes(); } }, n))); drawSizes();
    const keys: [string, string][] = [['Chuột phải', 'Đi, đánh, hoặc đi theo. Con trỏ thành kiếm là trúng địch'], ['Kéo chuột trái', 'Đẩy góc nhìn. Phím mũi tên hoặc đưa chuột ra mép cũng được'], ['Q W E R', 'Chiêu. Giữ Ctrl để học chiêu'], ['Z X C V B N', 'Món đồ, hoặc phím 1 đến 6'], ['Alt + chiêu', 'Dùng lên chính mình'], ['A', 'Vừa đi vừa đánh. Bấm vào lính mình yếu máu để từ chối'], ['S, H', 'Dừng lại, giữ vị trí'], ['T', 'Waystone: dịch chuyển tới công trình'], ['P', 'Cửa hàng, phím F cũng được'], ['U', 'Thiên phú'], ['G', 'Gia cố công trình'], ['Alt + bấm chuột', 'Gọi cả đội tới đó'], ['Space, Y', 'Về chỗ tướng, đi theo tướng'], ['Shift', 'Xếp lệnh nối tiếp'], ['Lăn chuột', 'Nhìn rộng hơn hoặc gần hơn'], ['F9', 'Tạm dừng trận, mọi thứ đứng yên'], ['Tab', 'Bảng điểm'], ['Esc, F1', 'Mở menu này']];
    this.menu = h('div.menu', {}, h('div.panel.on', {}, h('h2', {}, 'Tạm dừng'), h('div.btns', {}, h('button.primary', { onclick: () => this.closeMenu() }, 'Quay lại trận'), h('button', { onclick: () => { this.dispose(); this.leave(); } }, 'Rời trận')), h('div.keys', {}, ...keys.flatMap(([a, b]) => [h('b', {}, a), h('span', {}, b)])), h('div.opts', {}, check('Dùng chiêu nhanh: bấm phím là tung ngay', 'quickCast'), check('Đẩy chuột ra mép để di chuyển góc nhìn', 'edgePan'), check('Tự mua đồ gợi ý', 'autoBuy'), check('Tự học chiêu', 'autoSkill'), range('Âm thanh', 'volume'), range('Nhạc nền', 'music'), h('label', {}, 'Độ chi tiết hình', detail), h('label', {}, 'Cỡ giao diện', sizes))));
    this.root.append(this.menu);
  }
  private still: HTMLElement | null = null;
  get frozen(): boolean { return this.still !== null; }
  /** Stops the whole match on the spot, sound and picture included. Nothing can be bought, learned or ordered until it runs again. */
  toggleFreeze(): void {
    if (this.still) { this.still.remove(); this.still = null; this.paused = false; this.hud.el.inert = false; this.last = performance.now(); this.audio.hush(false); return; }
    if (this.ended || this.menu) return; this.paused = true; this.hud.el.inert = true; this.audio.hush(true);
    this.still = h('div.menu.still', {}, h('div', {}, h('h2', {}, 'Tạm dừng'), h('button.primary', { onclick: () => this.toggleFreeze() }, 'Chơi tiếp ', h('kbd', {}, 'F9')))); this.root.append(this.still);
  }
  private hudSize(): void { this.hud.el.style.setProperty('--ui', String(this.s.hud)); }
  private closeMenu(): void { this.menu?.remove(); this.menu = null; this.paused = false; this.last = performance.now(); }
  private finish(): void {
    const g = this.match.game, won = g.winner === this.match.player!.team; this.hud.scores(false);
    this.root.append(h('div.menu.end', {}, h('div.panel.on.board', {}, h('h2', { style: `color:${won ? '#ffe08a' : '#cf4a2a'}` }, won ? 'Chiến thắng' : 'Thất bại'), h('p', {}, `${g.winner === 0 ? 'Phe Núi' : 'Phe Biển'} đứng vững sau ${clock(g.time)}.`), this.hud.table(), h('div.btns', {}, h('button.primary', { onclick: () => { this.dispose(); this.leave(); } }, 'Chơi lại')))));
  }
  dispose(): void { cancelAnimationFrame(this.raf); window.removeEventListener('resize', this.resize); this.input.dispose(); this.view.pipeline.renderer.dispose(); this.root.replaceChildren(); }
}

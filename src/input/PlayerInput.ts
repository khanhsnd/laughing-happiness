import type { Ability, CastTarget } from '../sim/abilities/Ability';
import type { Match } from '../sim/Match';
import type { Hero } from '../sim/units/Hero';
import type { Unit } from '../sim/units/Unit';
import type { Building } from '../sim/units/Building';
import type { Plan } from '../sim/ai/TeamBrain';
import { Flag, LANES, Team } from '../sim/core/types';
import { dist, type Vec2 } from '../sim/core/math';
import { pointOn, shareOn } from '../sim/ai/TeamBrain';
import type { MatchView } from '../view/MatchView';
import { ZOOMS } from '../view/Camera';

/** How far from a body a click still counts, in CSS pixels. */
const GRACE = 20;
/** Width of the strip along the window's edge that moves the view, over the ground and over panels. */
const EDGE = 28, EDGE_PANEL = 5;
/** The view keeps sliding this long after the pointer leaves through an edge, as it does when the game sits inside another page. */
const COAST = 1.2;
import { KEYS } from './bindings';

export interface InputHost {
  say(text: string): void; toggleShop(): void; toggleScores(on: boolean): void; togglePause(): void; toggleTalents(): void; back(): boolean; toggleHelp(): void; toggleFreeze(): void; readonly frozen: boolean;
  ping(p: Vec2, plan: Plan['type']): void; readonly quickCast: boolean; readonly edgePan: boolean; readonly blocked: boolean; sound(name: string): void;
}
type Aim = { kind: 'cast'; ability: Ability } | { kind: 'attack' };

/** Turns mouse and keys into the same orders bots give. It has no other way to touch the match. */
export class PlayerInput {
  aim: Aim | null = null;
  mouse = { x: 0, y: 0, inside: false, onStage: false };
  following = false;
  private readonly held = new Set<string>(); private pan: { x: number; y: number; moved: boolean } | null = null; private leftFor = COAST; private wheelAt = 0; private dragMove = 0;

  constructor(el: HTMLElement, private readonly match: Match, private readonly view: MatchView, private readonly host: InputHost) {
    const on = <K extends keyof WindowEventMap>(t: K, f: (e: WindowEventMap[K]) => void, o?: AddEventListenerOptions) => { window.addEventListener(t, f, o); this.off.push(() => window.removeEventListener(t, f, o)); };
    on('keydown', (e) => this.key(e)); on('keyup', (e) => { this.held.delete(e.code); if (e.code === KEYS.scores) host.toggleScores(false); }); on('blur', () => { this.held.clear(); this.pan = null; });
    on('mousemove', (e) => { this.drag(e.clientX, e.clientY); this.mouse.x = e.clientX; this.mouse.y = e.clientY; this.mouse.inside = true; this.mouse.onStage = e.target === el; this.leftFor = 0; });
    on('mouseup', () => { this.pan = null; this.dragMove = 0; }); on('contextmenu', (e) => e.preventDefault());
    const leave = (e: MouseEvent) => { this.mouse.inside = false; this.leftFor = 0; this.mouse.x = e.clientX; this.mouse.y = e.clientY; }; document.documentElement.addEventListener('mouseleave', leave); this.off.push(() => document.documentElement.removeEventListener('mouseleave', leave));
    el.addEventListener('mousedown', (e) => this.press(e));
    el.addEventListener('wheel', (e) => { e.preventDefault(); if (e.timeStamp - this.wheelAt < 90 || !e.deltaY) return; this.wheelAt = e.timeStamp; const c = this.view.camera; c.zoom = Math.max(0, Math.min(ZOOMS.length - 1, c.zoom - Math.sign(e.deltaY))); }, { passive: false });
  }
  private readonly off: (() => void)[] = [];
  dispose(): void { for (const f of this.off) f(); }

  private get me(): Hero { return this.match.player!; }
  private low(): { x: number; y: number } { const s = this.view.pipeline.css; return { x: this.mouse.x / s, y: this.mouse.y / s }; }
  point(): Vec2 { const p = this.low(); return this.view.camera.toGround(p.x, p.y); }

  /** What a click here would act on. Enemies win, so a friend standing close never swallows an attack. */
  private under(p: { x: number; y: number }, queuedOnly = false): Unit | null {
    const me = this.me, grace = GRACE / this.view.pipeline.css, foe = this.view.pick(p.x, p.y, (x) => x.isEnemyOf(me) && x.kind !== 'fountain', grace);
    return foe ?? this.view.pick(p.x, p.y, (x) => x !== me || !queuedOnly);
  }
  /** Slides the ground along with the pointer. */
  private drag(x: number, y: number): void {
    const p = this.pan; if (!p) return; if (!p.moved && Math.hypot(x - p.x, y - p.y) < 6) return; const c = this.view.camera, s = this.view.pipeline.css * c.ppu;
    c.x -= (x - p.x) / s; c.z -= (y - p.y) / s / 0.707; p.x = x; p.y = y; p.moved = true; this.following = false;
  }

  // ---- mouse
  private press(e: MouseEvent): void {
    if (this.host.blocked) return; this.mouse.x = e.clientX; this.mouse.y = e.clientY;
    if (e.button === 1) { e.preventDefault(); this.pan = { x: e.clientX, y: e.clientY, moved: false }; return; }
    if (e.altKey) { this.host.ping(this.point(), 'gather'); return; }
    if (e.button === 2) { if (this.aim) { this.cancel(); return; } this.dragMove = 0.18; this.smart(e.shiftKey); return; }
    if (e.button !== 0) return;
    if (this.aim) { this.confirm(e.shiftKey); return; }
    this.view.selected = this.under(this.low()); this.pan = { x: e.clientX, y: e.clientY, moved: false };
  }
  /** Right click: attack an enemy, follow a friend, otherwise walk. */
  private smart(queued: boolean): void {
    const me = this.me, u = this.under(this.low(), true); if (!me.alive) return;
    if (u && u.isEnemyOf(me) && u.kind !== 'fountain') { me.issue({ type: 'attack', target: u }, queued); this.view.play({ name: 'view.attack', pos: { ...u.pos } }); return; }
    if (u && u.kind === 'hero') { me.issue({ type: 'follow', target: u }, queued); return; }
    this.moveTo(this.point(), queued, true);
  }
  moveTo(p: Vec2, queued = false, mark = false): void { if (!this.me.alive) return; this.me.issue({ type: 'move', pos: p }, queued); if (mark) { this.view.play({ name: 'view.move', pos: p }); this.host.sound('move'); } }

  // ---- casting
  begin(a: Ability, self = false): void {
    const me = this.me, why = this.reason(a); if (why) { this.host.say(why); return; }
    const t = a.def.targeting;
    if (t === 'none' || t === 'toggle') { me.issue({ type: 'cast', ability: a, target: {} }); this.aim = null; return; }
    if (self && t === 'unit' && a.affects !== 'enemy') { this.order(a, { unit: me }, false); return; }
    this.aim = { kind: 'cast', ability: a }; if (this.host.quickCast) this.confirm(false);
  }
  reason(a: Ability): string | null {
    const me = this.me; if (!me.alive) return 'Bạn đang chết'; if (a.level === 0) return 'Chưa học chiêu này'; if (a.isPassive) return 'Chiêu bị động, không cần bấm';
    if (a.cooldownLeft > 0) return `Còn ${Math.ceil(a.cooldownLeft)} giây nữa`; if (me.mana < a.manaCost) return 'Không đủ năng lượng';
    if (me.hasFlag(Flag.Stunned)) return 'Bạn đang bị choáng'; if (me.hasFlag(Flag.Silenced)) return 'Bạn đang bị câm lặng'; if (me.hasFlag(Flag.Hexed)) return 'Bạn đang bị biến ếch';
    return a.ready() ? null : 'Chưa dùng được lúc này';
  }
  private confirm(queued: boolean): void {
    const aim = this.aim, me = this.me, px = this.low(); if (!aim) return;
    if (aim.kind === 'attack') {
      const u = this.view.pick(px.x, px.y, (x) => x !== me && me.attacker.canTarget(x), GRACE / this.view.pipeline.css); this.aim = null;
      if (u) { me.issue({ type: 'attack', target: u }, queued); this.view.play({ name: 'view.attack', pos: { ...u.pos } }); } else { const p = this.point(); me.issue({ type: 'attackMove', pos: p }, queued); this.view.play({ name: 'view.attack', pos: p }); }
      return;
    }
    const a = aim.ability;
    if (a.def.targeting === 'point') { const u = this.view.pick(px.x, px.y, (x) => x.kind === 'hero' && x.isEnemyOf(me)); this.order(a, { point: u && a.def.castRange && !a.def.radius ? { ...u.pos } : this.point() }, queued); return; }
    // Forgiving targeting: the unit under the pointer, or the closest valid one near it.
    let u = this.view.pick(px.x, px.y, (x) => a.rejects({ unit: x }) === null, GRACE / this.view.pipeline.css); if (!u) { const p = this.point(); u = this.match.game.unitsInRadius(p, 260, (x) => a.rejects({ unit: x }) === null).sort((x, y) => dist(x.pos, p) - dist(y.pos, p) + (x.kind === 'hero' ? -120 : 0) - (y.kind === 'hero' ? -120 : 0))[0] ?? null; }
    if (!u) { const any = this.view.pick(px.x, px.y); this.host.say(any ? a.rejects({ unit: any }) ?? 'Hãy chọn mục tiêu' : 'Hãy chọn mục tiêu'); if (this.host.quickCast) this.aim = null; return; }
    this.order(a, { unit: u }, queued);
  }
  private order(ability: Ability, target: CastTarget, queued: boolean): void { this.aim = null; this.me.issue({ type: 'cast', ability, target }, queued); if (target.point) this.view.play({ name: 'view.move', pos: target.point }); }
  cancel(): void { this.aim = null; }

  // ---- keys
  private key(e: KeyboardEvent): void {
    if (e.code === KEYS.freeze) { e.preventDefault(); if (!e.repeat) this.host.toggleFreeze(); return; }
    if (this.host.frozen) { if (!e.ctrlKey && !e.metaKey) e.preventDefault(); if (!e.repeat && e.code === KEYS.back) this.host.toggleFreeze(); return; }
    if (e.target instanceof HTMLInputElement) { if (e.code === KEYS.back) e.target.blur(); return; }
    if (['Tab', 'Space', 'F1', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); if (e.metaKey) return;
    const fresh = !e.repeat; this.held.add(e.code);
    if (e.code === KEYS.scores) { this.host.toggleScores(true); return; }
    if (!fresh) return;
    if (e.code === KEYS.back) { if (this.aim) this.cancel(); else this.host.back(); return; }
    if (e.code === KEYS.help) { this.host.toggleHelp(); return; }
    const me = this.me, skill = (KEYS.skills as readonly string[]).indexOf(e.code), item = Math.max((KEYS.items as readonly string[]).indexOf(e.code), (KEYS.altItems as readonly string[]).indexOf(e.code));
    if (skill >= 0 && e.ctrlKey) { e.preventDefault(); if (me.upgrade(skill)) this.host.sound('skillUp'); return; }
    if (e.ctrlKey) return;
    if (e.code === KEYS.shop || e.code === KEYS.altShop) { this.host.toggleShop(); return; } if (e.code === KEYS.talents) { this.host.toggleTalents(); return; }
    if (e.code === KEYS.follow) { this.following = !this.following; this.host.say(this.following ? 'Góc nhìn đi theo tướng' : 'Góc nhìn tự do'); return; }
    if (this.host.blocked) return;
    if (skill >= 0) { this.begin(me.abilities[skill], e.altKey); return; }
    if (item >= 0) { const i = me.inventory.slots[item]; if (i?.ability) this.begin(i.ability, e.altKey); return; }
    if (e.code === KEYS.waystone) this.useWaystone(); else if (e.code === KEYS.attack) this.aim = { kind: 'attack' }; else if (e.code === KEYS.stop) { this.cancel(); me.issue({ type: 'idle' }); } else if (e.code === KEYS.hold) me.issue({ type: 'hold' });
    else if (e.code === KEYS.fortify) { if (!this.match.game.fortify(me.team)) this.host.say(`Gia cố được sau ${Math.ceil(this.match.game.glyphReadyAt[me.team as 0 | 1] - this.match.game.time)} giây`); }
  }
  useWaystone(): void { if (this.me.inventory.scrolls <= 0) this.host.say('Hết cuộn Waystone. Mua thêm trong cửa hàng.'); else this.begin(this.me.inventory.waystone); }
  /** The small map answers to the same clicks as the ground. */
  mapClick(p: Vec2, button: number, alt: boolean, shift: boolean): void {
    if (alt) { this.host.ping(p, 'gather'); return; }
    if (button === 2) { this.moveTo(p, shift); return; }
    if (this.aim?.kind === 'cast' && this.aim.ability.def.targeting === 'point') { this.order(this.aim.ability, { point: p }, shift); return; }
    if (this.aim?.kind === 'attack') { this.me.issue({ type: 'attackMove', pos: p }, shift); this.aim = null; return; }
    this.following = false; this.view.camera.lookAt(p);
  }

  update(dt: number, w: number, h: number): void {
    const c = this.view.camera, m = this.mouse, k = this.held, sp = (c.spanZ * 0.95) * dt; if (!m.inside) this.leftFor += dt;
    const edge = this.host.edgePan && !this.host.blocked && !this.pan && (m.inside || this.leftFor < COAST), z = m.inside && !m.onStage ? EDGE_PANEL : EDGE; let dx = 0, dy = 0;
    if (k.has('ArrowLeft') || (edge && m.x < z)) dx--; if (k.has('ArrowRight') || (edge && m.x >= w - z)) dx++; if (k.has('ArrowUp') || (edge && m.y < z)) dy--; if (k.has('ArrowDown') || (edge && m.y >= h - z)) dy++;
    if (dx || dy) { c.x += dx * sp; c.z += dy * sp; this.following = false; }
    if (k.has(KEYS.center) || this.following) { this.view.follow(this.me, dt); }
    if (this.dragMove > 0) { this.dragMove -= dt; if (this.dragMove <= 0) { this.dragMove = 0.18; if (this.me.order.type === 'move') this.me.issue({ type: 'move', pos: this.point() }); } }
    const p = this.low(), a = this.aim; this.view.hovered = m.inside && m.onStage ? this.under(p) : null;
    if (a?.kind === 'cast') { const d = a.ability.def, at = this.point(), reach = a.ability.castRange; this.view.aim = { range: d.id === 'waystone' ? 0 : reach, at, radius: d.radius ?? (d.targeting === 'point' ? 60 : 0), ok: reach <= 0 || dist(at, this.me.pos) <= reach + 40, line: false }; }
    else this.view.aim = a ? { range: this.me.stats.attackRange, at: this.point(), radius: 0, ok: true, line: false } : null;
  }
}

/** Reads a place on the map as a request to the team. */
export function planAt(match: Match, team: Team.Mountain | Team.Deep, p: Vec2, want: Plan['type']): Plan {
  const g = match.game, foe = (1 - team) as Team, near = (t: Team): Building | undefined => ([...g.towers, ...g.barracks, ...g.ancients] as Building[]).filter((b) => b.team === t && b.alive && dist(b.pos, p) < (want === 'gather' ? 700 : 9e9)).sort((a, b) => dist(a.pos, p) - dist(b.pos, p))[0];
  const lane = LANES.reduce((a, b) => { const d = (l: typeof a) => { const line = g.map.lanes[l]; return dist(pointOn(line, shareOn(line, p)), p); }; return d(a) <= d(b) ? a : b; }), boss = [...g.lair.bosses].sort((a, b) => dist(a.pos, p) - dist(b.pos, p))[0];
  if (boss && (want === 'boss' || (want === 'gather' && dist(boss.pos, p) < 700))) return { type: 'boss', pos: { ...boss.pos }, boss };
  const theirs = near(foe), ours = near(team);
  if (theirs && (want === 'push' || want === 'gather')) { const target = ([...g.towers, ...g.barracks, ...g.ancients] as Building[]).filter((b) => b.team === foe && b.alive && b.vulnerable).sort((a, b) => dist(a.pos, p) - dist(b.pos, p) + ((a as unknown as { lane?: string }).lane === lane ? -4000 : 0) - ((b as unknown as { lane?: string }).lane === lane ? -4000 : 0))[0] ?? null; return { type: 'push', lane, target, pos: match.brains[team].front(lane).pos }; }
  if (ours && (want === 'defend' || want === 'gather')) return { type: 'defend', lane, pos: { ...ours.pos } };
  return { type: 'gather', pos: { ...p } };
}

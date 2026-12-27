import { Scheduler } from '../core/scheduler.js';
import { Combat } from './combat.js';
import { ProjectileSystem } from './projectiles.js';
import { LootSystem } from './loot.js';
import { Monster } from './monsters.js';
import { Minion } from './summon.js';
import { xpNeeded } from './hero.js';
import { FX } from '../render/vfx.js';
import { dist, yawTo, wrapAngle, clamp, rand, polar } from '../core/math.js';

const HERO_VIEW = 27;

/** Marked ground: warns first, then hits everyone still standing in it. */
class Telegraph {
  constructor(o) { Object.assign(this, o); this.team = o.source.team; this.left = o.delay; }
  contains(x, z, pad = 0) {
    const dx = x - this.x, dz = z - this.z, d = Math.hypot(dx, dz);
    if (this.shape === 'circle') return d < this.r + pad; if (this.shape === 'ring') return d > this.inner - pad && d < this.r + pad;
    if (this.shape === 'cone') return d < this.r + pad && Math.abs(wrapAngle(Math.atan2(dx, dz) - this.yaw)) < this.half + pad / Math.max(1, d);
    const a = dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw), b = Math.abs(dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw)); return a > -pad && a < this.len + pad && b < this.width / 2 + pad;
  }
  /** Direction of the quickest way out. */
  escape(p) {
    const out = yawTo(this, p); if (this.shape === 'circle') return out; if (this.shape === 'ring') return dist(p, this) < (this.inner + this.r) / 2 + 2 ? out + Math.PI : out;
    const side = Math.sign(wrapAngle(out - this.yaw)) || 1; return this.yaw + side * Math.PI / 2;
  }
}

/** The battlefield. Skills, monsters and controllers only ever talk to this facade. */
export class World {
  constructor({ stage, vfx, particles, audio, bus }) {
    Object.assign(this, { stage, vfx, particles, audio, bus, time: 0, heroes: [], minions: [], actors: [], monsters: [], telegraphs: [], hazards: [], player: null, terrain: null, director: null, slowT: 0, slowK: 1 });
    this.scheduler = new Scheduler(); this.combat = new Combat(this); this.projectiles = new ProjectileSystem(this); this.loot = new LootSystem(this);
    bus.on('death', (e) => this.#onDeath(e)); bus.on('damage', (e) => this.#onDamage(e));
  }

  enter(zone, layout, level, heroes, DirectorClass) {
    this.clear(); this.zone = zone; this.layout = layout; this.terrain = layout.terrain; this.level = level; this.heroes = heroes; this.player = heroes.find((h) => !h.isBot);
    heroes.forEach((h, i) => { Object.assign(h, polar(layout.spawn, i * 1.57, i ? 2 : 0), { alive: true, life: h.maxLife, mana: h.maxMana, motion: null, pots: 4, kx: 0, kz: 0 }); h.view.revive(); h.view.shift = 0; h.view.emerge(); h.recorder.clear(); this.stage.scene.add(h.view.group); });
    this.director = new DirectorClass(this, zone, layout, level);
  }
  clear() {
    for (const e of [...this.monsters, ...this.minions, ...this.actors]) { this.stage.scene.remove(e.view.group); e.view.dispose(); } for (const h of this.heroes) this.stage.scene.remove(h.view.group);
    this.monsters = []; this.minions = []; this.actors = []; this.telegraphs = []; this.hazards = []; this.scheduler.clear(); this.projectiles.clear(); this.loot.clear(); this.vfx.clear();
  }

  /* ----- queries ----- */
  foes(team) { return team === 'hero' ? this.monsters.filter((m) => m.alive) : this.friends('hero'); }
  friends(team) { return team === 'hero' ? [...this.heroes, ...this.minions].filter((h) => h.alive) : this.monsters.filter((m) => m.alive); }
  /** Closest enemy of `team`. */
  nearest(team, p, range, skip = null) { let best = null, bd = range; for (const f of this.foes(team)) { if (skip?.has(f)) continue; const d = dist(f, p) - f.radius; if (d < bd) { bd = d; best = f; } } return best; }
  within(team, p, r) { return this.foes(team).filter((f) => dist(f, p) < r + f.radius); }
  loudness(p) { return clamp(1.15 - dist(p, this.player ?? p) / 24); }

  /** Later waves keep pace with a player who levelled up on the way. */
  get threat() { return Math.max(this.level, this.player.level); }

  /* ----- commands ----- */
  spawnMonster(kind, x, z, { rank = 'normal', awake = false, emerge = false } = {}) { const m = new Monster({ kind, zone: this.zone, level: this.threat, rank, x, z }); if (awake) m.wake(); if (emerge) { m.view.emerge(); m.busy = 0.8; } return this.adopt(m); }
  adopt(m) { this.terrain.resolve(m, m.radius); this.monsters.push(m); m.shown = false; return m; }
  addActor(a) { this.actors.push(a); this.stage.scene.add(a.view.group); }
  summonAlly(owner, p, spec) { const mine = this.minions.filter((m) => m.owner === owner && m.alive); if (mine.length >= 6) mine[0].left = 0; const m = new Minion(owner, p.x, p.z, spec); this.minions.push(m); this.stage.scene.add(m.view.group); this.vfx.pillar(p.x, p.z, 0.6, 3, spec.color, 0.7); }
  alert(from, r) { for (const m of this.monsters) if (!m.awake && dist(m, from) < r) m.wake(); }
  pull(p, r, force, team = 'hero') { for (const m of this.foes(team)) { const d = dist(m, p); if (d < r && d > 0.8 && m.rank !== 'boss') m.push(yawTo(m, p), force * (m.rank === 'elite' ? 0.5 : 1) * 0.35); } }
  slowmo(k, dur) { this.slowK = k; this.slowT = dur; }
  hazard({ source, x, z, r, dur, every, hit, color, mode, warn }) {
    const fx = this.vfx.ground(mode, x, z, r * 1.15, { color, dur, alpha: 1.2, update: (f, k) => { f.u.uT.value = 0.12 + k * 0.7; } }); void fx; const h = { x, z, r, team: source.team, shape: 'circle', left: 0, contains: (px, pz, pad) => Math.hypot(px - x, pz - z) < r + pad, escape: (p) => yawTo({ x, z }, p) };
    if (warn) this.telegraphs.push(h); this.scheduler.repeat(every, Math.round(dur / every), () => this.combat.area(source, x, z, r, hit), every); this.scheduler.after(dur, () => { h.done = true; });
  }
  telegraph(o) {
    const t = new Telegraph(o), v = this.vfx, enemy = t.team === 'monster', color = enemy ? 0xff2418 : o.source.fxColor, opt = { color, dur: o.delay, alpha: 1.1 };
    if (t.shape === 'circle') t.fx = v.ground(FX.WARN_CIRCLE, t.x, t.z, t.r, opt); else if (t.shape === 'ring') t.fx = v.ground(FX.WARN_CIRCLE, t.x, t.z, t.r, opt); else if (t.shape === 'cone') t.fx = v.ground(FX.WARN_CONE, t.x, t.z, t.r, { ...opt, yaw: t.yaw, p: t.half }); else t.fx = v.strip(FX.WARN_LINE, t.x, t.z, t.width, t.len, t.yaw, opt);
    if (t.shape === 'ring') t.fx2 = v.ground(FX.SIGIL, t.x, t.z, t.inner, { color: 0x6bffb0, dur: o.delay }); this.telegraphs.push(t); return t;
  }
  revive(h) {
    const mate = this.heroes.find((x) => x !== h && x.alive); const p = mate ? polar(mate, rand(6), 2) : this.layout.spawn; h.alive = true; h.life = h.maxLife * 0.7; h.mana = h.maxMana; h.x = p.x; h.z = p.z; h.invulnerable = 2.5; h.motion = null; h.busy = 0; h.view.revive(); h.view.emerge(); h.recorder.clear(); this.stage.scene.add(h.view.group);
    this.vfx.pillar(p.x, p.z, 1.2, 8, h.fxColor, 1.1, 2); this.vfx.ring(p.x, p.z, 5, h.fxColor, 0.7); this.bus.emit('revive', { hero: h });
  }

  /* ----- reactions ----- */
  #onDamage({ target, dmg, owner }) {
    if (owner?.def && owner.team === 'hero') { owner.dealt += dmg; if (owner === this.player) owner.gainEcho(target.rank === 'boss' ? 0.55 : 0.4); }
    if (target.team === 'monster') target.awake ||= true;
    if (target === this.player) { this.stage.hurt(clamp(dmg / target.maxLife * 4, 0.15, 1)); this.stage.shake(clamp(dmg / target.maxLife * 1.6, 0.05, 0.4)); this.audio.play('hurt', 0.7); }
  }
  #onDeath({ target, owner }) {
    if (target.team === 'monster') {
      if (owner?.kills !== undefined) owner.kills++; this.player.gainEcho(target.rank === 'normal' ? 3.5 : 15); this.loot.fromMonster(target); for (const h of this.heroes) if (!h.isBot) this.#xp(h, target.xp);
      this.particles.burst(target.x, 0.8, target.z, { n: 14, color: target.fxColor, spread: 0.4, speed: 3, up: 2.4, life: 1.1, size: 0.3, swirl: 2 }); this.particles.burst(target.x, 0.5, target.z, { n: 3, color: 0x1c1614, speed: 1, life: 1.2, size: 1, end: 2.2, smoke: true });
    } else if (target.controller) { target.downed = 5; target.motion = null; target.view.shift = 0; if (target === this.player) this.slowmo(0.3, 0.8); this.bus.emit('down', { hero: target }); }
  }
  #xp(h, v) { h.xp += v; let up = false; while (h.xp >= xpNeeded(h.level)) { h.xp -= xpNeeded(h.level); h.level++; h.points++; up = true; } if (!up) return; h.setLevel(h.level); for (const b of this.heroes) if (b.isBot) b.setLevel(h.level); this.vfx.pillar(h.x, h.z, 1.4, 11, 0xffd98a, 1.5, 2.2); this.vfx.ring(h.x, h.z, 7, 0xffd98a, 0.9); this.particles.burst(h.x, 0.5, h.z, { n: 60, color: 0xffd98a, speed: 5, up: 4, life: 1.4, size: 0.35, swirl: 3 }); this.audio.play('level'); this.bus.emit('level', { hero: h }); }

  update(real) {
    this.slowT -= real; const dt = real * (this.slowT > 0 ? this.slowK : 1); this.time += dt; this.scheduler.update(dt);
    for (const h of this.heroes) h.update(dt, this); for (const m of this.minions) m.update(dt, this); for (const a of this.actors) a.update(dt, this);
    const p = this.player;
    for (const m of this.monsters) { const near = dist(m, p) < HERO_VIEW + (m.rank === 'boss' ? 40 : 0); if (near !== m.shown) { m.shown = near; if (near) this.stage.scene.add(m.view.group); else this.stage.scene.remove(m.view.group); } if (near || m.awake || !m.alive) m.update(dt, this); }
    this.projectiles.update(dt); this.loot.update(dt); this.director.update(dt);
    this.telegraphs = this.telegraphs.filter((t) => { if (!t.delay) return !t.done; t.left -= dt; if (!t.source.alive) { this.vfx.stop(t.fx); this.vfx.stop(t.fx2); return false; } if (t.left > 0) return true; for (const f of this.foes(t.team)) if (t.contains(f.x, f.z, f.radius * 0.4)) this.combat.strike(t.source, f, { from: t, ...t.hit }); t.onFire?.(); return false; });
    const gone = (e) => { if (e.alive || !(e.view.gone || e.isEcho)) return true; this.stage.scene.remove(e.view.group); e.view.dispose(); return false; };
    this.monsters = this.monsters.filter(gone); this.minions = this.minions.filter(gone); this.actors = this.actors.filter(gone); return dt;
  }
}

import { Boss } from './bosses.js';
import { FX } from '../render/vfx.js';
import { rand, pick, dist, polar, TAU, chance } from '../core/math.js';

/** Runs the story of one zone: three seals, then the boss, then the portal. */
export class ZoneDirector {
  constructor(world, zone, layout, level) {
    Object.assign(this, { world, zone, level, stage: 'seals', portal: null, boss: null, bossT: 0 });
    this.seals = layout.seals.map((s, i) => ({ ...s, index: i, state: 'idle', wave: 0, left: 0, fx: world.vfx.ground(FX.SIGIL, s.x, s.z, 5, { color: zone.accent, dur: 1, loop: true, alpha: 0.7 }), beam: world.vfx.spawn(FX.PILLAR, world.vfx.geo.tube, s.x, 0, s.z, 1.1, 16, 1.1, { color: zone.accent, dur: 1, loop: true, p: 1.1 }) }));
    this.#populate(layout);
  }
  #populate({ spawn }) {
    let packs = 0;
    for (let tries = 0; packs < 15 && tries < 400; tries++) {
      const p = polar({ x: 0, z: 0 }, rand(TAU), rand(14, 53)); if (dist(p, spawn) < 15 || this.seals.some((s) => dist(s, p) < 8) || this.world.terrain.blocked(p.x, p.z, 1.5)) continue; packs++;
      const kind = pick(this.zone.monsters.packs), n = kind === 'brute' ? 2 : 4 + Math.floor(rand(3));
      for (let i = 0; i < n; i++) { const q = polar(p, rand(TAU), rand(0.5, 3)); this.world.spawnMonster(chance(0.75) ? kind : pick(this.zone.monsters.packs), q.x, q.z, { rank: i === 0 && chance(0.38) ? 'elite' : 'normal' }); }
    }
  }
  get broken() { return this.seals.filter((s) => s.state === 'done').length; }
  /** Where the objective arrow points, and where a leaderless bot walks. */
  waypoint(from) {
    if (this.stage === 'seals') { const open = this.seals.filter((s) => s.state !== 'done'); return open.find((s) => s.state === 'active') ?? open.sort((a, b) => dist(a, from) - dist(b, from))[0]; }
    return this.stage === 'boss' ? this.boss ?? { x: 0, z: 0 } : this.portal;
  }
  get objective() {
    const s = this.seals.find((x) => x.state === 'active');
    if (this.stage === 'seals') return s ? { title: 'Giữ phong ấn', detail: `Đợt ${s.wave} trên 3, còn ${s.alive?.filter((m) => m.alive).length ?? 0} kẻ địch` } : { title: 'Phá ba phong ấn', detail: `Đã phá ${this.broken} trên 3. Đi theo mũi tên` };
    if (this.stage === 'boss') return { title: this.boss ? `Hạ ${this.boss.name}` : 'Trùm đang thức giấc', detail: this.boss ? 'Tránh mọi vùng sáng đỏ' : 'Về trung tâm' };
    return { title: 'Bước vào cổng', detail: 'Nhặt đồ trước khi đi' };
  }
  update(dt) {
    const w = this.world, p = w.player;
    if (this.stage === 'seals') { for (const s of this.seals) this.#seal(s, dt, p); if (this.broken === 3) { this.stage = 'boss'; this.bossT = 3; w.bus.emit('bossSoon', {}); w.stage.shake(0.6); w.audio.play('roar', 0.6); } }
    else if (this.stage === 'boss' && !this.boss) { this.bossT -= dt; if (this.bossT <= 0) this.#summonBoss(); }
    else if (this.stage === 'boss' && !this.boss.alive) this.#victory();
    else if (this.stage === 'portal' && dist(p, this.portal) < 1.7 && p.alive && w.time > this.portal.open) { this.stage = 'left'; w.bus.emit('portal', {}); }
  }
  #seal(s, dt, p) {
    const w = this.world;
    if (s.state === 'idle' && p.alive && dist(p, s) < 5) { s.state = 'active'; s.left = 0.6; w.bus.emit('seal', { seal: s }); w.audio.play('echo'); w.stage.shake(0.3); w.vfx.explosion(s.x, s.z, 5, this.zone.accent, { power: 0.8 }); }
    if (s.state !== 'active') return; s.left -= dt;
    if (s.left > 0 || s.alive?.some((m) => m.alive)) return;
    if (s.wave === 3) { s.state = 'done'; w.vfx.stop(s.fx); w.vfx.stop(s.beam); w.vfx.explosion(s.x, s.z, 9, this.zone.accent, { power: 1.6 }); w.stage.shake(0.5); w.slowmo(0.35, 0.5); w.loot.item(s, w.loot.factory.create(w.threat, 80, 1)); w.loot.rune(s); w.bus.emit('sealDone', { n: this.broken }); w.player.pots = Math.min(5, w.player.pots + 2); return; }
    s.wave++; s.left = 1.2; s.alive = []; const n = 4 + s.wave * 2;
    for (let i = 0; i < n; i++) { const q = polar(s, (i / n) * TAU + rand(0.3), rand(6, 8.5)), kind = pick(this.zone.monsters.packs); w.vfx.ground(FX.SIGIL, q.x, q.z, 1.3, { color: this.zone.accent, dur: 0.9 }); w.vfx.pillar(q.x, q.z, 0.7, 3, this.zone.accent, 0.8); s.alive.push(w.spawnMonster(kind, q.x, q.z, { awake: true, emerge: true, rank: i === 0 && s.wave === 3 ? 'elite' : 'normal' })); }
  }
  #summonBoss() {
    const w = this.world; this.boss = new Boss({ id: this.zone.boss, zone: this.zone, level: w.threat, x: 0, z: 0 }); w.adopt(this.boss); this.boss.view.emerge(); this.boss.busy = 3; this.boss.invulnerable = 2.6; this.boss.view.play('raise', 2.4);
    for (let i = 0; i < 12; i++) { const p = polar(this.boss, (i / 12) * TAU, 5); w.vfx.pillar(p.x, p.z, 0.8, 9, this.zone.accent, 1.8, 2); } w.vfx.explosion(0, 0, 9, this.zone.accent, { power: 2 }); w.audio.play('roar'); w.stage.shake(1); w.bus.emit('boss', { boss: this.boss });
    for (const h of w.heroes) if (dist(h, this.boss) < 4) h.push(Math.atan2(h.x, h.z) || 1, 20);
  }
  #victory() {
    const w = this.world; this.stage = 'portal'; const at = { x: 0, z: -5 }; w.slowmo(0.2, 1.6); w.stage.shake(1); for (const m of w.monsters) if (m.alive) w.combat.kill(m, {});
    this.portal = { ...at, open: w.time + 3.5 }; w.scheduler.after(2.2, () => { w.vfx.ground(FX.VORTEX, at.x, at.z, 2.6, { color: this.zone.accent, dur: 1, loop: true }); w.vfx.spawn(FX.PILLAR, w.vfx.geo.tube, at.x, 0, at.z, 1.8, 9, 1.8, { color: this.zone.accent, dur: 1, loop: true, p: 1.8 }); w.audio.play('echo'); });
    w.bus.emit('victory', { boss: this.boss });
  }
}

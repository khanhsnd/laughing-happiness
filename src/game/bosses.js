import { Monster } from './monsters.js';
import { rand, pick, dist, yawTo, polar, TAU, chance } from '../core/math.js';
import { FX } from '../render/vfx.js';

/* Each pattern is one boss move: time = how long the boss is committed, cd = cooldown. */
class Pattern { constructor(o) { Object.assign(this, { cd: 6, time: 1.6, phase: 1 }, o); this.left = rand(1, this.cd); } run() {} }

class ConeSlam extends Pattern {
  run(w, b, t) { const yaw = yawTo(b, t); b.yaw = yaw; b.view.play('slam', 1.5); w.telegraph({ source: b, shape: 'cone', x: b.x, z: b.z, yaw, half: 0.72, r: 9, delay: 1.05, hit: { mult: 1.8, knock: 14 }, onFire: () => { for (let i = 1; i < 4; i++) { const p = polar(b, yaw, i * 2.6); w.vfx.explosion(p.x, p.z, 1.6 + i * 0.5, b.fxColor, { power: 0.7 }); } } }); }
}
class Summon extends Pattern {
  run(w, b) { b.view.play('raise', 1.4); w.audio.play('roar', 0.6); const n = this.count ?? 5; for (let i = 0; i < n; i++) { const p = polar(b, (i / n) * TAU, 5.5); w.vfx.ground(FX.SIGIL, p.x, p.z, 1.6, { color: b.fxColor, dur: 1.2 }); w.scheduler.after(0.8, () => { if (b.alive) w.spawnMonster(pick(this.kinds), p.x, p.z, { awake: true, emerge: true }); }); } }
}
class RadialVolley extends Pattern {
  run(w, b) { b.view.play('cast', 1.1); const n = this.count ?? 18, waves = this.waves ?? 2; w.scheduler.repeat(0.45, waves, (k) => { if (!b.alive) return; for (let i = 0; i < n; i++) w.projectiles.fire(b, { yaw: (i / n) * TAU + k * 0.17, speed: 8.5, range: 24, color: b.fxColor, visual: this.visual ?? 'orb', scale: 1.4, ghostly: true, onHit: (h) => w.combat.strike(b, h, { mult: 0.9, element: this.element }) }); w.vfx.ring(b.x, b.z, 4, b.fxColor); w.audio.play('cast', 1); }, 0.6); }
}
class SpiralVolley extends Pattern {
  run(w, b) { b.view.play('raise', this.time); const arms = this.arms ?? 3, dir = pick([-1, 1]); w.scheduler.repeat(0.085, Math.floor(this.time / 0.085), (k) => { if (!b.alive) return; for (let i = 0; i < arms; i++) w.projectiles.fire(b, { yaw: (i / arms) * TAU + k * 0.19 * dir, speed: 8, range: 24, color: b.fxColor, visual: this.visual ?? 'shard', ghostly: true, onHit: (h) => w.combat.strike(b, h, { mult: 0.7, element: this.element }) }); if (k % 4 === 0) w.audio.play('shoot', 0.7); }, 0.5); }
}
class Barrage extends Pattern {
  run(w, b) {
    b.view.play('raise', 1.6); const n = this.count ?? 9;
    w.scheduler.repeat(0.24, n, (i) => {
      if (!b.alive) return; const h = pick(w.heroes.filter((x) => x.alive)); if (!h) return; const p = i % 3 ? polar(h, rand(TAU), rand(1, 4.5)) : { x: h.x, z: h.z }, r = this.radius ?? 2.4;
      w.vfx.spawn(FX.BEAM, w.vfx.geo.tube, p.x, 18, p.z, 0.4, 4, 0.4, { color: b.fxColor, dur: 1.05, p: 2.4, update: (f, k) => { f.mesh.position.y = 18 * (1 - k ** 3); f.u.uT.value = 0.1; } });
      w.telegraph({ source: b, shape: 'circle', ...p, r, delay: 1.05, hit: { mult: 1.3, element: this.element, knock: 5 }, onFire: () => { w.vfx.explosion(p.x, p.z, r, b.fxColor, { power: 0.7, sound: this.sound ?? 'boom', volume: 0.7 }); if (this.pool) w.hazard({ source: b, ...p, r: r * 0.85, dur: 6, every: 0.5, hit: { mult: 0.28, element: 'fire' }, color: b.fxColor, mode: FX.SCORCH, warn: true }); } });
    });
  }
}
class LineSpikes extends Pattern {
  run(w, b, t) {
    b.view.play('slam', 1.4); const n = this.count ?? 5, base = yawTo(b, t);
    for (let i = 0; i < n; i++) { const yaw = base + (i / n) * TAU; w.telegraph({ source: b, shape: 'line', x: b.x, z: b.z, yaw, len: 20, width: 2, delay: 1.15, hit: { mult: 1.5, element: this.element, stun: 0.5 }, onFire: () => { for (let k = 1; k < 9; k++) { const p = polar(b, yaw, k * 2.3); w.scheduler.after(k * 0.03, () => w.vfx.pillar(p.x, p.z, 0.75, 4.5, b.fxColor, 0.6, 2.4)); } w.audio.play(this.sound ?? 'ice'); w.stage.shake(0.12); } }); }
  }
}
class Charge extends Pattern {
  run(w, b, t) {
    const yaw = yawTo(b, t), len = Math.min(18, dist(b, t) + 5); b.yaw = yaw; b.view.play('roar', 0.8); w.audio.play('roar', 0.7);
    w.telegraph({ source: b, shape: 'line', x: b.x, z: b.z, yaw, len, width: 3.6, delay: 0.95, hit: { mult: 1.7, knock: 18 }, onFire: () => { const e = polar(b, yaw, len); w.scheduler.repeat(0.05, 7, () => w.vfx.explosion(b.x, b.z, 2, b.fxColor, { power: 0.4, volume: 0.4 })); b.travel({ ...e, dur: 0.38, onEnd: () => w.vfx.explosion(b.x, b.z, 4, b.fxColor) }); } });
  }
}
class LeapCrush extends Pattern {
  run(w, b, t) { const p = { x: t.x, z: t.z }; b.view.play('leap', 1.2); w.telegraph({ source: b, shape: 'circle', ...p, r: 5, delay: 1.15, hit: { mult: 2, knock: 14 }, onFire: () => { w.vfx.explosion(p.x, p.z, 5.4, b.fxColor, { power: 1.6 }); w.stage.shake(0.4); } }); w.scheduler.after(0.2, () => b.alive && b.travel({ ...p, dur: 0.95, height: 8 })); }
}
/** Safe only right next to the boss: rewards nerve. */
class OuterRing extends Pattern {
  run(w, b) { b.view.play('raise', 1.9); w.telegraph({ source: b, shape: 'ring', x: b.x, z: b.z, inner: 4.6, r: 15, delay: 1.6, hit: { mult: 1.9, element: this.element, stun: 0.8 }, onFire: () => { w.vfx.ring(b.x, b.z, 15, b.fxColor, 0.8); for (let i = 0; i < 22; i++) { const p = polar(b, (i / 22) * TAU, rand(6, 14)); w.vfx.pillar(p.x, p.z, 0.8, 6, b.fxColor, 0.8, 2); } w.stage.shake(0.5); w.audio.play('boom'); } }); }
}

export const BOSSES = {
  gravelord: { name: 'Mộ Vương Morvath', title: 'Kẻ chôn cả vương quốc của mình', model: 'gravelord', scale: 2, radius: 1.35, move: 3.2, life: 150, damage: 1.6, animator: 'humanoid', keep: 3, patterns: () => [new ConeSlam({ cd: 4, time: 1.6 }), new Summon({ cd: 14, time: 1.5, kinds: ['skeleton', 'hound'] }), new LeapCrush({ cd: 9, time: 1.6 }), new RadialVolley({ cd: 8, time: 1.5, element: 'void', visual: 'skull' }), new OuterRing({ cd: 13, time: 2.1, phase: 2, element: 'void' }), new Barrage({ cd: 10, time: 1.6, phase: 2, element: 'void' })] },
  crystalQueen: { name: 'Nữ Chúa Ysmeril', title: 'Người đóng băng giây phút cuối cùng', model: 'crystalQueen', scale: 2, radius: 1.1, move: 3.4, life: 145, damage: 1.55, animator: 'float', keep: 6, patterns: () => [new LineSpikes({ cd: 6, time: 1.6, element: 'cold' }), new SpiralVolley({ cd: 10, time: 2.8, element: 'cold' }), new Barrage({ cd: 8, time: 1.6, element: 'cold', sound: 'ice' }), new Summon({ cd: 17, time: 1.4, kinds: ['wraith', 'imp'], count: 4 }), new OuterRing({ cd: 13, time: 2.1, phase: 2, element: 'cold' }), new LineSpikes({ cd: 7, time: 1.6, phase: 2, count: 10, element: 'cold' })] },
  infernal: { name: 'Karhaz Địa Tâm', title: 'Trái tim biết thù hận', model: 'infernal', scale: 2.15, radius: 1.6, move: 3.1, life: 135, damage: 1.65, animator: 'humanoid', keep: 3.4, patterns: () => [new Charge({ cd: 7, time: 1.7 }), new Barrage({ cd: 8, time: 1.8, element: 'fire', pool: true, count: 8 }), new ConeSlam({ cd: 4.5, time: 1.6 }), new LeapCrush({ cd: 10, time: 1.6 }), new SpiralVolley({ cd: 12, time: 3, phase: 2, element: 'fire', visual: 'orb', arms: 4 }), new Summon({ cd: 18, time: 1.4, phase: 2, kinds: ['imp'], count: 6 })] },
};

export class Boss extends Monster {
  constructor({ id, zone, level, x, z }) {
    const d = BOSSES[id]; super({ def: { ...d, armour: 10, xp: 1, attack: null }, zone, level, rank: 'boss', x, z });
    Object.assign(this, { title: d.title, patterns: d.patterns(), phase: 1, rest: 1.5, awake: true, xp: 320 * 1.15 ** (level - 1), slow: 0, yaw: 0 });
  }
  think(dt, world) {
    for (const p of this.patterns) p.left -= dt; this.retarget -= dt;
    if (this.retarget <= 0 || !this.target?.alive) { this.retarget = rand(3, 5); this.target = chance(0.6) ? world.nearest('monster', this, 80) : pick(world.heroes.filter((h) => h.alive)); }
    if (this.phase === 1 && this.life < this.maxLife * 0.5) { this.phase = 2; this.view.tone(this.fxColor); this.view.u.uTone.value.multiplyScalar(0.3); this.view.play('raise', 1.6); this.busy = 1.6; world.audio.play('roar'); world.stage.shake(0.8); world.vfx.explosion(this.x, this.z, 8, this.fxColor, { power: 1.5 }); world.bus.emit('phase', { boss: this }); return; }
    if (this.busy > 0 || !this.target) return;
    const t = this.target, d = dist(this, t), yaw = yawTo(this, t); this.yaw = yaw; this.rest -= dt;
    if (this.rest <= 0) { const ready = this.patterns.filter((p) => p.left <= 0 && p.phase <= this.phase); if (ready.length) { const p = pick(ready); p.left = p.cd * (this.phase === 2 ? 0.75 : 1); this.busy = p.time; this.rest = this.phase === 2 ? 0.35 : 0.8; p.run(world, this, t); return; } }
    if (d > this.def.keep + t.radius) { this.vx = Math.sin(yaw) * this.speed; this.vz = Math.cos(yaw) * this.speed; }
    else if (this.rest <= 0) { this.busy = 0.8; this.view.play('swing', 0.85); this.rest = 0.5; world.scheduler.after(0.42, () => { if (!this.alive) return; world.vfx.slash(this.x, this.z, 5, yaw, 1.1, this.fxColor); world.combat.cone(this, this.x, this.z, 4.4, yaw, 1, { mult: 0.9 }); }); }
  }
}

import { Combatant } from './combatant.js';
import { StatSheet } from './stats.js';
import { growth } from './items.js';
import { CharacterView } from '../render/characterView.js';
import { MonsterModels } from '../render/monsterModels.js';
import { rand, pick, dist, yawTo, polar, TAU } from '../core/math.js';

/* ---------- Attacks: interchangeable strategies ---------- */
class Attack { constructor(o) { Object.assign(this, { range: 1.8, cooldown: 1.6, mult: 1 }, o); } use() {} }
class Strike extends Attack {
  use(w, m, t) { m.busy = 0.75; m.view.play('swing', 0.8); w.scheduler.after(0.42, () => { if (m.alive && m.status.stun <= 0 && dist(m, t) < this.range + 0.7) w.combat.strike(m, t, { mult: this.mult, element: 'physical' }); }); }
}
class Bolt extends Attack {
  use(w, m, t) {
    m.busy = 0.9; m.view.play('cast', 0.95); w.particles.burst(m.x, 1.7, m.z, { n: 12, color: m.fxColor, speed: 1.5, life: 0.5, size: 0.35 });
    w.scheduler.after(0.5, () => { if (!m.alive) return; const n = this.count ?? 1, yaw = yawTo(m, t); for (let i = 0; i < n; i++) w.projectiles.fire(m, { yaw: yaw + (i - (n - 1) / 2) * 0.28, speed: 10, range: 17, color: m.fxColor, visual: 'orb', scale: 1.1, onHit: (h) => w.combat.strike(m, h, { mult: this.mult, element: this.element }) }); w.audio.play('cast', w.loudness(m) * 0.6); });
  }
}
class Smash extends Attack {
  use(w, m, t) { const p = { x: t.x, z: t.z }; m.busy = 1.25; m.view.play('slam', 1.25); w.telegraph({ source: m, shape: 'circle', ...p, r: this.radius ?? 2.6, delay: 0.85, hit: { mult: this.mult, element: 'physical', knock: 7 }, onFire: () => w.vfx.explosion(p.x, p.z, this.radius ?? 2.6, m.fxColor, { power: 0.6, volume: w.loudness(m) }) }); }
}
class Pounce extends Attack {
  use(w, m, t) { const p = polar(t, yawTo(t, m), 0.9); m.busy = 0.8; m.view.play('swing', 0.7); w.scheduler.after(0.22, () => { if (!m.alive || m.status.stun > 0) return; m.travel({ ...p, dur: 0.32, height: 1.1, onEnd: () => { if (dist(m, t) < 1.9) w.combat.strike(m, t, { mult: this.mult, element: 'physical' }); } }); }); }
}
class Hex extends Attack {
  use(w, m, t) { const p = { x: t.x, z: t.z }; m.busy = 0.8; m.view.play('cast', 0.9); w.telegraph({ source: m, shape: 'circle', ...p, r: 2, delay: 1.1, hit: { mult: this.mult, element: this.element }, onFire: () => { w.vfx.pillar(p.x, p.z, 1.7, 4, m.fxColor, 0.6, 2); w.vfx.ring(p.x, p.z, 2.2, m.fxColor); w.audio.play('ice', w.loudness(p)); } }); }
}
class Detonate extends Attack {
  use(w, m) { m.busy = 9; m.view.tone(0xff5511); w.telegraph({ source: m, shape: 'circle', x: m.x, z: m.z, r: 2.7, delay: 0.8, hit: { mult: this.mult, element: 'fire', knock: 8 }, onFire: () => { w.vfx.explosion(m.x, m.z, 2.8, m.fxColor); w.combat.kill(m, { source: null }); } }); }
}

const K = (name, model, life, damage, move, keep, attack, o = {}) => ({ name, model, life, damage, move, keep, attack, scale: 1, animator: 'humanoid', radius: 0.45, armour: 0, xp: 1, ...o });
export const MONSTERS = {
  skeleton: K('Lính Xương', 'skeleton', 1, 1, 3.4, 1.5, () => new Strike({ range: 1.7 })),
  caster: K('Tư Tế', 'caster', 0.8, 1, 2.9, 9, (el) => new Bolt({ range: 11, cooldown: 2.6, element: el }), { xp: 1.3 }),
  hound: K('Chó Săn', 'hound', 0.75, 0.85, 5.4, 1.6, () => new Pounce({ range: 5, cooldown: 2 }), { animator: 'beast' }),
  wraith: K('Oan Hồn', 'wraith', 0.85, 1.3, 3.9, 7, (el) => new Hex({ range: 9, cooldown: 3.1, element: el }), { animator: 'float', xp: 1.3 }),
  brute: K('Đồ Tể', 'brute', 3.4, 1.9, 2.6, 2.1, () => new Smash({ range: 2.9, cooldown: 2.6 }), { scale: 1.35, radius: 0.85, armour: 12, xp: 2.6 }),
  imp: K('Quỷ Lửa', 'imp', 0.6, 2, 4.9, 1.2, () => new Detonate({ range: 1.9, cooldown: 9 }), { scale: 0.8 }),
};
const ELITE = [
  { name: 'Cuồng Nộ', color: 0xff3a2a, apply: (m) => { m.haste = 1.6; } }, { name: 'Băng Giá', color: 0x5fdcff, aura: 'chill' }, { name: 'Bọc Thép', color: 0xffd27a, apply: (m) => m.stats.setBase({ armour: m.stats.base.armour + 60 * growth(m.level) }) },
  { name: 'Tái Sinh', color: 0x5dff8e, regen: 0.02 }, { name: 'Lôi Kích', color: 0x9fa8ff, aura: 'spark' },
];
const blueprints = new Map();
export function monsterBlueprint(model, zone) { const k = `${zone.id}/${model}`; if (!blueprints.has(k)) blueprints.set(k, MonsterModels[model](zone.monsters.palette)); return blueprints.get(k); }

export class Monster extends Combatant {
  constructor({ kind, def = MONSTERS[kind], zone, level, rank = 'normal', x, z }) {
    const big = { normal: 1, elite: 1.3, boss: 1 }[rank], life = { normal: 1, elite: 6, boss: 1 }[rank], glow = zone.monsters.palette.glow;
    super({ team: 'monster', radius: def.radius * big, level, x, z, stats: new StatSheet({ life: 78 * growth(level, 1.185) * def.life * life, damage: 18 * growth(level, 1.14) * def.damage * (rank === 'elite' ? 1.35 : 1), move: def.move, armour: def.armour * growth(level), crit: 4 }),
      view: new CharacterView(monsterBlueprint(def.model, zone), { scale: def.scale * big * (rank === 'normal' ? rand(0.92, 1.08) : 1), animator: def.animator, rim: glow, rimPower: 0.45 }) });
    Object.assign(this, { def, rank, name: def.name, fxColor: glow, xp: 9 * growth(level, 1.15) * def.xp * life ** 0.8, attack: def.attack?.({ grave: 'void', crystal: 'cold', forge: 'fire' }[zone.id]), cool: rand(0.3, 1.4), awake: false, target: null, retarget: 0, slow: 0.15, yaw: rand(TAU), home: { x, z }, haste: 1 });
    if (rank === 'elite') { this.affix = pick(ELITE); this.affix.apply?.(this); this.name = `${def.name} ${this.affix.name}`; this.view.tone(this.affix.color); this.view.u.uTone.value.multiplyScalar(0.55); this.life = this.maxLife; }
  }
  wake() { this.awake = true; }
  think(dt, world) {
    this.retarget -= dt; this.cool -= dt * this.haste;
    if (this.retarget <= 0 || !this.target?.alive) { this.retarget = rand(0.7, 1.4); this.target = world.nearest('monster', this, this.awake ? 60 : 12); if (this.target && !this.awake) { this.awake = true; world.alert(this, 7); } }
    if (this.affix?.regen) this.heal(this.maxLife * this.affix.regen * dt);
    if (this.affix?.aura) this.#aura(dt, world);
    const t = this.target; if (!t) { this.wander(dt); return; }
    if (this.busy > 0) return;
    const d = dist(this, t) - t.radius, yaw = yawTo(this, t); this.yaw = yaw;
    if (d < this.attack.range && this.cool <= 0) { this.cool = this.attack.cooldown * rand(0.85, 1.25); this.attack.use(world, this, t); return; }
    let mx = 0, mz = 0; if (d > this.def.keep) { mx = Math.sin(yaw); mz = Math.cos(yaw); } else if (this.def.keep > 4 && d < this.def.keep * 0.5) { mx = -Math.sin(yaw) * 0.7; mz = -Math.cos(yaw) * 0.7; }
    for (const o of world.monsters) { if (o === this || !o.alive) continue; const dx = this.x - o.x, dz = this.z - o.z, r = this.radius + o.radius + 0.25, q = dx * dx + dz * dz; if (q < r * r && q > 1e-4) { const k = (r - Math.sqrt(q)) / r * 1.6 / Math.sqrt(q); mx += dx * k; mz += dz * k; } }
    const l = Math.max(1, Math.hypot(mx, mz)), v = this.speed * this.haste; this.vx = mx / l * v; this.vz = mz / l * v;
  }
  wander(dt) { if (Math.random() < dt * 0.3) this.yaw += rand(-1, 1); }
  #aura(dt, world) {
    this.auraT = (this.auraT ?? 1) - dt; if (this.auraT > 0) return; this.auraT = 1.3; world.vfx.ring(this.x, this.z, 3.6, this.affix.color, 0.8);
    for (const h of world.within('monster', this, 3.6)) { h.afflict(this.affix.aura === 'chill' ? 'chill' : 'shock', 1.5); if (this.affix.aura === 'spark') { world.vfx.bolt(this.x, 1.6, this.z, h.x, 1, h.z, this.affix.color); world.combat.strike(this, h, { mult: 0.45, element: 'lightning' }); } }
  }
}

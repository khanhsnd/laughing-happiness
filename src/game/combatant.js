import { damp, dist, wrapAngle, lerp } from '../core/math.js';

let nextId = 1;
/** Anything that can fight. Subclasses add a will of their own through think(). */
export class Combatant {
  constructor({ team, stats, view, radius = 0.5, level = 1, x = 0, z = 0 }) {
    Object.assign(this, { id: nextId++, team, stats, view, radius, level, x, z, yaw: 0, vx: 0, vz: 0, kx: 0, kz: 0, alive: true, busy: 0, slow: 1, damageScale: 1, invulnerable: 0, motion: null, fxColor: 0xffffff });
    this.status = { burn: null, chill: 0, shock: 0, stun: 0 };
    this.life = this.maxLife; this.mana = stats.get('mana');
  }
  get maxLife() { return this.stats.get('life'); }
  get maxMana() { return this.stats.get('mana'); }
  get canAct() { return this.alive && !this.motion && this.status.stun <= 0; }
  get speed() { return this.stats.get('move') * (this.status.chill > 0 ? 0.6 : 1) * (this.busy > 0 ? this.slow : 1); }

  heal(v) { if (this.alive) this.life = Math.min(this.maxLife, this.life + v); }
  push(yaw, force) { this.kx += Math.sin(yaw) * force; this.kz += Math.cos(yaw) * force; }
  afflict(kind, dur, dps = 0, source = null) {
    if (kind === 'burn') { if (!this.status.burn || this.status.burn.dps <= dps) this.status.burn = { t: dur, dps, source, tick: 0.5 }; } else this.status[kind] = Math.max(this.status[kind], dur);
  }
  /** Scripted movement such as leaps, rolls and pounces. */
  travel({ x, z, dur, height = 0, onEnd = null }) { this.motion = { x0: this.x, z0: this.z, x1: x, z1: z, dur, height, onEnd, t: 0 }; }
  think() {}

  update(dt, world) {
    if (this.alive) {
      const s = this.status;
      s.chill = Math.max(0, s.chill - dt); s.shock = Math.max(0, s.shock - dt); s.stun = Math.max(0, s.stun - dt);
      this.busy = Math.max(0, this.busy - dt); this.invulnerable = Math.max(0, this.invulnerable - dt);
      if (s.burn) { s.burn.t -= dt; s.burn.tick -= dt; if (s.burn.tick <= 0) { s.burn.tick = 0.5; world.combat.burn(this, s.burn); } if (s.burn && s.burn.t <= 0) s.burn = null; }
      this.vx = this.vz = 0;
      if (this.alive && this.motion) this.#advance(dt, world); else if (this.canAct) this.think(dt, world);
      if (this.alive) {
        this.x += (this.vx + this.kx) * dt; this.z += (this.vz + this.kz) * dt; this.kx = damp(this.kx, 0, 8, dt); this.kz = damp(this.kz, 0, 8, dt);
        world.terrain.resolve(this, this.radius);
      }
    }
    this.present(dt);
  }
  #advance(dt, world) {
    const m = this.motion; m.t += dt; const k = Math.min(1, m.t / m.dur);
    this.x = lerp(m.x0, m.x1, k); this.z = lerp(m.z0, m.z1, k); this.view.shift = Math.sin(k * Math.PI) * m.height;
    if (k >= 1) { this.motion = null; this.view.shift = 0; world.terrain.resolve(this, this.radius); m.onEnd?.(); }
  }
  present(dt) {
    const v = Math.hypot(this.vx, this.vz), fwd = v > 0.1 ? (this.vx * Math.sin(this.yaw) + this.vz * Math.cos(this.yaw)) / v : 1;
    this.shownYaw = (this.shownYaw ?? this.yaw) + wrapAngle(this.yaw - (this.shownYaw ?? this.yaw)) * (1 - Math.exp(-18 * dt));
    this.view.update(dt, this.x, this.z, this.shownYaw, v, fwd);
  }
  distance(o) { return dist(this, o); }
}

import * as THREE from 'three';
import { Shape as S } from '../render/geometry.js';
import { dist, yawTo, wrapAngle, clamp } from '../core/math.js';

const merge = (g) => { g.computeBoundingSphere(); return g; };
const arrow = () => { const g = new THREE.ConeGeometry(0.1, 1.3, 4); g.rotateX(Math.PI / 2); return g; };
const GEOMETRY = {
  orb: merge(S.ball(0.24, 12)), arrow: merge(arrow()), shard: merge((() => { const g = S.gem(0.2); g.scale(0.8, 0.8, 2.8); return g; })()),
  crescent: merge((() => { const g = new THREE.TorusGeometry(1.15, 0.13, 6, 26, 2.3); g.rotateZ(Math.PI / 2 - 1.15); g.rotateX(Math.PI / 2); g.scale(1, 0.35, 1); return g; })()),
  skull: merge((() => { const g = S.ball(0.3, 10); g.scale(0.9, 1, 1.1); return g; })()),
  phoenix: merge((() => { const s = new THREE.Shape(); s.moveTo(0, 1.6); s.quadraticCurveTo(0.35, 0.8, 0.5, 0.5); s.quadraticCurveTo(1.6, 0.9, 3.1, -0.4); s.quadraticCurveTo(1.9, -0.1, 1.2, -0.5); s.quadraticCurveTo(0.6, -0.5, 0.35, -0.7); s.lineTo(0, -2.4); s.lineTo(-0.35, -0.7); s.quadraticCurveTo(-0.6, -0.5, -1.2, -0.5); s.quadraticCurveTo(-1.9, -0.1, -3.1, -0.4); s.quadraticCurveTo(-1.6, 0.9, -0.5, 0.5); s.quadraticCurveTo(-0.35, 0.8, 0, 1.6); const g = new THREE.ShapeGeometry(s, 8); g.rotateX(Math.PI / 2); g.scale(1, 1, 1); return g; })()),
};
const materials = new Map();
function glowMaterial(color) {
  if (!materials.has(color)) materials.set(color, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).lerp(new THREE.Color(1, 1, 1), 0.25).multiplyScalar(2.3), side: THREE.DoubleSide }));
  return materials.get(color);
}

class Projectile {
  constructor(source, o) {
    Object.assign(this, { radius: 0.45, speed: 18, range: 16, pierce: 0, chain: 0, homing: 0, visual: 'orb', scale: 1, height: 1.1, trail: 1, travelled: 0, seen: new Set(), dead: false, tick: 0 }, o);
    this.source = source; this.mesh = new THREE.Mesh(GEOMETRY[this.visual], glowMaterial(this.color)); this.mesh.scale.setScalar(this.scale); this.place();
  }
  place() { this.mesh.position.set(this.x, this.height, this.z); this.mesh.rotation.y = this.yaw; }

  update(dt, world) {
    if (this.homing) {
      const t = world.nearest(this.source.team, this, 9, this.seen);
      if (t) this.yaw += clamp(wrapAngle(yawTo(this, t) - this.yaw), -this.homing * dt, this.homing * dt);
    }
    const step = this.speed * dt; this.x += Math.sin(this.yaw) * step; this.z += Math.cos(this.yaw) * step; this.travelled += step; this.place();
    if (this.trail) world.particles.burst(this.x, this.height, this.z, { n: this.trail, color: this.color, speed: 0.7, spread: 0.12 * this.scale, life: 0.35, size: 0.42 * this.scale, power: 2.2 });
    this.onFly?.(this, dt, world);
    for (const t of world.foes(this.source.team)) {
      if (this.seen.has(t) || dist(this, t) > this.radius + t.radius) continue;
      this.seen.add(t); this.onHit(t, this);
      if (this.chain > 0) {
        const n = world.nearest(this.source.team, this, 10, this.seen);
        if (n) { this.chain--; this.yaw = yawTo(this, n); this.travelled = 0; break; }
      }
      if (this.pierce-- <= 0) { this.end(world); return; }
    }
    const solid = this.travelled > 1 && !this.ghostly && world.terrain.blocked(this.x, this.z, 0);
    if (this.travelled > this.range || solid) this.end(world);
  }
  end(world) { if (this.dead) return; this.dead = true; world.particles.burst(this.x, this.height, this.z, { n: 8, color: this.color, speed: 5, life: 0.35, size: 0.35 }); this.onEnd?.(this); }
}

export class ProjectileSystem {
  constructor(world) { this.world = world; this.list = []; }
  fire(source, o) { const p = new Projectile(source, { x: source.x + Math.sin(o.yaw) * 0.7, z: source.z + Math.cos(o.yaw) * 0.7, ...o }); this.list.push(p); this.world.stage.scene.add(p.mesh); return p; }
  update(dt) { for (const p of [...this.list]) if (!p.dead) p.update(dt, this.world); this.list = this.list.filter((p) => { if (p.dead) this.world.stage.scene.remove(p.mesh); return !p.dead; }); }
  clear() { for (const p of this.list) this.world.stage.scene.remove(p.mesh); this.list = []; }
}

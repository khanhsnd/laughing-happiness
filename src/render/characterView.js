import * as THREE from 'three';
import { createSurface } from './surface.js';
import { Animators } from './animator.js';
import { damp } from '../core/math.js';

/** What a combatant looks like. Game code talks to this and never to three.js. */
export class CharacterView {
  constructor(blueprint, { scale = 1, animator = 'humanoid', rim = 0x5fb8c8, rimPower = 0.5, tone = null } = {}) {
    this.material = createSurface({ rim, rimPower }); this.u = this.material.userData.u; if (tone) this.u.uTone.value.set(tone);
    const { mesh, bones } = blueprint.instantiate(this.material);
    this.group = new THREE.Group(); this.group.add(mesh); this.group.scale.setScalar(scale); this.mesh = mesh; this.bones = bones; this.scale = scale;
    this.animator = new Animators[animator](bones); this.dying = 0; this.height = 2 * scale; this.shift = 0; this.spawnT = 0;
  }
  play(kind, dur) { if (!this.dying) this.animator.play(kind, dur); }
  /** Big targets are hit constantly, so they pass a low strength and keep their detail. */
  flash(strength = 0.6) { this.u.uFlash.value = Math.max(this.u.uFlash.value, strength); }
  tone(color) { this.u.uTone.value.set(color ?? 0); }
  /** Turns the model into a translucent echo. */
  ghost(color, alpha = 0.85) { this.u.uGhost.value = alpha; this.u.uRim.value.set(color); this.material.transparent = true; this.material.depthWrite = false; this.mesh.castShadow = false; }
  emerge() { this.spawnT = 1; this.u.uDissolve.value = 0.95; }
  die() { this.animator.play('die', 1.9); this.dying = 0.0001; }
  revive() { this.dying = 0; this.u.uDissolve.value = 0; this.animator.action = null; }
  update(dt, x, z, yaw, speed, dirZ = 1) {
    this.group.position.set(x, this.shift, z); this.group.rotation.y = yaw;
    this.u.uFlash.value = damp(this.u.uFlash.value, 0, 14, dt);
    if (this.spawnT > 0) { this.spawnT = Math.max(0, this.spawnT - dt * 1.3); this.u.uDissolve.value = this.spawnT * 0.95; }
    if (this.dying) { this.dying += dt; this.u.uDissolve.value = Math.max(0, (this.dying - 0.75) / 0.95); }
    this.animator.update(dt, speed / this.scale, dirZ);
  }
  get gone() { return this.dying > 1.75; }
  dispose() { this.material.dispose(); this.mesh.skeleton.dispose(); }
}

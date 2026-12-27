import { CharacterView } from '../render/characterView.js';
import { heroBlueprint } from '../render/heroModels.js';
import { lerp, wrapAngle } from '../core/math.js';

const WINDOW = 6, STEP = 0.05;
export const ECHO_COST = 50;

/** Replays a slice of its owner's past. It cannot be hurt and nothing can target it. */
class EchoActor {
  constructor(owner, frames, casts, delay) {
    Object.assign(this, { owner, frames, casts: [...casts], t: -delay, team: owner.team, stats: owner.stats, fxColor: 0x5ff5e0, alive: true, x: frames[0].x, z: frames[0].z, yaw: frames[0].yaw, radius: 0.45, isEcho: true });
    this.damageScale = 0.75 * (1 + owner.stats.get('echoPower') / 100) * owner.damageScale;
    this.view = new CharacterView(heroBlueprint(owner.def, owner.skin), { rim: 0x5ff5e0 }); this.view.ghost(0x5ff5e0);
  }
  /** Skills may try to move their caster; an echo already knows where it will be. */
  travel({ dur, onEnd }) { this.pending = { t: dur, onEnd }; }
  heal(v) { this.owner.heal(v); }
  update(dt, world) {
    this.t += dt; if (this.pending && (this.pending.t -= dt) <= 0) { const f = this.pending.onEnd; this.pending = null; f?.(); }
    if (this.t < 0) { this.view.update(dt, this.x, this.z, this.yaw, 0); return; }
    const i = Math.min(this.frames.length - 1, this.t / STEP), a = this.frames[Math.floor(i)], b = this.frames[Math.min(this.frames.length - 1, Math.floor(i) + 1)], k = i % 1, px = this.x, pz = this.z;
    this.x = lerp(a.x, b.x, k); this.z = lerp(a.z, b.z, k); this.yaw = a.yaw + wrapAngle(b.yaw - a.yaw) * k;
    while (this.casts.length && this.casts[0].t <= this.t) this.#replay(this.casts.shift(), world);
    this.view.update(dt, this.x, this.z, this.yaw, Math.min(9, Math.hypot(this.x - px, this.z - pz) / Math.max(dt, 1e-4)));
    if (Math.random() < 0.5) world.particles.burst(this.x, 0.9, this.z, { n: 1, color: 0x5ff5e0, spread: 0.4, speed: 0.6, up: 1, life: 0.7, size: 0.28 });
    if (this.t > this.frames.length * STEP) { this.alive = false; world.vfx.dome(this.x, this.z, 1.6, 0x5ff5e0, 0.4); }
  }
  #replay(c, world) {
    const skill = this.owner.skills[c.index], target = world.nearest(this.team, this, 13);
    if (skill.def.anim) this.view.play(skill.def.anim, 0.4); skill.execute(world, this, target ? { x: target.x, z: target.z } : c.aim, true);
  }
  dispose() { this.view.dispose(); }
}

/** Remembers the last few seconds of a hero, for echoes and for rewinding out of death. */
export class EchoRecorder {
  constructor(hero) { this.hero = hero; this.frames = []; this.casts = []; this.clock = 0; this.acc = 0; }
  track(dt) {
    this.clock += dt; this.acc += dt;
    while (this.acc >= STEP) { this.acc -= STEP; const h = this.hero; this.frames.push({ x: h.x, z: h.z, yaw: h.yaw, life: h.life }); if (this.frames.length > WINDOW / STEP) this.frames.shift(); }
    while (this.casts.length && this.casts[0].t < this.clock - WINDOW) this.casts.shift();
  }
  note(index, aim) { if (index < 4) this.casts.push({ t: this.clock, index, aim }); } // ultimates are never copied
  clear() { this.frames = []; this.casts = []; }

  release(world) {
    const h = this.hero; if (h.echo < ECHO_COST || this.frames.length < 20) return false;
    h.echo -= ECHO_COST; const start = this.clock - this.frames.length * STEP, casts = this.casts.map((c) => ({ ...c, t: c.t - start })), n = 1 + Math.floor(h.stats.get('echoCount'));
    for (let i = 0; i < n; i++) world.addActor(new EchoActor(h, [...this.frames], casts, i * 0.7));
    world.vfx.ring(h.x, h.z, 5, 0x5ff5e0, 0.7); world.vfx.dome(h.x, h.z, 2.6, 0x5ff5e0, 0.6); world.stage.grade.uniforms.uRewind.value = 0.45; world.audio.play('echo'); world.bus.emit('echo', { hero: h }); return true;
  }
  rewind(world) {
    const h = this.hero, past = this.frames[Math.max(0, this.frames.length - 70)] ?? h, a = { x: h.x, z: h.z };
    h.life = h.maxLife * 0.65; h.status.burn = null; h.motion = null; h.invulnerable = 2.2; h.x = past.x; h.z = past.z;
    world.vfx.bolt(a.x, 1, a.z, past.x, 1, past.z, 0x5ff5e0, 0.7, 0.8); world.vfx.explosion(h.x, h.z, 6, 0x5ff5e0, { sound: 'echo' });
    for (const f of world.within(h.team, h, 8)) f.afflict('stun', f.rank === 'boss' ? 0.5 : 2);
    world.slowmo(0.25, 0.9); world.stage.grade.uniforms.uRewind.value = 1.3; world.bus.emit('rewind', { hero: h }); this.clear();
  }
}

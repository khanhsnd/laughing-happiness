import { FX } from '../render/vfx.js';
import { rand, yawTo, polar, dist, clamp, TAU } from '../core/math.js';

/**
 * A skill turns "caster + aim point" into effects on the world. It never asks who the caster is,
 * so players, bots and time echoes all use the same objects.
 */
export class Skill {
  constructor(def) { this.def = def; this.runes = [null, null]; this.cd = 0; }

  spec(caster) {
    const st = caster.stats, d = this.def, s = { element: d.element, status: undefined, count: 1, pierce: 0, chain: 0, repeat: 0, range: 14, radius: 2, speed: 20, ...d.spec };
    if (d.tags.includes('projectile')) s.count += Math.floor(st.get('count'));
    s.radius *= 1 + st.get('area') / 100; s.cooldown = d.cooldown / (1 + st.get('cooldown') / 100); s.cost = d.cost; s.color = caster.fxColor;
    for (const r of this.runes) r?.apply(s);
    return s;
  }
  ready(caster) { return this.cd <= 0 && caster.mana >= this.def.cost; }
  hit(s, extra = {}) { return { mult: s.mult, element: s.element, status: s.status, leech: s.leech, explode: s.explode, critBonus: s.critBonus, knock: s.knock, stun: s.stun, color: s.color, ...extra }; }

  execute(world, caster, aim) {
    const s = this.spec(caster); this.perform(world, caster, aim, s);
    for (let i = 1; i <= s.repeat; i++) world.scheduler.after(0.24 * i, () => { if (caster.alive) this.perform(world, caster, { x: aim.x + rand(-1.4, 1.4), z: aim.z + rand(-1.4, 1.4) }, s, true); });
  }
  /** aim limited to a maximum reach */
  reach(caster, aim, max) { const d = dist(caster, aim); return d <= max ? { x: aim.x, z: aim.z } : polar(caster, yawTo(caster, aim), max); }
  perform() { throw new Error(`${this.def.id}: perform() is not implemented`); }
}

class Cleave extends Skill {
  perform(world, c, aim, s) {
    const yaw = yawTo(c, aim), r = s.radius; this.flip = !this.flip;
    world.vfx.slash(c.x, c.z, r * 1.15, yaw, 1.25, s.color, this.flip); world.combat.cone(c, c.x, c.z, r, yaw, 1.2, this.hit(s));
    const tip = polar(c, yaw, r * 0.7); world.particles.burst(tip.x, 1, tip.z, { n: 7, color: s.color, dir: yaw, cone: 1, speed: 7, life: 0.3, size: 0.25, shape: 1 }); world.audio.play('swing', world.loudness(c));
  }
}
class Volley extends Skill {
  perform(world, c, aim, s) {
    const base = yawTo(c, aim), n = s.count, spread = Math.min(s.spread ?? 0.16, 2.4 / n);
    for (let i = 0; i < n; i++) world.projectiles.fire(c, {
      yaw: base + (i - (n - 1) / 2) * spread, speed: s.speed, range: s.range, pierce: s.pierce, chain: s.chain, homing: s.homing ?? 0, color: s.color, visual: s.visual, scale: s.scale ?? 1, radius: s.size ?? 0.5, trail: s.trail ?? 1, ghostly: s.ghostly,
      onHit: (t) => { world.combat.strike(c, t, this.hit(s)); if (s.splash) { world.vfx.ring(t.x, t.z, s.splash, s.color, 0.3); world.combat.area(c, t.x, t.z, s.splash, this.hit(s, { mult: s.mult * 0.5 }), new Set([t])); } },
      onFly: s.fireTrail ? (p, dt, w) => { p.tick -= dt; w.particles.burst(p.x, 1, p.z, { n: 5, color: s.color, spread: 1.7, speed: 2, up: 2, life: 0.9, size: 0.7 }); if (p.tick <= 0) { p.tick = 0.13; w.hazard({ source: c, x: p.x, z: p.z, r: 1.6, dur: 3, every: 0.5, hit: this.hit(s, { mult: s.mult * 0.12 }), color: s.color, mode: FX.SCORCH }); } } : null,
    });
    const m = polar(c, base, 0.9); world.particles.burst(m.x, 1.1, m.z, { n: 6, color: s.color, dir: base, cone: 0.6, speed: 6, life: 0.25, size: 0.3 });
    world.audio.play(s.sound ?? 'shoot', world.loudness(c));
  }
}
class LeapSlam extends Skill {
  perform(world, c, aim, s, echo) {
    const p = this.reach(c, aim, s.range);
    const land = () => { world.vfx.explosion(p.x, p.z, s.radius, s.color, { volume: world.loudness(c) }); world.vfx.pillar(p.x, p.z, s.radius * 0.45, 5, s.color, 0.5); world.combat.area(c, p.x, p.z, s.radius, this.hit(s)); };
    if (echo) { land(); return; }
    c.view.play('leap', 0.5); c.travel({ ...p, dur: 0.48, height: 3.2, onEnd: land }); c.invulnerable = 0.5;
  }
}
class Whirl extends Skill {
  perform(world, c, aim, s) {
    const n = 8; c.view.play('spin', 1.25);
    world.scheduler.repeat(0.15, n, (i) => { if (!c.alive) return; world.vfx.slash(c.x, c.z, s.radius * 1.2, i * 1.9, 3.1, s.color, i % 2); world.combat.area(c, c.x, c.z, s.radius, this.hit(s)); world.pull(c, s.radius * 2, 2.5); world.particles.burst(c.x, 0.7, c.z, { n: 10, color: s.color, ring: true, speed: 9, life: 0.4, size: 0.3, swirl: 2 }); world.audio.play('swing', world.loudness(c)); });
  }
}
class Rain extends Skill {
  perform(world, c, aim, s) {
    const p = this.reach(c, aim, s.range), n = s.drops + (s.count - 1) * 2, sig = world.vfx.ground(FX.SIGIL, p.x, p.z, s.spreadR, { color: s.color, dur: 0.5 + n * s.gap, alpha: 0.8 }); void sig;
    world.scheduler.repeat(s.gap, n, () => {
      const t = world.nearest(c.team, p, s.spreadR, null, true), q = t && rand() < 0.55 ? { x: t.x, z: t.z } : polar(p, rand(TAU), Math.sqrt(rand()) * s.spreadR);
      this.fall(world, q, s); world.scheduler.after(0.2, () => { world.combat.area(c, q.x, q.z, s.radius, this.hit(s)); this.impact(world, c, q, s); });
    }, 0.3);
  }
  fall(world, q, s) {
    if (s.style === 'storm') return;
    world.vfx.spawn(FX.BEAM, world.vfx.geo.tube, q.x, 9, q.z, s.style === 'sword' ? 0.24 : 0.08, 5, s.style === 'sword' ? 0.24 : 0.08, { color: s.color, dur: 0.24, p: 2.5, update: (f, k) => { f.mesh.position.y = 9 * (1 - k); f.u.uT.value = 0.1; } });
  }
  impact(world, c, q, s) {
    const v = world.loudness(q);
    if (s.style === 'storm') { world.vfx.bolt(q.x + rand(-2, 2), 15, q.z + rand(-2, 2), q.x, 0.1, q.z, s.color, 0.42, 0.3); world.vfx.ring(q.x, q.z, s.radius * 1.2, s.color, 0.4); world.vfx.ground(FX.SCORCH, q.x, q.z, s.radius, { color: s.color, dur: 0.9 }); world.stage.lights.flash(q.x, 3, q.z, s.color, 34, 0.2, 14); world.stage.shake(0.07); world.audio.play('zap', v); }
    else if (s.style === 'sword') { world.vfx.explosion(q.x, q.z, s.radius, s.color, { power: 0.6, volume: v }); world.vfx.pillar(q.x, q.z, 0.5, 7, s.color, 0.6, 2.2); }
    else { world.vfx.ring(q.x, q.z, s.radius, s.color, 0.3); world.particles.burst(q.x, 0.2, q.z, { n: 6, color: s.color, speed: 4, up: 2, life: 0.4, size: 0.28 }); world.audio.play('shoot', v * 0.6); }
  }
}
class ChainBolt extends Skill {
  perform(world, c, aim, s) {
    const seen = new Set(); let from = polar(c, yawTo(c, aim), 0.8), y = 1.5, t = world.nearest(c.team, this.reach(c, aim, s.range), 5) ?? world.nearest(c.team, c, s.range);
    world.audio.play('zap', world.loudness(c));
    if (!t) { const p = this.reach(c, aim, 7); world.vfx.bolt(from.x, y, from.z, p.x, 0.2, p.z, s.color); return; }
    const hop = (left, mult) => {
      if (!t) return; seen.add(t);
      for (let i = 0; i < 2; i++) world.vfx.bolt(from.x, y, from.z, t.x, t.view.height * 0.5, t.z, s.color, 0.26, 0.28);
      world.stage.lights.flash(t.x, 2, t.z, s.color, 45, 0.2, 10); world.combat.strike(c, t, this.hit(s, { mult }));
      from = { x: t.x, z: t.z }; y = t.view.height * 0.5; t = world.nearest(c.team, from, 8, seen);
      if (left > 0 && t) world.scheduler.after(0.06, () => hop(left - 1, mult * 0.92));
    };
    hop(s.chain, s.mult);
  }
}
class Blink extends Skill {
  perform(world, c, aim, s, echo) {
    const boom = (x, z) => { world.vfx.explosion(x, z, s.radius, s.color, { power: 0.7, sound: 'zap', volume: world.loudness(c) }); world.combat.area(c, x, z, s.radius, this.hit(s)); };
    const a = { x: c.x, z: c.z }, p = this.reach(c, aim, s.range); boom(a.x, a.z); if (echo) return;
    world.vfx.bolt(a.x, 1, a.z, p.x, 1, p.z, s.color, 0.5, 0.35); c.invulnerable = 0.3; c.travel({ ...p, dur: 0.07, onEnd: () => boom(c.x, c.z) });
  }
}
class TempestOrb extends Skill {
  perform(world, c, aim, s) {
    const base = yawTo(c, aim);
    for (let i = 0; i < s.count; i++) world.projectiles.fire(c, {
      yaw: base + (i - (s.count - 1) / 2) * 0.5, speed: s.speed, range: s.range, pierce: 99, color: s.color, visual: 'orb', scale: 3, radius: 0.9, trail: 3, ghostly: true, onHit: () => {},
      onFly: (p, dt, w) => {
        p.tick -= dt; if (p.tick > 0) return; p.tick = 0.17; w.particles.burst(p.x, 1.1, p.z, { n: 8, color: s.color, ring: true, speed: 5, life: 0.4, size: 0.3, swirl: 2, shape: 1 });
        const targets = w.within(c.team, p, s.radius).sort((a, b) => dist(a, p) - dist(b, p)).slice(0, 2 + s.chain);
        for (const t of targets) { w.vfx.bolt(p.x, 1.2, p.z, t.x, 1, t.z, s.color, 0.2, 0.18); w.combat.strike(c, t, this.hit(s)); } if (targets.length) w.audio.play('zap', w.loudness(p) * 0.5);
      },
      onEnd: (p) => { world.vfx.explosion(p.x, p.z, s.radius * 0.8, s.color, { power: 0.8, sound: 'zap' }); world.combat.area(c, p.x, p.z, s.radius * 0.8, this.hit(s, { mult: s.mult * 3 })); },
    });
    world.audio.play('cast', world.loudness(c));
  }
}
class Vault extends Skill {
  perform(world, c, aim, s, echo) {
    const at = { x: c.x, z: c.z }; world.vfx.ground(FX.FROST, at.x, at.z, s.radius, { color: s.color, dur: 2.4 });
    if (!echo) { c.view.play('roll', 0.36); c.invulnerable = 0.45; c.travel({ ...polar(c, yawTo(c, aim) + Math.PI, s.range), dur: 0.36, height: 1.2 }); }
    world.scheduler.after(0.42, () => { world.vfx.explosion(at.x, at.z, s.radius, s.color, { power: 0.8, sound: 'ice' }); for (let i = 0; i < 14; i++) world.vfx.pillar(...Object.values(polar(at, (i / 14) * TAU, s.radius * 0.75)), 0.18, 2.4, s.color, 0.5, 2); world.combat.area(c, at.x, at.z, s.radius, this.hit(s)); });
  }
}
class Sanctuary extends Skill {
  perform(world, c, aim, s) {
    const p = this.reach(c, aim, s.range); world.vfx.ground(FX.SIGIL, p.x, p.z, s.radius, { color: s.color, dur: 5 }); world.vfx.pillar(p.x, p.z, s.radius, 3.4, s.color, 5, 0.5); world.audio.play('cast', world.loudness(c));
    world.scheduler.repeat(0.5, 10, () => { for (const a of world.friends(c.team)) if (dist(a, p) < s.radius + 0.5) a.heal(a.maxLife * 0.045); world.combat.area(c, p.x, p.z, s.radius, this.hit(s)); world.particles.burst(p.x, 0.2, p.z, { n: 9, color: s.color, spread: s.radius * 0.7, speed: 0.5, up: 3, life: 1.1, size: 0.3 }); });
  }
}
class RaiseDead extends Skill {
  perform(world, c, aim, s, echo) { if (echo) return; const p = this.reach(c, aim, 6); for (let i = 0; i < s.count; i++) world.summonAlly(c, polar(p, (i / s.count) * TAU, 1.6), s); world.vfx.ground(FX.SIGIL, p.x, p.z, 3.4, { color: s.color, dur: 1.2 }); world.audio.play('cast', world.loudness(c)); }
}
class Singularity extends Skill {
  perform(world, c, aim, s) {
    const p = this.reach(c, aim, s.range), dur = 3; world.vfx.ground(FX.VORTEX, p.x, p.z, s.radius * 1.15, { color: s.color, dur }); world.vfx.spawn(FX.DOME, world.vfx.geo.ball, p.x, 1.3, p.z, 1.1, 1.1, 1.1, { color: s.color, dur, update: (f, k) => { f.u.uT.value = 0.25; f.mesh.scale.setScalar(1 + k * 0.8 + Math.sin(k * 60) * 0.06); } });
    world.audio.play('echo', world.loudness(p));
    world.scheduler.repeat(0.1, dur * 10, (i) => { world.pull(p, s.radius * 1.7, 9, c.team); world.particles.burst(p.x + rand(-1, 1) * s.radius, rand(0.3, 2.5), p.z + rand(-1, 1) * s.radius, { n: 3, color: s.color, speed: 1.5, life: 0.6, size: 0.35, swirl: 5 }); if (i % 4 === 0) world.combat.area(c, p.x, p.z, s.radius, this.hit(s)); });
    world.scheduler.after(dur, () => { world.vfx.explosion(p.x, p.z, s.radius * 1.2, s.color, { power: 1.6 }); world.combat.area(c, p.x, p.z, s.radius * 1.2, this.hit(s, { mult: s.mult * 6, knock: 10 })); });
  }
}

const KINDS = { Cleave, Volley, LeapSlam, Whirl, Rain, ChainBolt, Blink, TempestOrb, Vault, Sanctuary, RaiseDead, Singularity };
export const createSkill = (def) => new KINDS[def.kind](def);
export const castTime = (skill, caster) => skill.def.cast / (1 + clamp(caster.stats.get('haste'), 0, 300) / 100);

import { rand, chance, dist, yawTo, wrapAngle } from '../core/math.js';

export const ELEMENT_COLORS = { physical: 0xff4a42, fire: 0xff8126, cold: 0x6fdcff, lightning: 0x9fb4ff, void: 0x63ffb0 };
const STATUS = { fire: 'burn', cold: 'chill', lightning: 'shock' };

/** The single place where damage is worked out and applied. */
export class Combat {
  constructor(world) { this.world = world; }

  /** hit: { mult, element, leech, knock, stun, explode, critBonus, color } */
  strike(source, target, hit) {
    if (!target.alive || target.invulnerable > 0) return 0;
    const st = source.stats, el = hit.element ?? 'physical';
    const crit = chance((st.get('crit') + (hit.critBonus ?? 0)) / 100);
    let dmg = st.get('damage') * hit.mult * source.damageScale * (1 + st.get(el) / 100) * rand(0.88, 1.12);
    if (crit) dmg *= 1.5 + st.get('critMulti') / 100;
    if (target.status.shock > 0) dmg *= 1.25;
    const armour = target.stats.get('armour'); dmg *= 1 - Math.min(0.7, armour / (armour + dmg * 6 + 1));
    const kind = hit.status ?? STATUS[el];
    if (kind === 'burn' && chance(0.6)) target.afflict('burn', 3, dmg * 0.22, source); else if (kind && kind !== 'burn' && chance(0.7)) target.afflict(kind, 2.4);
    if (hit.stun) target.afflict('stun', target.rank === 'boss' ? hit.stun * 0.15 : hit.stun);
    if (hit.knock && target.rank !== 'boss') target.push(yawTo(hit.from ?? source, target), hit.knock);
    const leech = (hit.leech ?? 0) + st.get('leech'); if (leech > 0) (source.owner ?? source).heal(dmg * leech / 100);
    this.apply(target, dmg, { source, crit, element: el, color: hit.color, explode: hit.explode });
    return dmg;
  }

  burn(target, b) { this.apply(target, b.dps * 0.5, { source: b.source, element: 'fire', dot: true }); }

  apply(target, dmg, info) {
    const { world } = this; target.life -= dmg; const owner = info.source?.owner ?? info.source;
    world.bus.emit('damage', { target, dmg, owner, ...info });
    if (!info.dot) {
      target.view.flash({ boss: 0.07, elite: 0.3 }[target.rank]); const c = info.color ?? ELEMENT_COLORS[info.element], h = target.view.height * 0.55;
      world.particles.burst(target.x, h, target.z, { n: info.crit ? 12 : 5, color: c, speed: info.crit ? 8 : 5, life: 0.35, size: 0.28, gravity: 9, shape: 1, power: 3 });
      if (target.team === 'monster') world.audio.play(info.crit ? 'crit' : 'hit', world.loudness(target) * 0.8);
      if (info.crit && owner === world.player) world.stage.shake(0.09);
    }
    if (target.life <= 0) { target.life = 0; if (!target.cheatDeath?.(world)) this.kill(target, info); }
  }

  kill(target, info) {
    if (!target.alive) return;
    target.alive = false; target.view.die(); target.status.burn = null;
    const owner = info.source?.owner ?? info.source;
    this.world.bus.emit('death', { target, owner });
    if (info.explode && target.team === 'monster') this.world.scheduler.after(0.1, () => {
      this.world.vfx.explosion(target.x, target.z, 2.6, info.color ?? 0xff8126, { power: 0.5, volume: 0.5 });
      this.area(info.source, target.x, target.z, 2.6, { mult: 0.7, element: info.element });
    });
  }

  area(source, x, z, r, hit, seen = null) {
    let n = 0;
    for (const t of this.world.foes(source.team)) if (!seen?.has(t) && dist(t, { x, z }) < r + t.radius) { seen?.add(t); this.strike(source, t, { from: { x, z }, ...hit }); n++; }
    return n;
  }
  cone(source, x, z, r, yaw, half, hit) {
    let n = 0;
    for (const t of this.world.foes(source.team)) { const d = dist(t, { x, z }); if (d < r + t.radius && (d < 1 || Math.abs(wrapAngle(yawTo({ x, z }, t) - yaw)) < half + 0.15)) { this.strike(source, t, { from: { x, z }, ...hit }); n++; } }
    return n;
  }
  line(source, x, z, yaw, len, width, hit) {
    const s = Math.sin(yaw), c = Math.cos(yaw);
    for (const t of this.world.foes(source.team)) { const dx = t.x - x, dz = t.z - z, a = dx * s + dz * c, b = Math.abs(dx * c - dz * s); if (a > -t.radius && a < len + t.radius && b < width / 2 + t.radius) this.strike(source, t, hit); }
  }
}

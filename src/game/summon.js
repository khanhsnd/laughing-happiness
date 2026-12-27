import { Combatant } from './combatant.js';
import { StatSheet } from './stats.js';
import { CharacterView } from '../render/characterView.js';
import { MonsterModels } from '../render/monsterModels.js';
import { dist, yawTo, rand } from '../core/math.js';

const cache = new Map();
/** A short-lived fighter raised by a hero. Its damage counts as its owner's. */
export class Minion extends Combatant {
  constructor(owner, x, z, spec) {
    const c = spec.color; if (!cache.has(c)) cache.set(c, MonsterModels.skeleton({ flesh: 0xb9c7b4, hide: 0x18231d, metal: 0x6b746e, glow: c }));
    super({ team: 'hero', x, z, radius: 0.4, level: owner.level, stats: new StatSheet({ life: owner.maxLife * 0.5, damage: owner.stats.get('damage') * spec.mult, move: 6, crit: owner.stats.get('crit'), armour: owner.stats.get('armour') }), view: new CharacterView(cache.get(c), { rim: c, rimPower: 1.2 }) });
    Object.assign(this, { owner, left: spec.life, cool: rand(0.5), fxColor: c, isMinion: true, damageScale: owner.damageScale }); this.view.emerge();
  }
  think(dt, world) {
    this.left -= dt; this.cool -= dt; if (this.left <= 0) { world.combat.kill(this, {}); return; }
    const t = world.nearest('hero', this, 14), to = t ?? (dist(this, this.owner) > 3 ? this.owner : null); if (!to) return; this.yaw = yawTo(this, to); if (this.busy > 0) return;
    if (t && dist(this, t) < 1.5 + t.radius) { if (this.cool <= 0) { this.cool = 0.9; this.busy = 0.5; this.view.play('swing', 0.55); world.scheduler.after(0.25, () => this.alive && world.combat.strike(this, t, { mult: 1, element: 'void', color: this.fxColor })); } } else { this.vx = Math.sin(this.yaw) * this.speed; this.vz = Math.cos(this.yaw) * this.speed; }
  }
}

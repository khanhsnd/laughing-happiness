import { Combatant } from './combatant.js';
import { StatSheet, mod } from './stats.js';
import { createSkill, castTime } from './skills.js';
import { PassiveTree } from './passiveTree.js';
import { growth, SLOTS } from './items.js';
import { EchoRecorder } from './echo.js';
import { CharacterView } from '../render/characterView.js';
import { heroBlueprint } from '../render/heroModels.js';
import { yawTo, polar } from '../core/math.js';

export const xpNeeded = (level) => Math.round(190 * 1.25 ** (level - 1));

export class Hero extends Combatant {
  constructor({ def, skin, controller, name, isBot = false, level = 1 }) {
    const stats = new StatSheet({ manaRegen: 4, lifeRegen: 1, ...def.base });
    super({ team: 'hero', stats, view: new CharacterView(heroBlueprint(def, skin), { rim: skin.glow, rimPower: 0.32 }), radius: 0.45, level });
    Object.assign(this, { def, skin, controller, name, isBot, xp: 0, points: 0, echo: 0, downed: 0, pots: 4, potCd: 0, dodgeCd: 0, slow: 0.55, fxColor: skin.glow, equipment: {}, tree: new PassiveTree(), dealt: 0, kills: 0 });
    this.skills = def.skills.map(createSkill); this.recorder = new EchoRecorder(this); this.refresh(); this.life = this.maxLife; this.mana = this.maxMana;
  }

  /** Rebuilds every derived number after a level, item or passive change. */
  refresh() {
    const part = this.life / this.maxLife || 1, b = this.def.base, g = growth(this.level);
    this.stats.setBase({ life: b.life * growth(this.level, 1.12), damage: b.damage * g, armour: b.armour * growth(this.level, 1.12), mana: b.mana + this.level * 3, lifeRegen: (b.lifeRegen ?? 1) * g });
    for (const slot of Object.keys(SLOTS)) this.stats.setSource(slot, this.equipment[slot]?.mods);
    this.stats.setSource('tree', this.tree.mods()); this.life = Math.min(this.maxLife, part * this.maxLife);
  }
  setLevel(l) { this.level = l; this.refresh(); this.life = this.maxLife; }
  scaleBot(k) { this.stats.setSource('bot', [mod('damage', (k - 1) * 100, 'more')]); }

  think(dt, world) {
    const i = this.controller.decide(this, world, dt); if (!i) return;
    const l = Math.hypot(i.mx, i.mz);
    if (l > 0.05) { const k = this.speed / Math.max(1, l); this.vx = i.mx * k; this.vz = i.mz * k; }
    if (i.aim && (i.cast >= 0 || !i.lazyAim)) this.yaw = yawTo(this, i.aim); else if (l > 0.05 && this.busy <= 0) this.yaw = Math.atan2(this.vx, this.vz);
    if (i.potion) this.drink(world);
    if (i.echo) this.recorder.release(world);
    if (i.dodge && this.dodgeCd <= 0) { this.dodge(world, l > 0.05 ? Math.atan2(i.mx, i.mz) : this.yaw); return; }
    if (i.cast >= 0) this.cast(i.cast, i.aim, world);
  }
  cast(index, aim, world) {
    const skill = this.skills[index]; if (this.busy > 0 || !skill.ready(this) || !aim) return false;
    const time = castTime(skill, this), s = skill.spec(this), target = { x: aim.x, z: aim.z };
    this.mana -= s.cost; skill.cd = skill.cdMax = s.cooldown; this.busy = time; this.yaw = yawTo(this, aim);
    if (skill.def.anim) this.view.play(skill.def.anim, time * 1.15);
    this.recorder.note(index, target);
    world.scheduler.after(time * 0.45, () => { if (this.alive) skill.execute(world, this, target); });
    return true;
  }
  dodge(world, yaw) {
    this.dodgeCd = 1.1; this.yaw = yaw; this.busy = 0; this.invulnerable = 0.42; this.view.play('roll', 0.4);
    this.travel({ ...polar(this, yaw, 5.2), dur: 0.38 }); world.audio.play('dodge', world.loudness(this)); world.particles.burst(this.x, 0.2, this.z, { n: 5, color: 0x3a3634, speed: 2, size: 0.8, end: 1.6, life: 0.7, smoke: true });
  }
  drink(world) {
    if (this.pots <= 0 || this.potCd > 0) return; this.pots--; this.potCd = 1;
    world.scheduler.repeat(0.15, 8, () => { this.heal(this.maxLife * 0.065); this.mana = Math.min(this.maxMana, this.mana + this.maxMana * 0.06); });
    world.particles.burst(this.x, 1, this.z, { n: 26, color: 0xff4a55, spread: 0.4, speed: 1.5, up: 3, life: 0.9, size: 0.3 }); world.audio.play('pickup', world.loudness(this));
  }
  gainEcho(v) { this.echo = Math.min(100, this.echo + v * (1 + this.stats.get('echoGain') / 100)); }

  /** With a full gauge, a killing blow rewinds the hero instead. */
  cheatDeath(world) { if (this.isBot || this.echo < 100) return false; this.echo = 0; this.recorder.rewind(world); return true; }

  update(dt, world) {
    for (const s of this.skills) s.cd = Math.max(0, s.cd - dt);
    this.dodgeCd = Math.max(0, this.dodgeCd - dt); this.potCd = Math.max(0, this.potCd - dt);
    if (this.alive) { this.life = Math.min(this.maxLife, this.life + this.stats.get('lifeRegen') * dt); this.mana = Math.min(this.maxMana, this.mana + this.stats.get('manaRegen') * dt * 1.6); if (!this.isBot) this.recorder.track(dt); }
    else { this.downed -= dt; if (this.downed <= 0) world.revive(this); }
    super.update(dt, world);
  }
}

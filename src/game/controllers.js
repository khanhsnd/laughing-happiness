import { rand, pick, chance, dist, yawTo, polar } from '../core/math.js';

/**
 * A controller answers one question: what does this hero want to do now?
 * Intent: { mx, mz, aim, cast, dodge, echo, potion, lazyAim }
 */
const SKILL_KEYS = [['Digit1'], ['KeyQ'], ['KeyE'], ['KeyR'], ['KeyX']];

export class PlayerController {
  constructor(input, stage) { this.input = input; this.stage = stage; this.auto = false; this.autopilot = null; }
  decide(hero, world, dt) {
    const k = this.input.keys, inp = this.input;
    let mx = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0) + inp.stick.x, mz = (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) + inp.stick.y;
    if (this.auto && this.autopilot && Math.hypot(mx, mz) < 0.1 && !inp.buttons.size) return this.autopilot.decide(hero, world, dt);
    const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
    let aim;
    if (inp.touch) { const t = world.nearest('hero', hero, 14); aim = t ? { x: t.x, z: t.z } : polar(hero, l > 0.1 ? Math.atan2(mx, mz) : hero.yaw, 6); } else aim = this.stage.pointAt(inp.mouse.x, inp.mouse.y);
    let cast = -1;
    if (inp.buttons.has(0) || k.has('Digit1')) cast = 0;
    if (inp.buttons.has(2) || k.has('KeyQ')) cast = 1;
    for (let i = 2; i < 5; i++) if (SKILL_KEYS[i].some((c) => k.has(c))) cast = i;
    if (cast > 0 && !hero.skills[cast].ready(hero)) { if (inp.hit(SKILL_KEYS[cast][0])) world.bus.emit('notready', { mana: hero.mana < hero.skills[cast].def.cost }); cast = inp.buttons.has(0) || inp.buttons.has(2) ? 0 : -1; }
    return { mx, mz, aim, cast, dodge: inp.hit('Space'), echo: inp.hit('KeyF'), potion: inp.hit('KeyC'), lazyAim: false };
  }
}

const LINES = {
  start: ['Đi thôi cả nhà!', 'Theo sát nhau nhé', 'Tới công chuyện rồi'], boss: ['Con này to thế!', 'Né vòng đỏ, né vòng đỏ', 'Để dành chiêu cuối đi'], low: ['Sắp chết, cứu với', 'Cần hồi máu!', 'Đau quá'],
  kill: ['Ngon', 'Sạch bóng', 'Dễ như ăn kẹo'], win: ['Đỉnh thật sự!', 'Đồ rơi kìa, nhặt đi', 'Làm vòng nữa không?'], echo: ['Ơ, có hai bạn à?', 'Vọng Ảnh đẹp thế'], down: ['Nằm đây một lát...', 'Quay lại ngay'],
};

/** Plays a hero: follows the group, fights at its preferred range, dodges marked ground. */
export class BotController {
  constructor({ leader = null, skill = 0.8 } = {}) { this.leader = leader; this.skill = skill; this.wait = rand(0.4); this.strafe = pick([-1, 1]); this.goal = null; this.talk = rand(3, 9); }

  decide(hero, world, dt) {
    this.wait -= dt; this.talk -= dt;
    const out = { mx: 0, mz: 0, aim: null, cast: -1, dodge: false, echo: false, potion: false, lazyAim: true };
    const danger = this.#danger(hero, world);
    if (danger) { const yaw = danger; out.mx = Math.sin(yaw); out.mz = Math.cos(yaw); if (hero.dodgeCd <= 0 && chance(dt * 5 * this.skill)) out.dodge = true; }
    if (hero.life < hero.maxLife * 0.4) { out.potion = chance(dt * 3); if (chance(dt * 0.2)) this.say(hero, world, 'low'); }
    const anchor = this.leader?.alive ? this.leader : null, foe = world.nearest('hero', hero, anchor ? 15 : 17), far = anchor ? dist(hero, anchor) : 0;
    if (foe && far < 19) {
      const d = dist(hero, foe), want = hero.def.prefer + (hero.def.prefer < 3 ? foe.radius : 0), yaw = yawTo(hero, foe); out.aim = { x: foe.x, z: foe.z };
      if (!danger) {
        if (d > want + 1) { out.mx = Math.sin(yaw); out.mz = Math.cos(yaw); } else if (d < want * 0.55 && want > 4) { out.mx = -Math.sin(yaw); out.mz = -Math.cos(yaw); }
        else { if (chance(dt * 0.6)) this.strafe *= -1; out.mx = Math.cos(yaw) * this.strafe * 0.45; out.mz = -Math.sin(yaw) * this.strafe * 0.45; }
      }
      if (this.wait <= 0 && hero.busy <= 0) { out.cast = this.#choose(hero, world, foe, d); if (out.cast > 0) this.wait = rand(0.25, 0.8) / this.skill; }
      if (!hero.isBot && hero.echo >= 100 && chance(dt * 0.5)) out.echo = true;
    } else {
      const to = anchor ? (far > 4.5 ? anchor : null) : world.director?.waypoint(hero);
      if (to && !danger) { const yaw = yawTo(hero, to) + Math.sin(world.time * 0.7 + hero.id) * 0.2, k = anchor && far < 7 ? 0.7 : 1; if (dist(hero, to) > 1.2) { out.mx = Math.sin(yaw) * k; out.mz = Math.cos(yaw) * k; } }
    }
    this.#unstick(hero, out, dt);
    return out;
  }
  #choose(hero, world, foe, d) {
    const boss = foe.rank === 'boss';
    for (let i = 4; i > 0; i--) {
      const s = hero.skills[i], ai = s.def.ai; if (!s.ready(hero)) continue;
      if (ai.heal) { if (world.heroes.some((h) => h.alive && h.life < h.maxLife * 0.7 && dist(h, hero) < 9)) return i; continue; }
      if (d > ai.r + foe.radius + 1 || (ai.escape && d > ai.r)) continue;
      if (boss || world.within('hero', foe, 6).length >= ai.n) return i;
    }
    return d < hero.skills[0].def.ai.r + foe.radius ? 0 : -1;
  }
  #danger(hero, world) {
    for (const t of world.telegraphs) if (t.team !== hero.team && t.left < 0.95 && t.contains(hero.x, hero.z, hero.radius + 0.4)) return t.escape(hero) || 0.001;
    return null;
  }
  /** Slides sideways when a rock is in the way. */
  #unstick(hero, out, dt) {
    const m = Math.hypot(out.mx, out.mz); if (m < 0.3) { this.stuck = 0; return; }
    const moved = Math.hypot(hero.x - (this.px ?? 0), hero.z - (this.pz ?? 0)); this.px = hero.x; this.pz = hero.z;
    this.stuck = moved < hero.speed * dt * 0.35 && hero.busy <= 0 ? (this.stuck ?? 0) + dt : Math.max(0, (this.stuck ?? 0) - dt * 2); if (this.stuck > 0.3) { this.slide = 0.7; this.strafe *= -1; this.stuck = 0; }
    if (this.slide > 0) { this.slide -= dt; const yaw = Math.atan2(out.mx, out.mz) + 1.35 * this.strafe; out.mx = Math.sin(yaw); out.mz = Math.cos(yaw); }
  }
  say(hero, world, topic) { if (!hero.isBot || this.talk > 0) return; this.talk = rand(9, 20); world.bus.emit('chat', { hero, text: pick(LINES[topic]) }); }
}

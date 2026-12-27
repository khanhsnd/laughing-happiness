import { World } from './world.js';
import { ZoneDirector } from './director.js';
import { Hero } from './hero.js';
import { Profile } from './profile.js';
import { PlayerController, BotController } from './controllers.js';
import { HEROES, heroDef, BOT_NAMES } from '../data/heroes.js';
import { ZONES } from '../data/zones.js';
import { rand, pick } from '../core/math.js';

/** Bots hit softer than a player of the same level, so the player stays the star. */
const BOT_DAMAGE = 0.42;

/** Runs a play session: builds the party, moves between zones and saves progress. */
export class Game {
  constructor({ stage, vfx, particles, audio, bus, input, store, builder }) {
    Object.assign(this, { stage, vfx, particles, audio, bus, input, store, builder, running: false }); this.world = new World({ stage, vfx, particles, audio, bus }); this.controller = new PlayerController(input, stage);
    bus.on('loot', ({ item, rune }) => { if (item) this.profile.receive(this.player, item); else this.profile.runes[rune.id] = (this.profile.runes[rune.id] ?? 0) + 1; bus.emit('changed', {}); });
    for (const e of ['level', 'victory', 'sealDone']) bus.on(e, () => this.save());
    const chat = (topic, odds) => () => { if (Math.random() < odds) { const b = pick(this.world.heroes.filter((h) => h.isBot && h.alive)); b?.controller.say(b, this.world, topic); } };
    bus.on('boss', chat('boss', 1)); bus.on('victory', chat('win', 1)); bus.on('echo', chat('echo', 0.4)); bus.on('sealDone', chat('kill', 0.8));
  }
  /** The three heroes the player did not pick join as bots. */
  lineup(heroId) { const names = [...BOT_NAMES].sort(() => Math.random() - 0.5); return HEROES.filter((h) => h.id !== heroId).map((def, i) => ({ def, skin: pick(def.skins), name: names[i] })); }

  start(heroId, skin, bots) {
    this.profile = new Profile(this.store.hero(heroId) ?? {}); const player = this.player = new Hero({ def: heroDef(heroId), skin, controller: this.controller, name: 'Bạn' }); this.profile.applyTo(player); this.controller.autopilot = new BotController({ skill: 0.9 });
    const party = bots.map((b) => { const h = new Hero({ ...b, isBot: true, controller: new BotController({ leader: player, skill: rand(0.65, 1) }), level: player.level }); h.scaleBot(BOT_DAMAGE); return h; });
    this.enter([player, ...party]); this.save();
  }
  enter(heroes = this.world.heroes) {
    const zone = ZONES[this.profile.zone % ZONES.length], level = Math.max(1 + this.profile.zone * 3, this.player.level); this.world.clear(); this.layout?.dispose(); this.layout = this.builder.build(zone, 100 + this.profile.zone * 17 + Math.floor(rand(1e4)));
    this.world.enter(zone, this.layout, level, heroes, ZoneDirector); this.stage.follow(this.player.x, this.player.z, 1, true); this.stage.zoom = 0.42; this.stage.zoomTarget = 1; this.running = true; this.bus.emit('zone', { zone, loop: Math.floor(this.profile.zone / ZONES.length) });
    this.world.scheduler.after(2.5, () => { const b = this.world.heroes.find((h) => h.isBot); if (b) { b.controller.talk = 0; b.controller.say(b, this.world, 'start'); } });
  }
  nextZone() { this.profile.zone++; this.save(); this.enter(); }
  save() { if (this.player) this.store.save(this.player.def.id, this.profile.export(this.player)); }
  leave() { this.save(); this.running = false; this.world.clear(); this.world.heroes = []; this.layout?.dispose(); this.layout = null; }

  update(dt) {
    const step = this.world.update(dt), p = this.player, b = this.world.director.boss, lead = this.input.touch ? 0 : 0.09, m = this.stage.pointAt(this.input.mouse.x, this.input.mouse.y);
    const intro = b?.alive && b.busy > 0 && b.invulnerable > 0; this.stage.zoomTarget = intro ? 0.72 : b?.alive ? 1.24 : 1; const f = intro ? b : { x: p.x + (m.x - p.x) * lead, z: p.z + (m.z - p.z) * lead }; if (b?.alive && !intro) { const d = Math.hypot(b.x - p.x, b.z - p.z), k = d < 20 ? 0.34 : 0; f.x += (b.x - p.x) * k; f.z += (b.z - p.z) * k - 1; } this.stage.follow(f.x, f.z, dt); this.#ambient(step); return step;
  }
  /** Drifting motes, ground mist and burning braziers near the camera. */
  #ambient(dt) {
    const f = this.stage.focus, z = this.world.zone, P = this.particles, m = z.motes;
    if (Math.random() < dt * 34) P.burst(f.x + rand(-19, 19), m.up < 0 ? rand(3, 9) : rand(0, 3), f.z + rand(-15, 12), { n: 1, color: m.color, speed: 0.7, up: m.up, life: 4.5, size: m.size, drag: 0.2, swirl: 0.8 });
    if (Math.random() < dt * 4) P.burst(f.x + rand(-19, 19), 0.3, f.z + rand(-15, 11), { n: 1, color: z.fog, speed: 0.5, up: 0.15, life: 6, size: 4, end: 7.5, drag: 0.1, smoke: true });
    for (const l of this.layout.lamps) if (Math.abs(l.x - f.x) < 22 && Math.abs(l.z - f.z) < 20 && Math.random() < dt * 24) P.burst(l.x, l.y - 0.35, l.z, { n: 1, color: l.color, spread: 0.24, speed: 0.4, up: 3, life: 0.7, size: 0.6 });
  }
}

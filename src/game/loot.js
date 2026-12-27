import * as THREE from 'three';
import { ItemFactory, RARITY } from './items.js';
import { randomRune } from './runes.js';
import { FX } from '../render/vfx.js';
import { chance, dist, polar, rand, TAU } from '../core/math.js';

const GEM = new THREE.OctahedronGeometry(0.22), ORB = new THREE.SphereGeometry(0.2, 12, 8);
const mat = new Map(), glow = (c) => { if (!mat.has(c)) mat.set(c, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(2.6) })); return mat.get(c); };

/** Decides what falls, shows it on the ground and hands it over when the player walks near. */
export class LootSystem {
  constructor(world) { this.world = world; this.factory = new ItemFactory(); this.drops = []; }
  fromMonster(m) {
    const p = this.world.player, luck = p.stats.get('find'), n = { normal: chance(0.1) ? 1 : 0, elite: 2, boss: 6 }[m.rank];
    for (let i = 0; i < n; i++) this.item(m, this.factory.create(m.level, luck + (m.rank === 'boss' ? 160 : 0), m.rank === 'normal' ? 0 : i === 0 && m.rank === 'boss' ? 2 : 1));
    if (chance({ normal: 0.03, elite: 0.5, boss: 1 }[m.rank])) this.rune(m); if (m.rank === 'boss') this.rune(m);
    if (chance(m.rank === 'normal' ? 0.13 : 1)) this.#add(m, { kind: 'orb', color: '#ff3b4e', label: '' });
  }
  item(at, item) { this.#add(at, { kind: 'item', item, color: RARITY[item.rarity].color, label: item.name, rank: RARITY[item.rarity].rank }); }
  rune(at, rune = randomRune()) { this.#add(at, { kind: 'rune', rune, color: `#${rune.color.toString(16).padStart(6, '0')}`, label: `Ngọc ${rune.name}`, rank: 2 }); }
  #add(at, d) {
    const w = this.world, p = polar(at, rand(TAU), rand(0.8, d.rank >= 0 ? 3 : 1.5)); w.terrain.resolve(p, 0.4);
    const mesh = new THREE.Mesh(d.kind === 'orb' ? ORB : GEM, glow(d.color)); mesh.scale.setScalar(1 + (d.rank ?? 0) * 0.15); w.stage.scene.add(mesh);
    const drop = { ...d, ...p, from: { x: at.x, z: at.z }, mesh, t: 0 }; this.drops.push(drop);
    if (d.rank >= 1) drop.beam = w.vfx.spawn(FX.PILLAR, w.vfx.geo.tube, p.x, 0, p.z, 0.2 + d.rank * 0.07, 2.5 + d.rank * 2.6, 0.2 + d.rank * 0.07, { color: d.color, dur: 1, loop: true, p: 1 + d.rank * 0.5 });
    if (d.rank >= 2) { w.audio.play('drop', 0.5 + d.rank * 0.15); w.vfx.ring(p.x, p.z, 2 + d.rank, d.color, 0.8); }
  }
  update(dt) {
    const w = this.world, h = w.player;
    this.drops = this.drops.filter((d) => {
      d.t += dt; const k = Math.min(1, d.t / 0.5), near = dist(d, h);
      d.mesh.position.set(d.from.x + (d.x - d.from.x) * k, 0.45 + Math.sin(k * Math.PI) * 2 + Math.sin(d.t * 3) * 0.1, d.from.z + (d.z - d.from.z) * k); d.mesh.rotation.y += dt * 2;
      if (k >= 1 && h.alive && near < 2.6) { d.from = { x: d.mesh.position.x, z: d.mesh.position.z }; const s = Math.min(1, dt * 12); d.x += (h.x - d.x) * s; d.z += (h.z - d.z) * s; if (near < 1.1 && this.#take(d, h)) { this.remove(d); return false; } }
      if (d.kind === 'orb' && d.t > 25) { this.remove(d); return false; }
      return true;
    });
  }
  #take(d, h) {
    const w = this.world;
    if (d.kind === 'orb') { h.heal(h.maxLife * 0.16); h.mana = Math.min(h.maxMana, h.mana + h.maxMana * 0.2); if (chance(0.25)) h.pots = Math.min(5, h.pots + 1); w.audio.play('pickup', 0.7); } else { w.bus.emit('loot', d.kind === 'item' ? { item: d.item } : { rune: d.rune }); w.audio.play('pickup'); }
    w.particles.burst(h.x, 1, h.z, { n: 12, color: d.color, speed: 3, up: 2, life: 0.6, size: 0.25 }); return true;
  }
  remove(d) { this.world.stage.scene.remove(d.mesh); this.world.vfx.stop(d.beam); }
  clear() { this.drops.forEach((d) => this.remove(d)); this.drops = []; }
}

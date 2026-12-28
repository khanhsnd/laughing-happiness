import type { MapDefinition } from '../../sim/map/MapDefinition';
import type { MapSkin, StackSource } from '../../skins/types';
import { Rng, dist } from '../../sim/core/math';
import type { StackRenderer } from '../stacks/StackRenderer';
import { UNIT, WATER_Y, type Terrain } from './Terrain';

interface Prop { x: number; y: number; z: number; source: StackSource; rot: number; scale: number; tall: boolean; phase: number }
const CHUNK = 10;

/** Woods wherever units cannot go, and small things underfoot. Only what is on screen gets drawn. */
export class Scenery {
  private readonly chunks = new Map<number, Prop[]>();
  constructor(map: MapDefinition, skin: MapSkin, private readonly terrain: Terrain) {
    const rng = new Rng(77), half = map.half / UNIT + 9, key = (x: number, z: number) => Math.floor(z / CHUNK) * 1000 + Math.floor(x / CHUNK), solid = [...map.towers.map((t) => t.pos), ...map.barracks.map((b) => b.pos), ...map.ancients, ...map.fountains, ...map.camps.map((c) => c.pos), ...map.bossPits];
    const put = (x: number, z: number, list: StackSource[], scale: number, tall: boolean) => { const p: Prop = { x, z, y: terrain.heightAt(x, z), source: rng.pick(list), rot: rng.range(0, 6.28), scale, tall, phase: rng.range(0, 6.28) }, k = key(x, z); (this.chunks.get(k) ?? this.chunks.set(k, []).get(k)!).push(p); };
    const zone = (x: number, z: number): 'mountain' | 'deep' | 'river' => (Math.abs(x - z) < 13 + rng.range(-3, 3) ? 'river' : x < z ? 'mountain' : 'deep');
    for (let z = -half; z < half; z += 1.95) for (let x = -half; x < half; x += 1.95) {
      const X = x + rng.range(-0.6, 0.6), Z = z + rng.range(-0.6, 0.6), p = { x: X * UNIT, y: Z * UNIT };
      const open = [[0, 0], [70, 0], [-70, 0], [0, 70], [0, -70]].some(([a, b]) => map.isWalkable({ x: p.x + a, y: p.y + b }));
      if (!open) put(X, Z, skin.woods[zone(X, Z)], rng.range(0.85, 1.2), true);
      else if (map.isWalkable(p) && rng.chance(0.34) && !solid.some((s) => dist(s, p) < 260) && !map.wardSpots.some((s) => dist(s, p) < 60)) { const wet = map.elevation(p) === 0; put(X, Z, skin.litter[wet ? 'river' : zone(X, Z) === 'deep' ? 'deep' : zone(X, Z) === 'mountain' ? 'mountain' : X < Z ? 'mountain' : 'deep'], rng.range(0.7, 1.1), false); }
    }
  }
  /** `cover` holds the units trees must not hide. */
  draw(r: StackRenderer, cx: number, cz: number, w: number, d: number, time: number, cover: readonly { x: number; z: number }[]): void {
    for (let j = Math.floor((cz - d / 2 - 3) / CHUNK); j <= Math.floor((cz + d / 2 + 6) / CHUNK); j++) for (let i = Math.floor((cx - w / 2 - 3) / CHUNK); i <= Math.floor((cx + w / 2 + 3) / CHUNK); i++) for (const p of this.chunks.get(j * 1000 + i) ?? []) {
      if (Math.abs(p.x - cx) > w / 2 + 2.5 || p.z < cz - d / 2 - 2 || p.z > cz + d / 2 + 5) continue;
      const hides = p.tall && cover.some((c) => Math.abs(c.x - p.x) < 1.7 && p.z - c.z > 0.2 && p.z - c.z < 3.9);
      r.draw(p.source, 'prop', { x: p.x, y: !p.tall && p.y < WATER_Y - 0.1 ? WATER_Y - 0.08 : p.y, z: p.z, rot: p.rot, frame: 0, scale: p.scale, ghost: hides ? 0.62 : 0, leanX: p.tall ? Math.sin(time * 0.9 + p.phase + p.x * 0.3) * 0.035 : 0 }, p.y);
    }
  }
  groundAt(x: number, z: number): number { return this.terrain.heightAt(x, z); }
}

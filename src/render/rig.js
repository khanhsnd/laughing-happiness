import * as THREE from 'three';
import { PartList } from './geometry.js';

/** Finished model: one geometry plus its bone layout. Cheap to instantiate many times. */
class Blueprint {
  constructor(geometry, defs) { this.geometry = geometry; this.defs = defs; }
  instantiate(material) {
    const bones = {}, list = [];
    for (const d of this.defs) {
      const b = new THREE.Bone(); b.name = d.name; b.position.set(d.x, d.y, d.z); b.userData.home = b.position.clone();
      if (d.parent) bones[d.parent].add(b); bones[d.name] = b; list.push(b);
    }
    const mesh = new THREE.SkinnedMesh(this.geometry, material);
    mesh.add(list[0]); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(list));
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
    return { mesh, bones };
  }
}

export class RigBuilder {
  constructor() { this.defs = []; this.offsets = new Map(); this.parts = new PartList(); }
  bone(name, parent, x, y, z) {
    const p = this.offsets.get(parent) ?? new THREE.Vector3();
    this.defs.push({ name, parent, x, y, z }); this.offsets.set(name, new THREE.Vector3(x, y, z).add(p)); return this;
  }
  add(bone, geometry, o = {}) { this.parts.add(geometry, { ...o, bone }); return this; }
  /** Adds the same part on the left and mirrored on the right. bone uses '*' for the side. */
  pair(bone, geometry, o = {}) {
    const p = o.pos ?? [0, 0, 0], r = o.rot ?? [0, 0, 0], s = Array.isArray(o.scale) ? o.scale : Array(3).fill(o.scale ?? 1);
    this.add(bone.replace('*', 'L'), geometry, o);
    return this.add(bone.replace('*', 'R'), geometry, { ...o, pos: [-p[0], p[1], p[2]], rot: [r[0], -r[1], -r[2]], scale: [-s[0], s[1], s[2]] });
  }
  compile() { return new Blueprint(this.parts.build(new Map(this.defs.map((d, i) => [d.name, i])), this.offsets), this.defs); }
}

export function humanoidBones(b, { wide = 1, tall = 1 } = {}) {
  return b.bone('root', null, 0, 0, 0).bone('hips', 'root', 0, 1 * tall, 0).bone('spine', 'hips', 0, 0.08, 0).bone('head', 'spine', 0, 0.64, 0)
    .bone('armL', 'spine', 0.34 * wide, 0.5, 0).bone('foreL', 'armL', 0, -0.34, 0).bone('armR', 'spine', -0.34 * wide, 0.5, 0).bone('foreR', 'armR', 0, -0.34, 0)
    .bone('weapon', 'foreR', 0, -0.36, 0.03).bone('offhand', 'foreL', 0, -0.36, 0.03)
    .bone('legL', 'hips', 0.15 * wide, -0.02, 0).bone('shinL', 'legL', 0, -0.47 * tall, 0).bone('legR', 'hips', -0.15 * wide, -0.02, 0).bone('shinR', 'legR', 0, -0.47 * tall, 0)
    .bone('cape1', 'spine', 0, 0.52, -0.17).bone('cape2', 'cape1', 0, -0.45, 0).bone('cape3', 'cape2', 0, -0.45, 0)
    .bone('wingL', 'spine', 0.12, 0.42, -0.2).bone('wingR', 'spine', -0.12, 0.42, -0.2);
}

/** Blends cloth between the three cape bones by height. */
export const capeWeight = (v) => (v.y > -0.45 ? ['cape1', 'cape2', Math.min(1, Math.max(0, -v.y / 0.45)) * 0.9] : ['cape2', 'cape3', Math.min(1, (-v.y - 0.45) / 0.45)]);

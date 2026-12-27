import * as THREE from 'three';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), N3 = new THREE.Matrix3(), V = new THREE.Vector3(), C = new THREE.Color();

/**
 * Merges coloured primitives into one geometry. Each vertex carries its own glow, metalness and
 * roughness (aSurf), so a whole character or prop is a single draw call.
 */
export class PartList {
  constructor() { this.parts = []; }
  add(geometry, o = {}) { this.parts.push({ geometry, o }); return this; }

  build(boneIndex = null, boneOffsets = null) {
    const pos = [], nor = [], col = [], surf = [], si = [], sw = [];
    for (const { geometry, o } of this.parts) {
      const g = geometry.index ? geometry.toNonIndexed() : geometry;
      const s = o.scale ?? 1;
      M.compose(P.set(...(o.pos ?? [0, 0, 0])), Q.setFromEuler(E.set(...(o.rot ?? [0, 0, 0]))), Array.isArray(s) ? S.set(...s) : S.setScalar(s));
      N3.getNormalMatrix(M);
      const flip = M.determinant() < 0, gp = g.attributes.position, gn = g.attributes.normal;
      const off = boneOffsets?.get(o.bone); C.set(o.color ?? 0x888888);
      for (let i = 0; i < gp.count; i++) {
        const k = flip ? i - (i % 3) + [0, 2, 1][i % 3] : i;
        V.fromBufferAttribute(gp, k).applyMatrix4(M);
        if (boneIndex) {
          const w = o.weight?.(V) ?? [o.bone, o.bone, 0];
          si.push(boneIndex.get(w[0]), boneIndex.get(w[1]), 0, 0); sw.push(1 - w[2], w[2], 0, 0);
          V.add(off);
        }
        pos.push(V.x, V.y, V.z);
        V.fromBufferAttribute(gn, k).applyMatrix3(N3).normalize(); nor.push(V.x, V.y, V.z);
        col.push(C.r, C.g, C.b); surf.push(o.glow ?? 0, o.metal ?? 0, o.rough ?? 0.8);
      }
    }
    const out = new THREE.BufferGeometry(), set = (n, a, k) => out.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
    set('position', pos, 3); set('normal', nor, 3); set('color', col, 3); set('aSurf', surf, 3);
    if (boneIndex) { out.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); set('skinWeight', sw, 4); }
    return out;
  }
}

/** Shared primitive vocabulary for characters and props. */
export const Shape = {
  box: (w, h, d) => new THREE.BoxGeometry(w, h, d),
  tube: (top, bottom, h, seg = 8) => new THREE.CylinderGeometry(top, bottom, h, seg),
  cone: (r, h, seg = 6) => new THREE.ConeGeometry(r, h, seg),
  ball: (r, seg = 12) => new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.7)),
  gem: (r, d = 0) => new THREE.OctahedronGeometry(r, d),
  rock: (r, d = 0) => new THREE.DodecahedronGeometry(r, d),
  ring: (r, t, seg = 24, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 6, seg, arc),
  dome: (r, seg = 12) => new THREE.SphereGeometry(r, seg, 6, 0, Math.PI * 2, 0, Math.PI / 2),
  /** Flat outline in the YZ plane (points are [z, y]) with a bevelled edge. */
  plate(points, depth = 0.03, bevel = 0.012) {
    const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 6 });
    g.translate(0, 0, -depth / 2); g.rotateY(-Math.PI / 2);
    return g;
  },
  /** Tattered cloth hanging down from the origin. */
  cloth(top, bottom, h, rows = 9, cols = 8, tear = 0.14, curve = 0.1) {
    const g = new THREE.PlaneGeometry(1, 1, cols, rows), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) * 2, t = 0.5 - p.getY(i), w = top + (bottom - top) * t;
      const jag = t > 0.99 ? ((i * 7919) % 5) / 5 * tear : 0;
      p.setXYZ(i, (u * w) / 2, -t * h + jag * h, -Math.cos(u * 1.4) * curve - Math.sin(u * 9) * 0.025 * t);
    }
    g.computeVertexNormals();
    return g;
  },
};

import * as THREE from 'three';
import { GroundPainter } from '../render/textures.js';
import { createSurface, SurfaceClock } from '../render/surface.js';
import { PartList } from '../render/geometry.js';
import { Rng, TAU, dist } from '../core/math.js';
import { Props } from './props.js';

export const ARENA = 60;

/** Walkable space: a disc with round obstacles. */
export class Terrain {
  constructor(radius) { this.radius = radius; this.solids = []; }
  /** Pushes a body out of obstacles, sliding along them. */
  resolve(pos, r) {
    for (const s of this.solids) {
      const dx = pos.x - s.x, dz = pos.z - s.z, min = s.r + r, d2 = dx * dx + dz * dz;
      if (d2 < min * min && d2 > 1e-6) { const d = Math.sqrt(d2), k = (min - d) / d; pos.x += dx * k; pos.z += dz * k; }
    }
    const l = Math.hypot(pos.x, pos.z), max = this.radius - r;
    if (l > max) { pos.x *= max / l; pos.z *= max / l; }
  }
  blocked(x, z, r = 0.2) { return Math.hypot(x, z) > this.radius || this.solids.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + r); }
}

/** Builds the scenery of one zone and can tear it down again. */
export class ZoneBuilder {
  constructor(stage) { this.stage = stage; this.painter = new GroundPainter(512); }

  build(theme, seed) {
    const root = new THREE.Group(), rng = new Rng(seed), terrain = new Terrain(ARENA), lamps = [], owned = [];
    const seals = [0, 1, 2].map((i) => { const a = (i / 3) * TAU + rng.range(-0.35, 0.35) + 0.5; return { x: Math.sin(a) * 38, z: Math.cos(a) * 38 }; });
    const spawn = { x: Math.sin(0.5 + Math.PI) * 24, z: Math.cos(0.5 + Math.PI) * 24 };
    this.#ground(root, theme, owned);
    const keepClear = [{ x: 0, z: 0, r: 13 }, { ...spawn, r: 6 }, ...seals.map((s) => ({ ...s, r: 9.5 }))];
    this.#props(root, theme, rng, terrain, lamps, keepClear, owned); this.#grass(root, theme, rng, terrain, owned);
    this.stage.scene.add(root); this.stage.applyTheme(theme); this.stage.lights.sources = lamps;
    return { root, terrain, lamps, seals, spawn, dispose: () => { this.stage.scene.remove(root); owned.forEach((o) => o.dispose()); } };
  }

  #ground(root, theme, owned) {
    const maps = this.painter.paint(theme.ground), m = new THREE.MeshStandardMaterial({ ...maps, roughness: 1, metalness: 0, emissive: 0xffffff, emissiveIntensity: 2.6, normalScale: new THREE.Vector2(0.95, 0.95) });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = SurfaceClock; sh.uniforms.uAccent = { value: new THREE.Color(theme.accent) };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position.xz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vW;uniform float uTime;uniform vec3 uAccent;
        float gh(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5);}
        float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+1.),f.x),f.y);}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        float mac=gn(vW*.09)*.6+gn(vW*.31)*.4;diffuseColor.rgb*=mix(.4,1.35,mac);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*uAccent*1.9,smoothstep(.62,.9,gn(vW*.16+7.))*.45);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance*=smoothstep(.38,.75,gn(vW*.12+3.))*(.65+.35*sin(uTime*1.4+vW.x*.35+vW.y*.28));
        float rr=length(vW),ra=atan(vW.x,vW.y);
        float sig=(smoothstep(.09,0.,abs(rr-11.5))+smoothstep(.06,0.,abs(rr-10.7))+smoothstep(.07,0.,abs(rr-4.))
          +step(10.75,rr)*step(rr,11.45)*step(.62,fract(ra*30./6.2832))*step(.3,gh(vec2(floor(ra*30./6.2832),3.)))
          +smoothstep(.07,0.,abs(cos(mod(ra,2.0944)-1.0472)*rr-5.35))*step(rr,10.7)+smoothstep(.07,0.,abs(cos(mod(ra+1.0472,2.0944)-1.0472)*rr-5.35))*step(rr,10.7));
        totalEmissiveRadiance+=uAccent*sig*(.35+.25*sin(uTime*1.1+rr*.6))*smoothstep(.15,.5,gn(vW*1.4));`);
    };
    const g = new THREE.PlaneGeometry(180, 180); g.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; root.add(mesh); owned.push(g, m, ...Object.values(maps));
  }

  #props(root, theme, rng, terrain, lamps, clear, owned) {
    const material = createSurface({ rim: theme.accent, rimPower: 0.12 }); owned.push(material);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    const place = (name, list) => {
      const geo = Props[name].build(theme), mesh = new THREE.InstancedMesh(geo, material, list.length);
      list.forEach((o, i) => mesh.setMatrixAt(i, m4.compose(new THREE.Vector3(o.x, 0, o.z), q.setFromAxisAngle(up, o.yaw), new THREE.Vector3(o.s, o.s, o.s))));
      mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; root.add(mesh); owned.push(geo, mesh);
    };
    const taken = [];
    for (const [name, count] of Object.entries(theme.props)) {
      const def = Props[name], list = [];
      for (let i = 0, tries = 0; i < count && tries < count * 30; tries++) {
        const a = rng.next() * TAU, r = Math.sqrt(rng.next()) * (ARENA - 3), o = { x: Math.sin(a) * r, z: Math.cos(a) * r, yaw: rng.next() * TAU, s: rng.range(...def.scale) };
        const space = def.posts ? 3.4 : def.radius ? def.radius * o.s + 1.1 : 0.4;
        if (clear.some((c) => dist(c, o) < c.r + space * 0.5) || taken.some((t) => dist(t, o) < t.space + space)) continue;
        taken.push({ ...o, space }); list.push(o); i++;
        if (def.radius) terrain.solids.push({ x: o.x, z: o.z, r: def.radius * o.s * 0.85 });
        if (def.posts) for (const k of [-1, 1]) terrain.solids.push({ x: o.x + Math.cos(o.yaw) * def.posts * o.s * k, z: o.z - Math.sin(o.yaw) * def.posts * o.s * k, r: 0.5 * o.s });
        if (def.lamp) lamps.push({ x: o.x, y: def.lamp * o.s + 0.5, z: o.z, color: theme.lamp, power: 34 });
      }
      place(name, list);
    }
    place('cliff', Array.from({ length: 62 }, (_, i) => { const a = (i / 62) * TAU; return { x: Math.sin(a) * (ARENA + 2.6), z: Math.cos(a) * (ARENA + 2.6), yaw: a, s: rng.range(1, 1.5) }; }));
  }

  #grass(root, theme, rng, terrain, owned) {
    const { color, tip, count, height } = theme.grass, parts = new PartList();
    for (let i = 0; i < 5; i++) {
      const g = new THREE.BufferGeometry(), a = i * 1.26, x = Math.sin(a) * 0.12, z = Math.cos(a) * 0.12, w = 0.035, h = height * (0.7 + (i % 3) * 0.25), cx = Math.cos(a) * w, cz = Math.sin(a) * w, lx = x * 2.6, lz = z * 2.6;
      g.setAttribute('position', new THREE.Float32BufferAttribute([x - cx, 0, z - cz, x + cx, 0, z + cz, lx, h, lz], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
      parts.add(g, { color, rough: 0.9 });
    }
    const geo = parts.build(), c = geo.attributes.color, T = new THREE.Color(tip);
    for (let i = 2; i < c.count; i += 3) c.setXYZ(i, T.r, T.g, T.b);
    const mat = createSurface({ rimPower: 0, sway: 0.35 }), mesh = new THREE.InstancedMesh(geo, mat, count), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    // Tufts gather in drifts instead of an even sprinkle.
    const drifts = Array.from({ length: 70 }, () => { const a = rng.next() * TAU, r = Math.sqrt(rng.next()) * ARENA; return { x: Math.sin(a) * r, z: Math.cos(a) * r, r: rng.range(2, 6) }; });
    for (let i = 0; i < count; i++) {
      const d = drifts[i % drifts.length], a = rng.next() * TAU, r = rng.next() * d.r, x = d.x + Math.sin(a) * r, z = d.z + Math.cos(a) * r, s = Math.hypot(x, z) < 12 ? 0 : rng.range(0.7, 1.6);
      mesh.setMatrixAt(i, m4.compose(new THREE.Vector3(x, 0, z), q.setFromAxisAngle(up, rng.next() * TAU), new THREE.Vector3(s, s, s)));
    }
    mesh.receiveShadow = true; mesh.frustumCulled = false; root.add(mesh); owned.push(geo, mat, mesh);
  }
}

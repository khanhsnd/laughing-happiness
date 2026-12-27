import * as THREE from 'three';
import { createSurface } from './surface.js';
import { CharacterView } from './characterView.js';
import { heroBlueprint } from './heroModels.js';
import { Props } from '../world/props.js';
import { ZONES } from '../data/zones.js';
import { damp, rand, wrapAngle } from '../core/math.js';

/** The title stage: four heroes under a cracked moon. The chosen one steps forward. */
export class LobbyScene {
  constructor(stage, particles, defs) { Object.assign(this, { stage, particles, defs, actors: [], index: 0, t: 0, turn: 0 }); this.root = new THREE.Group(); this.#set(); }
  #set() {
    const t = { ...ZONES[0], accent: 0xff4a3c }, mat = createSurface({ rim: 0xff5a48, rimPower: 0.25 });
    const put = (name, x, z, s, yaw = 0) => { const m = new THREE.Mesh((this.geo ??= {})[name] ??= Props[name].build(t), mat); m.position.set(x, 0, z); m.scale.setScalar(s); m.rotation.y = yaw; m.castShadow = m.receiveShadow = true; this.root.add(m); };
    const slab = new THREE.Mesh(new THREE.CylinderGeometry(16, 18, 1.2, 40), new THREE.MeshStandardMaterial({ color: 0x23292a, roughness: 0.75, metalness: 0.15 })); slab.position.y = -0.6; slab.receiveShadow = true; this.root.add(slab);
    put('arch', 0, -8.5, 2.1); for (const s of [-1, 1]) { put('brazier', s * 4.4, -1.2, 1.1); put('obelisk', s * 7.6, -6, 1.6, 0.4 * s); put('deadTree', s * 11, -9, 2.2, s); put('tomb', s * 6.4, -2.4, 1.2, -0.4 * s); put('cliff', s * 17, -16, 2.4, 0.5 * s); put('rubble', s * 3, 0.8, 1.2); }
    this.moon = new THREE.Mesh(new THREE.PlaneGeometry(50, 50), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { uTime: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `
      uniform float uTime;varying vec2 v;float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p*=2.1;a*=.5;}return s;}
      void main(){float r=length(v)*1.9;float d=smoothstep(1.,.985,r);vec2 q=v*1.9/sqrt(max(.08,1.6-r*r));float m=fb(q*3.);float c=smoothstep(.035,0.,abs(fb(q*1.7+4.)-.5))*smoothstep(.95,.3,r);
      vec3 col=mix(vec3(.36,.05,.05),vec3(1.05,.42,.3),m*1.25)*(.45+.75*smoothstep(1.2,-.6,v.x+v.y*.6))*1.15;col+=vec3(3.4,.55,.25)*c*(.75+.25*sin(uTime*1.3));float halo=pow(max(0.,1.-abs(r-1.)*1.2),3.)*(1.-d)*.5+(1.-d)*exp(-max(0.,r-1.)*3.6)*.55;
      gl_FragColor=vec4(col*d*.34+vec3(.42,.07,.06)*halo,max(d,halo*smoothstep(1.9,1.3,r)));}` })); this.moon.position.set(0, 11.5, -46); this.root.add(this.moon);
  }
  enter(index, skins) {
    this.active = true; this.stage.manual = true; this.stage.applyTheme({ ...ZONES[0], fog: 0x140d10, fogDensity: 0.018, moon: 0xffe0d4, moonPower: 3.2, ambient: 0.8, sky: 0x8fb4c0, accent: 0xff5040 }); this.stage.focus.set(0, 0, 0); this.stage.lights.sources = [{ x: -4.4, y: 2.6, z: -1.2, color: 0xff6a3c, power: 46 }, { x: 4.4, y: 2.6, z: -1.2, color: 0xff6a3c, power: 46 }, { x: 0, y: 3.2, z: 5, color: 0xdcecf2, power: 60 }, { x: 0, y: 3, z: -3.5, color: 0xff3c30, power: 26 }];
    this.stage.scene.add(this.root); this.defs.forEach((d, i) => this.setSkin(i, skins[i])); this.select(index);
  }
  leave() { this.active = false; this.stage.manual = false; this.stage.scene.remove(this.root); this.actors.forEach((a) => { this.root.remove(a.view.group); a.view.dispose(); }); this.actors = []; }
  setSkin(i, skin) {
    const old = this.actors[i]; if (old) { this.root.remove(old.view.group); old.view.dispose(); } const view = new CharacterView(heroBlueprint(this.defs[i], skin), { rim: skin.glow, rimPower: 0.4 });
    this.actors[i] = { view, skin, x: old?.x ?? 0, z: old?.z ?? -3, yaw: old?.yaw ?? 0 }; this.root.add(view.group); if (old) { view.emerge(); this.particles.burst(old.x, 1, old.z, { n: 50, color: skin.glow, spread: 0.6, speed: 2, up: 2, life: 1, size: 0.3, swirl: 2 }); }
  }
  select(i) { this.index = i; this.turn = 0; const d = this.defs[i], a = this.actors[i]; a?.view.play({ blade: 'swing', storm: 'raise', archer: 'shoot', soul: 'raise' }[d.id], 1.1); }
  update(dt) {
    this.t += dt; this.moon.material.uniforms.uTime.value = this.t; const back = [[-2.7, -2.6], [2.7, -2.6], [-1.35, -4], [1.35, -4]]; let k = 0;
    this.actors.forEach((a, i) => {
      const on = i === this.index, [x, z] = on ? [0, 1.7] : back[k++], mx = x - a.x, mz = z - a.z, far = Math.hypot(mx, mz) > 0.15, px = a.x, pz = a.z; a.x = damp(a.x, x, 4, dt); a.z = damp(a.z, z, 4, dt);
      const yaw = far && Math.hypot(mx, mz) > 0.6 ? Math.atan2(mx, mz) : on ? Math.sin(this.t * 0.5) * 0.45 + this.turn : -a.x * 0.12; a.yaw += wrapAngle(yaw - a.yaw) * (1 - Math.exp(-7 * dt)); a.view.update(dt, a.x, a.z, a.yaw, Math.min(6, Math.hypot(a.x - px, a.z - pz) / Math.max(dt, 1e-3))); if (on && Math.random() < dt * 22) this.particles.burst(a.x, 0.1, a.z, { n: 1, color: a.skin.glow, spread: 0.7, speed: 0.4, up: 2, life: 1.6, size: 0.2, swirl: 2 });
    });
    if (Math.random() < dt * 26) this.particles.burst(rand(-9, 9), rand(0, 5), rand(-9, 4), { n: 1, color: 0xff6a48, speed: 0.6, up: 0.9, life: 4, size: 0.12, drag: 0.3, swirl: 1 }); if (Math.random() < dt * 3) this.particles.burst(rand(-9, 9), 0.3, rand(-8, 1), { n: 1, color: 0x33262a, speed: 0.4, up: 0.2, life: 6, size: 4, end: 7, drag: 0.2, smoke: true });
    for (const s of [-1, 1]) if (Math.random() < dt * 40) this.particles.burst(s * 4.4, 1.8, -1.2, { n: 1, color: 0xff7a35, spread: 0.25, speed: 0.4, up: 3, life: 0.7, size: 0.6 });
    const c = this.stage.camera, tall = innerWidth < innerHeight; c.position.set(Math.sin(this.t * 0.17) * 0.5, tall ? 2.1 : 1.75 + Math.sin(this.t * 0.23) * 0.1, tall ? 10.5 : 8.6); c.lookAt(0, tall ? 0.5 : 1.25, 0);
  }
}

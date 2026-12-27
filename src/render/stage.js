import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { damp, rand } from '../core/math.js';

const GRADE = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uHurt: { value: 0 }, uRewind: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) } },
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `
    uniform sampler2D tDiffuse;uniform float uTime,uHurt,uRewind;uniform vec3 uTint;varying vec2 vUv;
    float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
    void main(){
      vec2 c=vUv-.5;float d=dot(c,c);
      vec2 uv=vUv+c*d*uRewind*.35*sin(uTime*30.+d*40.);
      float ab=.0012+uHurt*.004+uRewind*.014;
      vec3 col=vec3(texture2D(tDiffuse,uv+c*ab*2.).r,texture2D(tDiffuse,uv).g,texture2D(tDiffuse,uv-c*ab*2.).b);
      float l=dot(col,vec3(.3,.59,.11));
      col=mix(col,vec3(l)*vec3(.55,1.05,1.),uRewind*.75);
      col=mix(vec3(l),col,1.12);
      col*=mix(vec3(1.),uTint,.35);
      col=col*col*(3.-2.*col)*.35+col*.65;
      col*=1.-smoothstep(.16,.62,d)*.85;
      col+=vec3(.55,.02,.04)*uHurt*smoothstep(.08,.5,d);
      col+=(h(vUv+fract(uTime))-.5)*.028;
      gl_FragColor=vec4(col,1.);
    }`,
};

/** A fixed set of point lights. The count never changes, so shaders never recompile mid-fight. */
class LightPool {
  constructor(scene, lamps, flashes) {
    const make = () => { const l = new THREE.PointLight(0xffffff, 0, 16, 1.7); scene.add(l); return l; };
    this.lamps = Array.from({ length: lamps }, make);
    this.flashes = Array.from({ length: flashes }, () => ({ light: make(), t: 0, dur: 1, power: 0 }));
    this.sources = [];
  }
  flash(x, y, z, color, power = 60, dur = 0.35, range = 14) {
    const slot = this.flashes.reduce((a, b) => (a.t < b.t ? a : b));
    slot.light.position.set(x, y, z); slot.light.color.set(color); slot.light.distance = range;
    slot.t = slot.dur = dur; slot.power = power;
  }
  update(dt, focus, time) {
    for (const f of this.flashes) { f.t = Math.max(0, f.t - dt); f.light.intensity = f.power * (f.t / f.dur) ** 2; }
    const near = this.sources.map((s) => [s, (s.x - focus.x) ** 2 + (s.z - focus.z) ** 2]).sort((a, b) => a[1] - b[1]);
    this.lamps.forEach((l, i) => {
      const s = near[i]?.[0];
      if (!s) { l.intensity = 0; return; }
      l.position.set(s.x, s.y, s.z); l.color.set(s.color);
      l.intensity = s.power * (0.85 + 0.15 * Math.sin(time * 11 + s.x) * Math.sin(time * 7.3 + s.z));
    });
  }
}

/** Owns the renderer, camera, lights and post-processing. Knows nothing about game rules. */
export class Stage {
  constructor(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x0b1416, 0.022);
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.5, 220);
    this.focus = new THREE.Vector3(); this.offset = new THREE.Vector3(0, 17, 12.4);
    this.trauma = 0; this.zoom = 1; this.zoomTarget = 1; this.time = 0; this.manual = false;

    this.hemi = new THREE.HemisphereLight(0x8fb7c4, 0x1a1210, 0.9);
    this.moon = new THREE.DirectionalLight(0xbfdcff, 2.4);
    this.moon.castShadow = true; this.moon.shadow.mapSize.set(2048, 2048);
    Object.assign(this.moon.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 90 });
    this.moon.shadow.bias = -0.0006; this.moon.shadow.normalBias = 0.04;
    this.scene.add(this.hemi, this.moon, this.moon.target);
    this.lights = new LightPool(this.scene, 4, 4);

    const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(r, target);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.4, 0.55, 0.9);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.grade = new ShaderPass(GRADE); this.composer.addPass(this.grade);

    this.ray = new THREE.Raycaster(); this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.9);
    this.scale = Math.min(devicePixelRatio, 1.5); this.slow = 0; this.avg = 16;
    addEventListener('resize', () => this.resize()); this.resize();
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.camera.aspect = w / h;
    this.camera.fov = w < h ? 54 : 38; // portrait phones need to see further sideways
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.scale); this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(this.scale); this.composer.setSize(w, h);
  }

  applyTheme(t) {
    this.scene.fog.color.set(t.fog); this.scene.fog.density = t.fogDensity; this.scene.background = new THREE.Color(t.fog);
    this.hemi.color.set(t.sky); this.hemi.groundColor.set(t.bounce); this.hemi.intensity = t.ambient;
    this.moon.color.set(t.moon); this.moon.intensity = t.moonPower;
    this.grade.uniforms.uTint.value.set(t.tint);
    this.#environment(t);
  }

  /** A tiny studio scene baked to a reflection map, so metal has something to reflect. */
  #environment(t) {
    const s = new THREE.Scene(), box = new THREE.BoxGeometry();
    const add = (color, power, x, y, z, w, h, d) => {
      const m = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.scale.set(w, h, d); s.add(m);
    };
    add(t.fog, 1.2, 0, 0, 0, 40, 40, 40); add(t.moon, 9, -8, 12, -6, 7, 1, 7); add(t.accent, 5, 12, 3, 4, 1, 7, 9); add(t.sky, 2.5, 0, 6, 14, 14, 4, 1);
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.env?.dispose(); this.env = pm.fromScene(s, 0.05); pm.dispose();
    this.scene.environment = this.env.texture; this.scene.environmentIntensity = 0.55;
  }

  shake(amount) { this.trauma = Math.min(1, this.trauma + amount); }
  hurt(v) { this.grade.uniforms.uHurt.value = Math.max(this.grade.uniforms.uHurt.value, v); }

  /** Screen pixel to a point on the battlefield. */
  pointAt(sx, sy) {
    this.ray.setFromCamera(new THREE.Vector2((sx / innerWidth) * 2 - 1, 1 - (sy / innerHeight) * 2), this.camera);
    return this.ray.ray.intersectPlane(this.plane, new THREE.Vector3()) ?? this.focus.clone();
  }
  project(x, y, z, out) {
    const v = (this._v ??= new THREE.Vector3()).set(x, y, z).project(this.camera);
    out.x = (v.x * 0.5 + 0.5) * innerWidth; out.y = (0.5 - v.y * 0.5) * innerHeight; out.on = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.15;
    return out;
  }

  follow(x, z, dt, snap = false) {
    const k = snap ? 1e3 : 6;
    this.focus.x = damp(this.focus.x, x, k, dt); this.focus.z = damp(this.focus.z, z, k, dt);
    this.zoom = damp(this.zoom, this.zoomTarget, 3, dt);
  }

  render(dt) {
    this.time += dt;
    if (!this.manual) {
      this.trauma = Math.max(0, this.trauma - dt * 1.9);
      const s = this.trauma ** 2 * 0.9;
      this.camera.position.copy(this.focus).addScaledVector(this.offset, this.zoom);
      this.camera.lookAt(this.focus.x, 0.8, this.focus.z);
      this.camera.position.x += rand(-s, s); this.camera.position.y += rand(-s, s); this.camera.rotation.z += rand(-s, s) * 0.02;
    }
    this.moon.position.set(this.focus.x - 16, 34, this.focus.z - 13); this.moon.target.position.copy(this.focus);
    this.lights.update(dt, this.focus, this.time);
    const u = this.grade.uniforms; u.uTime.value = this.time;
    u.uHurt.value = damp(u.uHurt.value, 0, 3.5, dt); u.uRewind.value = damp(u.uRewind.value, 0, 2.2, dt);
    this.composer.render(dt);
    this.#adapt(dt);
  }

  /** Trades resolution for frame rate on weak machines. */
  #adapt(dt) {
    if (dt <= 0 || document.hidden) return;
    this.avg = this.avg * 0.97 + dt * 1000 * 0.03;
    this.slow = this.avg > 25 ? this.slow + dt : 0;
    if (this.slow > 2.5 && this.scale > 0.6) { this.scale = Math.max(0.6, this.scale * 0.8); this.slow = 0; this.avg = 18; this.resize(); }
  }
}

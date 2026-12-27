import * as THREE from 'three';
import { rand, TAU } from '../core/math.js';

const VERT = `
attribute vec4 aVel;attribute vec4 aLife;attribute vec4 aTint;attribute vec2 aForce;
uniform float uTime,uScale;varying vec4 vTint;varying float vShape,vAge,vRot;
void main(){
  float t=uTime-aLife.x,k=t/aLife.y;vShape=aTint.a;vAge=k;vTint=vec4(0.);
  if(t<0.||k<0.||k>=1.){gl_Position=vec4(9.,9.,9.,1.);gl_PointSize=0.;return;}
  float d=aVel.w,e=d>0.?(1.-exp(-d*t))/d:t;
  vec3 p=position+aVel.xyz*e;p.y-=.5*aForce.x*t*t;
  float s=aForce.y*t;p.x+=sin(s+position.z*3.)*.25*step(.001,abs(aForce.y))*t;p.z+=cos(s+position.x*3.)*.25*step(.001,abs(aForce.y))*t;
  p.y=max(p.y,.04);
  vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
  gl_PointSize=min(mix(aLife.z,aLife.w,k)*uScale/-mv.z,320.);
  float a=vShape>1.5?smoothstep(0.,.25,k)*(1.-k):min(1.,k*12.)*(1.-k*k);
  vTint=vec4(aTint.rgb,a);vRot=position.x*17.+t*(vShape>1.5?.4:3.);
}`;
const FRAG = `
uniform float uSmoke;varying vec4 vTint;varying float vShape,vAge,vRot;
float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
void main(){
  vec2 p=gl_PointCoord*2.-1.;float c=cos(vRot),s=sin(vRot);p=mat2(c,-s,s,c)*p;float r=length(p),a;
  if(uSmoke>.5){a=smoothstep(1.,.1,r)*(.35+.65*n(p*2.2+vRot*.3))*.5;}
  else if(vShape>.5){float q=abs(p.x)*abs(p.y);a=smoothstep(.09,0.,q)*smoothstep(1.,.2,r)+smoothstep(.3,0.,r);}
  else a=pow(max(0.,1.-r),2.2)*1.6;
  a*=vTint.a;if(a<.004)discard;
  gl_FragColor=uSmoke>.5?vec4(vTint.rgb,a):vec4(vTint.rgb*a,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** One ring buffer of particles. Motion is solved in the vertex shader; the CPU only writes births. */
class ParticleBuffer {
  constructor(scene, count, smoke) {
    this.count = count; this.head = 0; this.dirty = 0; this.start = 0;
    const g = this.geometry = new THREE.BufferGeometry();
    this.attrs = [['position', 3], ['aVel', 4], ['aLife', 4], ['aTint', 4], ['aForce', 2]].map(([n, k]) => {
      const a = new THREE.BufferAttribute(new Float32Array(count * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a;
    });
    // Unborn slots: long expired, with a positive lifetime. A negative one slips past the age test and blends to infinity.
    for (let i = 0; i < count; i++) this.attrs[2].array.set([-1e4, 1, 0, 0], i * 4);
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
      blending: smoke ? THREE.NormalBlending : THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uScale: { value: 800 }, uSmoke: { value: smoke ? 1 : 0 } },
    });
    this.points = new THREE.Points(g, this.material); this.points.frustumCulled = false; this.points.renderOrder = smoke ? 3 : 6;
    scene.add(this.points);
  }
  spawn(time, x, y, z, vx, vy, vz, drag, life, s0, s1, r, g, b, shape, gravity, swirl) {
    const i = this.head, [p, v, l, t, f] = this.attrs.map((a) => a.array);
    p.set([x, y, z], i * 3); v.set([vx, vy, vz, drag], i * 4); l.set([time, life, s0, s1], i * 4); t.set([r, g, b, shape], i * 4); f.set([gravity, swirl], i * 2);
    this.head = (i + 1) % this.count; this.dirty++;
  }
  flush(time, scale) {
    this.material.uniforms.uTime.value = time; this.material.uniforms.uScale.value = scale;
    if (!this.dirty) return;
    const whole = this.start + this.dirty >= this.count;
    for (const a of this.attrs) { a.clearUpdateRanges(); if (!whole) a.addUpdateRange(this.start * a.itemSize, this.dirty * a.itemSize); a.needsUpdate = true; }
    this.start = this.head; this.dirty = 0;
  }
}

const C = new THREE.Color();
export class Particles {
  constructor(scene) { this.glow = new ParticleBuffer(scene, 9000, false); this.smoke = new ParticleBuffer(scene, 1400, true); this.time = 0; }

  /** Options: n, color, power, speed, up, spread, size, end, life, drag, gravity, swirl, shape, dir, cone, smoke */
  burst(x, y, z, o = {}) {
    const { n = 12, color = 0xffffff, power = 2, speed = 4, up = 1, spread = 0.2, size = 0.35, end = 0, life = 0.6, drag = 2, gravity = 0, swirl = 0, shape = 0, dir = null, cone = 0.5, smoke = false, ring = false } = o;
    C.set(color); const buf = smoke ? this.smoke : this.glow, k = smoke ? 1 : power;
    for (let i = 0; i < n; i++) {
      const a = dir === null ? (ring ? (i / n) * TAU : rand(TAU)) : dir + rand(-cone, cone), s = speed * (ring ? 1 : rand(0.35, 1)), v = rand(0.7, 1.2);
      buf.spawn(this.time, x + rand(-spread, spread), y + rand(-spread, spread), z + rand(-spread, spread),
        Math.sin(a) * s, rand(0.1, 1) * up * (up < 0 ? 1 : s * 0.6 + 0.4), Math.cos(a) * s, drag, life * rand(0.6, 1.1),
        size * rand(0.7, 1.3), end * rand(0.7, 1.3), C.r * k * v, C.g * k * v, C.b * k * v, smoke ? 2 : shape, gravity, swirl);
    }
  }
  update(dt, renderer) { this.time += dt; const s = renderer.domElement.height * 1.45; this.glow.flush(this.time, s); this.smoke.flush(this.time, s); }
}

import * as T from 'three';
import type { Vec2 } from '../../sim/core/math';
import type { StackSource, Rgb } from '../../skins/types';
import { GLOW_START, PALETTE, rgb } from '../palette';
import type { PointLight } from '../PixelPipeline';
import type { StackRenderer } from '../stacks/StackRenderer';
import { UNIT } from '../world/Terrain';

export type DecalKind = 'ring' | 'warn' | 'cracks' | 'swirl' | 'wave' | 'runes' | 'scorch' | 'roots' | 'select' | 'net' | 'pool' | 'arrow' | 'slash' | 'rays' | 'frost' | 'sun' | 'ink';
const KINDS: DecalKind[] = ['ring', 'warn', 'cracks', 'swirl', 'wave', 'runes', 'scorch', 'roots', 'select', 'net', 'pool', 'arrow', 'slash', 'rays', 'frost', 'sun', 'ink'];
/** Something that lasts. `kill` ends it early with a short fade. */
export interface Handle { alive: boolean; kill(): void }

export interface DecalSpec { pos: Vec2 | (() => Vec2); radius: number; kind: DecalKind; a: string; b?: string; life?: number; spin?: number; rot?: number; hold?: boolean }
export interface StackFx {
  source: StackSource; pos: Vec2 | (() => Vec2); y?: number | ((age: number) => number); scale?: number | ((age: number) => number); rot?: number | ((age: number) => number); life: number;
  /** Seconds spent growing slice by slice from the ground, and coming apart at the end. */ grow?: number; fall?: number; ghost?: number; delay?: number;
}
export interface BurstSpec { pos: Vec2; n: number; colors: string[]; speed?: number; up?: number; life?: number; gravity?: number; y?: number; spread?: number; size?: number; inward?: boolean; drag?: number; dir?: number; cone?: number }
export interface BoltSpec { from: Vec2; to: Vec2; y0?: number; y1?: number; colors?: string[]; life?: number; jag?: number; forks?: number }
export interface BeamSpec { pos: Vec2 | (() => Vec2); radius: number; height?: number; a: string; b: string; life: number; fall?: boolean }

const MAXP = 5000, MAXD = 160, MAXB = 60, MAXL = 5000;
const col = (h: string): [number, number, number, number] => { const i = PALETTE.indexOf(h), c = rgb(h); return [c[0] / 255, c[1] / 255, c[2] / 255, i >= GLOW_START ? 1 : 0]; };
const OUT = 'layout(location=0) out vec4 gColor; layout(location=1) out vec4 gInfo;';

interface Decal extends DecalSpec { age: number; dying: number; seed: number }
interface Live { age: number; spec: StackFx; seed: number; dead: boolean }
interface Beam extends BeamSpec { age: number; dead: boolean }
interface Bolt { pts: [number, number, number][][]; age: number; life: number; colors: [number, number, number, number][] }

/** The box of paints skins draw effects with. Every primitive obeys the pixel grid and the palette. */
export class FxKit {
  readonly lights: PointLight[] = [];
  shakeAmount = 0;
  /** A tint thrown over the whole picture for a moment, kept for ultimates. */
  readonly flare = { color: [1, 1, 1] as [number, number, number], amount: 0 };
  focus: Vec2 = { x: 0, y: 0 };
  private readonly decals: Decal[] = []; private readonly stacks: Live[] = []; private readonly beams: Beam[] = []; private readonly bolts: Bolt[] = [];
  private readonly flashes: { pos: Vec2 | (() => Vec2); y: number; c: Rgb; r: number; age: number; life: number }[] = []; private readonly timers: { at: number; fn: () => void }[] = [];
  private time = 0; private pn = 0; private readonly px = { value: 1 }; private readonly res = { value: new T.Vector2(1, 1) };
  /** Tells the kit how large the picture is, so sparks and bolts keep their weight at any sharpness. */
  measure(ppu: number, width: number, height: number): void { this.px.value = Math.max(1, ppu / 20); this.res.value.set(width, height); (this.lines.geometry as T.InstancedBufferGeometry).instanceCount = Math.min(4, Math.max(1, Math.round(ppu / 24))) ** 2; }
  private readonly P = { x: new Float32Array(MAXP * 3), v: new Float32Array(MAXP * 3), c: new Float32Array(MAXP * 4), l: new Float32Array(MAXP), m: new Float32Array(MAXP), g: new Float32Array(MAXP), s: new Float32Array(MAXP), d: new Float32Array(MAXP) };
  private readonly points: T.Points; private readonly decalMesh: T.Mesh; private readonly beamMesh: T.Mesh; private readonly lines: T.LineSegments;
  private readonly da = new Float32Array(MAXD * 16); private readonly ba = new Float32Array(MAXB * 16); private readonly lp = new Float32Array(MAXL * 3); private readonly lc = new Float32Array(MAXL * 4);
  private readonly db: T.InstancedInterleavedBuffer; private readonly bb: T.InstancedInterleavedBuffer;

  constructor(scene: T.Scene, private readonly renderer: StackRenderer, readonly heightAt: (x: number, z: number) => number) {
    const mat = (vertexShader: string, fragmentShader: string, extra: Partial<T.ShaderMaterialParameters> = {}) => new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader, fragmentShader: 'precision highp float;' + OUT + fragmentShader, side: T.DoubleSide, uniforms: { uTime: { value: 0 }, uPx: this.px, uRes: this.res }, ...extra });
    // particles
    const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(this.P.x, 3).setUsage(T.DynamicDrawUsage)); pg.setAttribute('aC', new T.BufferAttribute(this.P.c, 4).setUsage(T.DynamicDrawUsage)); pg.setAttribute('aS', new T.BufferAttribute(this.P.s, 1).setUsage(T.DynamicDrawUsage));
    this.points = new T.Points(pg, mat('in vec4 aC; in float aS; uniform float uPx; flat out vec4 c; void main(){ c=aC; gl_PointSize=ceil(aS*uPx); gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', 'flat in vec4 c; void main(){ gColor=vec4(c.rgb,c.a*.7); gInfo=vec4(c.a>.5?.75:.3,0.,0.,1.); }'));
    // bolts
    const lg = new T.InstancedBufferGeometry(); lg.setAttribute('aO', new T.InstancedBufferAttribute(new Float32Array(Array.from({ length: 16 }, (_, i) => [i % 4, i >> 2]).sort((a, b) => Math.max(...a) - Math.max(...b)).flat()), 2)); lg.instanceCount = 1; lg.setAttribute('position', new T.BufferAttribute(this.lp, 3).setUsage(T.DynamicDrawUsage)); lg.setAttribute('aC', new T.BufferAttribute(this.lc, 4).setUsage(T.DynamicDrawUsage));
    this.lines = new T.LineSegments(lg, mat('in vec4 aC; in vec2 aO; uniform vec2 uRes; flat out vec4 c; void main(){ c=aC; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); gl_Position.xy+=aO*2./uRes; gl_Position.z-=.002; }', 'flat in vec4 c; void main(){ gColor=vec4(c.rgb,1.); gInfo=vec4(.75,0.,0.,1.); }'));
    // decals and beams share a layout: position+radius, kind/progress/rotation/seed, two colours
    const quad = (buf: T.InstancedInterleavedBuffer) => { const g = new T.InstancedBufferGeometry(); g.setAttribute('q', new T.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); ['iP', 'iK', 'iA', 'iB'].forEach((n, i) => g.setAttribute(n, new T.InterleavedBufferAttribute(buf, 4, i * 4))); return g; };
    this.db = new T.InstancedInterleavedBuffer(this.da, 16); this.bb = new T.InstancedInterleavedBuffer(this.ba, 16);
    this.decalMesh = new T.Mesh(quad(this.db), mat(DECAL_V, DECAL_F, { depthWrite: false })); this.beamMesh = new T.Mesh(quad(this.bb), mat(BEAM_V, BEAM_F, { depthWrite: false }));
    this.decalMesh.renderOrder = 5; this.points.renderOrder = 6; this.lines.renderOrder = 7; this.beamMesh.renderOrder = 8;
    for (const m of [this.points, this.lines, this.decalMesh, this.beamMesh]) { m.frustumCulled = false; scene.add(m); }
  }

  // ---- primitives
  private ground(p: Vec2): number { return Math.max(-0.42, this.heightAt(p.x / UNIT, p.y / UNIT)); }
  decal(s: DecalSpec): Handle { const d: Decal = { ...s, age: 0, dying: 0, seed: Math.random() }; if (this.decals.length < MAXD) this.decals.push(d); return { get alive() { return d.dying === 0; }, kill() { if (!d.dying) d.dying = 0.001; } }; }
  stack(s: StackFx): Handle { const l: Live = { age: -(s.delay ?? 0), spec: { ...s }, seed: Math.random(), dead: false }; this.stacks.push(l); return { get alive() { return !l.dead; }, kill() { l.spec.life = Math.min(l.spec.life, Math.max(0, l.age) + (l.spec.fall ?? 0)); } }; }
  beam(s: BeamSpec): Handle { const b: Beam = { ...s, age: 0, dead: false }; if (this.beams.length < MAXB) this.beams.push(b); return { get alive() { return !b.dead; }, kill() { b.life = Math.min(b.life, b.age + 0.15); } }; }
  light(pos: Vec2 | (() => Vec2), c: Rgb, radius: number, life: number, y = 1.2): Handle { const f = { pos, y, c, r: radius, age: 0, life }; this.flashes.push(f); return { get alive() { return f.age < f.life; }, kill() { f.life = Math.min(f.life, f.age + 0.2); } }; }
  after(seconds: number, fn: () => void): void { this.timers.push({ at: this.time + seconds, fn }); }
  shake(amount: number, pos: Vec2): void { const d = Math.hypot(pos.x - this.focus.x, pos.y - this.focus.y); this.shakeAmount = Math.min(9, Math.max(this.shakeAmount, amount * Math.max(0, 1 - d / 1600))); }
  /** Colours the screen, weaker the further it happens from where you look. */
  flash(color: Rgb, amount: number, pos: Vec2): void { const d = Math.hypot(pos.x - this.focus.x, pos.y - this.focus.y), a = Math.min(0.5, amount * Math.max(0, 1 - d / 1500)); if (a > this.flare.amount) { this.flare.amount = a; this.flare.color = [...color]; } }
  burst(s: BurstSpec): void {
    const P = this.P, y0 = this.ground(s.pos) + (s.y ?? 0.4), cs = s.colors.map(col);
    for (let i = 0; i < s.n; i++) {
      const k = this.pn; this.pn = (this.pn + 1) % MAXP; const a = s.dir !== undefined ? s.dir + (Math.random() - 0.5) * (s.cone ?? 1) : Math.random() * 6.283, r = Math.sqrt(Math.random()) * (s.spread ?? 10) / UNIT, v = (s.speed ?? 2.5) * (0.35 + Math.random() * 0.9), life = (s.life ?? 0.6) * (0.5 + Math.random() * 0.8);
      const out = s.inward ? -1 : 1, start = s.inward ? (s.spread ?? 100) / UNIT : r;
      P.x[k * 3] = s.pos.x / UNIT + Math.cos(a) * start; P.x[k * 3 + 1] = y0 + (s.inward ? Math.random() * 1.2 : Math.random() * 0.2); P.x[k * 3 + 2] = s.pos.y / UNIT + Math.sin(a) * start;
      P.v[k * 3] = Math.cos(a) * v * out; P.v[k * 3 + 1] = (s.up ?? 2.5) * (0.4 + Math.random() * 0.9); P.v[k * 3 + 2] = Math.sin(a) * v * out;
      P.c.set(cs[Math.floor(Math.random() * cs.length)], k * 4); P.l[k] = P.m[k] = life; P.g[k] = s.gravity ?? 7; P.s[k] = Math.max(1, Math.round((s.size ?? 1.6) * (0.6 + Math.random() * 0.8))); P.d[k] = s.drag ?? 1.2;
    }
  }
  bolt(s: BoltSpec): void {
    const A: [number, number, number] = [s.from.x / UNIT, this.ground(s.from) + (s.y0 ?? 1), s.from.y / UNIT], B: [number, number, number] = [s.to.x / UNIT, this.ground(s.to) + (s.y1 ?? 1), s.to.y / UNIT], len = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]), jag = s.jag ?? 0.3, pts: [number, number, number][][] = [];
    const path = (a: [number, number, number], b: [number, number, number], n: number, j: number) => { const o: [number, number, number][] = [a]; for (let i = 1; i < n; i++) { const t = i / n; o.push([a[0] + (b[0] - a[0]) * t + (Math.random() - 0.5) * j * 2, a[1] + (b[1] - a[1]) * t + (Math.random() - 0.5) * j * 2, a[2] + (b[2] - a[2]) * t + (Math.random() - 0.5) * j * 2]); } o.push(b); return o; };
    const main = path(A, B, Math.max(3, Math.ceil(len * 2.2)), jag); pts.push(main, path(A, B, Math.max(3, Math.ceil(len * 1.8)), jag * 1.4));
    for (let i = 0; i < (s.forks ?? 2); i++) { const q = main[Math.floor(Math.random() * (main.length - 1))]; pts.push(path(q, [q[0] + (Math.random() - 0.5) * 2.4, q[1] - Math.random() * 1.2, q[2] + (Math.random() - 0.5) * 2.4], 4, jag * 0.7)); }
    this.bolts.push({ pts, age: 0, life: s.life ?? 0.22, colors: (s.colors ?? ['ffffff', '8fd0ff', 'd59bff']).map(col) });
  }

  // ---- frame
  update(dt: number): void {
    this.time += dt; this.shakeAmount = Math.max(0, this.shakeAmount - dt * 14); this.flare.amount = Math.max(0, this.flare.amount - dt * 1.3); this.lights.length = 0;
    for (let i = this.timers.length - 1; i >= 0; i--) if (this.timers[i].at <= this.time) this.timers.splice(i, 1)[0].fn();
    const at = (p: Vec2 | (() => Vec2)): Vec2 => (typeof p === 'function' ? p() : p);
    for (let i = this.flashes.length - 1; i >= 0; i--) { const f = this.flashes[i]; f.age += dt; const k = 1 - f.age / f.life; if (k <= 0) { this.flashes.splice(i, 1); continue; } const p = at(f.pos), s = Math.min(1, k * 2.2) * (0.9 + 0.1 * Math.sin(this.time * 40)); this.lights.push({ x: p.x / UNIT, y: this.ground(p) + f.y, z: p.y / UNIT, radius: f.r, r: f.c[0] * s, g: f.c[1] * s, b: f.c[2] * s }); }
    this.stepParticles(dt);
    let n = 0;
    for (let i = this.decals.length - 1; i >= 0; i--) {
      const d = this.decals[i]; d.age += dt; if (d.dying) d.dying += dt * 4; const life = d.life ?? Infinity; if (d.age >= life || d.dying >= 1) { this.decals.splice(i, 1); continue; }
      const p = at(d.pos), t = life === Infinity ? Math.min(0.5, d.age) : d.age / life, fade = Math.max(d.dying, d.hold ? Math.max(0, 1 - (life - d.age) * 3) : 0);
      this.da.set([p.x / UNIT, this.ground(p) + 0.05, p.y / UNIT, d.radius / UNIT, KINDS.indexOf(d.kind), t, (d.rot ?? 0) + (d.spin ?? 0) * d.age, d.seed + Math.floor(fade * 99) * 2, ...col(d.a), ...col(d.b ?? d.a)], n++ * 16);
    }
    (this.decalMesh.geometry as T.InstancedBufferGeometry).instanceCount = n; this.db.needsUpdate = true; (this.decalMesh.material as T.ShaderMaterial).uniforms.uTime.value = this.time;
    n = 0;
    for (let i = this.beams.length - 1; i >= 0; i--) { const b = this.beams[i]; b.age += dt; if (b.age >= b.life) { b.dead = true; this.beams.splice(i, 1); continue; } const p = at(b.pos); this.ba.set([p.x / UNIT, this.ground(p), p.y / UNIT, b.radius / UNIT, b.height ?? 12, b.age / b.life, b.fall === false ? 0 : 1, 0, ...col(b.a), ...col(b.b)], n++ * 16); }
    (this.beamMesh.geometry as T.InstancedBufferGeometry).instanceCount = n; this.bb.needsUpdate = true; (this.beamMesh.material as T.ShaderMaterial).uniforms.uTime.value = this.time;
    this.stepBolts(dt);
    for (let i = this.stacks.length - 1; i >= 0; i--) {
      const l = this.stacks[i], s = l.spec; l.age += dt; if (l.age < 0) continue; if (l.age >= s.life) { l.dead = true; this.stacks.splice(i, 1); continue; }
      const p = at(s.pos), num = (v: number | ((a: number) => number) | undefined, d: number) => (v === undefined ? d : typeof v === 'number' ? v : v(l.age)), left = s.life - l.age, g = this.ground(p);
      this.renderer.draw(s.source, 'effect', { x: p.x / UNIT, y: g + num(s.y, 0), z: p.y / UNIT, rot: num(s.rot, l.seed * 6.28), frame: 0, scale: num(s.scale, 1), reveal: s.grow ? Math.min(1, l.age / s.grow) : 1, peel: s.fall && left < s.fall ? 1 - left / s.fall : 0, ghost: s.ghost ?? 0 }, g);
    }
  }
  private stepParticles(dt: number): void {
    const P = this.P;
    for (let k = 0; k < MAXP; k++) {
      if (P.l[k] <= 0) { if (P.s[k]) { P.s[k] = 0; P.x[k * 3 + 1] = -999; } continue; }
      P.l[k] -= dt; const f = Math.max(0, 1 - P.d[k] * dt); P.v[k * 3] *= f; P.v[k * 3 + 2] *= f; P.v[k * 3 + 1] -= P.g[k] * dt;
      P.x[k * 3] += P.v[k * 3] * dt; P.x[k * 3 + 1] += P.v[k * 3 + 1] * dt; P.x[k * 3 + 2] += P.v[k * 3 + 2] * dt; if (P.l[k] < P.m[k] * 0.35 && P.s[k] > 1) P.s[k] = 1;
    }
    for (const a of ['position', 'aC', 'aS']) this.points.geometry.attributes[a].needsUpdate = true;
  }
  private stepBolts(dt: number): void {
    let n = 0;
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i]; b.age += dt; if (b.age >= b.life) { this.bolts.splice(i, 1); continue; }
      b.pts.forEach((line, j) => { if (Math.random() < b.age / b.life - 0.25) return; const c = b.colors[Math.min(b.colors.length - 1, j)]; for (let q = 0; q + 1 < line.length; q++) for (const o of j === 0 ? [0, 0.045] : [0]) { if (n + 2 > MAXL) return; for (const e of [line[q], line[q + 1]]) { this.lp.set([e[0] + o, e[1] + o, e[2]], n * 3); this.lc.set(c, n * 4); n++; } } });
    }
    this.lines.geometry.setDrawRange(0, n); this.lines.geometry.attributes.position.needsUpdate = this.lines.geometry.attributes.aC.needsUpdate = true;
  }
}

const DECAL_V = `in vec2 q; in vec4 iP,iK,iA,iB; out vec2 p; flat out vec4 K,A,B; flat out float R; void main(){ K=iK; A=iA; B=iB; R=iP.w; float c=cos(iK.z),s=sin(iK.z); p=q; vec2 w=mat2(c,s,-s,c)*q*iP.w; gl_Position=projectionMatrix*viewMatrix*vec4(iP.x+w.x,iP.y,iP.z+w.y,1.); gl_Position.z-=.006; }`;
const DECAL_F = /* glsl */ `in vec2 p; flat in vec4 K,A,B; flat in float R; uniform float uTime;
float h(vec2 v){return fract(sin(dot(v,vec2(41.3,289.1)))*43758.5);} float n(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float bayer(vec2 v){ ivec2 q=ivec2(v)&3; int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(m[q.y*4+q.x])+.5)/16.; }
vec2 cell(vec2 v){ vec2 g=floor(v),f=fract(v); float a=9.,b=9.; for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 o=vec2(i,j); vec2 r=o+vec2(h(g+o),h(g+o+7.))-f; float d=dot(r,r); if(d<a){b=a;a=d;}else if(d<b)b=d; } return sqrt(vec2(a,b)); }
void main(){ int k=int(K.x+.5); float t=K.y, fade=floor(K.w/2.)/99., seed=fract(K.w); vec2 s=(floor(p*R*24.)+.5)/(R*24.); float r=length(s), a=atan(s.y,s.x), px=1./(R*18.), by=bayer(gl_FragCoord.xy); if(r>1.||by<fade) discard; vec4 c=vec4(0.); float on=0.;
 if(k==0){ float e=1.-(1.-t)*(1.-t); float w=.16*(1.-t)+px; on=step(abs(r-e*(1.-w)),w*(.6+.5*n(vec2(a*4.+seed*9.,t*3.)))); c=abs(r-e*(1.-w))<w*.4?B:A; }
 else if(k==1){ float edge=step(1.-2.*px,r); on=max(edge,max(step(r,t)*step(by,.3),step(abs(r-t),px))); c=edge>.5?B:A; }
 else if(k==2){ vec2 v=cell(s*R*1.1+seed*30.); float e=v.y-v.x, open=smoothstep(0.,.18,t)*(1.-smoothstep(.8,1.,t)); on=step(e,.17*open*(1.2-r))*step(r+n(s*7.+seed*9.)*.3,1.04); c=e<.075*open?B:A; }
 else if(k==3){ float w=fract((a+log(r+.06)*2.6-uTime*3.4)/6.2831*4.); on=step(w,.34)*step(.05,r)*step(by,1.25-r*.7); c=w<.12?B:A; }
 else if(k==4){ float e=t*1.05; float g=floor(r*7.)/7.; on=step(abs(r-e),.13)*step(.32,h(vec2(floor(a*9.+g*31.),g))); c=r>e?B:A; }
 else if(k==5){ float q=mod(a*12./6.2831,1.), rad=step(abs(r-.93),px*1.2)+step(abs(r-.74),px)+step(abs(r-.34),px); float gl=step(.76,r)*step(r,.9)*step(.35,h(floor(vec2(a*30.,r*40.))+floor(seed*50.))); float star=step(abs(cos(a*3.)*r-.3),px*1.3)*step(r,.74); on=min(1.,rad+gl*step(.2,q)*step(q,.8)+star); on*=step(by,min(1.,t*8.)*1.1)*step(by,(1.-t)*5.); c=gl>.5?B:A; }
 else if(k==6){ on=step(r+n(s*5.+seed*20.)*.55,1.)*step(by,.85-r*.5)*step(by,(1.-t)*3.); c=r<.4?B:A; }
 else if(k==7){ float w=abs(sin(a*4.5+sin(r*9.+seed*20.)*.7)), g=smoothstep(0.,.25,t); on=step(w,.16*(1.15-r))*step(r,g)*step(by,(1.-t)*4.); c=w<.05?B:A; }
 else if(k==8){ on=step(1.-1.6*px,r)*(R>1.4?step(.5,fract(a*10./6.2831+uTime*.2)):1.); c=A; }
 else if(k==9){ float w=min(abs(fract(s.x*R*1.2+n(s*3.+floor(uTime*12.))*.5)-.5),abs(fract(s.y*R*1.2+n(s*3.+5.+floor(uTime*12.))*.5)-.5)); on=step(w,.05)*step(.3,h(floor(s*R*2.)+floor(uTime*10.)))+step(1.-2.*px,r); c=B; }
 else if(k==10){ on=step(by,(1.-r)*1.2*min(1.,(1.-t)*3.)); c=r<.35?B:A; }
 else if(k==12){ float sweep=min(1.,t*2.6), lag=clamp((t-.3)*1.5,0.,1.), u=(a+2.1)/4.2; float body=.3*sin(clamp((u-lag)/max(.01,sweep-lag),0.,1.)*3.1416); float e=.93-r; on=step(0.,e)*step(e,body)*step(lag,u)*step(u,sweep)*step(by,1.35-t); c=e<body*.38?B:A; }
 else if(k==13){ float q=fract((a+K.z)/6.2831*9.+n(vec2(floor(a*1.43),seed*9.))*.2), w=.5-abs(q-.5); on=step(.5-.34*(1.-r)*(1.-t)-.04,w)*step(.12,r)*step(r,.25+t*1.4)*step(by,(1.-t)*2.2); c=r<.5?B:A; }
 else if(k==14){ float s6=1.0472, q=abs(mod(a,s6)-s6*.5), x=r*cos(q), y=r*sin(q); float g=min(1.,t*5.), arm=step(y,min(.035,.07/R)+px), twig=step(abs(fract(x*4.)-.5-y*1.6),.1)*step(y,.26*(1.05-x)); on=max(arm,twig)*step(r,g)+step(abs(r-g*.97),px*1.4); on*=step(by,(1.-t)*3.); c=arm>.5?B:A; }
 else if(k==15){ float q=abs(fract(a*12./6.2831)-.5)*2., ray=step(.72,r)*step(r,.74+.24*q*step(.5,fract(a*6./6.2831)+.25))*step(.45,q); on=ray+step(abs(r-.66),px*1.6)+step(abs(r-.5),px)+step(abs(r-.5+.16*cos(a*8.)),px*1.4)*step(.3,r)*step(r,.66); on=min(1.,on)*step(by,min(1.,t*7.)*1.1)*step(by,(1.-t)*4.); c=ray>.5?B:A; }
 else if(k==16){ float e=.62+.36*n(vec2(cos(a),sin(a))*3.2+seed*20.)-max(0.,.25-t)*1.6; on=step(r,e)*step(by,(1.-t)*3.)+step(.86,n(s*16.+seed*7.))*step(r,1.)*step(by,(1.-t)*2.); c=n(s*9.-uTime*.35+seed*5.)>.66?B:A; }
 else { on=step(abs(s.x),.35*(1.-s.y)*step(-.2,s.y))+step(abs(s.x),.12)*step(s.y,-.2); c=A; }
 if(on<.5) discard; gColor=vec4(c.rgb,c.a*.75); gInfo=vec4(c.a>.5?.75:.1,0.,0.,1.); }`;
const BEAM_V = `in vec2 q; in vec4 iP,iK,iA,iB; out vec2 p; flat out vec4 K,A,B; flat out float R; void main(){ K=iK; A=iA; B=iB; R=iP.w; p=vec2(q.x,q.y*.5+.5); vec3 right=vec3(viewMatrix[0][0],0.,viewMatrix[2][0]); vec3 w=vec3(iP.x,iP.y+p.y*iK.x,iP.z)+right*q.x*iP.w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
/** Light arrives as falling slices too. */
const BEAM_F = /* glsl */ `in vec2 p; flat in vec4 K,A,B; flat in float R; uniform float uTime; float h(float n){return fract(sin(n*91.7)*4375.5);}
float bayer(vec2 v){ ivec2 q=ivec2(v)&3; int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(m[q.y*4+q.x])+.5)/16.; }
void main(){ float t=K.y, y=p.y*K.x, x=p.x, w=(t<.12?t/.12:1.-smoothstep(.45,1.,t)); y+=sqrt(max(0.,1.-x*x))*-.35*R; float slice=floor(y*4.+K.z*uTime*46.), wide=w*(.55+.45*h(slice)); float gap=step(.3,fract(y*4.+K.z*uTime*46.)); float core=step(abs(x),wide*.45); if(abs(x)>wide) discard; if(core<.5&&gap<.5) discard; if(core<.5&&bayer(gl_FragCoord.xy)>.62) discard; if(bayer(gl_FragCoord.xy+2.)<smoothstep(.55,1.,p.y)) discard; vec4 c=core>.5?B:A; gColor=vec4(c.rgb,1.); gInfo=vec4(.75,0.,0.,1.); }`;

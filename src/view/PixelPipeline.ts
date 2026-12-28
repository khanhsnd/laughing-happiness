import * as T from 'three';
import { GLOW_START, PALETTE, nearest, rgb } from './palette';
import { FOG_N } from '../sim/systems/Vision';

export interface PointLight { x: number; y: number; z: number; radius: number; r: number; g: number; b: number }
export interface FrameState { flare: { color: readonly number[]; amount: number }; fog: Uint8Array | null; explored: Uint8Array | null; night: number; time: number; lights: PointLight[]; desaturate: number; ambientDay: readonly number[]; ambientNight: readonly number[]; moods: readonly [readonly number[], readonly number[]]; haze: number; /** Outline thickness in pixels. */ stroke: number }
const MAX_LIGHTS = 24;

const QUAD = 'out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const COMPOSE = /* glsl */ `
precision highp float; precision highp sampler2D;
in vec2 vUv; out vec4 o;
uniform sampler2D tColor,tInfo,tDepth,tShadow,tFog,tBloom,tLut; uniform mat4 uInv; uniform vec2 uRes; uniform int uLine; uniform float uHalf,uNight,uTime,uFogOn,uGrey; uniform vec3 uDay,uDark,uM0,uM1; uniform float uHaze; uniform vec4 uFlare;
uniform vec4 uL[${MAX_LIGHTS}], uLc[${MAX_LIGHTS}]; uniform int uLn;
float bayer(ivec2 p){ ivec2 q=p&3; int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(m[q.y*4+q.x])+.5)/16.-.5; }
vec3 world(ivec2 p,float d){ vec4 w=uInv*vec4((vec2(p)+.5)/uRes*2.-1.,d*2.-1.,1.); return w.xyz/w.w; }
vec3 lut(vec3 c){ c=clamp(c,0.,1.); ivec3 i=ivec3(c*31.+.5); return texelFetch(tLut,ivec2(i.b*32+i.r,i.g),0).rgb; }
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy), hi=ivec2(uRes)-1; vec4 c=texelFetch(tColor,p,0), inf=texelFetch(tInfo,p,0); float d=texelFetch(tDepth,p,0).r;
  vec3 w=world(p,d), col=c.rgb; float glow=c.a, by=bayer(p); bool unit=inf.r>.4&&inf.r<.6;
  // outlines: team colour around units, a dark seam where two things overlap
  float cls=0., seam=0.;
  for(int i=0;i<4;i++){ ivec2 q=clamp(p+uLine*ivec2[4](ivec2(1,0),ivec2(-1,0),ivec2(0,1),ivec2(0,-1))[i],ivec2(0),hi); vec4 n=texelFetch(tInfo,q,0); float e=texelFetch(tDepth,q,0).r;
    if(n.r>.4&&n.r<.6&&n.g>.05&&e<d-.0004&&(!unit||abs(n.b-inf.b)>.01)) cls=max(cls,floor(n.g*8.+.5)); else if(e<d-.004&&inf.r>.2) seam=1.; }
  if(glow<.5) col*=1.-.45*seam;
  // light
  float sh=inf.r<.2?texture(tShadow,vUv).r:0.; float half_=smoothstep(-9.,9.,w.x-w.z+by*1.5); vec3 mood=mix(uM0,uM1,half_); if(unit) mood=mix(vec3(1.),mood,.4); vec3 amb=mix(uDay,uDark,uNight)*mood; vec3 lit=amb*(1.-.46*sh);
  for(int i=0;i<uLn;i++){ vec3 v=w-uL[i].xyz; v.y*=.7; float k=1.-length(v)/uL[i].w; if(k>0.){ k=floor(k*k*5.+by+.5)/5.; lit+=uLc[i].rgb*max(0.,k)*(unit?.42:.8); } }
  bool scenery=!unit&&inf.r<.7;
  if(scenery&&glow<.5) col=mix(vec3(dot(col,vec3(.3,.59,.11))),col,inf.r>.23?.58:.74)*(inf.r>.23?.8:.92);
  if(unit){ if(glow<.5){ col=max(vec3(0.),mix(vec3(dot(col,vec3(.3,.59,.11))),col,1.3)); col=(col-.32)*1.1+.36; } lit=clamp(lit,vec3(mix(.96,.84,uNight)),vec3(1.22)); }
  float mist=1.; vec2 fu=w.xz/(uHalf*2.)+.5; if(uFogOn>.5&&inf.r<.7){ vec2 f=texture(tFog,fu).rg; mist=smoothstep(.25,.75,f.r+by*.1); float known=mix(.46,.62,f.g); lit*=mix(known,1.,mist); }
  col=mix(col*lit,col*mix(.55,1.,mist),step(.5,glow));
  if(uHaze>0.&&inf.r<.7&&glow<.5){ vec2 q=floor(w.xz*4.)/4.; float a=sin(q.x*.21+uTime*.11)+sin(q.y*.27-uTime*.08)+sin((q.x+q.y)*.13+uTime*.05)+sin((q.x-q.y)*.41); float h=smoothstep(.4,2.6,a+by*.8)*half_*uHaze*(1.-smoothstep(.2,2.2,w.y))*(unit?.35:1.); col=mix(col,vec3(.13,.2,.25)*mix(1.,.6,uNight),h); }
  if(mist<.99){ float g=dot(col,vec3(.3,.59,.11)); col=mix(mix(col,vec3(g)*vec3(.82,.9,1.),.55),col,mist); }
  if(cls<.5&&!unit&&glow<.5){ float ring=0.; for(int i=0;i<12;i++){ ivec2 q=clamp(p+uLine*ivec2[12](ivec2(2,0),ivec2(-2,0),ivec2(0,2),ivec2(0,-2),ivec2(1,1),ivec2(-1,1),ivec2(1,-1),ivec2(-1,-1),ivec2(2,1),ivec2(-2,1),ivec2(2,-1),ivec2(-2,-1))[i],ivec2(0),hi); vec4 n=texelFetch(tInfo,q,0); if(n.r>.4&&n.r<.6&&n.g>.05&&texelFetch(tDepth,q,0).r<d-.0004) ring=1.; } col*=1.-.72*ring; }
  if(cls>0.&&!(unit&&glow>.5)){ vec3 oc=cls<1.5?vec3(.93,.42,.18):cls<2.5?vec3(.32,.86,.74):cls<3.5?vec3(.05,.04,.06):cls<4.5?vec3(1.,.93,.74):vec3(1.,.35,.24); col=cls>2.5&&cls<3.5?col*.35:mix(col,oc,.85)*mix(1.,.8,uNight); }
  col+=texture(tBloom,vUv).rgb*.75;
  vec2 v=vUv-.5; col*=1.-dot(v,v)*.55; col=mix(col,vec3(dot(col,vec3(.3,.59,.11)))*vec3(.8,.78,.85),uGrey);
  col+=uFlare.rgb*uFlare.a*(.35+col);
  o=vec4(glow>.5&&mist>.99&&uGrey<.5?c.rgb*mix(1.,.93,uNight):unit||cls>.5?clamp(col,0.,1.):mix(lut(col+by*.012),clamp(col,0.,1.),.45),1.);
}`;
const BLUR = 'precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tMap; uniform vec2 uStep; uniform float uFirst; void main(){ vec3 s=vec3(0.); float w=0.; for(int i=-4;i<=4;i++){ vec4 c=texture(tMap,vUv+uStep*float(i)); float k=exp(-float(i*i)/7.); s+=c.rgb*k*mix(1.,c.a,uFirst); w+=k; } o=vec4(s/w,1.); }';
const BLIT = 'precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tMap; void main(){ o=vec4(texture(tMap,vUv).rgb,1.); }';

/** Draws the world small, lights and outlines it, forces it onto the palette, then enlarges it with hard pixels. */
export class PixelPipeline {
  readonly renderer: T.WebGLRenderer;
  width = 640; height = 360;
  /** Screen pixels per game pixel, always whole. */ scale = 3;
  /** Screen pixels per CSS pixel. */ density = 1;
  /** CSS pixels per game pixel: what mouse positions are measured in. */ get css(): number { return this.scale / this.density; }
  private main!: T.WebGLRenderTarget; private shadow!: T.WebGLRenderTarget; private out!: T.WebGLRenderTarget; private bloom!: [T.WebGLRenderTarget, T.WebGLRenderTarget];
  private readonly tri = new T.Mesh(new T.PlaneGeometry(2, 2)); private readonly flat = new T.Scene(); private readonly eye = new T.Camera();
  private readonly compose: T.ShaderMaterial; private readonly blur: T.ShaderMaterial; private readonly blit: T.ShaderMaterial;
  private readonly fogData = new Uint8Array(FOG_N * FOG_N * 2); private readonly fogTex = new T.DataTexture(this.fogData, FOG_N, FOG_N, T.RGFormat);
  bloomOn = true; shadowsOn = true;

  constructor(canvas: HTMLCanvasElement, halfMap: number) {
    this.renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = T.LinearSRGBColorSpace; this.renderer.autoClear = false; this.renderer.setPixelRatio(1);
    this.fogTex.minFilter = this.fogTex.magFilter = T.LinearFilter; this.fogTex.unpackAlignment = 1;
    const m = (fragmentShader: string, uniforms: Record<string, T.IUniform>) => new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: QUAD, fragmentShader, uniforms, depthTest: false, depthWrite: false });
    const v = <V>(value: V) => ({ value });
    this.compose = m(COMPOSE, { tColor: v(null), tInfo: v(null), tDepth: v(null), tShadow: v(null), tFog: v(this.fogTex), tBloom: v(null), tLut: v(lut()), uInv: v(new T.Matrix4()), uRes: v(new T.Vector2()), uHalf: v(halfMap), uNight: v(0), uTime: v(0), uFogOn: v(0), uGrey: v(0), uDay: v(new T.Vector3()), uDark: v(new T.Vector3()), uM0: v(new T.Vector3()), uM1: v(new T.Vector3()), uHaze: v(0), uFlare: v(new T.Vector4()), uLine: v(1),
      uL: v(Array.from({ length: MAX_LIGHTS }, () => new T.Vector4())), uLc: v(Array.from({ length: MAX_LIGHTS }, () => new T.Vector4())), uLn: v(0) });
    this.blur = m(BLUR, { tMap: v(null), uStep: v(new T.Vector2()), uFirst: v(0) }); this.blit = m(BLIT, { tMap: v(null) });
    this.flat.add(this.tri); this.tri.frustumCulled = false;
  }

  /** Every game pixel covers `coarse` screen pixels on a screen 1080 pixels high: 1 is as sharp as the screen can show. */
  resize(cssW: number, cssH: number, density: number, coarse: number): void {
    const w = Math.round(cssW * density), h = Math.round(cssH * density); this.density = density;
    this.scale = Math.max(1, coarse === 1 ? Math.round(h / 1440) : Math.round((h / 1080) * coarse));
    this.width = Math.max(1, Math.ceil(w / this.scale)); this.height = Math.max(1, Math.ceil(h / this.scale));
    this.renderer.setSize(this.width * this.scale, this.height * this.scale, false);
    const s = this.renderer.domElement.style; s.width = `${this.width * this.css}px`; s.height = `${this.height * this.css}px`;
    for (const t of [this.main, this.shadow, this.out, ...(this.bloom ?? [])]) t?.dispose();
    const near = { minFilter: T.NearestFilter, magFilter: T.NearestFilter, generateMipmaps: false } as const, soft = { minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false, depthBuffer: false } as const;
    this.main = new T.WebGLRenderTarget(this.width, this.height, { ...near, count: 2, depthTexture: new T.DepthTexture(this.width, this.height, T.UnsignedIntType) });
    this.shadow = new T.WebGLRenderTarget(this.width, this.height, { ...near, depthBuffer: false }); this.out = new T.WebGLRenderTarget(this.width, this.height, { ...near, depthBuffer: false });
    this.bloom = [0, 1].map(() => new T.WebGLRenderTarget(this.width >> 2, this.height >> 2, soft)) as [T.WebGLRenderTarget, T.WebGLRenderTarget];
  }
  private pass(mat: T.ShaderMaterial, to: T.WebGLRenderTarget | null): void { this.tri.material = mat; this.renderer.setRenderTarget(to); this.renderer.render(this.flat, this.eye); }

  render(scene: T.Scene, cam: T.OrthographicCamera, f: FrameState): void {
    const r = this.renderer;
    r.setRenderTarget(this.main); r.setClearColor(0x0d0b10, 0); r.clear(); cam.layers.set(0); r.render(scene, cam);
    r.setRenderTarget(this.shadow); r.setClearColor(0, 0); r.clear(); if (this.shadowsOn) { cam.layers.set(1); r.render(scene, cam); cam.layers.set(0); }
    const b = this.blur.uniforms;
    if (this.bloomOn) {
      b.tMap.value = this.main.textures[0]; b.uFirst.value = 1; (b.uStep.value as T.Vector2).set(2 / this.width, 0); this.pass(this.blur, this.bloom[0]);
      b.tMap.value = this.bloom[0].texture; b.uFirst.value = 0; (b.uStep.value as T.Vector2).set(0, 2 / this.height); this.pass(this.blur, this.bloom[1]);
    } else { r.setRenderTarget(this.bloom[1]); r.clear(); }
    if (f.fog) { for (let i = 0; i < f.fog.length; i++) { const t = f.fog[i], c = this.fogData[i * 2]; this.fogData[i * 2] = c + Math.sign(t - c) * Math.min(24, Math.abs(t - c)); this.fogData[i * 2 + 1] = f.explored![i]; } this.fogTex.needsUpdate = true; }
    const u = this.compose.uniforms;
    u.tColor.value = this.main.textures[0]; u.tInfo.value = this.main.textures[1]; u.tDepth.value = this.main.depthTexture; u.tShadow.value = this.shadow.texture; u.tBloom.value = this.bloom[1].texture;
    (u.uInv.value as T.Matrix4).multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert(); (u.uRes.value as T.Vector2).set(this.width, this.height);
    u.uNight.value = f.night; u.uTime.value = f.time; u.uFogOn.value = f.fog ? 1 : 0; u.uGrey.value = f.desaturate; (u.uDay.value as T.Vector3).fromArray(f.ambientDay as number[]); (u.uDark.value as T.Vector3).fromArray(f.ambientNight as number[]); (u.uM0.value as T.Vector3).fromArray(f.moods[0] as number[]); (u.uM1.value as T.Vector3).fromArray(f.moods[1] as number[]); u.uHaze.value = f.haze; (u.uFlare.value as T.Vector4).set(f.flare.color[0], f.flare.color[1], f.flare.color[2], f.flare.amount); u.uLine.value = f.stroke;
    const n = Math.min(MAX_LIGHTS, f.lights.length); u.uLn.value = n;
    for (let i = 0; i < n; i++) { const l = f.lights[i]; (u.uL.value as T.Vector4[])[i].set(l.x, l.y, l.z, l.radius); (u.uLc.value as T.Vector4[])[i].set(l.r, l.g, l.b, 0); }
    this.pass(this.compose, this.out); this.blit.uniforms.tMap.value = this.out.texture; this.pass(this.blit, null);
  }
}
/** Shadows drift towards these otherwise, and the whole world turns purple. */
const VIOLET = ['2a1c33', '3a2844', '4b3455', '614768', '775a7c', '907290', 'a98aa5'].map((h) => PALETTE.indexOf(h));
function lut(): T.DataTexture {
  const d = new Uint8Array(1024 * 32 * 4), all = PALETTE.map(rgb);
  for (let b = 0; b < 32; b++) for (let g = 0; g < 32; g++) for (let r = 0; r < 32; r++) {
    const R = (r / 31) * 255, G = (g / 31) * 255, B = (b / 31) * 255; let i = nearest(R, G, B); const dist = (k: number) => { const [x, y, z] = all[k]; return 0.36 * (R - x) ** 2 + 0.44 * (G - y) ** 2 + 0.2 * (B - z) ** 2; };
    for (const k of VIOLET) if (k === i) { let o = 0; for (let j = 1; j < GLOW_START; j++) if (!VIOLET.includes(j) && dist(j) < dist(o)) o = j; if (dist(o) < dist(i) * 2.2 + 60) i = o; }
    d.set([...all[i], 255], (g * 1024 + b * 32 + r) * 4);
  }
  const t = new T.DataTexture(d, 1024, 32); t.needsUpdate = true; return t;
}

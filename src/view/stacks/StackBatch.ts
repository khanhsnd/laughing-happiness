import * as T from 'three';
import { PALETTE, GLOW_START, rgb } from '../palette';
import { RECT, type PackedStack } from './PackedStack';


export interface StackInstance {
  x: number; y: number; z: number; rot: number; frame: number; scale: number;
  /** 0 whole, 1 scattered: slices slide apart and fall. */
  peel?: number;
  /** Share of slices shown, from the ground up. */
  reveal?: number;
  /** 0..1 white flash. */ flash?: number;
  /** 0..1 dithered away. */ ghost?: number;
  /** Outline class: 0 none, 1 Mountain, 2 Deep, 3 neutral, 4 player. */ outline?: number;
  /** Colour washed over the stack, and how much. */ tint?: readonly [number, number, number]; wash?: number;
  /** Stretches the height. Above 1 undoes the squash of looking down, so faces and chests show. */ tall?: number;
  /** Sideways lean per slice, for wind and impact. */ leanX?: number; leanZ?: number;
}

let paletteTexture: T.DataTexture | null = null;
function palette(): T.DataTexture {
  if (paletteTexture) return paletteTexture;
  const d = new Uint8Array(256 * 4); PALETTE.forEach((h, i) => d.set([...rgb(h), i >= GLOW_START ? 255 : 0], (i + 1) * 4));
  paletteTexture = new T.DataTexture(d, 256, 1); paletteTexture.needsUpdate = true;
  return paletteTexture;
}
const STRIDE = 17;

const VERT = /* glsl */ `
in vec3 slab; in vec4 iPos, iA, iB, iC; in float iTall;
uniform float uSize, uLayers, uVoxel, uTime; uniform highp isampler2D uRects;
flat out ivec4 vHere, vAbove; flat out ivec4 vSpot;
flat out float vLayer, vFrame, vFlash, vGhost, vOutline, vSeed; flat out vec4 vTint; flat out vec2 vLight, vNear; out vec2 vUv; out float vUp;
float h1(float n){return fract(sin(n*91.17)*43758.55);}
void main(){
  float L=slab.z, vx=uVoxel*iA.y, s=iPos.w; int k=int(iA.x*uLayers+L+.5), W=1024;
  vHere=texelFetch(uRects,ivec2((k*2)%W,(k*2)/W),0); vSpot=ivec4(texelFetch(uRects,ivec2((k*2+1)%W,(k*2+1)/W),0).xy,0,0); vAbove=ivec4(0);
  if(L+1.<uLayers){ int j=k+1; vAbove=texelFetch(uRects,ivec2((j*2)%W,(j*2)/W),0); vSpot.zw=texelFetch(uRects,ivec2((j*2+1)%W,(j*2+1)/W),0).xy; }
  vec2 cell=vec2(vHere.xy)+slab.xy*vec2(vHere.zw); vec2 fwd=vec2(cos(s),sin(s)), side=vec2(fwd.y,-fwd.x);
  vec2 p=(cell-.5*uSize)*vx; float peel=iA.z, up=(L+.5)*vx*iTall;
  vec2 xz=side*p.x+fwd*p.y; float y=up;
  if(peel>0.){ // slices slide off the stack, top ones first
    float pk=clamp(peel*1.8-(1.-L/uLayers)*.8,0.,1.), a=h1(L+iPos.x)*6.283; xz+=vec2(cos(a),sin(a))*pk*(.5+h1(L*3.1)*1.6); y=mix(up,.04+h1(L*7.)*.1,pk*pk); float r=(h1(L*5.)-.5)*pk*3.; xz=mat2(cos(r),-sin(r),sin(r),cos(r))*xz; }
  xz+=iC.xy*L*vx;
  if(L>=iA.w*uLayers||vHere.z==0) y=-9999.;
  vLayer=L; vFrame=iA.x; vFlash=iB.x; vGhost=iB.y; vOutline=iB.z; vSeed=fract(iPos.x*7.13+iPos.z*3.77); vUv=cell; vUp=L/uLayers;
  float t=iC.w; vTint=vec4(floor(t/65536.)/255.,mod(floor(t/256.),256.)/255.,mod(t,256.)/255.,iB.w);
  vec2 l=vec2(-.8,-.6); vLight=vec2(dot(l,side),dot(l,fwd)); vNear=iTall>1.01?vec2(side.y,fwd.y):vec2(0.);
#ifdef SHADOW
  vec3 w=vec3(iPos.x+xz.x+y*.62,iC.z+.03,iPos.z+xz.y+y*.34);
#else
  vec3 w=vec3(iPos.x+xz.x,iPos.y+y,iPos.z+xz.y);
#endif
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`;
const FRAG = /* glsl */ `
precision highp float; precision highp sampler2D;
uniform sampler2D uSheet, uPalette; uniform float uSize, uLayers, uKind;
flat in ivec4 vHere, vAbove; flat in ivec4 vSpot;
flat in float vLayer, vFrame, vFlash, vGhost, vOutline, vSeed; flat in vec4 vTint; flat in vec2 vLight, vNear; in vec2 vUv; in float vUp;
#ifdef SHADOW
out vec4 gColor;
#else
layout(location=0) out vec4 gColor; layout(location=1) out vec4 gInfo;
#endif
float pick(ivec2 t, ivec4 r, ivec2 o){ t-=r.xy; if(t.x<0||t.y<0||t.x>=r.z||t.y>=r.w) return 0.; return floor(texelFetch(uSheet,o+t,0).r*255.+.5); }
float here(vec2 t){ return pick(ivec2(t),vHere,vSpot.xy); }
float above(vec2 t){ return pick(ivec2(t),vAbove,vSpot.zw); }
float bayer(vec2 p){ ivec2 q=ivec2(p)&3; int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(m[q.y*4+q.x])+.5)/16.; }
void main(){
  vec2 t=floor(vUv); float c=here(t); if(c<.5) discard;
  if(vGhost>0.&&bayer(gl_FragCoord.xy)<vGhost) discard;
#ifdef SHADOW
  gColor=vec4(1.);
#else
  // Stretched slices leave gaps that show the inside. Paint those with the skin in front of them.
  if(vNear!=vec2(0.)&&above(t)>.5){ vec2 k=floor(vNear*1.3+.5); for(int i=0;i<2;i++){ float f=here(t+k); if(f<.5) break; t+=k; c=f; } }
  vec4 ink=texelFetch(uPalette,ivec2(int(c),0),0); vec3 col=ink.rgb;
  vec2 st=vec2(abs(vLight.x)>.38?sign(vLight.x):0.,abs(vLight.y)>.38?sign(vLight.y):0.);
  bool top=above(t)<.5, lit=here(t+st)<.5, dark=here(t-st)<.5;
  float shade=top?1.13:lit?.98:dark?.55:.76; shade*=mix(.74,1.06,smoothstep(0.,.7,vUp));
  if(ink.a<.5) col*=shade*(uKind<.3?.62:1.);
  col=mix(col,vTint.rgb*(ink.a>.5?1.:shade),vTint.a*(ink.a>.5?.4:1.)); col=mix(col,vec3(1.,.97,.88),vFlash);
  gColor=vec4(col,ink.a>.5?.9:0.); gInfo=vec4(uKind,vOutline/8.,vSeed,1.);
#endif
}`;

/** Draws every instance of one stack in a single call: a pile of flat slices per instance. */
export class StackBatch {
  readonly mesh: T.Mesh; readonly shadow: T.Mesh;
  private readonly geometry: T.InstancedBufferGeometry; private readonly buffer: T.InstancedInterleavedBuffer; private data: Float32Array;
  private count = 0;

  constructor(readonly stack: PackedStack, private capacity: number, kind: 'unit' | 'prop' | 'effect' = 'unit') {
    const { size, layers, frames } = stack, tex = new T.DataTexture(stack.atlas, stack.width, stack.height, T.RedFormat); tex.unpackAlignment = 1; tex.needsUpdate = true;
    const total = layers * frames, rows = Math.ceil((total * 2) / 1024), table = new Int16Array(1024 * rows * 4); for (let k = 0; k < total; k++) { const o = k * RECT, R = stack.rects; table.set([R[o], R[o + 1], R[o + 2], R[o + 3], R[o + 4], R[o + 5], 0, 0], k * 8); }
    const rects = new T.DataTexture(table, 1024, rows, T.RGBAIntegerFormat, T.ShortType); rects.internalFormat = 'RGBA16I'; rects.unpackAlignment = 2; rects.needsUpdate = true;

    const slab = new Float32Array(layers * 12), idx: number[] = [];
    // The vertex shader fits each slice to what is drawn on it. The top ones go first so they hide the rest cheaply.
    for (let l = layers - 1; l >= 0; l--) { const v = l * 4; slab.set([0, 0, l, 1, 0, l, 1, 1, l, 0, 1, l], l * 12); idx.push(v, v + 1, v + 2, v, v + 2, v + 3); }
    const g = (this.geometry = new T.InstancedBufferGeometry()); g.setAttribute('slab', new T.BufferAttribute(slab, 3)); g.setIndex(idx);
    this.data = new Float32Array(capacity * STRIDE); this.buffer = new T.InstancedInterleavedBuffer(this.data, STRIDE); this.buffer.setUsage(T.DynamicDrawUsage);
    ['iPos', 'iA', 'iB', 'iC'].forEach((n, i) => g.setAttribute(n, new T.InterleavedBufferAttribute(this.buffer, 4, i * 4))); g.setAttribute('iTall', new T.InterleavedBufferAttribute(this.buffer, 1, 16));
    const uniforms = { uSheet: { value: tex }, uPalette: { value: palette() }, uSize: { value: size }, uLayers: { value: layers }, uRects: { value: rects }, uVoxel: { value: stack.voxel }, uTime: { value: 0 }, uKind: { value: { prop: 0.25, unit: 0.5, effect: 0.75 }[kind] } };
    const make = (defines: Record<string, string>) => new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VERT, fragmentShader: FRAG, uniforms, side: T.DoubleSide, defines });
    this.mesh = new T.Mesh(g, make({})); this.shadow = new T.Mesh(g, make({ SHADOW: '1' })); (this.shadow.material as T.ShaderMaterial).depthTest = false;
    this.shadow.layers.set(1);
    for (const m of [this.mesh, this.shadow]) m.frustumCulled = false;
    if (kind === 'effect') this.shadow.visible = false;
  }
  begin(): void { this.count = 0; }
  push(i: StackInstance, ground = i.y): void {
    if (this.count >= this.capacity) return;
    const t = i.tint;
    this.data.set([i.x, i.y, i.z, i.rot, i.frame, i.scale, i.peel ?? 0, i.reveal ?? 1, i.flash ?? 0, i.ghost ?? 0, i.outline ?? 0, i.wash ?? 0, i.leanX ?? 0, i.leanZ ?? 0, ground, t ? t[0] * 65536 + t[1] * 256 + t[2] : 0, i.tall ?? 1], this.count++ * STRIDE);
  }
  end(): void {
    this.geometry.instanceCount = this.count; this.mesh.visible = this.count > 0;
    if (this.count) { this.buffer.clearUpdateRanges(); this.buffer.addUpdateRange(0, this.count * STRIDE); this.buffer.needsUpdate = true; }
  }
  /** World height of the whole stack at scale 1. */
  get height(): number { return this.stack.layers * this.stack.voxel; }
}

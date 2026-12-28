import * as T from 'three';
import type { MapDefinition } from '../../sim/map/MapDefinition';
import type { MapSkin } from '../../skins/types';
import { rgb } from '../palette';

export const UNIT = 80;
const N = 512, MARGIN = 12, STEP = 0.24;
export const WATER_Y = -0.42;

const NOISE = 'float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}';

/**
 * Builds ground for any MapDefinition: it only asks where units may walk, how high the land is and where the lanes run.
 * Land is cut into terraces, so cliffs show their layers.
 */
export class Terrain {
  readonly group = new T.Group();
  private readonly height = new Float32Array(N * N);
  private readonly span: number;
  private readonly waterMat: T.ShaderMaterial;

  constructor(readonly map: MapDefinition, skin: MapSkin) {
    const half = map.half / UNIT + MARGIN; this.span = half * 2;
    const elev = new Float32Array(N * N), walk = new Float32Array(N * N), px = new Uint8Array(N * N * 4), at = (i: number) => ((i + 0.5) / N) * this.span - half;
    const lane = Object.values(map.lanes), seg = (x: number, y: number) => { let b = 1e9; for (const l of lane) for (let i = 0; i + 1 < l.length; i++) { const a = l[i], c = l[i + 1], vx = c.x - a.x, vy = c.y - a.y, t = Math.max(0, Math.min(1, ((x - a.x) * vx + (y - a.y) * vy) / (vx * vx + vy * vy))); b = Math.min(b, Math.hypot(x - a.x - vx * t, y - a.y - vy * t)); } return b; };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const p = { x: at(i) * UNIT, y: at(j) * UNIT }; elev[j * N + i] = map.elevation(p); walk[j * N + i] = map.isWalkable(p) ? 1 : 0; }
    const blur = (src: Float32Array, r: number) => { let a = src; for (const [dx, dy] of [[1, 0], [0, 1]]) { const b = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let s = 0; for (let k = -r; k <= r; k++) s += a[Math.max(0, Math.min(N - 1, j + dy * k)) * N + Math.max(0, Math.min(N - 1, i + dx * k))]; b[j * N + i] = s / (2 * r + 1); } a = b; } return a; };
    const e = blur(elev, 3), w = blur(walk, 2);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i, x = at(i), z = at(j), bump = Math.sin(x * 0.7) * Math.cos(z * 0.6) * 0.1, base = e[k] < 1 ? (e[k] - 1) * 0.85 : (e[k] - 1) * 1.15;
      const wild = (1 - w[k]) * (0.55 + bump * 1.5) * (e[k] > 0.8 ? 1 : 0.6);
      this.height[k] = base + wild;
      const road = Math.max(0, 1 - seg(x * UNIT, z * UNIT) / 330), side = 1 / (1 + Math.exp(-(x - z) * 0.28));
      px.set([Math.max(0, Math.min(255, (this.height[k] + 2) * 60)), road * 255, w[k] * 255, side * 255], k * 4);
    }
    const mask = new T.DataTexture(px, N, N); mask.minFilter = mask.magFilter = T.LinearFilter; mask.needsUpdate = true;
    this.group.add(this.ground(mask, skin, half)); this.waterMat = this.water(mask, skin, half);
  }

  /** Ground height under a world point, after terracing. */
  heightAt(x: number, z: number): number {
    const u = ((x + this.span / 2) / this.span) * N - 0.5, v = ((z + this.span / 2) / this.span) * N - 0.5, i = Math.max(0, Math.min(N - 2, Math.floor(u))), j = Math.max(0, Math.min(N - 2, Math.floor(v))), f = Math.max(0, Math.min(1, u - i)), g = Math.max(0, Math.min(1, v - j)), H = this.height, k = j * N + i;
    return terrace((H[k] * (1 - f) + H[k + 1] * f) * (1 - g) + (H[k + N] * (1 - f) + H[k + N + 1] * f) * g);
  }

  private ground(mask: T.Texture, skin: MapSkin, half: number): T.Group {
    const CH = 12, Q = 34, size = this.span / CH, g = new T.Group(), ramps = [skin.ground.mountain, skin.ground.deep, skin.ground.road, skin.ground.bed, skin.ground.cliff, skin.ground.base[0], skin.ground.base[1]];
    const d = new Uint8Array(8 * 8 * 4); ramps.forEach((r, j) => { for (let i = 0; i < 8; i++) d.set([...rgb(r[Math.min(r.length - 1, Math.floor((i / 8) * r.length))]), 255], (j * 8 + i) * 4); });
    const ramp = new T.DataTexture(d, 8, 8); ramp.needsUpdate = true; const b = this.map.ancients;
    const mat = new T.ShaderMaterial({
      glslVersion: T.GLSL3, side: T.DoubleSide, uniforms: { tMask: { value: mask }, tRamp: { value: ramp }, uHalf: { value: half }, uBase: { value: new T.Vector4(b[0].x / UNIT, b[0].y / UNIT, b[1].x / UNIT, b[1].y / UNIT) } },
      vertexShader: 'out vec3 w; void main(){ w=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: /* glsl */ `precision highp float; in vec3 w; layout(location=0) out vec4 gColor; layout(location=1) out vec4 gInfo; uniform sampler2D tMask,tRamp; uniform float uHalf; uniform vec4 uBase; ${NOISE}
      vec3 ramp(float r,float v){ return texelFetch(tRamp,ivec2(int(clamp(v,0.,.999)*8.),int(r)),0).rgb; }
      void main(){
        vec2 s=(floor(w.xz*16.)+.5)/16.; vec4 m=texture(tMask,s/(uHalf*2.)+.5); vec3 n=normalize(cross(dFdx(w),dFdy(w))); float up=abs(n.y);
        float big=vn(s*.35), mid=vn(s*1.7), fine=h2(s*16.), side=step(.5,m.a+(mid-.5)*.5);
        vec3 col;
        if(up<.55){ // cliff faces show their layers
          float y=floor(w.y*16.)/16.; float band=fract(y*2.1+vn(vec2(s.x*.3+s.y*.3,y))*.7); col=ramp(4.,band)*(.55+.35*step(.5,fract(y*8.))); col=mix(col,col*vec3(.75,1.05,1.05),side); }
        else {
          float v=.08+big*.5+mid*.3+(fine>.93?.16:fine<.06?-.14:0.); col=ramp(side,v);
          float edge=smoothstep(.0,.5,m.g+(mid-.5)*.34);
          if(edge>.5){ // paving: worn slabs of uneven size
            vec2 q=s*vec2(1.15,1.15); q=mat2(.82,.57,-.57,.82)*q; q.x+=floor(q.y)*.37; vec2 c=floor(q), f=fract(q); float gap=step(.9,max(f.x,f.y)), k=h2(c); float worn=step(.27,k+m.g*.3);
            vec3 slab=ramp(2.,.22+k*.42+(fine>.9?.12:0.)+(vn(s*2.6)-.5)*.2+(f.y<.12||f.x<.12?.2:0.)); col=mix(col*.85,mix(slab,ramp(2.,.0),gap),worn); }
          float bd=min(length(s-uBase.xy),length(s-uBase.zw)); if(bd<27.5&&m.b>.6){ float t=step(length(s-uBase.zw),length(s-uBase.xy)); vec2 c=t>.5?uBase.zw:uBase.xy; float r=length(s-c), a=atan(s.y-c.y,s.x-c.x), ring=floor(r/1.7); float cut=step(.93,fract(r/1.7))+step(.95,fract(a*ring*.55+ring*.5)); float k=h2(vec2(ring,floor(a*ring*.55+ring*.5))); col=ramp(5.+t,.12+k*.42+(vn(s*2.)-.5)*.24+(fine>.93?.1:0.)); if(cut>.5) col=ramp(5.+t,0.); if(mod(ring,5.)<.5) col=ramp(5.+t,.66+k*.12); }
          float wet=step(w.y,${(WATER_Y + 0.16).toFixed(2)}); col=mix(col,ramp(3.,big*.4+mid*.35+fine*.25),wet);
          col*=mix(.6,1.,smoothstep(.2,.85,m.b));
        }
        gColor=vec4(col,0.); gInfo=vec4(up<.55?.21:0.,0.,0.,1.);
      }` });
    for (let cj = 0; cj < CH; cj++) for (let ci = 0; ci < CH; ci++) {
      const pos: number[] = [], idx: number[] = [];
      for (let j = 0; j <= Q; j++) for (let i = 0; i <= Q; i++) { const x = -half + (ci + i / Q) * size, z = -half + (cj + j / Q) * size; pos.push(x, this.heightAt(x, z), z); }
      for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) { const a = j * (Q + 1) + i; idx.push(a, a + Q + 1, a + 1, a + 1, a + Q + 1, a + Q + 2); }
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); g.add(new T.Mesh(geo, mat));
    }
    return g;
  }

  private water(mask: T.Texture, skin: MapSkin, half: number): T.ShaderMaterial {
    const c = skin.water.map((h) => new T.Vector3(...rgb(h).map((x) => x / 255)));
    const mat = new T.ShaderMaterial({
      glslVersion: T.GLSL3, uniforms: { tMask: { value: mask }, uHalf: { value: half }, uTime: { value: 0 }, uC: { value: c } }, vertexShader: 'out vec3 w; void main(){ w=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: /* glsl */ `precision highp float; in vec3 w; layout(location=0) out vec4 gColor; layout(location=1) out vec4 gInfo; uniform sampler2D tMask; uniform float uHalf,uTime; uniform vec3 uC[5]; ${NOISE}
      void main(){ vec2 s=(floor(w.xz*16.)+.5)/16.; float h=texture(tMask,s/(uHalf*2.)+.5).r*255./60.-2., deep=${WATER_Y.toFixed(2)}-h; if(deep<-.02) discard;
        float T_=floor(uTime*8.)/8.; vec2 f=vec2(T_*.35,T_*.35); float a=vn(s*1.1+f), b=vn(s*1.6-f*.7+9.), v=abs(a-b);
        vec3 col=deep>.3?uC[0]:uC[1]; if(v<.045) col=uC[2]; if(v<.02&&h2(floor(s*3.)+floor(T_*2.))>.5) col=uC[3];
        float foam=deep+sin(T_*1.6+vn(s*.8)*7.)*.05; if(foam<.1) col=foam<.05?uC[4]:uC[2];
        if(deep<.24&&mod(floor(s.x*16.)+floor(s.y*16.),2.)<.5&&foam>.1) discard;
        gColor=vec4(col,0.); gInfo=vec4(.0,0.,0.,1.); }` });
    const geo = new T.PlaneGeometry(half * 2, half * 2); geo.rotateX(-Math.PI / 2); geo.translate(0, WATER_Y, 0); this.group.add(new T.Mesh(geo, mat));
    return mat;
  }
  update(time: number): void { this.waterMat.uniforms.uTime.value = time; }
}
function terrace(h: number): number { const k = h / STEP, i = Math.floor(k), f = k - i, s = Math.max(0, Math.min(1, (f - 0.38) / 0.24)); return (i + s) * STEP; }

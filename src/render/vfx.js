import * as THREE from 'three';
import { rand, clamp } from '../core/math.js';

/** Shapes understood by the effect shader. */
export const FX = { RING: 0, WARN_CIRCLE: 1, SIGIL: 2, SLASH: 3, SCORCH: 4, WARN_CONE: 5, WARN_LINE: 6, PILLAR: 7, DOME: 8, BEAM: 9, VORTEX: 10, FROST: 11 };

const VERT = 'varying vec2 vUv;varying vec3 vN,vV;void main(){vUv=uv;vec4 m=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-m.xyz;gl_Position=projectionMatrix*m;}';
const FRAG = `
uniform float uT,uTime,uSeed,uP,uAlpha;uniform int uMode;uniform vec3 uColor;varying vec2 vUv;varying vec3 vN,vV;
float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fb(vec2 p){return n(p)*.55+n(p*2.1+3.)*.3+n(p*4.3+7.)*.15;}
float ln(float v,float w){return smoothstep(w,0.,abs(v));}
float vor(vec2 p){vec2 g=floor(p),f=fract(p);float a=9.,b=9.;for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){vec2 o=vec2(i,j);float d=length(o+vec2(h(g+o),h(g+o+9.))-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return b-a;}
void main(){
  vec2 p=vUv*2.-1.;float r=length(p),a=atan(p.x,p.y),v=0.,hot=0.,out1=1.-uT;
  if(uMode==0){float R=1.-pow(1.-uT,3.);float nz=fb(vec2(a*3.,uSeed+r*4.));v=(smoothstep(.16*out1+.02,0.,abs(r-R*.93))*(.6+nz)+smoothstep(R,R-.5,r)*step(r,R)*.12)*out1*1.6;hot=v*.4;}
  else if(uMode==1){if(r>1.)discard;v=ln(r-.97,.03)*1.5+smoothstep(.5,1.,r)*.22+step(r,uT)*(.22+.25*smoothstep(uT-.2,uT,r));v*=.75+.25*sin(uTime*14.);}
  else if(uMode==2){if(r>1.)discard;float s=a+uTime*.35,s2=a-uTime*.6;
    v=ln(r-.96,.015)+ln(r-.8,.01)+ln(r-.45,.012);
    v+=step(.55,fract(s*24./6.2832))*step(.83,r)*step(r,.92)*step(.35,h(vec2(floor(s*24./6.2832),uSeed)));
    float k=6.2832/3.;float q=cos(mod(s2,k)-k/2.)*r,q2=cos(mod(s2+k/2.,k)-k/2.)*r;v+=(ln(q-.4,.012)+ln(q2-.4,.012))*step(r,.8);
    v+=smoothstep(1.,0.,r)*.12;v*=smoothstep(0.,.12,uT)*smoothstep(1.,.75,uT);}
  else if(uMode==3){float head=mix(-uP,uP+.5,min(1.,uT*1.7)),tail=head-a;
    float body=smoothstep(0.,.05,tail)*smoothstep(uP*1.7,0.,tail)*step(-uP,a);
    float band=smoothstep(.38,.92,r)*smoothstep(1.,.95,r);float st=.55+.75*n(vec2(r*26.,a*2.+uSeed));
    v=body*band*st*smoothstep(1.,.45,uT)*2.6;hot=body*smoothstep(.82,.95,r)*smoothstep(1.,.95,r)*out1*2.;}
  else if(uMode==4){float c=smoothstep(.09,0.,vor(p*3.2+uSeed));v=c*smoothstep(1.,.2,r)*(1.-uT)*(1.3+n(p*5.+uTime))+smoothstep(.8,0.,r)*pow(1.-uT,4.)*.9;}
  else if(uMode==5){if(r>1.||abs(a)>uP)discard;v=.14+ln(r-.98,.025)+ln((uP-abs(a))*r,.03)+step(r,uT)*.32;}
  else if(uMode==6){vec2 q=vUv;v=.12+smoothstep(.06,0.,min(q.x,1.-q.x))*.9+step(q.y,uT)*.32;}
  else if(uMode==7){float y=vUv.y;float s=fb(vec2(vUv.x*9.+uSeed,y*2.5-uTime*3.2));float f=pow(abs(dot(normalize(vN),normalize(vV))),1.6);
    v=f*pow(max(0.,1.-y),1.5)*(.45+1.3*s)*smoothstep(1.,.5,uT)*smoothstep(0.,.08,uT)*uP*.62*smoothstep(0.,.07,y);hot=f*f*pow(max(0.,1.-y),3.)*.35*v;}
  else if(uMode==8){float f=pow(max(0.,1.-abs(dot(normalize(vN),normalize(vV)))),2.2);v=f*(.55+fb(vUv*vec2(16.,9.)+uTime*.8)*1.2)*out1*1.9;}
  else if(uMode==9){float e=abs(vUv.x*2.-1.);v=(smoothstep(1.,0.,e)*.6+smoothstep(.35,0.,e)*2.2)*out1*uP;hot=smoothstep(.35,0.,e)*out1;}
  else if(uMode==10){if(r>1.)discard;float s=a*3.+log(r+.05)*6.+uTime*5.;v=(.4+fb(vec2(s,r*5.-uTime)))*smoothstep(.12,.5,r)*smoothstep(1.,.55,r)*1.9;v+=ln(r-.2,.05)*2.;v*=smoothstep(0.,.1,uT)*smoothstep(1.,.85,uT);}
  else {float c=smoothstep(.07,0.,vor(p*5.+uSeed));v=(c*.9+.25*fb(p*6.+uSeed))*smoothstep(1.,.55,r+n(p*4.+uSeed)*.3)*smoothstep(0.,.1,uT)*smoothstep(1.,.6,uT);}
  v*=uAlpha;if(v<.003)discard;
  gl_FragColor=vec4((uColor*v+vec3(1.)*hot*uAlpha*.7)*.8,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function groundQuad(z0 = -1) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, z0, 1, 0, z0, 1, 0, 1, -1, 0, 1], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 2, 1, 0, 3, 2]);
  return g;
}

/** Short-lived shader effects, drawn from one program and recycled through a pool. */
export class Vfx {
  constructor(stage, particles, audio) {
    this.stage = stage; this.particles = particles; this.audio = audio; this.live = []; this.free = []; this.time = 0;
    const tube = new THREE.CylinderGeometry(1, 1, 1, 28, 1, true); tube.translate(0, 0.5, 0);
    this.geo = { quad: groundQuad(), strip: groundQuad(0), tube, ball: new THREE.SphereGeometry(1, 28, 18) };
    this.base = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uT: { value: 0 }, uTime: { value: 0 }, uSeed: { value: 0 }, uP: { value: 1 }, uAlpha: { value: 1 }, uMode: { value: 0 }, uColor: { value: new THREE.Color() } },
    });
  }

  /** Returns a handle: move it through handle.mesh, end it early with handle.t = handle.dur. */
  spawn(mode, geometry, x, y, z, sx, sy, sz, { color = 0xffffff, dur = 0.5, yaw = 0, p = 1, alpha = 1, update = null, loop = false } = {}) {
    const mesh = this.free.pop() ?? new THREE.Mesh(this.geo.quad, this.base.clone());
    mesh.geometry = geometry; mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz); mesh.rotation.set(0, yaw, 0); mesh.renderOrder = 4; mesh.frustumCulled = false;
    const u = mesh.material.uniforms; u.uMode.value = mode; u.uColor.value.set(color); u.uP.value = p; u.uAlpha.value = alpha; u.uSeed.value = rand(50); u.uT.value = 0;
    const fx = { mesh, u, t: 0, dur, update, loop, alpha };
    this.live.push(fx); this.stage.scene.add(mesh);
    return fx;
  }
  ground(mode, x, z, r, o) { return this.spawn(mode, this.geo.quad, x, 0.06 + rand(0.05), z, r, 1, r, o); }
  ring(x, z, r, color, dur = 0.5) { return this.ground(FX.RING, x, z, r, { color, dur }); }
  slash(x, z, r, yaw, half, color, flip = false) { return this.spawn(FX.SLASH, this.geo.quad, x, 1.05, z, flip ? -r : r, 1, r, { color, dur: 0.3, yaw, p: half }); }
  pillar(x, z, r, h, color, dur = 0.7, power = 1.5) { return this.spawn(FX.PILLAR, this.geo.tube, x, 0, z, r, h, r, { color, dur, p: power }); }
  dome(x, z, r, color, dur = 0.5) { return this.spawn(FX.DOME, this.geo.ball, x, 0.6, z, r, r, r, { color, dur, update: (f, k) => { const s = r * (0.35 + 0.65 * (1 - (1 - k) ** 3)); f.mesh.scale.setScalar(s); } }); }
  strip(mode, x, z, width, length, yaw, o) { return this.spawn(mode, this.geo.strip, x, 0.09, z, width / 2, 1, length, { ...o, yaw }); }

  /** Jagged ribbon between two points; its geometry is unique, so it is thrown away afterwards. */
  bolt(ax, ay, az, bx, by, bz, color, width = 0.22, dur = 0.24) {
    const len = Math.hypot(bx - ax, by - ay, bz - az), seg = clamp(Math.ceil(len * 1.3), 4, 22), pos = [], uv = [], idx = [];
    const px = -(bz - az) / (len || 1), pz = (bx - ax) / (len || 1), vertical = Math.abs(by - ay) > len * 0.7;
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, j = i === 0 || i === seg ? 0 : 0.09 * Math.min(len, 9), w = width * (1.1 - t * 0.5);
      const x = ax + (bx - ax) * t + rand(-j, j), y = ay + (by - ay) * t + rand(-j, j) * 0.7, z = az + (bz - az) * t + rand(-j, j);
      const ox = vertical ? w : px * w, oz = vertical ? 0 : pz * w, oy = vertical ? 0 : w * 0.4;
      pos.push(x - ox, y - oy, z - oz, x + ox, y + oy, z + oz); uv.push(0, t, 1, t);
      if (i < seg) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3)); g.setIndex(idx);
    const fx = this.spawn(FX.BEAM, g, 0, 0, 0, 1, 1, 1, { color, dur }); fx.dispose = true;
    this.particles.burst(bx, by, bz, { n: 5, color, speed: 5, life: 0.3, size: 0.25, shape: 1 });
  }

  explosion(x, z, r, color, { power = 1, smoke = 0x241a18, sound = 'boom', volume = 1 } = {}) {
    this.ring(x, z, r * 1.25, color, 0.55); this.dome(x, z, r * 0.85, color, 0.42); this.ground(FX.SCORCH, x, z, r * 1.1, { color, dur: 1.8 });
    this.particles.burst(x, 0.6, z, { n: Math.round(16 + r * 8), color, speed: r * 3.2, up: 1.5, life: 0.8, size: 0.4, gravity: 7, power: 3 });
    this.particles.burst(x, 0.4, z, { n: Math.round(3 + r * 1.6), color: smoke, speed: r * 0.9, life: 1.5, size: r * 0.7, end: r * 1.5, smoke: true });
    this.stage.lights.flash(x, 2, z, color, 48 * power, 0.4, r * 5); this.stage.shake(0.14 * power * Math.min(2, r / 2.5));
    this.audio.play(sound, volume);
  }

  update(dt, time) {
    this.time = time;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const f = this.live[i]; f.t += dt;
      const k = f.loop ? 0.5 : Math.min(1, f.t / f.dur);
      if (f.t >= f.dur && (!f.loop || f.dur === 0)) {
        this.stage.scene.remove(f.mesh); if (f.dispose) f.mesh.geometry.dispose();
        this.live[i] = this.live[this.live.length - 1]; this.live.pop(); this.free.push(f.mesh); continue;
      }
      f.u.uT.value = k; f.u.uTime.value = time; f.update?.(f, k, dt);
    }
  }
  /** A looping handle ends as soon as its duration is set to zero. */
  stop(f) { if (f) { f.dur = 0; f.loop = true; } }
  clear() { for (const f of this.live) { this.stage.scene.remove(f.mesh); if (f.dispose) f.mesh.geometry.dispose(); this.free.push(f.mesh); } this.live = []; }
}

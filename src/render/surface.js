import * as THREE from 'three';

const NOISE = `
float hh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),
mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}`;

/** PBR material with grime, rim light, hit flash, dissolve and a ghost mode, all driven by uniforms. */
export function createSurface({ rim = 0x5fb8c8, rimPower = 0.5, glow = 1, side = THREE.DoubleSide, sway = 0 } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side });
  const u = m.userData.u = {
    uFlash: { value: 0 }, uDissolve: { value: 0 }, uGhost: { value: 0 }, uGlow: { value: glow }, uTime: SurfaceClock,
    uRim: { value: new THREE.Color(rim) }, uRimPower: { value: rimPower }, uTone: { value: new THREE.Color(0, 0, 0) }, uSway: { value: sway },
  };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aSurf;varying vec3 vSurf;varying vec3 vObj;uniform float uSway,uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vSurf=aSurf;vObj=position;
        #ifdef USE_INSTANCING
          vObj+=instanceMatrix[3].xyz;
          float sw=uSway*position.y*position.y;
          transformed.x+=sin(uTime*1.7+instanceMatrix[3].x*.6+instanceMatrix[3].z*.4)*sw;
          transformed.z+=cos(uTime*1.3+instanceMatrix[3].z*.7)*sw*.6;
        #endif`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vSurf;varying vec3 vObj;uniform float uFlash,uDissolve,uGhost,uGlow,uRimPower,uTime;uniform vec3 uRim,uTone;${NOISE}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float dz=uDissolve>0.?vn(vObj*7.)*.7+vn(vObj*19.)*.3:1.;if(dz<uDissolve)discard;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float gr=vn(vObj*5.)*.6+vn(vObj*21.)*.4;diffuseColor.rgb*=mix(.62,1.18,gr);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vSurf.z+(gr-.5)*.3,.06,1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vSurf.y;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float fr=pow(max(0.,1.-abs(dot(normalize(vViewPosition),normal))),3.);
        totalEmissiveRadiance+=vColor*vSurf.x*uGlow*(.85+.15*sin(uTime*3.+vObj.y*4.));
        totalEmissiveRadiance+=uRim*fr*uRimPower+uTone*(.35+fr)+vec3(1.,.9,.8)*uFlash*.9;
        if(uDissolve>0.)totalEmissiveRadiance+=uRim*6.*smoothstep(.12,0.,dz-uDissolve);`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        if(uGhost>0.){float sc=.7+.3*sin(vObj.y*40.-uTime*9.);gl_FragColor=vec4(uRim*(fr*3.2+.16)*sc+vColor*vSurf.x*.8,clamp(fr*1.2+.16,0.,1.)*uGhost);}`);
  };
  m.customProgramCacheKey = () => 'surface-v1';
  return m;
}
export const SurfaceClock = { value: 0 };

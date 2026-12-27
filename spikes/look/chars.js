import * as T from 'three';import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {NOISE,BUMP} from './world.js';import {M,P,G,taper} from './units.js';
const L=new GLTFLoader(),cache={};export const load=p=>cache[p]??=L.loadAsync('kk/'+p+'.glb');
const glow=(c,i=3)=>new T.MeshStandardMaterial({color:0,emissive:c,emissiveIntensity:i});
function skinMat(src,{hue=-1,sat=1,metal='#ffffff',rim=[.5,.5,.5]}){const m=src.clone();m.roughness=.7;m.metalness=0;const mt=new T.Color(metal);m.onBeforeCompile=s=>{s.vertexShader='varying vec3 vP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvP=position;');
 s.fragmentShader=`#define DTL ${globalThis.PX?'0.':'1.'}\nvarying vec3 vP;\n`+NOISE+BUMP+`vec3 r2h(vec3 c){vec4 K=vec4(0.,-1./3.,2./3.,-1.);vec4 p=mix(vec4(c.bg,K.wz),vec4(c.gb,K.xy),step(c.b,c.g));vec4 q=mix(vec4(p.xyw,c.r),vec4(c.r,p.yzx),step(p.x,c.r));float d=q.x-min(q.w,q.y);return vec3(abs(q.z+(q.w-q.y)/(6.*d+1e-6)),d/(q.x+1e-6),q.x);}vec3 h2r(vec3 c){vec3 p=abs(fract(c.xxx+vec3(1.,2./3.,1./3.))*6.-3.);return c.z*mix(vec3(1.),clamp(p-1.,0.,1.),c.y);}\n`+s.fragmentShader
 .replace('#include <map_fragment>',`#include <map_fragment>
 vec3 hv=r2h(diffuseColor.rgb);float brown=step(.015,hv.x)*step(hv.x,.125)*step(.2,hv.y);float met=(1.-smoothstep(.16,.42,hv.y))*(1.-smoothstep(.62,.8,hv.z));float cloth=(1.-brown)*(1.-met)*step(.3,hv.y);
 ${hue>=0?`if(cloth>.5){hv.x=${hue.toFixed(3)}+(hv.x-floor(hv.x*6.)/6.)*.12;hv.y=min(1.,max(hv.y,.6)*${sat.toFixed(2)});}`:''}diffuseColor.rgb=mix(h2r(hv),h2r(hv)*vec3(${mt.toArray().map(x=>x.toFixed(3)).join()})*1.5,met);
 float e1=fbm(vP.xy*14.+vP.z*11.),e2=fbm(vP.xy*42.+vP.z*31.);float we=(sin(vP.x*330.+vP.z*330.)*sin(vP.y*330.));float scr=vn(vec2(vP.y*130.,(vP.x+vP.z)*18.));
 vec2 sc_=vec2((vP.x+vP.z*.8)*24.,vP.y*24.);sc_.x+=mod(floor(sc_.y),2.)*.5;float dm=1.-abs(fract(sc_.x)-.5)-abs(fract(sc_.y)-.5);float hB=0.;
 hB+=met*(e1*.02+scr*.0015);hB+=cloth*(we*.0008+e1*.02);hB+=brown*step(hv.z,.62)*(e2*.004+e1*.014);
 diffuseColor.rgb*=mix(1.,.62+.75*e1,DTL*(.35+.55*met+.4*cloth+.35*brown*step(hv.z,.62)));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.9+.05,DTL*met*smoothstep(.6,.72,scr)*.45);`)
 .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=bumpN(normal,-vViewPosition,hB*DTL);')
 .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=met*.8;roughnessFactor=mix(.8,clamp(.28+(e1-.4)*.8,.15,.8),met);')
 .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>\nfloat rm=pow(clamp(1.-abs(dot(normalize(vViewPosition),normal)),0.,1.),2.6);totalEmissiveRadiance+=vec3(${rim.map(x=>x.toFixed(2)).join()})*rm*.55+diffuseColor.rgb*.06;`)};
 m.customProgramCacheKey=()=>JSON.stringify([hue,sat,metal,rim,globalThis.PX]);return m}
const F=[1,.55,.2],W=[.25,.8,1];
const trident=()=>{const X=M('#d8ecff',{m:.9,r:.25,rim:W}),L=glow('#28d8ff',3.5);return G(P(new T.CylinderGeometry(.03,.03,2.2,8),X,0,.35,0),P(new T.ConeGeometry(.055,.55,4),L,0,1.72,0),P(new T.ConeGeometry(.042,.42,4),L,.2,1.6,0),P(new T.ConeGeometry(.042,.42,4),L,-.2,1.6,0),P(new T.TorusGeometry(.2,.035,6,20,3.14),X,0,1.42,0,0,0,3.14))};
const maul=()=>{const X=M('#e0a040',{m:.9,r:.28,rim:F}),L=glow('#ff7a1c',2);const g=G(P(new T.CylinderGeometry(.05,.06,2.3,8),M('#3a2413'),0,.45,0));const h=P(new T.BoxGeometry(1.15,.62,.62,8,6,6),M('#7a7066',{rim:F,f:true,moss:0}),0,1.55,0);g.add(h);for(const s of[-1,1]){g.add(P(new T.BoxGeometry(.12,.74,.74),X,s*.33,1.55,0),P(new T.CylinderGeometry(.24,.3,.14,8),X,s*.62,1.55,0,0,0,1.571),P(new T.OctahedronGeometry(.17),L,s*.7,1.55,0))}for(let i=0;i<4;i++)g.add(P(new T.ConeGeometry(.06,.3,4),X,0,1.95,0,0,i*1.57,0));return g};
const hat=()=>{const g=new T.ConeGeometry(.8,.46,40,10,true);const m=M('#d8b468',{rim:F,s:2});return G(P(g,m,0,1.02,0),...[.26,.48,.68,.8].map(r=>P(new T.TorusGeometry(r,.014,5,40),M('#8a6428'),0,1.02+.23-r/.8*.46,0,1.571)))};
const crown=()=>{const g=G(),L=glow('#28d8ff',3),X=M('#d0f0ff',{m:.9,r:.2,rim:W});for(let i=0;i<9;i++){const a=(i-4)*.36;g.add(P(new T.ConeGeometry(.055,.5+.22*(4-Math.abs(i-4))/4,5),i%2?X:L,Math.sin(a)*.42,1.0,Math.cos(a)*-.1-.1,-.2,0,-a*.5))}return g};
const moon=()=>P(new T.TorusGeometry(.72,.055,8,50,4.5),glow('#a8d8ff',2.2),0,.45,-.42,0,0,-.7);
const shell=()=>{const g=G(),a=M('#f0a8c8',{rim:[1,.6,.9],r:.35}),b=M('#ffe6d0',{rim:[1,.6,.9],r:.35});for(let i=0;i<34;i++){const t=i*.42,q=1-i*.026;g.add(P(new T.SphereGeometry(.34*q,14,10),i%3?a:b,Math.cos(t)*.2*q,i*.022,-.42+Math.sin(t)*.2*q))}return g};
const wings=()=>{const g=G();const L=glow('#ff5a10',2),Y=glow('#ffb030',1.8);for(const s of[-1,1])for(let i=0;i<9;i++){const c=new T.CatmullRomCurve3([[0,.15,-.3],[s*(.35+i*.03),.5-i*.07,-.45],[s*(.75-i*.02),.85-i*.19,-.55],[s*(1.25-i*.09),1.05-i*.27,-.75]].map(v=>new T.Vector3(...v)));g.add(P(taper(c,.03,.004,24,6,t=>.075*Math.sin(Math.min(1,t*1.05)*3)+.006),i%2?L:Y))}return g};
const tusks=()=>{const g=G();for(const s of[-1,1])for(let i=0;i<3;i++)g.add(P(taper(new T.CatmullRomCurve3([[s*.25,.35-i*.1,.35],[s*(.6+i*.1),.25-i*.15,.8],[s*(.55+i*.14),.6-i*.1,1.25]].map(v=>new T.Vector3(...v))),.085,.012,24,8),M('#fff0cc',{rim:F,r:.3})));return g};
export const DEF={
 son:['kaykit-adventurers/barbarian-large','large','combat-melee','Melee_2H_Attack',.2,1.3,{rim:F,metal:'#ffcf80'},{r:maul}],
 thach:['kaykit-skeletons/skeleton-golem','large','combat-melee','Melee_Unarmed_Punch',.6,1.25,{rim:F,hue:.05,sat:.7,metal:'#a89468'},{head:tusks}],
 hoa:['kaykit-adventurers/mage','medium','combat-ranged','Ranged_Magic_Raise',.5,1.95,{rim:[1,.45,.15],hue:.995,sat:1.25,metal:'#ffc060'},{chest:wings,r:'kaykit-weapons/staff-c'}],
 no:['kaykit-adventurers/ranger','medium','combat-ranged','Ranged_Bow_Aiming_Idle',.4,2.0,{rim:[.9,.8,.3],hue:.27,metal:'#ffd880'},{head:hat,l:'kaykit-weapons/bow-a-with-string'}],
 moc:['kaykit-adventurers/druid','medium','combat-ranged','Ranged_Magic_Summon',.45,1.95,{rim:[.6,1,.3]},{r:'kaykit-weapons/druid-staff'}],
 thuy:['kaykit-adventurers/knight','medium','combat-ranged','Ranged_Magic_Raise',.55,2.1,{rim:W,hue:.58,sat:1.2,metal:'#5aa0ff'},{r:trident,head:crown}],
 loi:['kaykit-adventurers/mage','medium','combat-ranged','Ranged_Magic_Spellcasting',.4,1.9,{rim:[.6,.45,1],hue:.72,sat:1.15,metal:'#c0b0ff'},{r:'kaykit-weapons/staff-d'}],
 giao:['kaykit-adventurers/rogue-hooded','medium','combat-melee','Melee_Dualwield_Attack_Slice',.4,2.0,{rim:[.2,1,.8],hue:.47,sat:1.1,metal:'#80ffe0'},{r:'kaykit-weapons/dagger-b',l:'kaykit-weapons/dagger-b'}],
 nguyet:['kaykit-skeletons/necromancer','medium','combat-ranged','Ranged_Magic_Shoot',.4,2.0,{rim:[.7,.85,1],hue:.6,metal:'#7f93a8'},{chest:moon,r:'kaykit-weapons/staff-b'}],
 oc:['kaykit-adventurers/rogue','medium','combat-ranged','Ranged_Magic_Spellcasting_Long',.4,1.95,{rim:[1,.55,.9],hue:.89,sat:1,metal:'#ffd0ea'},{chest:shell,l:'kaykit-weapons/spellbook-open'}],
 cn:['kaykit-adventurers/barbarian','medium','movement-basic','Running_A',.3,1.2,{rim:F,metal:'#ffb870'},{r:'kaykit-weapons/axe-1handed',l:'kaykit-weapons/shield-round-barbarian'}],
 cb:['kaykit-skeletons/skeleton-warrior','medium','movement-basic','Running_A',.3,1.2,{rim:W,hue:.56,metal:'#58c0e8'},{r:'kaykit-weapons/skeleton-blade',l:'kaykit-weapons/skeleton-shield-small-a'}]};
export async function char(k,tf,ov){let[p,rig,lib,clip,t,s,mo,gear]=DEF[k];if(ov)[lib,clip]=ov;const[g,a]=await Promise.all([load(p),load(`kaykit-animations/rig-${rig}-${lib}`)]);const o=clone(g.scene);const mats=new Map();
 o.traverse(m=>{if(m.isMesh){m.castShadow=m.receiveShadow=true;m.frustumCulled=false;if(/eyes/i.test(m.name))m.material=glow(k==='thach'?'#ff7a1c':'#7fe8ff',3);else{if(!mats.has(m.material))mats.set(m.material,skinMat(m.material,mo));m.material=mats.get(m.material)}}});
 const cl=a.animations.find(c=>c.name===clip);const mx=new T.AnimationMixer(o);mx.clipAction(cl).play();mx.setTime(cl.duration*(tf??t));
 for(const[b,w]of Object.entries(gear)){const n=o.getObjectByName({r:'handslotr',l:'handslotl'}[b]||b);if(!n){console.log('info nobone',k,b);continue}let q;if(typeof w==='string'){q=(await load(w)).scene.clone(true);q.traverse(m=>{if(m.isMesh){m.castShadow=true;m.material=skinMat(m.material,{...mo,hue:-1})}})}else q=w();n.add(q)}
 const w=new T.Group();w.add(o);o.scale.multiplyScalar(s);return w}

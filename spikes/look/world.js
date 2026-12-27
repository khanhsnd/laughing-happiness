import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
export const NOISE=`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h22(vec2 p){float n=h21(p);return vec2(n,h21(p+n+7.1));}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
vec3 voro(vec2 p){vec2 n=floor(p),f=fract(p);float a=9.,b=9.,id=0.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j);vec2 o=h22(n+g);float d=length(g+o-f);if(d<a){b=a;a=d;id=h21(n+g+3.);}else if(d<b)b=d;}return vec3(a,b-a,id);}
`;
let seed=7;export const R=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
export const rr=(a,b)=>a+(b-a)*R();
const hs=(x,y)=>{const s=Math.sin(x*127.1+y*311.7)*43758.5453;return s-Math.floor(s)};
export const vn=(x,y)=>{const i=Math.floor(x),j=Math.floor(y);let f=x-i,g=y-j;f=f*f*(3-2*f);g=g*g*(3-2*g);return (hs(i,j)*(1-f)+hs(i+1,j)*f)*(1-g)+(hs(i,j+1)*(1-f)+hs(i+1,j+1)*f)*g};
const fbm=(x,y)=>vn(x,y)*.55+vn(x*2.1,y*2.1)*.3+vn(x*4.3,y*4.3)*.15;
export const ss=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
const seg=(x,z,a,b,c,d)=>{const u=c-a,v=d-b,t=Math.min(1,Math.max(0,((x-a)*u+(z-b)*v)/(u*u+v*v)));return Math.hypot(x-a-u*t,z-b-v*t)};
export const LANES={mid:[[-74,74],[74,-74]],top:[[-78,70],[-78,-62],[-62,-78],[70,-78]],bot:[[-70,78],[62,78],[78,62],[78,-70]]};
export const dLane=(x,z)=>{let m=1e9;for(const k in LANES){const p=LANES[k];for(let i=0;i<p.length-1;i++)m=Math.min(m,seg(x,z,...p[i],...p[i+1]))}return m};
export const dRiver=(x,z)=>Math.abs(x-z+5*Math.sin((x+z)*.06))/1.414;
export const dBase=(x,z)=>Math.min(Math.hypot(x+78,z-78),Math.hypot(x-78,z+78));
export function H(x,z){
 const l=dLane(x,z)+(vn(x*.25,z*.25)-.5)*3,r=dRiver(x,z)+(vn(x*.2+9,z*.2)-.5)*4,b=dBase(x,z);
 let h=3.4*ss(5.5,7.5,l)*ss(10,12.5,r)*(vn(x*.07+3,z*.07)>.38?1:.45)*ss(25,28,b);
 h+=(fbm(x*.15,z*.15)-.5)*.7;
 const riv=1-ss(5,10,r);h-=riv*(1.2+1.7*ss(4,9,l));
 h+=1.2*(1-ss(24,27,b));
 const e=Math.max(Math.abs(x),Math.abs(z));h+=ss(90,112,e+(vn(x*.1,z*.1)-.5)*10)*(9+16*fbm(x*.07,z*.07));
 return h;}
export const BUMP=`vec3 bumpN(vec3 n,vec3 vp,float h){vec3 dx=dFdx(vp),dy=dFdy(vp);vec3 r1=cross(dy,n),r2=cross(n,dx);float d=dot(dx,r1);return normalize(abs(d)*n-sign(d)*(dFdx(h)*r1+dFdy(h)*r2));}
`;
const ENV='{float gry=dot(gl_FragColor.rgb,vec3(.3,.59,.11));gl_FragColor.rgb=mix(vec3(gry)*vec3(.8,.92,1.15),gl_FragColor.rgb,globalThis_SAT)*globalThis_DRK;}'.replace('globalThis_SAT',globalThis.PX?'.5':'.62').replace('globalThis_DRK',globalThis.PX?'.4':'.46');
export const patch=(m,o)=>{m.onBeforeCompile=s=>{s.uniforms.uT=U.uT;s.vertexShader='varying vec3 vW;varying vec3 vWN;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 vec4 wp_=vec4(transformed,1.);vec3 wn_=objectNormal;
 #ifdef USE_INSTANCING
 wp_=instanceMatrix*wp_;wn_=mat3(instanceMatrix)*wn_;
 #endif
 vW=(modelMatrix*wp_).xyz;vWN=normalize(mat3(modelMatrix)*wn_);`);
 s.fragmentShader='varying vec3 vW;varying vec3 vWN;uniform float uT;\n'+`#define DTL ${(globalThis.PX?.35:1).toFixed(2)}
`+NOISE+BUMP+s.fragmentShader;
 if(o.env)s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>','#include <opaque_fragment>\n'+ENV);
 if(o.bump)s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+o.bump);
 if(o.mr)s.fragmentShader=s.fragmentShader.replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n'+o.mr);
 if(o.color)s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+o.color);
 if(o.emi)s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+o.emi);
 };m.customProgramCacheKey=()=>JSON.stringify(o);return m};
export const U={uT:{value:3.2}};
export function terrain(sc){
 const g=new T.PlaneGeometry(260,260,520,520);g.rotateX(-Math.PI/2);const p=g.attributes.position;
 const a=new Float32Array(p.count*3);
 for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,H(x,z));a[i*3]=dLane(x,z);a[i*3+1]=dRiver(x,z);a[i*3+2]=dBase(x,z)}
 g.setAttribute('aD',new T.BufferAttribute(a,3));g.computeVertexNormals();
 const m=new T.MeshStandardMaterial({roughness:.92});
 patch(m,{env:1,color:`
 float CS=1.05;float side=smoothstep(-5.,5.,vW.x-vW.z);float n1=fbm(vW.xz*.35),n2=fbm(vW.xz*2.2);
 float L=vD.x+(n1-.5)*5.,RV=vD.y,B=vD.z;
 vec3 gM=mix(vec3(.075,.145,.028),vec3(.26,.30,.06),n1*.75+n2*.3);gM=mix(gM,vec3(.36,.24,.05),smoothstep(.55,.75,fbm(vW.xz*.12+4.))*.55);
 vec3 gS=mix(vec3(.018,.085,.10),vec3(.07,.24,.21),n1*.75+n2*.3);gS=mix(gS,vec3(.15,.09,.24),smoothstep(.5,.72,fbm(vW.xz*.12+9.))*.65);
 vec3 c=mix(gM,gS,side);
 vec3 v=voro(vW.xz*CS+n1*.5);float n3=fbm(vW.xz*7.);float gap=smoothstep(.02,.13,v.y);
 vec3 st=mix(vec3(.34,.27,.18),vec3(.17,.20,.27),side)*(.6+.55*v.z)*(.75+.5*n2);
 vec2 ce=voro(vW.xz*2.7+3.).xy;float crk=smoothstep(.0,.035,ce.y+step(.35,v.z)*.2);st*=mix(.6,1.,crk);st=mix(st,mix(vec3(.16,.2,.05),vec3(.04,.2,.19),side),smoothstep(.5,.62,n2)*.5);vec3 dirt=mix(vec3(.17,.115,.06),vec3(.07,.085,.12),side)*(.7+.6*n2);
 vec3 path=mix(dirt,st,gap*smoothstep(.36,.5,fbm(vW.xz*.22+2.)+.09));
 float pm=1.-smoothstep(3.3,5.2,L);c=mix(c,path,pm);
 float bm=1.-smoothstep(23.,25.,B+(n1-.5)*2.);
 float ring=smoothstep(.0,.06,abs(fract(B/4.)-.5)-.03);vec3 bs=st*1.1*mix(.45,1.,gap)*mix(.55,1.,ring);c=mix(c,bs,bm);
 float sl=1.-smoothstep(.62,.86,vWN.y);float str=fbm(vec2(vW.x*.5+vW.z*.5,vW.y*2.2));
 vec3 rk=mix(vec3(.33,.25,.17),vec3(.16,.19,.27),side)*(.35+1.1*str);c=mix(c,rk,sl);
 c=mix(c,vec3(.32,.27,.18)*(.6+.6*n2),(1.-smoothstep(-1.,-.15,vW.y))*.85);
 c*=.8+.35*smoothstep(-.5,3.5,vW.y);c*=.8+.4*n3;float hB=mix(n2*.2+n3*.03,gap*(.13+.1*v.z)+n3*.012+crk*.02,max(pm,bm))+sl*(str*.7+n3*.05);float wet=max((1.-smoothstep(-.8,.1,vW.y))*.8,pm*side*.45*(1.-gap*.4));
 diffuseColor.rgb=c;`,bump:'normal=bumpN(normal,-vViewPosition,hB*DTL);',mr:'roughnessFactor=mix(.93,.3,wet);',emi:``});
 const f=m.onBeforeCompile;m.onBeforeCompile=s=>{f(s);s.vertexShader='attribute vec3 aD;varying vec3 vD;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvD=aD;');s.fragmentShader='varying vec3 vD;\n'+s.fragmentShader};
 const o=new T.Mesh(g,m);o.receiveShadow=o.castShadow=true;sc.add(o);
 // water
 const w=new T.PlaneGeometry(260,260,360,360);w.rotateX(-Math.PI/2);const q=w.attributes.position,d=new Float32Array(q.count);
 for(let i=0;i<q.count;i++)d[i]=-.75-H(q.getX(i),q.getZ(i));w.setAttribute('aDp',new T.BufferAttribute(d,1));
 const wm=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uT:U.uT},vertexShader:`attribute float aDp;varying float d;varying vec3 w;void main(){d=aDp;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
 fragmentShader:NOISE+`varying float d;varying vec3 w;uniform float uT;void main(){if(d<-.05)discard;vec2 p=w.xz;vec2 fl=vec2(.7,.7)*uT;
 float a=fbm(p*.5-fl*.6),b=fbm(p*1.1+vec2(a*2.)-fl);float e=.12;vec3 n=normalize(vec3(fbm((p+vec2(e,0))*.7-fl)-fbm(p*.7-fl),.2,fbm((p+vec2(0,e))*.7-fl)-fbm(p*.7-fl)));
 vec3 V=normalize(cameraPosition-w);float fr=pow(clamp(1.-dot(V,n),0.,1.),3.);
 vec3 c=mix(vec3(.05,.40,.42),vec3(.008,.10,.20),smoothstep(0.,1.6,d));c+=vec3(.10,.42,.45)*pow(1.-abs(b-.5)*2.,9.)*.16;
 c+=vec3(1.,.75,.5)*fr*.12;c+=vec3(1.,.85,.6)*pow(max(dot(reflect(-normalize(vec3(-.55,.6,-.45)),n),V),0.),90.)*.7;
 float fo=smoothstep(.34,.0,d+(b-.5)*.5);c=mix(c,vec3(.75,.92,.92),fo*.55);float gy=dot(c,vec3(.3,.59,.11));c=mix(vec3(gy)*vec3(.7,.95,1.2),c,.72)*.5;
 gl_FragColor=vec4(c,clamp(.55+d*.5+fo*.3,0.,.95)*smoothstep(-.05,.06,d));}`});
 const wo=new T.Mesh(w,wm);wo.position.y=-.75;sc.add(wo);
}
// ---- geometry helpers
export function tint(g,lo,hi,y0,y1){g=g.index?g.toNonIndexed():g;g.deleteAttribute('uv');g.computeVertexNormals();const p=g.attributes.position,c=new Float32Array(p.count*3),a=new T.Color(lo),b=new T.Color(hi),t=new T.Color();
 for(let i=0;i<p.count;i+=3){const y=(p.getY(i)+p.getY(i+1)+p.getY(i+2))/3;const k=ss(y0,y1,y),j=.88+.24*hs(i,y);t.copy(a).lerp(b,k).multiplyScalar(j);for(let n=0;n<3;n++)t.toArray(c,(i+n)*3)}
 g.setAttribute('color',new T.BufferAttribute(c,3));return g}
export function rough(g,k,f=1.3){const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);const n=1+(vn(x*f+y*2.1+5,z*f-y*1.3+9)-.5)*k;p.setXYZ(i,x*n,y*n,z*n)}return g}
const at=(g,x,y,z,s=1,sy=s)=>(g.scale(s,sy,s),g.translate(x,y,z),g);
const blob=(r,x,y,z,sy=.8)=>at(rough(new T.IcosahedronGeometry(1,2),.55,1.7),x,y,z,r,r*sy);
function treeM(v){const cs=[['#16300c','#7f9c22'],['#4a2408','#f09a26'],['#0d2a16','#3f8a35']][v];const q=[tint(new T.CylinderGeometry(.14,.34,2.4,7).translate(0,1.1,0),'#2a1708','#6b4522',0,2.4)];
 for(const b of [[1.25,0,2.9,0],[.95,.95,2.4,.3],[.9,-.8,2.5,.45],[.85,.1,2.5,-.95],[.85,.15,3.75,.1],[.6,-.6,3.4,-.5]])q.push(tint(blob(...b),cs[0],cs[1],1.7,4.3));return mergeGeometries(q)}
function pine(){const q=[tint(new T.CylinderGeometry(.12,.3,2,6).translate(0,.8,0),'#2a1708','#5b3a1c',0,2)];for(let i=0;i<5;i++)q.push(tint(rough(new T.ConeGeometry(1.45-i*.25,1.6,9,2),.3).rotateY(i).translate(0,1.7+i*.85,0),'#0a2412','#4f8f34',1+i*.85,2.7+i*.85));return mergeGeometries(q)}
function coral(v){const c=[['#1b1350','#d254c8'],['#062a44','#27c7bd']][v],q=[];const br=(x,y,z,dx,dy,dz,l,r,n)=>{const a=new T.Vector3(x,y,z),b=new T.Vector3(x+dx*l,y+dy*l,z+dz*l);const g=new T.CylinderGeometry(r*.68,r,l,6);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(dx,dy,dz).normalize()));g.translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);q.push(tint(g,c[0],c[1],.3,4));
  if(!n){q.push(tint(new T.IcosahedronGeometry(r*1.9,1).translate(b.x,b.y,b.z),c[1],'#ffd9f4',2,6));return}for(let i=0;i<3;i++){const t=rr(0,6.28);const d=new T.Vector3(dx+Math.cos(t+i*2.1)*.75,dy+.25,dz+Math.sin(t+i*2.1)*.75).normalize();br(b.x,b.y,b.z,d.x,d.y,d.z,l*.72,r*.68,n-1)}};br(0,-.2,0,0,1,0,1.5,.3,3);return mergeGeometries(q)}
function kelpTree(){const q=[tint(new T.CylinderGeometry(.13,.36,3,7).translate(0,1.3,0),'#0c1230','#3a4a86',0,3)];for(let i=0;i<4;i++){const g=new T.SphereGeometry(1.7-i*.35,12,5,0,6.3,0,1.45);g.scale(1,.55,1);q.push(tint(rough(g,.25).translate(Math.sin(i*2)*.3,2+i*.8,Math.cos(i*2)*.3),'#0a2f50','#35c4b4',1.9+i*.8,3+i*.8))}return mergeGeometries(q)}
export function scatter(sc){
 const leaf=()=>patch(new T.MeshStandardMaterial({vertexColors:true,roughness:.8}),{emi:'float rm=pow(clamp(1.-abs(dot(normalize(cameraPosition-vW),normalize(vWN))),0.,1.),2.5);totalEmissiveRadiance+=diffuseColor.rgb*rm*.35;'});
 const kinds=[treeM(0),treeM(1),treeM(2),pine(),coral(0),coral(1),kelpTree()].map(g=>({g,l:[]}));
 const D=new T.Object3D(),C=new T.Color();
 for(let x=-122;x<122;x+=2.5)for(let z=-122;z<122;z+=2.5){const X=x+rr(-1.1,1.1),Z=z+rr(-1.1,1.1);const l=dLane(X,Z),r=dRiver(X,Z);if(l<8.2||r<11.5||dBase(X,Z)<29)continue;const out=Math.max(Math.abs(X),Math.abs(Z))>91;if(!out&&vn(X*.13+20,Z*.13)>.6)continue;if(out&&R()<.35)continue;
  const y=H(X,Z);if(Math.abs(H(X+.8,Z)-y)>1.1)continue;const sea=X-Z>0;let k;const n=vn(X*.08+50,Z*.08);if(sea)k=n>.6?4:n>.36?6:5;else k=out?3:n>.62?1:n>.4?0:R()<.5?2:3;
  D.position.set(X,y-.1,Z);const s=rr(.8,1.25);D.scale.set(s,s*rr(.9,1.2),s);D.rotation.set(rr(-.07,.07),rr(0,6.28),rr(-.07,.07));D.updateMatrix();kinds[k].l.push(D.matrix.clone())}
 for(const k of kinds){const m=new T.InstancedMesh(k.g,leaf(),k.l.length);k.l.forEach((x,i)=>{m.setMatrixAt(i,x);m.setColorAt(i,C.setScalar(rr(.75,1.2)))});m.castShadow=m.receiveShadow=true;m.frustumCulled=false;sc.add(m)}
 // rocks, grass
 const rg=tint(rough(new T.IcosahedronGeometry(1,1),.7,1.1),'#2c2a2c','#a39a86',-.6,.9);const rk=new T.InstancedMesh(rg,leaf(),1500);let i=0;while(i<1500){const x=rr(-95,95),z=rr(-95,95),l=dLane(x,z),r=dRiver(x,z);if(l<5||!(r<12&&r>6||l<8.5)||dBase(x,z)<27)continue;D.position.set(x,H(x,z),z);const s=rr(.18,.85);D.scale.set(s,s*rr(.6,1),s);D.rotation.set(R(),R()*6,R());D.updateMatrix();rk.setMatrixAt(i,D.matrix);rk.setColorAt(i,x-z>0?C.set('#7f93bd'):C.set('#d8c3a0'));i++}rk.castShadow=rk.receiveShadow=true;sc.add(rk);
 const bl=[];for(let j=0;j<6;j++){const g=new T.BufferGeometry();const a=j*1.05,c=Math.cos(a),s=Math.sin(a),o=.12;g.setAttribute('position',new T.Float32BufferAttribute([c*o-s*.05,0,s*o+c*.05,c*o+s*.05,0,s*o-c*.05,c*.38,.6+.2*(j%3),s*.38],3));g.setAttribute('normal',new T.Float32BufferAttribute([0,1,0,0,1,0,0,1,0],3));g.setAttribute('color',new T.Float32BufferAttribute([.25,.3,.25,.25,.3,.25,1.3,1.3,1],3));bl.push(g)}
 const N=42000,gr=new T.InstancedMesh(mergeGeometries(bl),new T.MeshStandardMaterial({vertexColors:true,side:2,roughness:1}),N);i=0;let tr=0;while(i<N&&tr++<400000){const near=R()<.55;const x=near?rr(-32,32):rr(-95,95),z=near?rr(-32,32):rr(-95,95);if(dLane(x,z)<4.3+R()||dRiver(x,z)<8||dBase(x,z)<26)continue;D.position.set(x,H(x,z)-.03,z);const s=rr(.35,.8);D.scale.set(s,s,s);D.rotation.set(0,R()*6,0);D.updateMatrix();gr.setMatrixAt(i,D.matrix);const f=R();gr.setColorAt(i,x-z>0?(f>.95?C.set('#e58cff'):C.set('#2b9a92')):(f>.95?C.set('#ffcf50'):C.set('#8a9c26')));i++}gr.count=i;gr.receiveShadow=true;sc.add(gr);
}

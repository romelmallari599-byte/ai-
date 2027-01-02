// Viewer: cameras, controls, labels, and a progressive renderer.
// While the camera moves one cheap frame is drawn. When it stops, many frames with different
// sun and sky directions are averaged, which gives soft shadows, sky light and clean edges.
import * as T from 'three';
import {S,FL,GL,WH,X,Z,rooms,rampY,doors,CAR} from './plan.js';
import {walked,mute} from './steps.js';
import {build} from './build.js';
import {loadBaked,BOX,boxed} from './baked.js';
import {mirrorDisc} from './mirror.js';
const $=i=>document.getElementById(i),stage=$('stage');
const small=matchMedia('(pointer:coarse)').matches||innerWidth<700,calm=matchMedia('(prefers-reduced-motion:reduce)').matches;

export async function start(){
// quality levels: pixel density, averaged frames when still, shadow map size, blades of grass, far trees
const QL={mababa:[1,32,1024,.07,0],gitna:[1.5,72,2048,.35,1],mataas:[2,128,4096,1,1],ultra:[2.5,256,4096,1,1]};
let saved=null;try{saved=localStorage.getItem('kalidad')}catch{}
let qual=QL[saved]?saved:small?'mababa':'mataas',autoQ=!QL[saved];
const renderer=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance'});
renderer.toneMapping=T.NoToneMapping; // tone mapping happens in the last pass
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;
const house=await build({light:small,progress:p=>{$('bar').style.width=p*75+'%'}});
stage.prepend(renderer.domElement);
const scene=new T.Scene(),cam=new T.PerspectiveCamera(32,1,.06,600);scene.add(house.world);

// ---------- light
const SUN=new T.Vector3().setFromSphericalCoords(1,(90-37)*Math.PI/180,Math.atan2(.72,.69));
const skyMat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,toneMapped:false,uniforms:{t:{value:house.tex.sky},off:{value:.12},k:{value:1}},
 vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`uniform sampler2D t;uniform float off,k;varying vec3 d;void main(){vec3 n=normalize(d);float e=degrees(asin(clamp(n.y,-1.,1.)));e=36.+max(e,0.)*.6;float v=(90.-e)/180./.5762;vec2 uv=vec2(.46+.5*abs(fract(atan(n.z,n.x)/6.2831853+off)*2.-1.),1.-min(v,.985));
  vec3 c=textureGrad(t,uv,vec2(.0002,0.),vec2(0.,.0005)).rgb;c=c/(1.18-c);vec3 haze=vec3(.62,.75,.90);float l=dot(c,vec3(.25,.6,.15));c=mix(c,vec3(l)*vec3(.94,1.01,1.1),.22)*1.1;c=mix(c,haze,smoothstep(.34,-.02,n.y)*.66);if(n.y<-.02)c=mix(haze,vec3(.16,.19,.09),smoothstep(-.02,-.25,n.y));gl_FragColor=vec4(c*k,1.);}`});
const dome=new T.Mesh(new T.SphereGeometry(400,48,32),skyMat);dome.frustumCulled=false;
{const s=new T.Scene();const d=new T.Mesh(new T.SphereGeometry(50,48,32),skyMat);s.add(d);const g=new T.PMREMGenerator(renderer);scene.environment=g.fromScene(s,0,.1,100).texture}
scene.add(dome);scene.fog=new T.Fog(0xa9bccb,60,480);
const outK={value:1};
// far treeline: photos of the real trees taken once at start, shown on flat cards
{const ts=new T.Scene();ts.add(new T.HemisphereLight(0xffffff,0x6a7a50,3.2));const k=new T.DirectionalLight(0xfff0d8,2.2);k.position.set(.6,1,.8);ts.add(k);
 let s=5;const R=()=>(s=(s*16807)%2147483647)/2147483647;
 for(const[f,n,turn]of small?[['oak',0,0],['ash',1,1],['tree3',2,2]]:[['oak',0,0],['ash',1,1],['tree3',0,2],['oak',1,2.4],['ash',2,3.6],['tree3',1,4.5],['oak',2,4.1]]){const o=house.models[f].clone();o.rotation.y=turn;o.updateMatrixWorld(true);const b=new T.Box3().setFromObject(o),sz=b.getSize(new T.Vector3()),c=b.getCenter(new T.Vector3()),w=Math.max(sz.x,sz.z)/2*1.05;ts.add(o);
  const oc=new T.OrthographicCamera(c.x-w,c.x+w,b.max.y*1.03,0,.1,50);oc.position.set(0,0,20);const rt=new T.WebGLRenderTarget(small?256:1024,small?256:1024,{samples:4,anisotropy:8,type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  renderer.setClearColor(0x3c4a22,0);renderer.setRenderTarget(rt);renderer.clear();renderer.render(ts,oc);renderer.setRenderTarget(null);ts.remove(o);
  const H=[7.5,9,6][n],count=small?50:95,g=new T.PlaneGeometry(w*2/b.max.y*H,H);g.translate(0,H/2,0);const m=new T.InstancedMesh(g,new T.MeshBasicMaterial({color:[0xc6cdb8,0xd2d2b4,0xb4c2a8][n],map:rt.texture,alphaTest:.35,alphaToCoverage:true,side:T.DoubleSide,onBeforeCompile:s=>{s.uniforms.outK=outK;s.fragmentShader='uniform float outK;\n'+s.fragmentShader.replace('#include <opaque_fragment>','outgoingLight*=outK;\n#include <opaque_fragment>').replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb/=max(sampledDiffuseColor.a,.04);').replace('#include <alphatest_fragment>','diffuseColor.a=clamp((diffuseColor.a-alphaTest)/max(fwidth(diffuseColor.a),.0001)+.5,0.,1.);if(diffuseColor.a<.02)discard;')}}),count),d=new T.Object3D();
  for(let i=0;i<count;i++){const a=(i+R())/count*6.2832,r=n===2?56+R()*72:46+Math.pow(R(),.7)*110;d.position.set(Math.cos(a)*r*1.15,0,Math.sin(a)*r);if(Math.abs(d.position.z-15.6)<7)d.position.z+=15;d.position.y=house.hill(d.position.x,d.position.z)-(n===2?H*.44:.3);d.rotation.y=Math.atan2(-d.position.x,-d.position.z)+(R()-.5)*.5;d.scale.set((.8+R()*.6)*(R()<.5?-1:1),.7+R()*.6,1);d.updateMatrix();m.setMatrixAt(i,d.matrix)}
  m.frustumCulled=false;scene.add(m)}}
const amb={value:1};
// outdoors seen from a room is developed darker than the room itself, as photographers do when they blend two exposures
const OUT=/^(x-|lawn|dirt|blade|tuft|stone|leaf|trunk|bark|palm|paving|wall$|roof|fascia|soffit|oak|ash|tree|car-|Material)/i;skyMat.uniforms.outK=outK;skyMat.fragmentShader=skyMat.fragmentShader.replace('uniform float off,k;','uniform float off,k,outK;').replace('c*k,1.','c*k*outK,1.');skyMat.needsUpdate=true;
const siteMats=new Set();house.site.traverse(m=>{if(m.isMesh)siteMats.add(m.material)});
for(const m of new Set(house.mats)){if(siteMats.has(m)||OUT.test(m.name)){const o=m.onBeforeCompile;m.userData.outdoor=1;m.onBeforeCompile=(s,r)=>{o?.call(m,s,r);s.uniforms.outK=outK;s.fragmentShader='uniform float outK;\n'+s.fragmentShader.replace('#include <opaque_fragment>','outgoingLight*=outK;\n#include <opaque_fragment>')}}const old=m.onBeforeCompile;m.onBeforeCompile=(s,r)=>{old?.call(m,s,r);s.uniforms.ambK=amb;s.fragmentShader='uniform float ambK;\n'+s.fragmentShader.replace('#include <lights_fragment_maps>',T.ShaderChunk.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );','iblIrradiance += getIBLIrradiance( geometryNormal )*ambK;').replace('radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );','radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness )*mix(ambK,1.,.35);'))};m.customProgramCacheKey=()=>(m.name==='lawn'?'lawn':m.userData.glassy?'glassy':m.userData.leafy?'leafy':'std')+(m.userData.outdoor||'')}
const bx={min:new T.Vector3(),max:new T.Vector3(),pos:new T.Vector3()},far=1e5,fitBox=b=>{if(b){bx.min.copy(b.min);bx.max.copy(b.max);bx.pos.copy(b.pos)}else{bx.min.setScalar(-far);bx.max.setScalar(far);bx.pos.set(0,0,0)}};fitBox();
for(const m of house.mats)if(/^(glass|shower-glass|glass-edge|car-.*)$/.test(m.name)){const old=m.onBeforeCompile,b=/^car/.test(m.name)?BOX.garage:bx,k=m.customProgramCacheKey;m.defines={...m.defines,BOXP:''};m.onBeforeCompile=(s,r)=>{old.call(m,s,r);boxed(s,b)};m.customProgramCacheKey=()=>k()+'box'}
for(const m of house.mats)if(/^(wall|x-white|x-char|x-base|x-brick)$/.test(m.name))m.shadowSide=T.DoubleSide;
const baked=await loadBaked(renderer,house.mats,p=>{$('bar').style.width=75+p*15+'%'},false,outK),extLight=await loadBaked(renderer,house.mats,p=>{$('bar').style.width=90+p*10+'%'},true,outK).catch(e=>{console.warn(e.message);return new T.Group()});scene.add(baked,extLight);
const xMats=[...house.mats.filter(m=>/^x-/.test(m.name)),...new Set(extLight.children.map(m=>m.material).filter(Boolean))];
house.high.traverse(m=>{if(m.isMesh&&/_glass/.test(m.material.name)&&baked.userData.env)m.material.envMap=baked.userData.env.sala});
// the two round bathroom mirrors
const mirrors=[[22.7,3.9,1.15],[4.3,7.35,.62]].map(([r,a,v])=>{const m=mirrorDisc(.298,1024);m.position.set(X(a)+v/2,FL+1.55,Z(r)+.0505);m.userData.seen=p=>{const c=p.x/S+9,q=p.z/S+23;return r>20?q>22.6&&q<25.4:c>6.9&&q<11.5};scene.add(m);return m});
const extNames=new Set(extLight.children.map(m=>m.material?.name).filter(Boolean));
// parts of the live model that the baked copy replaces
const live=new Set(['wall','seam','glass','roof','fascia','soffit','lamp','led','led-mirror','led-rim','led-shade']),keep=m=>!extNames.has(m.material.name)&&(live.has(m.material.name)||/glass|^x-|^lamp|^led|^switch-led/i.test(m.material.name));
const bakedNames=new Set();baked.traverse(m=>m.isMesh&&bakedNames.add(m.material.name));
// doors: 0 shut, 1 open. They swing open as you walk up to them.
const pivots=baked.userData.pivots||[],door=pivots.map(()=>1),setDoor=(i,k)=>{door[i]=k;pivots[i].rotation.y=pivots[i].userData.shut*(1-k*k*(3-2*k))};
const useBaked=on=>{on=on&&baked.children.length>0;baked.visible=extLight.visible=on;for(const m of baked.children)m.visible=(st.furn||!m.userData.furn)&&m.material?.name!=='mirror';for(const m of mirrors)m.visible=on&&st.furn;
  for(const g of[house.walls,house.roof,house.kitchen,house.furniture,house.high])g.traverse(m=>{if(m.isMesh)m.visible=!on||keep(m)});
  house.site.traverse(m=>{if(m.isMesh&&(extNames.has(m.material.name)||/^(oak|tile)-floor$/.test(m.material.name)))m.visible=!on})};
const light=(size,k)=>{const l=new T.DirectionalLight(0xffffff,0);l.castShadow=true;l.shadow.mapSize.set(size,size);Object.assign(l.shadow.camera,{left:-14.5,right:14.5,top:14.5,bottom:-14.5,near:1,far:70});l.shadow.bias=-.0003;l.shadow.normalBias=k;scene.add(l);return l};
const sun=light(4096,.012),sky=light(1024,.045);sun.color.set(0xffe9cc);
const SUNI=5.2,SKY=new T.Color(.62,.78,1),SKYI=.5;
const aim=(l,d)=>{l.position.copy(d).multiplyScalar(34)};

// ---------- accumulation
const float=renderer.extensions.has('EXT_color_buffer_float')&&renderer.extensions.has('OES_texture_float_linear');
const mk=(type,samples=0)=>new T.WebGLRenderTarget(4,4,{type,samples,depthBuffer:samples>=0&&type===T.HalfFloatType,colorSpace:T.LinearSRGBColorSpace});
const shot=mk(T.HalfFloatType,4),acc=[mk(float?T.FloatType:T.HalfFloatType),mk(float?T.FloatType:T.HalfFloatType)],quick=mk(T.HalfFloatType,4);
const quad=new T.Mesh(new T.PlaneGeometry(2,2)),qs=new T.Scene().add(quad),qc=new T.OrthographicCamera(-1,1,1,-1,0,1);quad.frustumCulled=false;
const vs='varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const mixM=new T.ShaderMaterial({vertexShader:vs,uniforms:{a:{value:null},b:{value:null},k:{value:1},top:{value:24}},fragmentShader:'uniform sampler2D a,b;uniform float k,top;varying vec2 u;void main(){gl_FragColor=vec4(mix(texture2D(a,u).rgb,min(texture2D(b,u).rgb,vec3(top)),k),1.);}',depthTest:false,depthWrite:false,toneMapped:false});
const outM=new T.ShaderMaterial({vertexShader:vs,uniforms:{a:{value:null},b:{value:null},k:{value:0},e:{value:1},ct:{value:1.22},g1:{value:null},g2:{value:null},wb:{value:new T.Vector3(1,1,1)}},fragmentShader:`uniform sampler2D a,b,g1,g2;uniform float k,e,ct;uniform vec3 wb;varying vec2 u;
// AgX film curve with a bit more contrast, close to the Blender renders
vec3 film(vec3 c){const mat3 A=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104),B=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
 c=clamp((log2(max(A*c,1e-10))+12.47393)/16.5,0.,1.);vec3 x=c*c,y=x*x;c=15.5*y*x-40.14*y*c+31.96*y-6.868*x*c+.4298*x+.1191*c-.00232;
 c=pow(max(c,0.),vec3(ct));float l=dot(c,vec3(.2126,.7152,.0722));c=l+(c-l)*1.06;c=B*c;return pow(clamp(c,0.,1.),vec3(2.2));}
void main(){vec3 c=mix(texture2D(a,u).rgb,texture2D(b,u).rgb,k)*e*wb+texture2D(g1,u).rgb*.10+texture2D(g2,u).rgb*.06;vec2 q=u-.5;c*=1.-dot(q,q)*.28;gl_FragColor=vec4(film(c),1.);
 #include <colorspace_fragment>
}`,depthTest:false,depthWrite:false});
// how the picture is developed: w is 0 outside and 1 inside. Inside, windows are toned down as in a blended photo and mirror the room you are in.
const outEnv={},outAt=()=>{const c=cam.position.x/S+9,r=cam.position.z/S+23;return outEnv[c>12&&r<41?'side':r<4.1?'back':'front']||null};
const GL_=house.mats.filter(m=>m.name==='glass'),GP=house.mats.filter(m=>/glass/i.test(m.name)&&!/^(glass|shower-glass|glass-edge|car-glass)$/.test(m.name)),envAt=()=>{const c=cam.position.x/S+9,r=cam.position.z/S+23;return c<2.7&&r>7.6&&r<25.4?'hall':r>25.3?'sala':r<7.6?(c<7?'dirty':'t2'):r<13?'b1':r<17.8?'b2':r<22.6?'b3':'t1'};
const GS=house.mats.filter(m=>/^(shower-glass|glass-edge)$/.test(m.name)),CM=house.mats.filter(m=>/^car-/.test(m.name));
const LM=house.mats.filter(m=>/^(lamp|led|switch-led)/.test(m.name));
const look=w=>{mixM.uniforms.top.value=8*Math.pow(.06,w);outM.uniforms.ct.value=1.36-.12*w;outK.value=Math.pow(.30,w);
  const E=baked.userData.env,rm=w>.5&&E?envAt():null;fitBox(rm&&BOX[rm]);for(const m of GL_){m.opacity=.1-.04*w;m.envMapIntensity=w>.5?1:1.1*(1-w*1.6);m.envMap=rm?E[rm]:outAt()}for(const m of GS){m.envMapIntensity=w>.5?.5:0;m.envMap=rm?E[rm]:null}
  for(const m of GP)m.envMapIntensity=1-.5*w;for(const m of CM)m.envMapIntensity=m.name==='car-plate'?.25:m.envMap?1.5:1;
  for(const m of LM){m.userData.glow??=m.emissiveIntensity;m.emissiveIntensity=m.userData.glow*(1+4.5*(1-w))}};
const pass0=(m,t)=>{quad.material=m;renderer.setRenderTarget(t);renderer.render(qs,qc)};
// soft glow around lamps and bright glass, the way a lens shows them: two blurred, smaller copies of the brightest parts
const gl1=[mk(T.HalfFloatType),mk(T.HalfFloatType),mk(T.HalfFloatType)],gl2=[mk(T.HalfFloatType),mk(T.HalfFloatType)];
const brightM=new T.ShaderMaterial({vertexShader:vs,uniforms:{a:outM.uniforms.a,b:outM.uniforms.b,k:outM.uniforms.k,e:outM.uniforms.e,wb:outM.uniforms.wb,p:{value:new T.Vector2()}},fragmentShader:`uniform sampler2D a,b;uniform float k,e;uniform vec3 wb;uniform vec2 p;varying vec2 u;
void main(){vec3 s=vec3(0.);for(int i=0;i<16;i++){vec2 q=u+(vec2(float(i%4),float(i/4))-1.5)*p;vec3 c=min(mix(texture2D(a,q).rgb,texture2D(b,q).rgb,k)*e*wb,vec3(40.));float l=max(c.r,max(c.g,c.b));s+=c*smoothstep(4.,7.5,l)/(1.+l*.06);}gl_FragColor=vec4(s/16.,1.);}`,depthTest:false,depthWrite:false});
const blurM=new T.ShaderMaterial({vertexShader:vs,uniforms:{a:{value:null},d:{value:new T.Vector2()}},fragmentShader:'uniform sampler2D a;uniform vec2 d;varying vec2 u;void main(){vec3 s=vec3(0.);float w=0.;for(int i=-8;i<=8;i++){float x=float(i),g=exp(-x*x/22.);s+=texture2D(a,u+d*x).rgb*g;w+=g;}gl_FragColor=vec4(s/w,1.);}',depthTest:false,depthWrite:false});
const blur=(src,T2,st)=>{const t=T2[0];blurM.uniforms.a.value=src.texture;blurM.uniforms.d.value.set(st/t.width,0);pass0(blurM,T2[1]);blurM.uniforms.a.value=T2[1].texture;blurM.uniforms.d.value.set(0,st/t.height);pass0(blurM,T2[0])};
const pass=(m,t)=>{if(m===outM){const w=Math.max(4,W()>>2),h=Math.max(4,H()>>2);if(gl1[0].width!==w||gl1[0].height!==h){for(const g of gl1)g.setSize(w,h);for(const g of gl2)g.setSize(Math.max(2,w>>2),Math.max(2,h>>2))}
  brightM.uniforms.p.value.set(1/W(),1/H());pass0(brightM,gl1[2]);blur(gl1[2],gl1,1);blur(gl1[0],gl2,1);outM.uniforms.g1.value=gl1[0].texture;outM.uniforms.g2.value=gl2[0].texture}pass0(m,t)};
const halton=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=Math.floor(i/b)}return r};
let edges=null,MAX=128,n=0,cleanAt=0,expo=1,shadowOld=true;
const W=()=>renderer.domElement.width,H=()=>renderer.domElement.height;
const drawQuick=()=>{cam.clearViewOffset();aim(sun,SUN);sun.intensity=SUNI;sky.visible=false;amb.value=.8;
  if(shadowOld){renderer.shadowMap.needsUpdate=true;shadowOld=false}renderer.setRenderTarget(quick);renderer.render(scene,cam);n=0;outM.uniforms.a.value=quick.texture;outM.uniforms.k.value=0;outM.uniforms.e.value=expo;pass(outM,null)};
const e1=new T.Vector3(),e2=new T.Vector3(),dir=new T.Vector3();e1.crossVectors(SUN,new T.Vector3(0,1,0)).normalize();e2.crossVectors(SUN,e1);
const drawSample=()=>{const i=n+1;cam.setViewOffset(W(),H(),halton(i,2)-.5,halton(i,3)-.5,W(),H());
  const r=Math.sqrt(halton(i,5))*.009,a=halton(i,7)*6.283;dir.copy(SUN).addScaledVector(e1,Math.cos(a)*r).addScaledVector(e2,Math.sin(a)*r);aim(sun,dir);sun.intensity=SUNI;
  if(!inside()){const y=halton(i,2)*.97+.03,p=i*2.39996323,s=Math.sqrt(1-y*y);dir.set(Math.cos(p)*s,y,Math.sin(p)*s);aim(sky,dir);sky.visible=true;const near=Math.max(0,dir.dot(SUN));sky.color.copy(SKY).lerp(new T.Color(1,.96,.9),.25+.5*near**3+.2*(1-y));sky.intensity=SKYI*(1+1.6*near**4)*(1.15-.3*y)*2}else sky.visible=false;
  amb.value=inside()?.8:.26;renderer.shadowMap.needsUpdate=true;shadowOld=true;renderer.setRenderTarget(shot);renderer.render(scene,cam);
  mixM.uniforms.a.value=acc[0].texture;mixM.uniforms.b.value=shot.texture;mixM.uniforms.k.value=1/i;pass(mixM,acc[1]);acc.reverse();n++;
  outM.uniforms.a.value=quick.texture;outM.uniforms.b.value=acc[0].texture;const f=Math.min(1,Math.max(0,inside()?n/6:(n-6)/14));outM.uniforms.k.value=f*f*(3-2*f);outM.uniforms.e.value=expo;pass(outM,null)};

// ---------- dimensions, labels, highlight
const dg=new T.Group(),dims=[],tags=$('tags'),dimMat=new T.LineBasicMaterial({color:0xffffff,fog:false});scene.add(dg);
const dimLine=(d,at,stops,mid)=>{const P=[],p=(a,o=0)=>d==='h'?new T.Vector3(X(a),.12,Z(at)+o):new T.Vector3(X(at)+o,.12,Z(a));
  P.push(p(stops[0]),p(stops[stops.length-1]));for(const s of stops)P.push(p(s,-.18),p(s,.18));dg.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(P),dimMat));
  for(let i=1;i<stops.length;i++){const e=document.createElement('div');e.className='dim';e.textContent=((stops[i]-stops[i-1])*S).toFixed(2).replace(/0$/,'')+' m';tags.append(e);dims.push({e,p:p(mid??(stops[i]+stops[i-1])/2)})}};
dimLine('h',47.4,[0,12,18]);dimLine('h',49.2,[0,18],4.5);dimLine('v',-1.6,[0,4,40,46]);dimLine('v',-4.2,[0,46],32);
const labels=rooms.map(o=>{const e=document.createElement('div');e.className='tag';e.textContent=o.n;tags.append(e);return{e,p:new T.Vector3(X(o.l[0]),FL+.5,Z(o.l[1]))}});
const hi=new T.Group(),hiM=new T.MeshBasicMaterial({color:0xd01f38,transparent:true,opacity:.3,depthWrite:false});scene.add(hi);

// ---------- state and camera
const st={view:'harap',roof:true,furn:true,tags:true,dims:true,cut:WH,room:-1};let solids=house.setCut(WH),dirty=true;
const cur={x:0,y:0,z:0,th:.9,ph:.8,r:40},goal={...cur},walk={x:0,z:0,yaw:0,pitch:0,y:1.6},keys={};
const touch=()=>{dirty=true;shadowOld=true};
const fit=(b,hgt,pad)=>{const d=new T.Vector3(Math.sin(goal.ph)*Math.sin(goal.th),Math.cos(goal.ph),Math.sin(goal.ph)*Math.cos(goal.th)),rt=new T.Vector3(Math.cos(goal.th),0,-Math.sin(goal.th)),up=new T.Vector3().crossVectors(d,rt),tv=Math.tan(cam.fov*Math.PI/360),th=tv*cam.aspect;let r=0;
  goal.x=(X(b[0])+X(b[2]))/2;goal.z=(Z(b[1])+Z(b[3]))/2;goal.y=hgt/2;
  for(const x of[X(b[0]),X(b[2])])for(const z of[Z(b[1]),Z(b[3])])for(const y of[0,hgt]){const p=new T.Vector3(x-goal.x,y-goal.y,z-goal.z);r=Math.max(r,Math.abs(p.dot(rt))/th+p.dot(d),Math.abs(p.dot(up))/tv+p.dot(d))}goal.r=r*pad};
const coarse=matchMedia('(pointer:coarse)').matches,hints={lakad:coarse?'Drag: look. Arrows: walk.':'Drag: look. Arrows or WASD: walk.',x:coarse?'Drag: rotate. Pinch: zoom. Two fingers: move.':'Drag: rotate. Scroll: zoom. Right-drag: move.'};
const sync=()=>{for(const b of document.querySelectorAll('[data-a]'))b.setAttribute('aria-pressed',false);house.roof.visible=st.roof;house.furniture.visible=st.furn;house.high.visible=st.cut>=2.2;house.stub.visible=st.furn&&st.cut<2.2;useBaked(st.roof&&st.cut>=WH);dg.visible=st.dims&&!st.roof;
  for(const k of['roof','furn','tags','dims'])$('t-'+k).setAttribute('aria-pressed',st[k]&&!(st.roof&&(k==='dims'||k==='tags')));
  for(const b of document.querySelectorAll('[data-v]'))b.setAttribute('aria-pressed',b.dataset.v===st.view);
  for(const b of $('rooms').children)b.setAttribute('aria-pressed',+b.dataset.i===st.room);
  labels.forEach((l,i)=>l.e.classList.toggle('on',i===st.room));
  for(const c of[...hi.children]){c.geometry.dispose();hi.remove(c)}
  if(st.room>=0&&st.view!=='lakad')for(const q of rooms[st.room].r){const g=new T.PlaneGeometry((q[2]-q[0])*S,(q[3]-q[1])*S);g.rotateX(-Math.PI/2);const m=new T.Mesh(g,hiM);m.position.set((X(q[0])+X(q[2]))/2,(rooms[st.room].g?GL+.02:FL)+.03,(Z(q[1])+Z(q[3]))/2);hi.add(m)}
  $('cut').value=st.cut;$('cutv').textContent=st.cut.toFixed(1)+' m';$('pad').hidden=st.view!=='lakad';$('hint').textContent=hints[st.view]||hints.x;$('hint').className=st.view==='lakad'?'':'o';touch()};
const setCut=c=>{if(c!==st.cut)solids=house.setCut(c);st.cut=c};
const level=()=>{const c=walk.x/S+9,r=walk.z/S+23,i=(a,b,d,e)=>c>a&&c<d&&r>b&&r<e;if(i(0,4,12,40.1))return FL;if(i(8.4,40,12,44.7))return Math.min(FL,Math.ceil((44.55-r)/.56)*FL/9);if(r<4&&r>0&&c>0&&c<18)return GL;return c>=12&&c<17.8&&r<46?rampY(r):.03};
const inside=()=>{if(st.view!=='lakad')return false;const c=walk.x/S+9,r=walk.z/S+23;return c>.1&&c<12&&r>4&&r<35.9};
const stand=(c,r,tc,tr)=>{walk.x=X(c);walk.z=Z(r);walk.yaw=Math.atan2(-(tc-c),-(tr-r));walk.pitch=-.08;walk.y=level()+1.55};
const go=(v,snap)=>{$('shot').hidden=true;st.view=v;st.room=-1;const wide=cam.aspect>1.15;
  if(v==='lakad'){st.roof=true;setCut(WH);cam.fov=66;stand(9.6,47.6,7.6,38)}
  else{cam.fov=32;const open=v==='loob'||v==='plan';st.roof=!open;setCut(open?(v==='plan'?1.2:1.5):WH);
    if(v==='plan'){goal.th=wide?Math.PI/2:0;goal.ph=.001}if(v==='loob'){goal.th=wide?1.12:.42;goal.ph=wide?.82:.68}if(v==='harap'){goal.th=wide?.5:.42;goal.ph=1.4}if(v==='likod'){goal.th=Math.PI-.7;goal.ph=1.12}
    cam.updateProjectionMatrix();fit(open&&st.dims?[-4.6,0,18,49.6]:v==='harap'?[0,22,18,46]:v==='likod'?[0,0,18,30]:[0,0,18,46],open?FL+1:6,open?1.04:1.02);if(snap||calm)Object.assign(cur,goal)}
  cam.updateProjectionMatrix();sync()};
const pick=i=>{$('shot').hidden=true;const o=rooms[i];if(st.view==='lakad'){st.room=i;stand(...o.at);sync();return}if(st.room===i){go('loob');return}
  st.view='loob';st.room=i;st.roof=false;if(st.cut>1.5)setCut(1.5);goal.th=.35;goal.ph=.6;cam.fov=32;cam.updateProjectionMatrix();const b=o.b;fit([b[0]-1,b[1]-1,b[2]+1,b[3]+1],1.5,1.25);if(calm)Object.assign(cur,goal);sync()};
document.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>go(b.dataset.v));
$('rooms').onclick=e=>{const b=e.target.closest('button');if(b)pick(+b.dataset.i)};
$('t-roof').onclick=()=>{st.roof=!st.roof;if(st.roof)setCut(WH);sync()};
for(const k of['furn','tags','dims'])$('t-'+k).onclick=()=>{if(st.roof&&k!=='furn'&&st.view!=='lakad'){st.roof=false;st[k]=true}else st[k]=!st[k];sync()};
$('cut').oninput=e=>{st.roof=false;setCut(+e.target.value);sync()};

const pts=new Map();let moved=0,gap=0;const cv=renderer.domElement;
const pan=(dx,dy)=>{const k=goal.r*Math.tan(cam.fov*Math.PI/360)*2/stage.clientHeight,c=Math.cos(goal.th),s=Math.sin(goal.th);goal.x=Math.max(-8,Math.min(8,goal.x-(dx*c+dy*s)*k));goal.z=Math.max(-14,Math.min(14,goal.z-(-dx*s+dy*c)*k))};
const zoom=f=>{goal.r=Math.max(2.5,Math.min(70,goal.r*f));dirty=true};
cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY]);if(pts.size===1)moved=0;gap=0});
cv.addEventListener('pointermove',e=>{const p=pts.get(e.pointerId);if(!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];if(!dx&&!dy)return;moved+=Math.abs(dx)+Math.abs(dy);p[0]=e.clientX;p[1]=e.clientY;dirty=true;
  if(st.view==='lakad'){walk.yaw+=dx*.005;walk.pitch=Math.max(-1.2,Math.min(1.2,walk.pitch+dy*.005));return}
  if(pts.size===2){const[a,b]=[...pts.values()],g=Math.hypot(a[0]-b[0],a[1]-b[1]);if(gap)zoom(gap/g);gap=g;pan(dx/2,dy/2)}else if(e.buttons===2||e.shiftKey)pan(dx,dy);else{goal.th-=dx*.006;goal.ph=Math.max(.001,Math.min(1.5,goal.ph-dy*.006))}});
const end=e=>{if(!pts.delete(e.pointerId))return;gap=0;if(e.type==='pointerup'&&!pts.size&&moved<6&&!st.roof&&st.view!=='lakad'){const q=stage.getBoundingClientRect(),ray=new T.Raycaster();ray.setFromCamera(new T.Vector2((e.clientX-q.left)/q.width*2-1,1-(e.clientY-q.top)/q.height*2),cam);
  const h=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-FL),new T.Vector3());if(!h)return;const c=h.x/S+9,r=h.z/S+23,i=rooms.findIndex(o=>o.r.some(k=>c>k[0]&&c<k[2]&&r>k[1]&&r<k[3]));if(i>=0)pick(i)}};
cv.addEventListener('pointerup',end);cv.addEventListener('pointercancel',end);cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('wheel',e=>{e.preventDefault();if(st.view!=='lakad')zoom(Math.exp(Math.max(-60,Math.min(60,e.deltaY))*.003))},{passive:false});
const km={ArrowUp:'w',ArrowDown:'s',ArrowLeft:'a',ArrowRight:'d',w:'w',a:'a',s:'s',d:'d',W:'w',A:'a',S:'s',D:'d'};
$('t-sound').onclick=e=>{const b=e.currentTarget,on=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',on);mute(!on)};
addEventListener('keydown',e=>{if(st.view==='lakad'&&km[e.key]&&e.target.type!=='range'){keys[km[e.key]]=1;e.preventDefault()}});
addEventListener('keyup',e=>{if(km[e.key])keys[km[e.key]]=0});addEventListener('blur',()=>{for(const k in keys)keys[k]=0});
for(const b of $('pad').children){b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys[b.dataset.k]=1};b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>keys[b.dataset.k]=0;b.oncontextmenu=e=>e.preventDefault()}

const extra=[[0,39.8,8.66,40.2],[11.68,36,12.1,44.6],[0,40,8.5,41.3],[0,45.5,8.2,46],[8.5,40.2,8.66,44.4]];
// big furniture you walk around, not through
const stuff=[[CAR[0]-1.95,CAR[1]-4.5,CAR[0]+1.95,CAR[1]+4.5],[6.5,31.25,8.45,35.3],[.3,31.7,1.35,34.7],[3.75,32.3,5.05,33.6],[3.7,34.1,5.3,35.7],[3,25.8,5.9,29.3],[6.3,25.4,11.7,26.7],[10.5,26.6,11.7,30.15],[7.45,9.7,11.7,12.7],[2.8,11.7,7,12.9],[7.55,13.3,11.7,15.7],[2.8,13.1,6,14.3],[7,16.65,9.9,17.7],[7.55,19.9,11.7,22.3],[2.8,21.3,6,22.5],[7,17.9,9.9,18.95],[3,4.3,6.9,5.5],[5.5,6.3,6.8,7.5],[3.9,22.7,6.2,23.6],[7.35,4.3,8.6,5.2],[3.4,37.1,5,38.9]];
const hit=(x,z)=>{const c=x/S+9,r=z/S+23,q=.17/S;return c<-3||c>21||r<.5||r>54||(r<46&&(c<.5||c>17.1))||extra.some(k=>c>k[0]-q&&c<k[2]+q&&r>k[1]-q&&r<k[3]+q)||(st.furn&&stuff.some(k=>c>k[0]-.2&&c<k[2]+.2&&r>k[1]-.2&&r<k[3]+.2))||solids.some(k=>c>k[0]-q&&c<k[2]+q&&r>k[1]-q&&r<k[3]+q)};
const v=new T.Vector3();let used=[];
const place=(l,show)=>{if(show){v.copy(l.p).project(cam);show=v.z<1&&Math.abs(v.x)<1.1&&Math.abs(v.y)<1.1}
  if(show){l.w??=(l.e.hidden=false,l.e.offsetWidth);const a=(v.x+1)/2*stage.clientWidth,b=(1-v.y)/2*stage.clientHeight;show=!used.some(u=>Math.abs(u[0]-a)<(u[2]+l.w)/2&&Math.abs(u[1]-b)<20);if(show){used.push([a,b,l.w]);l.e.style.transform=`translate(-50%,-50%) translate(${a.toFixed(1)}px,${b.toFixed(1)}px)`}}l.e.hidden=!show};
let last=0,slow=16,late=0,wasDirty=false;
// the power lines run between the road and the house: leave them out when looking from across the road
let wireOff=false;
const tick=t=>{requestAnimationFrame(tick);if(!window.__hold)frame(t)},frame=t=>{const dt=Math.min(.05,(t-last)/1000||.016);if(autoQ&&wasDirty&&t-last<1000){slow=slow*.9+(t-last)*.1;if(slow>55&&++late>25){late=0;slow=20;const o=Object.keys(QL),i=o.indexOf(qual);if(i>0)setQ(o[i-1])}}wasDirty=dirty;last=t;if(!$('shot').hidden)return;
  if(st.view==='lakad'){const f=(keys.w||0)-(keys.s||0),s=(keys.d||0)-(keys.a||0);
    if(f||s){const sp=2.2*dt/Math.hypot(f,s),a=Math.sin(walk.yaw),b=Math.cos(walk.yaw),nx=walk.x+(-a*f+b*s)*sp,nz=walk.z+(-b*f-a*s)*sp;const ox=walk.x,oz=walk.z;if(!hit(nx,walk.z))walk.x=nx;if(!hit(walk.x,nz))walk.z=nz;const k=walk.z/S+23;walked(Math.hypot(walk.x-ox,walk.z-oz),inside()&&k>7.6&&!(k>22.6&&k<25.3&&walk.x/S+9>2.7));dirty=true}
    const y=level()+1.55;if(Math.abs(y-walk.y)>.002){walk.y+=(y-walk.y)*Math.min(1,dt*10);dirty=true}cam.position.set(walk.x,walk.y,walk.z);cam.rotation.set(walk.pitch,walk.yaw,0,'YXZ')}
  else{const k=calm?1:1-Math.exp(-dt*9);for(const i in cur){const d=goal[i]-cur[i];if(Math.abs(d)>.0008){cur[i]+=d*k;dirty=true}}const s=Math.sin(cur.ph);cam.position.set(cur.x+cur.r*s*Math.sin(cur.th),Math.max(.25,cur.y+cur.r*Math.cos(cur.ph)),cur.z+cur.r*s*Math.cos(cur.th));cam.up.set(0,1,0);cam.lookAt(cur.x,cur.y,cur.z)}
  {const v=st.view==='lakad'?(inside()?.06:.1):Math.max(.06,cur.r*.05);if(Math.abs(cam.near-v)>v*.02){cam.near=v;cam.updateProjectionMatrix()}} // a tight depth range keeps thin layers apart
  const near=st.view==='lakad';pivots.forEach((g,i)=>{const[a,b,,,,x,z]=doors[i],w=i===7?1.08:i===1?.75:.72,d=Math.hypot(walk.x-X(a)-x*w/2,walk.z-Z(b)-z*w/2),k=!near||d<(i===7?2.3:1.35)?1:0;if(door[i]!==k){setDoor(i,Math.max(0,Math.min(1,door[i]+Math.sign(k-door[i])*dt*1.5)));if(calm)setDoor(i,k);dirty=true}});
  if(baked.userData.doorK)baked.userData.doorK.value=Math.max(1,8.5/Math.max(expo,1));
  const ins=inside(),want=ins?15:2.3;const far=cam.position.z>18.9;if(far!==wireOff){wireOff=far;scene.traverse(m=>{if(m.isMesh&&m.material.name==='wire')m.visible=!far});dirty=true}const yard=!ins||door[1]>.02&&cam.position.z/S+23<9;if(ins+2*yard!==edges){edges=ins+2*yard;extLight.userData.slivers?.(yard);baked.userData.slivers?.(ins)}look(ins?1:0);if(Math.abs(want-expo)>.01){expo+=(want-expo)*(calm?1:Math.min(1,dt*6));if(n)outM.uniforms.e.value=expo}
  if(dirty){dirty=false;cam.updateMatrixWorld();drawQuick();
    const w=st.view==='lakad';used=[];if(st.room>=0)place(labels[st.room],st.tags&&!st.roof&&!w);labels.forEach((l,i)=>i===st.room||place(l,st.tags&&!st.roof&&!w));dims.forEach(l=>place(l,st.dims&&!st.roof&&!w));cleanAt=t+140}
  else if(t>cleanAt&&n<(inside()?24:MAX))drawSample()};
let first=true;const size=new ResizeObserver(()=>{const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);for(const r of[shot,quick,...acc])r.setSize(W(),H());for(const m of mirrors)m.userData.resize(W(),H());const o=cam.aspect;cam.aspect=w/h;cam.updateProjectionMatrix();dirty=true;if(first||(o>1.15)!==(cam.aspect>1.15)&&st.view!=='lakad'){go(first?'harap':st.view,true);first=false}});
size.observe(stage);
const setQ=(q,user)=>{qual=q;const[pr,mx,sh,gr,ft]=QL[q];MAX=mx;renderer.setPixelRatio(q==='ultra'?Math.max(1.5,Math.min(devicePixelRatio*1.25,2.5)):Math.min(devicePixelRatio,pr));const w=stage.clientWidth,h=stage.clientHeight;if(w&&h){renderer.setSize(w,h,false);for(const r of[shot,quick,...acc])r.setSize(W(),H());for(const m of mirrors)m.userData.resize(W(),H())}
  sun.shadow.mapSize.set(sh,sh);sun.shadow.map?.dispose();sun.shadow.map=null;house.blades.count=Math.round(house.blades.instanceMatrix.count*(small?Math.min(1,gr*12):gr));house.site.traverse(o=>{if(o.userData.far)o.visible=!!ft});
  if(user){autoQ=false;try{localStorage.setItem('kalidad',q)}catch{}}for(const b of document.querySelectorAll('[data-q]'))b.setAttribute('aria-pressed',b.dataset.q===q);touch()};
for(const b of document.querySelectorAll('[data-q]'))b.onclick=()=>setQ(b.dataset.q,true);setQ(qual);
// fixed camera angles, the same ones used for the renders. Outside ones can be orbited, inside ones walked from.
const shotAt=k=>{const[lens,e,t]=house.angles[k],ins=e[3],hf=18/lens;$('shot').hidden=true;
  if(ins){st.view='lakad';st.room=-1;st.roof=true;setCut(WH);walk.x=e[0];walk.z=e[2];const d=Math.hypot(t[0]-e[0],t[2]-e[2]);walk.yaw=Math.atan2(-(t[0]-e[0]),-(t[2]-e[2]));walk.y=level()+1.55;walk.pitch=Math.atan2(t[1]-walk.y,d)}
  else{st.view='anggulo';st.room=-1;st.roof=k!=='dollhouse';setCut(st.roof?WH:1.5);const v=new T.Vector3(e[0]-t[0],e[1]-t[1],e[2]-t[2]),r=v.length();Object.assign(goal,{x:t[0],y:t[1],z:t[2],r,ph:Math.acos(v.y/r),th:Math.atan2(v.x,v.z)});Object.assign(cur,goal)}
  cam.fov=2*Math.atan(Math.min(hf/cam.aspect,ins?.95:9))*180/Math.PI;cam.updateProjectionMatrix();sync();for(const b of document.querySelectorAll('[data-a]'))b.setAttribute('aria-pressed',b.dataset.a===k)};
for(const b of document.querySelectorAll('[data-a]'))b.onclick=()=>shotAt(b.dataset.a);document.fonts?.ready.then(()=>{for(const l of[...labels,...dims])l.w=undefined;dirty=true});
// what the windows mirror from outside: three small panoramas of the real garden, street and driveway, taken once
{const pm=new T.PMREMGenerator(renderer),hid=[],sh=[sky.visible,sky.intensity,amb.value,st.roof,outK.value],k=small?256:1024;st.roof=true;setCut(WH);sync();look(0);outK.value=1;amb.value=.9;aim(sun,SUN);sun.intensity=SUNI;dir.set(.15,1,.1).normalize();aim(sky,dir);sky.visible=true;sky.color.copy(SKY);sky.intensity=SKYI*.6;sun.shadow.needsUpdate=sky.shadow.needsUpdate=renderer.shadowMap.needsUpdate=true;
 scene.traverse(m=>{if(m.visible&&(m.isSprite||mirrors.includes(m)||m.isMesh&&!Array.isArray(m.material)&&/glass|^wire$|^car-/i.test(m.material.name))){m.visible=false;hid.push(m)}});dg.visible=false;
 for(const[q,c,y,r]of[['front',6,FL+1.5,38.6],['side',14.35,GL+1.1,13.6],['back',6.5,GL+1.5,2.4]]){const rt=new T.WebGLCubeRenderTarget(k,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter}),cc=new T.CubeCamera(.1,400,rt);cc.position.set(X(c),y,Z(r));cc.update(renderer,scene);outEnv[q]=pm.fromCubemap(rt.texture).texture;rt.dispose()}
 for(const m of CM){m.envMap=outEnv.side;m.needsUpdate=true}pm.dispose();for(const m of hid)m.visible=true;[sky.visible,sky.intensity,amb.value,st.roof,outK.value]=sh;sun.shadow.needsUpdate=true;sync()}
$('wait').hidden=true;requestAnimationFrame(tick);
const settle=k=>{for(let i=0;i<pivots.length;i++)setDoor(i,1);expo=0;const h=window.__hold;window.__hold=false;frame(performance.now());window.__hold=h;expo=inside()?15:2.3;if(baked.userData.doorK)baked.userData.doorK.value=Math.max(1,8.5/expo);cam.updateMatrixWorld();drawQuick();for(let i=0;i<k;i++)drawSample();outM.uniforms.k.value=1;pass(outM,null)},grab=()=>{pass(outM,null);return renderer.domElement.toDataURL()};
window.__app={settle,grab,shotAt,setQ,scene,house,go,pick,cam,st,info:renderer.info,get n(){return n}};
}

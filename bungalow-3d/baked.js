// The house with light baked in Blender: used whenever the roof is on, so walking inside looks like the renders.
import * as T from 'three';
import {doors,X,Z,FL,WH,LH,GL,D} from './plan.js';
// reflections are photos taken from one point per room. Knowing the walls, each one is shifted to where it really belongs.
T.ShaderChunk.envmap_physical_pars_fragment=T.ShaderChunk.envmap_physical_pars_fragment.replace('reflectVec = inverseTransformDirection( reflectVec, viewMatrix );',`reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
#ifdef BOXP
 {vec3 wq=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz,rv=reflectVec+1e-5,m3=max((bxMax-wq)/rv,(bxMin-wq)/rv);reflectVec=normalize(wq+rv*max(min(min(m3.x,m3.y),m3.z),0.)-bxPos);}
#endif`).replace('#ifdef USE_ENVMAP','#ifdef USE_ENVMAP\n#ifdef BOXP\nuniform vec3 bxMin,bxMax,bxPos;\n#endif');
const box=(a,b,c,d,x,z,y0=FL,y1=FL+WH,py=2.85)=>({min:new T.Vector3(X(a),y0,Z(b)),max:new T.Vector3(X(c),y1,Z(d)),pos:new T.Vector3(X(x),py,Z(z))});
export const BOX={sala:box(.3,25.4,11.7,35.7,6.3,30.3,FL,FL+LH),kusina:box(6.2,25.4,11.7,35.7,8.8,28.6),dirty:box(.3,4.3,6.9,7.5,2.2,6),hall:box(.3,7.7,2.5,25.4,1.4,16),b1:box(2.7,7.7,11.7,12.9,5.5,9.7),b2:box(2.7,13.1,11.7,17.7,6.2,15.6),b3:box(2.7,17.9,11.7,22.5,6.2,20),t1:box(2.7,22.7,11.7,25.2,5.5,24.4),t2:box(7.1,4.3,11.7,7.5,8.2,6.6),garage:box(12,-10,32,60,14.35,13.6,GL,GL+2.6,GL+1.1)};
export const boxed=(s,b)=>{s.uniforms.bxMin={value:b.min};s.uniforms.bxMax={value:b.max};s.uniforms.bxPos={value:b.pos}};

// ext: light for the outside walls, roof and paving. It holds sky and bounced light only; the sun stays live.
export async function loadBaked(renderer,mats,progress=()=>{},ext=false,outK={value:1}){
  const doorK={value:1};
  const{meta,data}=await import(ext?'./light/ext.js':'./light/house.js');progress(.5);
  if(meta.plan!==3)return new T.Group(); // light baked for an older plan: fall back to live light
  const bin=Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer,img=new T.TextureLoader();
  const map=await img.loadAsync(ext?'light/ext.jpg':'light/map.jpg');map.colorSpace=T.NoColorSpace;map.generateMipmaps=false;map.minFilter=T.LinearFilter; // mipmaps would bleed between faces
  progress(.7);
  // one reflection probe per room, decoded to real brightness
  const pm=new T.PMREMGenerator(renderer),env={};
  await Promise.all([...new Set(meta.chunks.map(c=>c.r))].filter(r=>r!=='out').map(async r=>{const t=await img.loadAsync(`light/${r}.jpg`),w=t.image.width,h=t.image.height,c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(t.image,0,0);
    const s=g.getImageData(0,0,w,h).data,f=new Uint16Array(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const a=(y*w+x)*4,b=((h-1-y)*w+x)*4;for(let k=0;k<3;k++)f[b+k]=T.DataUtils.toHalfFloat(meta.lo2*2**(s[a+k]/255*meta.stops));f[b+3]=15360}
    const d=new T.DataTexture(f,w,h,T.RGBAFormat,T.HalfFloatType);d.mapping=T.EquirectangularReflectionMapping;d.minFilter=d.magFilter=T.LinearFilter;d.needsUpdate=true;env[r]=pm.fromEquirectangular(d).texture;d.dispose();t.dispose()}));
  progress(.9);
  const by=new Map();for(const m of mats)by.has(m.name)||by.set(m.name,m);
  const cache=new Map(),group=new T.Group(),pivots=doors.map(([a,b,c,d,,x,z])=>{const g=new T.Group(),t=Math.atan2(-z,x)-Math.atan2(-(d-b),c-a);g.position.set(X(a),0,Z(b));g.userData.shut=Math.atan2(Math.sin(t),Math.cos(t));return g}),size=meta.hi.map((h,i)=>h-meta.lo[i]);group.name='baked';
  const mat=c=>{const id=c.r+c.m+c.k;if(cache.has(id))return cache.get(id);const b=by.get(c.m);if(!b)console.warn('no material',c.m);const m=(b||new T.MeshStandardMaterial()).clone();m.name=c.m;if(c.m==='plinth'){m.polygonOffset=true;m.polygonOffsetFactor=m.polygonOffsetUnits=2}const rf=c.m==='oak-floor'&&/^(hall|kusina)$/.test(c.r)?'sala':c.r; /* one floor runs through these rooms, so it needs one reflection */if(c.m==='steel'&&/^(kusina|dirty)$/.test(c.r)){m.roughness=.5;m.color.multiplyScalar(.8)} /* brushed sinks */const sink=c.m==='steel'&&/^(kusina|dirty)$/.test(c.r),flat_=/^(wall-in|ceiling)$/.test(c.m); /* matte paint: the corrected reflection would show as hard patches in the corners */if(env[rf]){m.envMap=env[rf];m.envMapIntensity=1;if(!flat_)m.defines={...m.defines,BOXP:''}}
    const atlas=c.k==='a',dk=/^doorh?-[17]$/.test(c.m),back=false;const out_=ext||c.r==='out',door_=/^door-/.test(c.m),wb=meta.wb||[1,1,1];m.customProgramCacheKey=()=>'baked-'+c.k+dk+out_+door_+ext+!!env[rf]+flat_+sink;
    m.onBeforeCompile=s=>{if(env[rf]&&!flat_)boxed(s,BOX[rf]);s.uniforms.lmT={value:map};s.uniforms.doorK=doorK;s.uniforms.outK=outK;
      s.vertexShader=(atlas?'attribute vec2 lmuv;centroid varying vec2 vLm;\n':'attribute vec3 lit;centroid varying vec3 vLm;\n')+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvLm='+(atlas?'lmuv':'lit')+';');
      s.fragmentShader='uniform float outK;\n'+(dk?'uniform float doorK;\n':'')+(atlas?'uniform sampler2D lmT;centroid varying vec2 vLm;\n':'centroid varying vec3 vLm;\n')+s.fragmentShader.replace('#include <aomap_fragment>',`vec3 bl=${atlas?'texture2D(lmT,vLm).rgb':'clamp(vLm,0.,1.)'};bl=(exp2(bl*${meta.stops.toFixed(1)})-1.)*${(meta.lo2*1.2).toFixed(5)};${dk?'bl*=doorK;':''}${out_?`bl*=vec3(${wb.map(v=>(1/v).toFixed(4)).join()});`:''}${door_?'bl=mix(vec3(dot(bl,vec3(.25,.6,.15))),bl,.45);':''}${ext?'bl*=clamp(1.+1.1*dot(normal-nonPerturbedNormal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz),.5,1.6);':''}
        ${ext?'bl=mix(bl,vec3(dot(bl,vec3(.25,.6,.15))),.7)*.74;':''}float occ=clamp(dot(bl,vec3(.333))*9.,.42,1.);${env[c.r]?'bl*=clamp((dot(getIBLIrradiance(normal),vec3(.333))+.002)/(dot(getIBLIrradiance(nonPerturbedNormal),vec3(.333))+.002),.35,2.2);':''}${ext?'':'reflectedLight.directDiffuse=vec3(0.);reflectedLight.directSpecular=vec3(0.);'}reflectedLight.indirectDiffuse=material.diffuseColor*bl;reflectedLight.indirectSpecular*=occ${c.r==='out'?'':'*1.2'};${sink?'reflectedLight.indirectSpecular=mix(vec3(dot(reflectedLight.indirectSpecular,vec3(.3,.55,.15))),reflectedLight.indirectSpecular,.2)*.62;':''}`).replace('#include <lights_fragment_begin>',ext?T.ShaderChunk.lights_fragment_begin.replace(/(getDirectionalLightInfo[\s\S]*?)RE_Direct\(/,'$1if(UNROLLED_LOOP_INDEX==0)RE_Direct('):T.ShaderChunk.lights_fragment_begin.replaceAll('NUM_DIR_LIGHTS > 0','0 > 1')) // the sun is already in the bake
        .replace('#include <opaque_fragment>','outgoingLight=min(max(outgoingLight,vec3(0.)),vec3(6.))'+(out_?'*outK':'')+';\n#include <opaque_fragment>')};
    cache.set(id,m);return m};
  for(const c of meta.chunks){const g=new T.BufferGeometry(),q=new Uint16Array(bin,c.o[0],c.v*4),n=new Int8Array(bin,c.o[1],c.v*4),u=new Uint16Array(bin,c.o[2],c.v*2),U=new Float32Array(c.v*2);
    for(let i=0;i<c.v;i++){U[i*2]=u[i*2]/65535*c.u[2]+c.u[0];U[i*2+1]=u[i*2+1]/65535*c.u[3]+c.u[1]}
    const p=new T.BufferAttribute(q,4,true);g.setAttribute('position',p);g.setAttribute('normal',new T.BufferAttribute(n,4,true));g.setAttribute('uv',new T.BufferAttribute(U,2));
    c.k==='a'?g.setAttribute('lmuv',new T.BufferAttribute(new Uint16Array(bin,c.o[3],c.v*2),2,true)):g.setAttribute('lit',new T.BufferAttribute(new Uint16Array(bin,c.o[3],c.v*4),4,true));
    g.setIndex(new T.BufferAttribute(c.b32?new Uint32Array(bin,c.o[4],c.i):new Uint16Array(bin,c.o[4],c.i),1));g.computeBoundingSphere();
    // rounded edges make triangles metres long and millimetres wide; graphics chips get their depth wrong and they show through walls.
    // They go last in the index, so the side of the house the camera is not on can skip them.
    {const I=g.index.array,A=[],B=[];for(let t=0;t<I.length;t+=3){const a=I[t]*4,b=I[t+1]*4,d=I[t+2]*4,w=(i,j)=>[0,1,2].map(k=>(q[i+k]-q[j+k])/65535*size[k]),e=w(b,a),f=w(d,a),h=w(d,b),l=Math.max(Math.hypot(...e),Math.hypot(...f),Math.hypot(...h)),ar=Math.hypot(e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]);(l>.8&&ar/l<.006?B:A).push(I[t],I[t+1],I[t+2])}I.set(A);I.set(B,A.length);g.userData.solid=A.length}
    const m=new T.Mesh(g,mat(c));m.position.fromArray(meta.lo);m.scale.fromArray(size);m.castShadow=!0;m.receiveShadow=ext;m.userData.furn=!!c.f;m.userData.out=c.r==='out';const dm=c.m.match(/^doorh?-(\d)$/);if(dm){const[a,b]=doors[dm[1]],v=pivots[dm[1]];m.position.x-=X(a);m.position.z-=Z(b);
      // inner leaves are a touch bigger than baked, so they lap over the frame and no light shows round a shut door
      if(dm[1]!=='7'){const fit=(k,o0,o1,n0,n1)=>{const q=(n1-n0)/(o1-o0);m.position[k]=n0+(m.position[k]-o0)*q;m.scale[k]*=q},[,,c1,d1]=doors[dm[1]],L=X(c1)-X(a)||Z(d1)-Z(b),e=.022*Math.sign(L);fit(c1!==a?'x':'z',0,L,-e*.6,L+e);fit('y',FL+.008,FL+D-.045,FL+.004,FL+D-.012)}
      v.add(m)}else group.add(m)}
  for(const v of pivots)group.add(v);Object.assign(group.userData,{pivots,doorK,env});
  group.userData.slivers=on=>group.traverse(m=>{if(m.isMesh)m.geometry.setDrawRange(0,on?Infinity:m.geometry.userData.solid)});
  return group}

// Turns plan.js into a detailed three.js scene. Units are metres; plan positions are [column,row] squares.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {S,COLS,ROWS,FL,WH,X,Z,D,ext,int,rooms,walls,doors,plants} from './plan.js';

export const TAN=Math.tan(10*Math.PI/180);          // lean-to: 10° slope, high on the left, low on the right
export const roofY=x=>FL+WH+.03+(2.5-x)*TAN;          // underside of the roof framing at world x
let seed=11;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const DG=Math.PI/180;

export async function build({light=false,progress=()=>{}}){
  // ---------- loading (images only, so nothing needs fetch of blob urls)
  const files=['plaster_c','plaster_n','plaster_r','concrete_c','concrete_n','concrete_r','oak_c','oak_n','oak_r','tile_c','tile_n','tile_r','walnut_c','walnut_n','walnut_r','veneer_c','veneer_n','veneer_r','granite_c','granite_r','carpet_c','carpet_n','linen_c','linen_n','grass_c','dirt_c','dirt_n','sky'];
  const glbs=['sofa-two-seat','table-coffee-rect','chair-dining','light-pendant-modern','plant-floor-tall','plant-floor-02','plant-table','art-frame-landscape','art-frame-portrait','decor-pillows','decor-vase-ceramic','planter-box-long','table-side-low','chair-shell-stacking','bush1','bush2','bush3','oak','ash'];
  let done=0;const step=()=>progress(++done/(files.length+glbs.length));
  const tl=new T.TextureLoader(),tex={},gl={};
  const loader=new GLTFLoader();loader.register(p=>{p.textureLoader=new T.TextureLoader(p.options.manager);return{name:'img-textures'}});
  await Promise.all([...files.map(async f=>{const t=tex[f]=await tl.loadAsync(`tex/${f}.jpg`);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;if(/_c$|sky/.test(f))t.colorSpace=T.SRGBColorSpace;step()}),
    ...glbs.map(async f=>{const b=(await import(`./models/${f}.js`)).default;gl[f]=(await loader.parseAsync(Uint8Array.from(atob(b),c=>c.charCodeAt(0)).buffer,'')).scene;step()})]);

  // ---------- materials
  const all=[];
  const M=(name,o={})=>{const{t,tile=1,n=1,...r}=o;const m=new T.MeshStandardMaterial({name,roughness:.8,...r});
    if(t){m.map=tex[t+'_c'];if(tex[t+'_n']){m.normalMap=tex[t+'_n'];m.normalScale.set(n,n)}if(tex[t+'_r']){m.roughnessMap=tex[t+'_r'];m.roughness=r.roughness??1}}
    m.userData.tile=tile;all.push(m);return m};
  const canvasTex=(w,h,draw,srgb)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;if(srgb)t.colorSpace=T.SRGBColorSpace;return t};
  const wallM=M('wall',{t:'plaster',tile:1.6,n:.7}),inM=M('wall-in',{t:'plaster',tile:1.6,n:.35,color:0xfbf8f2}),capM=M('cut',{color:0x2c2e31,roughness:.9}),ceil=M('ceiling',{color:0xf1efea,roughness:.95}),
   plinth=M('plinth',{t:'concrete',tile:1.6}),pave=M('paving',{t:'concrete',tile:2.2,color:0xfff6ea}),
   oak=M('oak-floor',{t:'oak',tile:1.2,n:.6,roughness:.75}),tile=M('tile-floor',{t:'tile',tile:1.9,n:.8,roughness:.8}),
   walnut=M('walnut',{t:'walnut',tile:1.2,n:.6,roughness:.7}),veneer=M('veneer',{t:'veneer',tile:.8,n:.6,roughness:.75}),
   granite=M('granite',{t:'granite',tile:.9,roughness:.35}),carpet=M('carpet',{t:'carpet',tile:.3,roughness:1}),
   linen=M('linen',{t:'linen',tile:.3,color:0xffffff,roughness:1}),sheet=M('duvet-a',{t:'linen',tile:.3,color:0x8c4b45,roughness:1,side:T.DoubleSide}),sheetB=M('duvet-b',{t:'linen',tile:.3,color:0x5f7487,roughness:1,side:T.DoubleSide}),sheetC=M('duvet-c',{t:'linen',tile:.3,color:0x7f8a68,roughness:1,side:T.DoubleSide}),
   sheer=M('curtain',{t:'linen',tile:.3,color:0xf4efe6,roughness:1,side:T.DoubleSide}),
   bronze=M('bronze',{color:0x2a2522,roughness:.42,metalness:.55}),steel=M('steel',{color:0xc9cccf,roughness:.28,metalness:1}),black=M('black',{color:0x0d0e10,roughness:.25}),iron=M('iron',{color:0x17181a,roughness:.6,metalness:.4}),
   ceramic=M('ceramic',{color:0xf6f6f4,roughness:.08}),enamel=M('enamel',{color:0xeceded,roughness:.25}),mirror=M('mirror',{color:0xe8ecec,roughness:.02,metalness:1}),
   glass=M('glass',{color:0x050808,roughness:.03,metalness:0,transparent:true,opacity:.2,depthWrite:false,envMapIntensity:2.5}),
   trim=M('trim',{color:0xf3f1ec,roughness:.5}),fascia=M('fascia',{color:0x35302d,roughness:.5}),soffit=M('soffit',{color:0xe3dfd7,roughness:.8}),
   roofM=M('roof',{color:0x5e2420,roughness:.5,metalness:.2});
  const gridN=(nx,ny,gap)=>canvasTex(512,512,(g,w)=>{g.fillStyle='#8080ff';g.fillRect(0,0,w,w);const a=w/nx,b=w/ny;for(let i=0;i<nx;i++)for(let k=0;k<ny;k++){const x=i*a,y=k*b;g.fillStyle='#4080d8';g.fillRect(x,y,gap,b);g.fillStyle='#c080d8';g.fillRect(x+a-gap,y,gap,b);g.fillStyle='#80c0d8';g.fillRect(x,y,a,gap);g.fillStyle='#8040d8';g.fillRect(x,y+b-gap,a,gap)}});
  const gridC=(nx,ny,gap,line)=>canvasTex(512,512,(g,w)=>{for(let i=0;i<nx;i++)for(let k=0;k<ny;k++){const v=248-rnd()*7;g.fillStyle=`rgb(${v},${v},${v-2})`;g.fillRect(i*w/nx,k*w/ny,w/nx,w/ny)}g.fillStyle=line;for(let i=0;i<=nx;i++)g.fillRect(i*w/nx-gap/2,0,gap,w);for(let k=0;k<=ny;k++)g.fillRect(0,k*w/ny-gap/2,w,gap)},true);
  const wtile=M('wall-tile',{tile:1.2,roughness:.12});wtile.map=gridC(4,2,3,'#b9b8b2');wtile.normalMap=gridN(4,2,3);wtile.normalScale.set(.5,.5);
  // stained, slightly faded paint on the roof sheets
  roofM.roughnessMap=tex.concrete_r;roofM.map=canvasTex(512,512,(g,w)=>{g.fillStyle='#fff';g.fillRect(0,0,w,w);for(let i=0;i<260;i++){const x=rnd()*w,l=60+rnd()*300,y=rnd()*w;const q=g.createLinearGradient(x,0,x+l,0);q.addColorStop(0,'rgba(60,45,40,0)');q.addColorStop(.5,`rgba(70,55,48,${.03+rnd()*.07})`);q.addColorStop(1,'rgba(60,45,40,0)');g.fillStyle=q;g.fillRect(x,y,l,2+rnd()*9)}},true);roofM.userData.tile=3;

  // ---------- geometry helpers. Everything is queued per material and merged, so a group is a few draw calls.
  const world=new T.Group(),grp=n=>{const g=new T.Group();g.name=n;g.userData.q=new Map();world.add(g);return g};
  const project=(geo,t)=>{ // box-project uvs in metres so textures keep their real size
    const g=geo.index?geo.toNonIndexed():geo,p=g.attributes.position,n=g.attributes.normal,uv=new Float32Array(p.count*2);
    for(let i=0;i<p.count;i+=3){const k=[0,1,2].map(a=>Math.abs(n.getComponent(i,a)+n.getComponent(i+1,a)+n.getComponent(i+2,a))),m=k.indexOf(Math.max(...k));
      for(let j=i;j<i+3;j++){const x=p.getX(j),y=p.getY(j),z=p.getZ(j);uv[j*2]=(m===0?z:m===1?z:x)/t;uv[j*2+1]=(m===1?x:y)/t}}
    g.setAttribute('uv',new T.BufferAttribute(uv,2));for(const a in g.attributes)if(!/^(position|normal|uv)$/.test(a))g.deleteAttribute(a);return g};
  const add=(g,geo,m,keepUV)=>{geo=keepUV?(geo.index?geo.toNonIndexed():geo):project(geo,m.userData.tile);const q=g.userData.q;q.has(m)||q.set(m,[]);q.get(m).push(geo)};
  const flush=g=>{for(const[m,l]of g.userData.q){const e=new T.Mesh(mergeGeometries(l),m);l.forEach(x=>x.dispose());e.castShadow=m!==glass;e.receiveShadow=true;e.userData.own=true;g.add(e)}g.userData.q.clear()};
  const wipe=g=>{for(const c of [...g.children])if(c.userData.own){c.geometry.dispose();g.remove(c)}};
  const mbox=(g,x0,x1,y0,y1,z0,z1,m,r=0)=>{const w=x1-x0,h=y1-y0,d=z1-z0;if(w<=0||h<=0||d<=0)return;const e=r?new RoundedBoxGeometry(w,h,d,3,Math.min(r,w/2.01,h/2.01,d/2.01)):new T.BoxGeometry(w,h,d);e.translate((x0+x1)/2,(y0+y1)/2,(z0+z1)/2);add(g,e,m)};
  const box=(g,c0,r0,c1,r1,y0,y1,m,r)=>mbox(g,X(c0),X(c1),y0,y1,Z(r0),Z(r1),m,r);
  const F=(g,c0,r0,c1,r1,y0,y1,m,r)=>box(g,c0,r0,c1,r1,FL+y0,FL+y1,m,r);
  const rod=(g,a,b,rad,m,seg=10)=>{const A=new T.Vector3(...a),B=new T.Vector3(...b),d=B.clone().sub(A),e=new T.CylinderGeometry(rad,rad,d.length(),seg);e.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()));e.translate(...A.add(B).multiplyScalar(.5).toArray());add(g,e,m)};
  const cyl=(g,x,z,y0,y1,rad,m,rt=rad,seg=28)=>{const e=new T.CylinderGeometry(rt,rad,y1-y0,seg);e.translate(x,(y0+y1)/2,z);add(g,e,m)};
  const lathe=(g,x,y,z,pts,m,sx=1,sz=1)=>{const e=new T.LatheGeometry(pts.map(p=>new T.Vector2(...p)),36);e.scale(sx,1,sz);e.translate(x,y,z);e.computeVertexNormals();add(g,e,m)};
  const floor=(g,q,y,m)=>{const e=new T.PlaneGeometry((q[2]-q[0])*S,(q[3]-q[1])*S);e.rotateX(-Math.PI/2);e.translate((X(q[0])+X(q[2]))/2,y,(Z(q[1])+Z(q[3]))/2);add(g,e,m)};
  const put=(g,n,x,y,z,ry=0,s=1)=>{const o=gl[n].clone();o.position.set(x,y,z);o.rotation.y=ry;o.scale.multiplyScalar(s);o.traverse(e=>{if(e.isMesh){e.castShadow=!/glass/i.test(e.material.name);e.receiveShadow=true;if(!all.includes(e.material))all.push(e.material)}});g.add(o);return o};
  gl['light-pendant-modern'].traverse(e=>{if(e.isMesh&&/glass/.test(e.material.name))Object.assign(e.material,{map:null,normalMap:null,roughnessMap:null,metalnessMap:null,metalness:0,roughness:.04,transparent:true,opacity:.24,depthWrite:false}),e.material.color.set(0x1c2120)});
  for(const n of ['bush1','bush2','bush3','oak','ash'])gl[n].traverse(e=>{if(e.isMesh&&e.material.alphaTest){e.material.side=T.DoubleSide;e.material.name='leaf'}});

  // ---------- site
  const site=grp('site');
  const grassM=M('lawn',{color:0xffffff,roughness:1});grassM.map=tex.grass_c;grassM.userData.tile=3.1;
  {const e=new T.CircleGeometry(260,96);e.rotateX(-Math.PI/2);const g=project(e,3.1);const m=new T.Mesh(g,grassM);m.receiveShadow=true;m.position.y=-.012;m.name='ground';site.add(m);
   // break up the repeat and fade to haze far away
   grassM.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`vec4 g1=texture2D(map,vMapUv),g2=texture2D(map,vMapUv*.173+.37),g3=texture2D(map,vMapUv*.031);diffuseColor.rgb*=mix(g1.rgb,g2.rgb,.35)*(.55+g3.g*1.35);`)}}
  const dirtM=M('dirt',{roughness:1});dirtM.map=tex.dirt_c;dirtM.normalMap=tex.dirt_n;dirtM.userData.tile=2.6;
  {const e=new T.PlaneGeometry(240,7.4,160,10);e.rotateX(-Math.PI/2);e.translate(0,.004,15.6);const p=e.attributes.position;for(let i=0;i<p.count;i++){const z=p.getZ(i);if(Math.abs(z-15.6)>3.5)p.setZ(i,z+Math.sin(p.getX(i)*.9)*.25+Math.sin(p.getX(i)*2.3)*.14)}const m=new T.Mesh(project(e,2.6),dirtM);m.receiveShadow=true;m.name='road';site.add(m)}
  box(site,13,36,18,46.5,-.05,.05,pave);for(const r of [38.5,41,43.5])box(site,13,r-.015,18,r+.015,.05,.0505,iron);box(site,15.49,36,15.51,46.5,.05,.0505,iron);
  for(let i=0;i<5;i++)box(site,10.4,38.1+i*1.65,12.6,39.35+i*1.65,-.03,.03,pave,.012);
  for(const[a,b,c,d]of[[-.1,-.1,.1,46],[17.9,-.1,18.1,36],[.1,-.1,17.9,.1]])box(site,a,b,c,d,-.05,.13,plinth,.01);
  box(site,4,4,14,34.5,-.05,FL-.004,plinth);box(site,4,34.5,10.15,37,-.05,FL-.004,plinth);box(site,10.15,34.5,13,37,-.05,FL-.004,plinth);box(site,10.15,37,13,37.6,-.05,.15,plinth,.01);
  box(site,14,29,18,36,-.05,FL,pave);box(site,14,28.4,18,29,-.05,.15,pave,.01);
  let lift=0;for(const o of rooms)if(!o.g)for(const q of o.r)floor(site,o.n==='Porch'?q:[q[0]-.1,q[1]-.1,q[2]+.1,q[3]+.1],FL+(o.f==='wood'?0:.004)+(lift+=.0003),o.f==='wood'?oak:tile);

  // plants
  const frond=(()=>{const P=[],n=24;const at=t=>new T.Vector3(t*.98,Math.sin(t*2.35)*.42-t*t*.18,0);const tri=(a,b,c)=>P.push(...a.toArray(),...b.toArray(),...c.toArray());
    for(let i=0;i<n;i++){const t=.14+.86*i/n,a=at(t),b=at(t+.013),l=.38*Math.sin(Math.PI*Math.min(1,t*.85+.12))+.05;for(const s of [-1,1]){const tip=new T.Vector3(a.x+l*.62,a.y-l*.55,s*l*.95),mid=new T.Vector3(a.x+l*.3,a.y+l*.05,s*l*.5);tri(a,b,mid);tri(b,tip,mid);tri(a,mid,tip)}}
    for(let i=0;i<8;i++){const a=at(i/8),b=at((i+1)/8),w=.012*(1-i/9);const q=(v,o)=>new T.Vector3(v.x,v.y,v.z+o);tri(q(a,w),q(b,w),q(a,-w));tri(q(b,w),q(b,-w),q(a,-w))}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.computeVertexNormals();return g})();
  const palmM=M('palm',{color:0x3a5a26,roughness:.5,side:T.DoubleSide}),palmG=(()=>{const l=[];for(let k=0;k<17;k++){const f=frond.clone(),e=.75+rnd()*.35;f.scale(e*1.15,e,e*.85);f.rotateZ((k%3)*.36-.02+rnd()*.15);f.rotateY(k*2.4+rnd()*.3);l.push(f)}return mergeGeometries(l)})();
  const trunkG=(()=>{const g=new T.CylinderGeometry(.05,.075,1,9,8);const p=g.attributes.position;for(let i=0;i<p.count;i++){const k=1+.14*Math.sin(p.getY(i)*44);p.setX(i,p.getX(i)*k);p.setZ(i,p.getZ(i)*k)}g.translate(0,.5,0);g.computeVertexNormals();return g})(),trunkM=M('trunk',{color:0x6d5a45,roughness:.95});
  plants.forEach(([c,r,q,star],i)=>{const R=q*S,x=X(Math.max(.7,Math.min(17.3,c))),z=Z(Math.max(.8,Math.min(45.3,r))),a=i*2.1;
    if(star){const h=q>.8?.75:.12;const t=new T.Mesh(trunkG,trunkM);t.scale.y=h;t.position.set(x,0,z);const p=new T.Mesh(palmG,palmM);p.scale.setScalar(R*1.75);p.position.set(x,h,z);p.rotation.y=a;for(const e of[t,p]){e.castShadow=e.receiveShadow=true;site.add(e)}}
    else if(q>1)put(site,i%2?'oak':'ash',x,0,z,a,.66+.1*(i%3));
    else put(site,['bush1','bush2','bush3'][i%3],x,-.02,z,a,R*[1.5,2.2,1.05][i%3])});
  put(site,'planter-box-long',X(6.4),0,Z(37.62),0,1.05);put(site,'bush2',X(5.9),.3,Z(37.62),1,.42);put(site,'bush2',X(6.9),.3,Z(37.62),2.6,.46);
  // neighbourhood trees, far enough to stay out of the way
  const far=light?8:14;for(let i=0;i<far;i++){const a=i/far*Math.PI*2+rnd()*.2,R=34+rnd()*22,x=Math.cos(a)*R,z=Math.sin(a)*R;if(Math.abs(z-15.6)<5)continue;const o=put(site,i%2?'oak':'ash',x,0,z,rnd()*6,1.5+rnd()*.9);o.traverse(e=>{e.castShadow=false})}

  // real grass blades
  const paved=[[3.9,3.9,14.1,37.6],[10.1,36.9,13.1,37.7],[13,28.3,18.2,46.6]],clump=(()=>{const P=[],N=[];for(let b=0;b<6;b++){const a=b*1.05+rnd(),ox=(rnd()-.5)*.09,oz=(rnd()-.5)*.09,h=.055+rnd()*.05,w=.0042+rnd()*.002,lx=Math.cos(a)*h*(.25+rnd()*.5),lz=Math.sin(a)*h*(.25+rnd()*.5),dx=-Math.sin(a)*w,dz=Math.cos(a)*w;
      const v=[[ox-dx,0,oz-dz],[ox+dx,0,oz+dz],[ox-dx*.8+lx*.3,h*.55,oz-dz*.8+lz*.3],[ox+dx*.8+lx*.3,h*.55,oz+dz*.8+lz*.3],[ox+lx,h,oz+lz]];for(const t of[0,1,2,1,3,2,2,3,4]){P.push(...v[t]);N.push(lx*3,1,lz*3)}}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.normalizeNormals();return g})();
  const bladeM=M('blade',{color:0xffffff,roughness:.85,side:T.DoubleSide}),count=light?9000:22000,blades=new T.InstancedMesh(clump,bladeM,count);
  {const m=new T.Matrix4(),q=new T.Quaternion(),up=new T.Vector3(0,1,0),c=new T.Color();let i=0;while(i<count){const u=-1.5+rnd()*21,v=-1.5+rnd()*49;if(paved.some(k=>u>k[0]&&u<k[2]&&v>k[1]&&v<k[3]))continue;
     if([0,1,2,3,4].some(k=>u>10.35&&u<12.65&&v>38.05+k*1.65&&v<39.4+k*1.65))continue;const s=.7+rnd()*.6;q.setFromAxisAngle(up,rnd()*6.28);m.compose(new T.Vector3(X(u),-.012,Z(v)),q,new T.Vector3(s*1.25,s,s*1.25));blades.setMatrixAt(i,m);const k=rnd();blades.setColorAt(i,c.setRGB(.075+k*.07,.135+k*.07,.028+k*.02));i++}}
  blades.receiveShadow=true;blades.frustumCulled=false;blades.name='blades';site.add(blades);

  // ---------- walls (rebuilt when the cut height changes)
  const wg=grp('walls'),hi=grp('high');let solids=[];
  const tiled=[['h',23.6,10.1,13.7,1,0,2],['h',26.6,10.1,13.7,-1,0,2],['v',10,23.7,26.5,1,0,2],['v',13.85,23.7,26.5,-1,0,2],['h',9,10.1,13.7,1,0,2],['h',12.4,10.1,13.7,-1,0,2],['v',10,9.1,12.3,1,0,2],['v',13.85,9.1,12.3,-1,0,2],
    ['h',26.6,10.05,13.7,1,.88,1.5],['v',13.85,26.7,29.5,-1,.88,1.5],['v',10,30.8,34.2,1,.88,1.5]];
  const inner=(dir,f)=>dir==='h'?(f<20?1:-1):f<8?1:f>13?-1:-1;
  const setCut=cut=>{wipe(wg);solids=[];const full=cut>=WH;
    const P=(dir,f0,f1,a,b,y0,y1,m,cap=true)=>{if(y0>=cut)return;const t=Math.min(y1,cut);dir==='h'?box(wg,a,f0,b,f1,FL+y0,FL+t,m):box(wg,f0,a,f1,b,FL+y0,FL+t,m);
      if(cap&&!full&&y1>cut){dir==='h'?box(wg,a,f0,b,f1,FL+t,FL+t+.004,capM):box(wg,f0,a,f1,b,FL+t-.001,FL+t+.005,capM)}};
    for(const[dir,f,a,b,t,ops]of walls){const h=t/2/S,isExt=t===ext;let p=a-h+.004;const end=b+h-.004,side=inner(dir,f);
      const solid=(u,v)=>solids.push(dir==='h'?[u,f-h,v,f+h]:[f-h,u,f+h,v]);
      const W=(u,v,y0,y1)=>{if(isExt){const s=side>0;P(dir,s?f-h:f,s?f:f+h,u,v,y0,y1,wallM);P(dir,s?f:f-h,s?f+h:f,u,v,y0,y1,inM)}else P(dir,f-h,f+h,u,v,y0,y1,inM)};
      const B=(u,v)=>{for(const s of isExt?[side]:[-1,1])P(dir,s>0?f+h:f-h-.024,s>0?f+h+.024:f-h,Math.max(u,a+(isExt?h:0)),Math.min(v,b-(isExt?h:0)),0,.08,trim,false)};
      const mine=tiled.filter(k=>k[0]===dir&&k[1]===f),Tl=(u,v,y0,y1)=>{for(const k of mine){const s=k[4],A=Math.max(u,k[2]),Bb=Math.min(v,k[3]),l=Math.max(y0,k[5]),m=Math.min(y1,k[6]);if(Bb>A&&m>l)P(dir,s>0?f+h:f-h-.026,s>0?f+h+.026:f-h,A,Bb,l,m,wtile,false)}};
      for(const[u,v,sill,head]of ops){W(p,u,0,WH);B(p,u);Tl(p,u,0,WH);solid(p,u);const e=.1; // e = 5 cm in squares
        if(sill){W(u,v,0,sill);B(u,v);Tl(u,v,0,sill);solid(u,v);
          const fr=(a0,b0,y0,y1,d)=>P(dir,f-d,f+d,a0,b0,y0,y1,bronze,false),d=.07;
          fr(u,v,sill,sill+.05,d);fr(u,v,head-.05,head,d);fr(u,u+e,sill,head,d);fr(v-e,v,sill,head,d);
          const n=Math.max(1,Math.round((v-u)*S/.6));for(let i=0;i<n;i++){const A=u+e+(v-u-2*e)*i/n,Bb=u+e+(v-u-2*e)*(i+1)/n,w=.07,k=.045;fr(A,A+w,sill+.05,head-.05,k);fr(Bb-w,Bb,sill+.05,head-.05,k);fr(A+w,Bb-w,sill+.05,sill+.085,k);fr(A+w,Bb-w,head-.085,head-.05,k);P(dir,f-.006,f+.006,A+w,Bb-w,sill+.085,head-.085,glass,false)}
          const o=-side;P(dir,o<0?f-h-.1:f,o<0?f:f+h+.1,u-.08,v+.08,sill-.04,sill,plinth,false); // outside sill
          P(dir,o<0?f:f-h-.04,o<0?f+h+.04:f,u-.04,v+.04,sill-.025,sill,trim,false)}
        else if(f!==30.7||dir!=='h'){const m=isExt?bronze:veneer;for(const[a0,b0,y0,y1]of[[u,u+.07,0,head],[v-.07,v,0,head],[u,v,head-.035,head]])P(dir,f-h-.03,f+h+.03,a0,b0,y0,y1,m,false)}
        W(u,v,head,WH);p=v}
      W(p,end,0,WH);B(p,end);Tl(p,end,0,WH);solid(p,end)}
    for(const[i,[a,b,c,d]]of doors.entries()){const v=a===c,m=i===6?walnut:i===5?trim:veneer,top=Math.min(D-.05,cut),L=(s0,s1,y0,y1,th,mm=m)=>{if(y0>=top)return;const A=v?Math.min(b,d):Math.min(a,c),n=Math.abs(v?d-b:c-a),q0=A+n*s0,q1=A+n*s1;v?box(wg,a-th,q0,a+th,q1,FL+y0,FL+Math.min(y1,top),mm):box(wg,q0,b-th,q1,b+th,FL+y0,FL+Math.min(y1,top),mm)};
      L(0,.14,.012,D-.05,.042);L(.86,1,.012,D-.05,.042);L(.14,.86,.012,.2,.042);L(.14,.86,.93,1.07,.042);L(.14,.86,D-.2,D-.05,.042);L(.14,.86,.2,.93,.024);L(.14,.86,1.07,D-.2,.024);
      if(cut>1.1){const k=.93,x=X(a+(c-a)*k),z=Z(b+(d-b)*k),y=FL+1;for(const s of[-1,1]){const o=s*.055;v?rod(wg,[x,y,z],[x+o,y,z],.011,steel):rod(wg,[x,y,z],[x,y,z+o],.011,steel);v?rod(wg,[x+o,y,z+.005],[x+o,y,z+Math.sign(b-d)*.11],.009,steel):rod(wg,[x+.005*0,y,z+o],[x+Math.sign(a-c)*.11,y,z+o],.009,steel)}}}
    {const q=.16,c=12.82,r=36.82;box(wg,c-q,r-q,c+q,r+q,FL,FL+Math.min(cut,WH),wallM);if(!full)box(wg,c-q,r-q,c+q,r+q,FL+cut,FL+cut+.004,capM);solids.push([c-q,r-q,c+q,r+q])}
    flush(wg);hi.visible=cut>=2.2;return solids};

  // ---------- lean-to roof
  const rg=grp('roof');
  {const x0=-3.05,x1=3.1,z0=Z(4)-.55,z1=Z(37)+.75,cs=Math.cos(10*DG),L=(x1-x0)/cs,mid=(x0+x1)/2,zc=(z0+z1)/2,zl=z1-z0;
   const slab=(a,b,off,h,za,zb,m)=>{const e=new T.BoxGeometry((b-a)/cs,h,zb-za);e.rotateZ(-10*DG);e.translate((a+b)/2,roofY((a+b)/2)+off+h/2,(za+zb)/2);add(rg,e,m)};
   slab(x0+.02,x1-.02,.012,.11,z0+.02,z1-.02,soffit);
   for(const z of[z0-.012,z1-.012])slab(x0,x1,-.03,.19,z,z+.024,fascia);           // rake boards
   mbox(rg,x0-.012,x0+.012,roofY(x0)-.03,roofY(x0)+.16,z0,z1,fascia);mbox(rg,x1-.03,x1-.006,roofY(x1)-.03,roofY(x1)+.14,z0,z1,fascia);
   // trapezoidal rib sheet, real 25 mm ribs running down the slope
   const P=[],pitch=.19,prof=[[0,0],[.055,0],[.06,.004],[.065,0],[.12,0],[.136,.026],[.166,.026],[.182,0],[pitch,0]],at=(x,z,h)=>[x+h*.17,roofY(x)+.13+h,z],xa=x0-.05,xb=x1+.05,n=Math.ceil((zl+.06)/pitch),uvs=[];
   for(let i=0;i<n;i++)for(let k=0;k<prof.length-1;k++){const a=z0-.03+i*pitch+prof[k][0],b=Math.min(z1+.03,z0-.03+i*pitch+prof[k+1][0]);if(a>=b)continue;const h=prof[k][1],g=prof[k+1][1],A=at(xa,a,h),B=at(xb,a,h),C=at(xb,b,g),E=at(xa,b,g);
     P.push(...A,...E,...C,...A,...C,...B);for(const[x,z]of[[xa,a],[xa,b],[xb,b],[xa,a],[xb,b],[xb,a]])uvs.push(x/3,z/3)}
   const e=new T.BufferGeometry();e.setAttribute('position',new T.Float32BufferAttribute(P,3));e.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));e.computeVertexNormals();roofM.side=T.DoubleSide;add(rg,e,roofM,true);
   slab(x0-.06,x0+.2,.16,.012,z0-.04,z1+.04,roofM);                                   // top flashing
   for(const z of[z0-.045,z1+.02])slab(x0-.05,x1+.05,.1,.075,z,z+.025,roofM);
   // gutter and downspouts on the low side
   const gy=roofY(x1)+.0;mbox(rg,x1+.0,x1+.13,gy-.02,gy-.005,z0,z1,fascia);mbox(rg,x1+.115,x1+.13,gy-.02,gy+.1,z0,z1,fascia);for(const z of[z0,z1-.015])mbox(rg,x1,x1+.13,gy-.02,gy+.1,z,z+.015,fascia);
   for(const r of[4.5,23.6,34.1]){const z=Z(r);rod(rg,[x1+.065,gy-.02,z],[x1+.065,gy-.12,z],.036,fascia,14);rod(rg,[x1+.065,gy-.12,z],[2.56,gy-.42,z],.036,fascia,14);rod(rg,[2.56,gy-.42,z],[2.56,.12,z],.036,fascia,14);for(const y of[.9,1.9])mbox(rg,2.5,2.6,y,y+.025,z-.045,z+.045,fascia)}
   // walls above the ceiling line up to the sloping roof
   const sh=new T.Shape([[-2.5,0],[2.5,0],[2.5,.045],[-2.5,roofY(-2.5)-3+.015]].map(p=>new T.Vector2(...p)));
   for(const r of[4,37]){const g=new T.ExtrudeGeometry(sh,{depth:ext,bevelEnabled:false});g.translate(0,3,Z(r)-(r>9?ext:0));add(rg,g,wallM);
     const z=Z(r)+(r>9?.012:-.012);for(let i=0;i<5;i++)mbox(rg,-1.75,-.95,3.2+i*.062,3.235+i*.062,z-.018,z+.018,bronze)}
   mbox(rg,-2.5,-2.35,3,roofY(-2.44),Z(4.3),Z(36.7),wallM);mbox(rg,2.35,2.5,3,roofY(2.4),Z(4.3),Z(36.7),wallM);
   box(rg,10.15,36.7,14,37,2.82,3,wallM);box(rg,13.7,34.5,14,36.7,2.82,3,wallM);
   box(rg,4.3,4.3,13.7,34.35,3,3.02,ceil);box(rg,4.3,34.35,13.7,36.7,3,3.02,ceil);
   for(const[c,r]of[[7,34],[5.4,13],[5.4,20],[8.6,6.5],[9.6,15.2],[9.6,20.8],[11.9,25],[11.9,10.7],[11.9,28.6],[11.9,32.5],[11.6,35.7]]){cyl(rg,X(c),Z(r),2.985,3.002,.085,trim);cyl(rg,X(c),Z(r),2.981,2.986,.065,M('lamp',{color:0xfff3dc,emissive:0xffe2b0,emissiveIntensity:.6}))}
   flush(rg)}

  // ---------- kitchen
  const kg=grp('kitchen');
  const cab=(g,c0,r0,c1,r1,face,y0=.1,y1=.84,m=veneer)=>{const al=face==='s'||face==='n',k=.04;F(g,c0+(face==='w'?.06:0),r0+(face==='n'?.06:0),c1-(face==='e'?.06:0),r1-(face==='s'?.06:0),y0,y1,m);if(y0<.2)F(g,c0+(face==='w'?.16:0),r0,c1-(face==='e'?.16:0),r1-(face==='s'?.16:0),0,y0,iron);
    const a=al?c0:r0,b=al?c1:r1,n=Math.max(1,Math.round((b-a)*S/.45));for(let i=0;i<n;i++){const u=a+(b-a)*i/n+.008,v=a+(b-a)*(i+1)/n-.008,hy=y0<.2?y1-.09:y0+.05,mid=(u+v)/2;
      if(face==='s'){F(g,u,r1-.06,v,r1-.06+k,y0+.006,y1-.006,m);rod(g,[X(mid)-.07,FL+hy,Z(r1)+.016],[X(mid)+.07,FL+hy,Z(r1)+.016],.005,steel)}
      if(face==='e'){F(g,c1-.06,u,c1-.06+k,v,y0+.006,y1-.006,m);rod(g,[X(c1)+.016,FL+hy,Z(mid)-.07],[X(c1)+.016,FL+hy,Z(mid)+.07],.005,steel)}
      if(face==='w'){F(g,c0+.02,u,c0+.06,v,y0+.006,y1-.006,m);rod(g,[X(c0)-.016,FL+hy,Z(mid)-.07],[X(c0)-.016,FL+hy,Z(mid)+.07],.005,steel)}}};
  cab(kg,10.1,26.74,13.68,27.75,'s');F(kg,10.02,26.72,13.69,27.82,.84,.88,granite,.006);
  cab(kg,12.68,27.8,13.68,29.42,'w');
  {const h=[12.84,27.98,13.44,29.2];F(kg,12.6,27.82,h[0],29.45,.84,.88,granite);F(kg,h[2],27.82,13.69,29.45,.84,.88,granite);F(kg,h[0],27.82,h[2],h[1],.84,.88,granite);F(kg,h[0],h[3],h[2],29.45,.84,.88,granite);F(kg,h[0],28.56,h[2],28.62,.7,.875,steel);
   F(kg,h[0],h[1],h[2],h[3],.68,.69,steel);for(const[a,b,c,d]of[[h[0]-.01,h[1],h[0]+.01,h[3]],[h[2]-.01,h[1],h[2]+.01,h[3]],[h[0],h[1]-.01,h[2],h[1]+.01],[h[0],h[3]-.01,h[2],h[3]+.01]])F(kg,a,b,c,d,.68,.883,steel);
   for(const r of[28.27,28.91]){cyl(kg,X(13.14),Z(r),FL+.69,FL+.693,.025,iron)}
   const x=X(13.56),z=Z(28.6),y=FL+.88;cyl(kg,x,z,y,y+.03,.022,steel);rod(kg,[x,y,z],[x,y+.24,z],.011,steel);rod(kg,[x,y+.24,z],[x-.17,y+.27,z],.01,steel);rod(kg,[x-.17,y+.272,z],[x-.17,y+.23,z],.011,steel);rod(kg,[x,y+.1,z],[x,y+.13,z+.07],.007,steel)}
  const stove=(c,r,v)=>{const w=v?.52:1.3,d=v?1.3:.86;F(kg,c-w*(v?.8:.5),r-d/2*(v?1:1),c+w*(v?.8:.5),r+d/2,.882,.935,black,.012);for(const s of[-.34,.34]){const x=X(c+(v?0:s)),z=Z(r+(v?s:0)),y=FL+.935;cyl(kg,x,z,y,y+.014,.05,steel);cyl(kg,x,z,y+.014,y+.024,.034,iron);
     for(let k=0;k<4;k++){const a=k*Math.PI/2+.785;rod(kg,[x+Math.cos(a)*.03,y+.036,z+Math.sin(a)*.03],[x+Math.cos(a)*.115,y+.036,z+Math.sin(a)*.115],.005,iron);rod(kg,[x+Math.cos(a)*.113,y,z+Math.sin(a)*.113],[x+Math.cos(a)*.113,y+.037,z+Math.sin(a)*.113],.005,iron)}const t=new T.TorusGeometry(.088,.005,8,36);t.rotateX(Math.PI/2);t.translate(x,y+.036,z);add(kg,t,iron);
     const kx=v?X(c)+.215:x,kz=v?z:Z(r)+.222;const e=new T.CylinderGeometry(.018,.02,.022,18);v?e.rotateZ(Math.PI/2):e.rotateX(Math.PI/2);e.translate(kx,y-.028,kz);add(kg,e,steel)}};
  stove(11.45,27.2);
  cab(kg,10.06,29.76,10.72,30.56,'e');F(kg,9.96,29.7,10.8,30.6,.84,.88,granite,.006);
  cab(kg,10.12,30.84,11.08,34.16,'e');F(kg,10.1,30.82,11.14,34.19,.84,.88,granite,.006);stove(10.6,33,1);
  {const x0=X(12.56),x1=X(13.68),z0=Z(29.52),z1=Z(30.56);const fr=M('fridge',{color:0xb9bdc0,roughness:.32,metalness:.85});mbox(kg,x0+.05,x1,FL+.02,FL+1.72,z0,z1,M('fridge-side',{color:0x6b6e71,roughness:.5}),.01);mbox(kg,x0,x0+.05,FL+.04,FL+1.12,z0,z1,fr,.012);mbox(kg,x0,x0+.05,FL+1.13,FL+1.72,z0,z1,fr,.012);for(const[a,b]of[[.72,1.06],[1.19,1.5]]){rod(kg,[x0-.035,FL+a,z0+.06],[x0-.035,FL+b,z0+.06],.009,steel);for(const y of[a+.02,b-.02])rod(kg,[x0-.035,FL+y,z0+.06],[x0,FL+y,z0+.06],.007,steel)}}
  cab(hi,10.1,26.74,10.8,27.42,'s',1.5,2.25);cab(hi,12.1,26.74,13.66,27.42,'s',1.5,2.25);{F(hi,10.82,26.74,12.08,27.6,1.55,1.62,steel,.004);F(hi,11.2,26.74,11.7,27.24,1.62,2.7,steel)}
  flush(kg);

  // ---------- furniture and fittings
  const fg=grp('furniture');
  // make a cloth sheet face a given direction
  const face=(e,x,y,z)=>{e.computeVertexNormals();const n=e.attributes.normal;let d=0;for(let i=0;i<n.count;i++)d+=n.getX(i)*x+n.getY(i)*y+n.getZ(i)*z;if(d<0){e.index.array.reverse();e.computeVertexNormals()}return e};
  const noise=(x,y)=>Math.sin(x*3.1+y*1.7)*.5+Math.sin(x*7.3-y*5.1+1)*.25+Math.sin(x*13.7+y*11.9+2)*.12;
  const pillow=(g,x,y,z,w,d,h,m,ry=0,tilt=0)=>{const e=new T.SphereGeometry(1,40,24),p=e.attributes.position,q=(v,k)=>Math.sign(v)*Math.abs(v)**k;for(let i=0;i<p.count;i++){let a=p.getX(i),b=p.getY(i),c=p.getZ(i);const X1=q(a,.45),Z1=q(c,.45);p.setXYZ(i,X1*w/2*(1-.05*Z1*Z1),b*h/2*(1-.55*X1**4)*(1-.55*Z1**4)+noise(X1*2,Z1*2)*.008,Z1*d/2*(1-.05*X1*X1))}e.rotateZ(tilt);e.rotateY(ry);e.translate(x,y,z);e.computeVertexNormals();add(g,e,m)};
  const bed=(c0,r0,c1,r1,m,turn)=>{const x0=X(c0),x1=X(c1),z0=Z(r0),z1=Z(r1),W=z1-z0;
    mbox(fg,x0+.02,x1-.06,FL+.08,FL+.28,z0+.02,z1-.02,walnut,.015);for(const x of[x0+.12,x1-.18])for(const z of[z0+.12,z1-.12])mbox(fg,x-.03,x+.03,FL,FL+.09,z-.03,z+.03,walnut);mbox(fg,x1-.06,x1,FL,FL+1.02,z0-.02,z1+.02,walnut,.015);
    mbox(fg,x0+.04,x1-.07,FL+.28,FL+.5,z0+.03,z1-.03,linen,.05);
    const L=(x1-x0)*.68,drop=.26,nx=70,nz=80,e=new T.PlaneGeometry(1,1,nx,nz),p=e.attributes.position,top=FL+.525;
    for(let i=0;i<p.count;i++){const u=p.getX(i)+.5,v=p.getY(i)+.5;let s=(v-.5)*(W+2*drop),x=x0-.0+.01+u*(L+drop)-drop,y=top+noise(u*4+c0,v*4)*.014+noise(u*11,v*9+r0)*.005,z=s;const k=W/2-.01,ov=Math.abs(s)-k;if(ov>0){z=Math.sign(s)*(k+.025*Math.min(1,ov*9)+Math.sin(u*26)*.01*ov*4);y-=ov*.97}const ox=x0+.04-x;if(ox>0){x=x0+.02-.02*Math.min(1,ox*9);y-=ox*.97}if(u>.94)y+=.018*Math.sin((u-.94)/.06*Math.PI);p.setXYZ(i,x,Math.max(FL+.12,y),(z0+z1)/2+z)}
    add(fg,face(e,0,1,0),m);const n=W>1.5?2:W>1.2?2:1;for(let i=0;i<n;i++){const z=z0+W*(i+.5)/n;pillow(fg,x1-.3,FL+.585,z,.44,W/n-.1,.17,linen,.04*(i?1:-1),.12)}};
  const robe=(c0,r0,c1,r1,face)=>{F(fg,c0,r0+(face==='n'?.04:0),c1,r1-(face==='s'?.04:0),.06,2.1,veneer);F(fg,c0+.05,r0+.1,c1-.05,r1-.1,0,.06,iron);const n=Math.round((c1-c0)*S/.45);for(let i=0;i<n;i++){const u=c0+(c1-c0)*i/n+.008,v=c0+(c1-c0)*(i+1)/n-.008,z=face==='s'?[r1-.04,r1]:[r0,r0+.04];F(fg,u,z[0],v,z[1],.07,2.09,veneer);const x=X(i%2?u+.07:v-.07),zz=Z(face==='s'?r1:r0)+(face==='s'?.022:-.022);rod(fg,[x,FL+.95,zz],[x,FL+1.25,zz],.006,bronze)}};
  const table=(c0,r0,c1,r1,h,m=walnut)=>{F(fg,c0,r0,c1,r1,h-.035,h,m,.008);const i=.16,t=.05;for(const a of[c0+i,c1-i])for(const b of[r0+i,r1-i])F(fg,a-t,b-t,a+t,b+t,0,h-.035,m);F(fg,c0+i,r0+i-.02,c1-i,r0+i+.02,h-.1,h-.035,m);F(fg,c0+i,r1-i-.02,c1-i,r1-i+.02,h-.1,h-.035,m)};
  const P=(n,c,r,ry,y=0,s=1,g=fg)=>put(g,n,X(c),FL+y,Z(r),ry*DG,s);
  // scanned chairs and the sofa face -z at rotation 0; 90 turns them to the left wall, -90 to the right
  bed(9.7,4.45,13.68,7.5,sheet);P('table-side-low',13.1,8.05,-90,0,.62);P('plant-table',13.1,8.05,20,.345,.9);robe(6.5,8.84,9.5,9.86,'n');
  bed(9.9,12.55,13.68,14.95,sheetB);robe(6.8,12.54,9.3,13.6,'s');table(10.1,16.95,12.5,17.88,.74,veneer);P('chair-shell-stacking',11.3,16.85,180,0,.88);
  bed(9.9,21.05,13.68,23.45,sheetC);robe(6.8,22.44,9.3,23.46,'n');table(10.1,18.12,12.5,19.05,.74,veneer);P('chair-shell-stacking',11.3,19.15,0,0,.88);
  for(const r of[23.6,9]){const z=Z(r)+.05,x=X(12.3); // toilet, basin, shower
    mbox(fg,x-.19,x+.19,FL+.36,FL+.76,z+.01,z+.17,ceramic,.03);mbox(fg,x-.2,x+.2,FL+.76,FL+.785,z,z+.18,ceramic,.01);cyl(fg,x,z+.09,FL+.785,FL+.793,.022,steel);
    lathe(fg,x,FL,z+.4,[[.0,0],[.115,0],[.12,.05],[.1,.16],[.13,.28],[.185,.37],[.19,.4],[.0,.4]],ceramic,1,1.28);lathe(fg,x,FL+.4,z+.4,[[0,0],[.195,0],[.2,.01],[.198,.025],[.17,.034],[0,.036]],ceramic,1,1.28);
    const bx=X(10.85);lathe(fg,bx,FL+.7,z+.22,[[0,.0],[.1,.0],[.19,.07],[.225,.13],[.225,.15],[.2,.15],[.16,.08],[.08,.035],[0,.03]],ceramic,1.05,.92);mbox(fg,bx-.235,bx+.235,FL+.79,FL+.85,z,z+.07,ceramic,.02);lathe(fg,bx,FL,z+.18,[[.11,0],[.085,.1],[.075,.5],[.1,.71]],ceramic);
    rod(fg,[bx,FL+.85,z+.05],[bx,FL+.96,z+.05],.012,steel);rod(fg,[bx,FL+.955,z+.05],[bx,FL+.945,z+.16],.01,steel);mbox(fg,bx-.24,bx+.24,FL+1.12,FL+1.78,z+.016,z+.022,mirror);mbox(fg,bx-.25,bx+.25,FL+1.11,FL+1.79,z+.003,z+.016,bronze);
    F(fg,12.84,r+.11,12.86,r+2,.02,1.95,glass);rod(fg,[X(12.85),FL+1.95,z],[X(12.85),FL+1.95,Z(r+2)],.01,steel);F(fg,12.82,r+.11,12.88,r+2,0,.03,steel);
    const sx=X(13.6);rod(fg,[sx,FL+1,z+.4],[sx,FL+2.08,z+.4],.009,steel);rod(fg,[sx,FL+2.08,z+.4],[sx-.22,FL+2.08,z+.4],.009,steel);cyl(fg,sx-.22,z+.4,FL+2.05,FL+2.065,.1,steel);mbox(fg,sx-.01,sx+.04,FL+1,FL+1.05,z+.28,z+.52,steel,.01)}
  // dining table against the window, so the walk from door to kitchen and hallway stays open
  table(4.42,28.55,5.95,31,.74);for(const r of[29.2,30.35])P('chair-dining',6.2,r,90,0,.9);P('chair-dining',5.2,28.3,180,0,.9);P('chair-dining',5.2,31.25,0,0,.9);P('decor-vase-ceramic',5,29.8,0,.74,.6);
  F(fg,4.45,32.3,7.9,35.9,.002,.014,carpet);P('sofa-two-seat',5.2,34.15,-90);P('decor-pillows',5,34.15,-90,.42,.55);P('table-coffee-rect',7,34.15,0,0,.7);P('plant-table',7,33.95,0,.273,.75);P('plant-floor-tall',4.95,36.2,30,0,.78);
  F(fg,9.3,31.4,9.87,34,.12,.48,veneer,.008);for(const r of[31.42,32.28,33.14])F(fg,9.26,r,9.3,r+.84,.135,.465,veneer);for(const r of[31.6,33.8])F(fg,9.4,r-.05,9.8,r+.05,0,.12,iron);F(fg,9.79,31.7,9.87,33.7,.72,1.28,black,.008);F(fg,9.78,31.74,9.79,33.66,.74,1.26,M('screen',{color:0x050607,roughness:.06}));P('plant-table',9.58,31.6,0,.48,.8);
  P('light-pendant-modern',5.2,29.8,0,2.7-.952*.8,.8,hi);
  P('art-frame-landscape',4.34,27.1,90,1.35,1,hi);P('art-frame-portrait',6.55,14.2,-90,1.1,.9,hi);P('art-frame-portrait',6.55,21.7,-90,1.1,.9,hi);
  P('plant-floor-02',12.35,34.95,0,0,.68);
  // switches and outlets
  for(const[x0,x1,z0,z1,y]of[[X(9.92)-.008,X(9.92),Z(34.5)-.04,Z(34.5)+.035,1.2],[X(4.3),X(4.3)+.008,Z(31.8)-.06,Z(31.8)+.06,.3],[X(6.7),X(6.7)+.008,Z(15.4)-.035,Z(15.4)+.035,1.2],[X(6.7),X(6.7)+.008,Z(20.6)-.035,Z(20.6)+.035,1.2],[X(6.4)-.035,X(6.4)+.035,Z(9.9)-.008,Z(9.9),1.2]])mbox(hi,x0,x1,FL+y,FL+y+.115,z0,z1,ceramic,.003);
  // curtains
  const drape=(dir,f,a,b,y0,y1,side)=>{for(const[u,v]of[[a-.25,a+(b-a)*.17],[b-(b-a)*.17,b+.25]]){const n=70,e=new T.PlaneGeometry(1,1,n,14),p=e.attributes.position;for(let i=0;i<p.count;i++){const s=p.getX(i)+.5,t=p.getY(i)+.5,w=Math.sin(s*Math.PI*2*6+t*.8)*(.022+.012*(1-t))+noise(s*3,t*2)*.006,l=(u+(v-u)*s),y=FL+y0+(y1-y0)*t,o=f*1+0;const q=(dir==='h'?Z(o):X(o))+side*(.1+w);dir==='h'?p.setXYZ(i,X(l),y,q):p.setXYZ(i,q,y,Z(l))}add(hi,face(e,dir==='h'?0:side,0,dir==='h'?side:0),sheer)}
    const q=(dir==='h'?Z(f):X(f))+side*.1,A=a-.5,B=b+.5;dir==='h'?rod(hi,[X(A),FL+y1+.01,q],[X(B),FL+y1+.01,q],.01,bronze):rod(hi,[q,FL+y1+.01,Z(A)],[q,FL+y1+.01,Z(B)],.01,bronze)};
  drape('h',4.3,5.5,8.5,.05,2.3,1);drape('v',4.3,5,7,.05,2.3,1);drape('v',13.7,13.6,16.6,.6,2.3,-1);drape('v',13.7,19,22,.6,2.3,-1);drape('v',4.3,27.6,31,.05,2.3,1);drape('v',4.3,32.6,35.4,.05,2.3,1);drape('h',36.7,4.9,7.9,.05,2.3,-1);
  // washer
  {const x0=X(12.56),x1=X(13.66),z0=Z(32.95),z1=Z(34.12),zc=(z0+z1)/2,y=FL+.42;mbox(fg,x0,x1,FL+.01,FL+.86,z0,z1,enamel,.018);const t=new T.TorusGeometry(.165,.022,12,48);t.rotateY(Math.PI/2);t.translate(x0-.006,y,zc);add(fg,t,steel);const g=new T.SphereGeometry(.155,32,16);g.scale(.18,1,1);g.translate(x0-.004,y,zc);add(fg,g,black);mbox(fg,x0-.004,x0,FL+.72,FL+.83,z0+.03,z1-.03,iron);const k=new T.CylinderGeometry(.026,.026,.02,20);k.rotateZ(Math.PI/2);k.translate(x0-.012,FL+.775,zc);add(fg,k,steel)}
  // laundry yard: concrete tub and clothes lines
  {const a=[14.4,34.9,16.2,35.85],h=.8;F(fg,a[0],a[1],a[0]+.12,a[3],0,h,plinth);F(fg,a[2]-.12,a[1],a[2],a[3],0,h,plinth);F(fg,a[0]+.12,a[1]+.01,a[2]-.12,a[1]+.13,.44,h-.004,plinth);F(fg,a[0]+.12,a[3]-.13,a[2]-.12,a[3]-.01,.44,h-.004,plinth);F(fg,a[0]+.12,a[1]+.01,a[2]-.12,a[3]-.01,.38,.44,plinth);F(fg,15.3,a[1]+.13,a[2]-.12,a[3]-.13,h-.07,h-.008,plinth);rod(fg,[X(14.8),FL,Z(35.95)],[X(14.8),FL+1.05,Z(35.95)],.012,steel);rod(fg,[X(14.8),FL+1.05,Z(35.95)],[X(14.8),FL+1.03,Z(35.55)],.012,steel);
   for(const r of[30,33.6]){for(const c of[15.9,17.1])rod(fg,[X(c),FL,Z(r)],[X(c),FL+1.7,Z(r)],.018,steel);rod(fg,[X(15.7),FL+1.7,Z(r)],[X(17.3),FL+1.7,Z(r)],.018,steel)}
   for(const c of[15.9,16.5,17.1])rod(fg,[X(c),FL+1.7,Z(30)],[X(c),FL+1.69,Z(33.6)],.003,iron,5);
   for(const[c,a,b,l,m]of[[17.1,30.4,31.7,.75,linen],[17.1,31.9,32.6,.5,sheetB],[16.5,30.7,31.9,.6,sheet],[16.5,32.2,33.2,.7,linen]]){const e=new T.PlaneGeometry(1,1,40,20),p=e.attributes.position;for(let i=0;i<p.count;i++){const s=p.getX(i)+.5,t=.5-p.getY(i);p.setXYZ(i,X(c)+Math.sin(s*9+t*2)*.03*t+noise(s*2,t)*.012,FL+1.695-t*l,Z(a+(b-a)*s))}e.computeVertexNormals();const e2=e.clone();add(fg,e,m);if(m===linen){e2.index.array.reverse();e2.scale(1,1,1);e2.computeVertexNormals();add(fg,e2,m)}}}
  flush(fg);flush(hi);flush(site);

  return{world,site,roof:rg,walls:wg,high:hi,kitchen:kg,furniture:fg,setCut,mats:all,tex,blades,models:gl};
}

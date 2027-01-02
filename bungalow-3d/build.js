// Turns plan.js into a detailed three.js scene. Units are metres; plan positions are [column,row] squares.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {S,COLS,ROWS,FL,GL,WH,LH,X,Z,D,ext,int,rooms,walls,doors,plants,rampY,CAR} from './plan.js';

const RA=6*Math.PI/180,TAN=Math.tan(RA);              // lean-to: 6° slope, high at the front, low at the back
export const roofY=z=>FL+WH+.12+(z-Z(4))*TAN;         // underside of the roof framing at world z
let seed=11;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const DG=Math.PI/180;

export async function build({light=false,progress=()=>{}}){
  // ---------- loading (images only, so nothing needs fetch of blob urls)
  const files=['plaster_c','plaster_n','plaster_r','concrete_c','concrete_n','concrete_r','oak_c','oak_n','oak_r','tile_c','tile_n','tile_r','walnut_c','walnut_n','walnut_r','veneer_c','veneer_n','veneer_r','granite_c','granite_r','brick_c','brick_n','brick_r','teak_c','teak_n','teak_r','carpet_c','carpet_n','linen_c','linen_n','cloth_c','cloth_n','grass_c','dirt_c','dirt_n','sky'];
  const glbs=['chair-arm-modern','table-coffee-round','cabinet-wood-modern','outdoor-table-set','decor-vase-tall','chair-dining','light-pendant-modern','plant-floor-tall','plant-floor-02','plant-table','decor-vase-ceramic','table-side-low','chair-shell-stacking','oak','ash','tree3','ativ'];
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
  const wallM=M('wall',{t:'plaster',tile:1.6,n:.35,color:0xffffff}),inM=M('wall-in',{color:0xefece6,roughness:.82,t:'plaster',tile:.9,n:.16}),capM=M('cut',{color:0x2c2e31,roughness:.9}),ceil=M('ceiling',{color:0xf4f2ee,roughness:.95}),
   fence=M('x-fence',{t:'teak',tile:.9,n:.6,roughness:.7,color:0xd8d0c8}),plinth=M('plinth',{t:'concrete',tile:1.6}),pave=M('paving',{t:'concrete',tile:2.2,color:0xfff6ea}),
   oak=M('oak-floor',{t:'oak',tile:1.2,n:.6,roughness:.75}),tile=M('tile-floor',{t:'tile',tile:1.9,n:.8,roughness:.8}),
   walnut=M('walnut',{t:'walnut',tile:1.2,n:.6,roughness:.7}),slatM=M('slat',{t:'walnut',tile:1.2,n:.6,roughness:.7}),veneer=M('veneer',{t:'veneer',tile:.8,n:.6,roughness:.75}),
   granite=M('granite',{t:'granite',tile:.9,roughness:.35}),carpet=M('carpet',{t:'carpet',tile:.3,roughness:1}),
   linen=M('linen',{t:'cloth',tile:1.25,n:.7,color:0xffffff,roughness:1}),sheet=M('duvet-a',{t:'cloth',tile:1.25,n:.7,color:0xa9654a,roughness:1,side:T.DoubleSide}),sheetB=M('duvet-b',{t:'cloth',tile:1.25,n:.7,color:0x46586a,roughness:1,side:T.DoubleSide}),sheetC=M('duvet-c',{t:'cloth',tile:1.25,n:.7,color:0x77805f,roughness:1,side:T.DoubleSide}),
   sheer=M('curtain',{t:'linen',tile:.3,color:0xf4efe6,roughness:1,side:T.DoubleSide}),
   bronze=M('bronze',{color:0x35302c,roughness:.4,metalness:.45}),steel=M('steel',{color:0xc9cccf,roughness:.28,metalness:1}),black=M('black',{color:0x1a1b1d,roughness:.3}),iron=M('iron',{color:0x26282a,roughness:.5,metalness:.3}),
   ceramic=M('ceramic',{color:0xf6f6f4,roughness:.08}),enamel=M('enamel',{color:0xeceded,roughness:.25}),mirror=M('mirror',{color:0xe8ecec,roughness:.02,metalness:1}),
   glass=M('glass',{color:0x050808,roughness:.03,metalness:0,transparent:true,opacity:.2,depthWrite:false,envMapIntensity:2.5}),
   shower=M('shower-glass',{color:0x000000,roughness:.02,transparent:true,opacity:.035,depthWrite:false}),glassEdge=M('glass-edge',{color:0x5f9585,roughness:.12}),
   plate=M('switch-plate',{color:0x1b1d1f,roughness:.42}),rocker=M('switch-key',{color:0x34373a,roughness:.34}),slot=M('switch-slot',{color:0x030303,roughness:.9}),pilot=M('switch-led',{color:0x1a0d04,roughness:.5,emissive:0xff9a3c,emissiveIntensity:.05}),
   trim=M('trim',{color:0xf3f1ec,roughness:.5}),fascia=M('fascia',{color:0x35302d,roughness:.5}),soffit=M('soffit',{color:0xe3dfd7,roughness:.8}),
   roofM=M('roof',{color:0x43474b,roughness:.5,metalness:.25}),
   greige=M('duvet-d',{t:'cloth',tile:1.25,n:.7,color:0xd9cfc0,roughness:1,side:T.DoubleSide}),uph=M('fabric',{t:'cloth',tile:.9,n:.38,color:0xa89c8b,roughness:1}),dark=M('fabric-dark',{t:'cloth',tile:.9,n:.38,color:0x4b4f52,roughness:1}),
   matte=M('matte',{color:0x39433f,roughness:.55}),gold=M('brass',{color:0xb08d57,roughness:.3,metalness:1}),
   // outside finishes; names starting with x- always stay live in the viewer
   xbase=M('x-base',{t:'concrete',tile:1.6}),xbrick=M('x-brick',{t:'brick',tile:1.5,roughness:.95}),teak=M('x-teak',{t:'teak',tile:.9,n:.6,roughness:.7}),white=M('x-white',{t:'plaster',tile:1.6,n:.2,color:0xffffff}),char=M('x-char',{color:0x2b2e31,roughness:.55}),xsteel=M('x-steel',{color:0x1d1f21,roughness:.45,metalness:.5}),xled=M('led',{color:0xfff3dc,emissive:0xffd9a8,emissiveIntensity:.3}),xledM=M('led-mirror',{color:0xfff3dc,emissive:0xffdcb2,emissiveIntensity:.16}),lampM=M('lamp',{color:0x17130e,roughness:.4,emissive:0xffd6a0,emissiveIntensity:.95});lampM.emissiveMap=canvasTex(128,128,(g,w)=>{const d=g.createRadialGradient(w/2,w/2,0,w/2,w/2,w/2);for(const[a,c]of[[0,'#fff'],[.34,'#fffaf0'],[.42,'#8a7a62'],[.5,'#40372a'],[.8,'#2a231a'],[1,'#151109']])d.addColorStop(a,c);g.fillStyle=d;g.fillRect(0,0,w,w)},true);const rimM=M('led-rim',{color:0x888888,roughness:.6,emissive:0xfff4e4,emissiveIntensity:.045});const cone=M('led-cone',{color:0x6a6560,roughness:.5,side:T.DoubleSide,emissive:0xffe2b8,emissiveIntensity:.5});cone.emissiveMap=canvasTex(8,128,(g,w,h)=>{const d=g.createLinearGradient(0,0,0,h);for(const[a,c]of[[0,'#fff'],[.12,'#d8cdbb'],[.4,'#5d564c'],[.75,'#2b2723'],[1,'#1b1917']])d.addColorStop(a,c);g.fillStyle=d;g.fillRect(0,0,w,h)},true);
   const lens=M('lamp-lens',{color:0x17130e,roughness:.35,emissive:0xffd6a0,emissiveIntensity:1.25});lens.emissiveMap=canvasTex(256,256,(g,w)=>{const c=w/2,d=g.createRadialGradient(c,c,0,c,c,c);for(const[a,k]of[[0,'#fff'],[.35,'#fff3df'],[.7,'#d9c3a0'],[1,'#8d7a5d']])d.addColorStop(a,k);g.fillStyle=d;g.fillRect(0,0,w,w);g.strokeStyle='rgba(90,66,36,.30)';g.lineWidth=2;for(let r=14;r<c;r+=14){g.beginPath();g.arc(c,c,r,0,6.2832);g.stroke()}},true);
   const downlights=[],HQ=.24; // HQ: the ceiling is split into a small square around each hole so its triangles stay short
   const recess=(g,x,z,y,rad)=>{downlights.push([x,z,y,rad]);const L=(pts,m,uv)=>{const e=new T.LatheGeometry(pts.map(p=>new T.Vector2(...p)),48);e.translate(x,y,z);add(g,e,m,uv)};
    L([[rad*1.24,0],[rad*1.235,-.0022],[rad*1.19,-.0036],[rad*1.04,-.0036],[rad*.985,-.002],[rad*.975,.004]],trim);L([[rad*.97,.0035],[rad*.72,.047]].reverse(),cone,true);const e=new T.CircleGeometry(rad*.73,40);e.rotateX(Math.PI/2);e.translate(x,y+.0465,z);add(g,e,lens,true)};
   const ceiling=(g,c0,r0,c1,r1,y,m)=>{const x0=X(c0),x1=X(c1),z0=Z(r0),z1=Z(r1),sh=new T.Shape([[x0,z0],[x1,z0],[x1,z1],[x0,z1]].map(p=>new T.Vector2(...p))),put2=s=>{const e=new T.ShapeGeometry(s,24);e.rotateX(Math.PI/2);e.translate(0,y,0);add(g,e,m)};
    for(const[x,z,yy,rad]of downlights)if(Math.abs(yy-y)<.01&&x>x0&&x<x1&&z>z0&&z<z1){const h=HQ/2,q=[[x-h,z-h],[x+h,z-h],[x+h,z+h],[x-h,z+h]].map(p=>new T.Vector2(...p));sh.holes.push(new T.Path(q.slice().reverse()));const s=new T.Shape(q),c=new T.Path();c.absarc(x,z,rad,0,Math.PI*2,true);s.holes.push(c);put2(s)}put2(sh);
    // lid above, so no daylight gets in through the holes
    mbox(g,x0,x1,y+.06,y+.075,z0,z1,soffit)};
   const spot=(g,x,z,y,rad,rim)=>{const t=new T.TorusGeometry(rad*1.12,rad*.14,8,40);t.scale(1,1,.5);t.rotateX(Math.PI/2);t.translate(x,y-.001,z);add(g,t,rim);const e=new T.CircleGeometry(rad,36);e.rotateX(Math.PI/2);e.translate(x,y-.003,z);add(g,e,lampM,true)};
  // clear glass: what you see through it stays clean, and it mirrors more the flatter you look at it
  const glassy=m=>{m.userData.glassy=1;Object.assign(m,{blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,blendEquation:T.AddEquation});m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`{float gc=saturate(abs(dot(normal,normalize(vViewPosition)))),gf=.04+.96*pow(1.-gc,5.);gf=2.*gf/(1.+gf);vec3 gr=min(getIBLRadiance(geometryViewDir,normal,.03),vec3(1.4));gl_FragColor=vec4(gr*gf+min(reflectedLight.directSpecular,vec3(8.)),1.-(1.-gf)*(1.-opacity));}`)}};
  glassy(glass);glassy(shower);
  const gridN=(nx,ny,gap)=>canvasTex(512,512,(g,w)=>{g.fillStyle='#8080ff';g.fillRect(0,0,w,w);const a=w/nx,b=w/ny;for(let i=0;i<nx;i++)for(let k=0;k<ny;k++){const x=i*a,y=k*b;g.fillStyle='#4080d8';g.fillRect(x,y,gap,b);g.fillStyle='#c080d8';g.fillRect(x+a-gap,y,gap,b);g.fillStyle='#80c0d8';g.fillRect(x,y,a,gap);g.fillStyle='#8040d8';g.fillRect(x,y+b-gap,a,gap)}});
  inM.map=null;inM.roughnessMap=null;
  const gridC=(nx,ny,gap,line)=>canvasTex(512,512,(g,w)=>{for(let i=0;i<nx;i++)for(let k=0;k<ny;k++){const v=248-rnd()*7;g.fillStyle=`rgb(${v},${v},${v-2})`;g.fillRect(i*w/nx,k*w/ny,w/nx,w/ny)}g.fillStyle=line;for(let i=0;i<=nx;i++)g.fillRect(i*w/nx-gap/2,0,gap,w);for(let k=0;k<=ny;k++)g.fillRect(0,k*w/ny-gap/2,w,gap)},true);
  const wtile=M('wall-tile',{tile:1.2,roughness:.18,color:0xe9e4da});wtile.map=gridC(2,1,2.4,'#bdb8ad');wtile.normalMap=gridN(2,1,2.4);wtile.normalScale.set(.5,.5);
  // stained, slightly faded paint on the roof sheets
  roofM.roughnessMap=tex.concrete_r;roofM.map=canvasTex(512,512,(g,w)=>{g.fillStyle='#fff';g.fillRect(0,0,w,w);for(let i=0;i<260;i++){const x=rnd()*w,l=60+rnd()*300,y=rnd()*w;const q=g.createLinearGradient(x,0,x+l,0);q.addColorStop(0,'rgba(60,45,40,0)');q.addColorStop(.5,`rgba(70,55,48,${.03+rnd()*.07})`);q.addColorStop(1,'rgba(60,45,40,0)');g.fillStyle=q;g.fillRect(x,y,l,2+rnd()*9)}},true);roofM.userData.tile=3;
  // white stone with soft grey veins, for the counters and the kitchen wall
  const marble=M('marble',{tile:1.6,roughness:.16,color:0xdcd8d1});marble.map=canvasTex(1024,1024,(g,w)=>{g.fillStyle='#f3f1ed';g.fillRect(0,0,w,w);for(let i=0;i<34;i++){let x=rnd()*w,y=rnd()*w,a=.6+rnd()*.5;const big=i<9;g.strokeStyle=`rgba(${big?'104,98,92':'146,140,132'},${big?.26+rnd()*.18:.08+rnd()*.12})`;g.filter=big?'blur(2.2px)':'blur(.8px)';for(const[ox,oy]of[[0,0],[w,0],[0,w],[-w,0],[0,-w]]){g.beginPath();let px=x+ox,py=y+oy,q=a,s=seed;g.moveTo(px,py);let k=i*13+7;for(let n=0;n<46;n++){k=(k*16807+11)%2147483647;q+=((k%1000)/1000-.5)*.55;q+=(a-q)*.12;px+=Math.cos(q)*15;py+=Math.sin(q)*15;g.lineTo(px,py)}g.lineWidth=big?3.5:1.4;g.stroke()}}g.filter='none'},true);

  // ---------- geometry helpers. Everything is queued per material and merged, so a group is a few draw calls.
  const world=new T.Group(),grp=n=>{const g=new T.Group();g.name=n;g.userData.q=new Map();world.add(g);return g};
  const project=(geo,t)=>{ // box-project uvs in metres so textures keep their real size
    const g=geo.index?geo.toNonIndexed():geo,p=g.attributes.position,n=g.attributes.normal,uv=new Float32Array(p.count*2);
    for(let i=0;i<p.count;i+=3){const k=[0,1,2].map(a=>Math.abs(n.getComponent(i,a)+n.getComponent(i+1,a)+n.getComponent(i+2,a))),m=k.indexOf(Math.max(...k));
      for(let j=i;j<i+3;j++){const x=p.getX(j),y=p.getY(j),z=p.getZ(j);uv[j*2]=(m===0?z:m===1?z:x)/t;uv[j*2+1]=(m===1?x:y)/t}}
    g.setAttribute('uv',new T.BufferAttribute(uv,2));for(const a in g.attributes)if(!/^(position|normal|uv)$/.test(a))g.deleteAttribute(a);return g};
  const add=(g,geo,m,keepUV)=>{geo=keepUV?(geo.index?geo.toNonIndexed():geo):project(geo,m.userData.tile);const q=g.userData.q;q.has(m)||q.set(m,[]);q.get(m).push(geo)};
  const flush=g=>{for(const[m,l]of g.userData.q){const e=new T.Mesh(mergeGeometries(l),m);l.forEach(x=>x.dispose());e.castShadow=!/glass|^home/.test(m.name);e.receiveShadow=true;e.userData.own=true;g.add(e)}g.userData.q.clear()};
  const wipe=g=>{for(const c of [...g.children])if(c.userData.own){c.geometry.dispose();g.remove(c)}};
  // Two faces in the same plane fight for the same pixels and flicker. Every box checks its six sides against the
  // boxes before it, and steps a side back by about a millimetre when that exact plane is already taken there.
  const taken=new Map(),takenW=new Map(),claim=(a,s,v,o)=>{const k=a*2+s+'_'+Math.round(v/.002);taken.has(k)||taken.set(k,[]);taken.get(k).push([v,...o])};
  for(const[v,s]of[[0,0],[12,1]])claim(0,s,X(v),[FL,6.6,Z(4),Z(36)]);for(const[v,s]of[[4,0],[36,1]])claim(2,s,Z(v),[X(0),X(12),FL,6.6]);
  const clear=(q,g)=>{const own=g.userData.walls?takenW:taken;for(let a=0;a<3;a++)for(let s=0;s<2;s++){const[i,j]=[[2,4],[0,4],[0,2]][a],o=[q[i],q[i+1],q[j],q[j+1]],thin=q[a*2+1]-q[a*2]<.006,d=(s?-1:1)*(thin?-1:1)*.0013;let v=q[a*2+s];
    const hit=v=>{for(const M_ of[taken,takenW])for(let n=-1;n<2;n++)for(const e of M_.get(a*2+s+'_'+(Math.round(v/.002)+n))||[])if(Math.abs(e[0]-v)<.0011&&Math.min(e[2],o[1])-Math.max(e[1],o[0])>.001&&Math.min(e[4],o[3])-Math.max(e[3],o[2])>.001)return true;return false};
    for(let n=0;n<7&&hit(v);n++)v+=d;q[a*2+s]=v;const k=a*2+s+'_'+Math.round(v/.002);own.has(k)||own.set(k,[]);own.get(k).push([v,...o])}return q};
  const mbox=(g,x0,x1,y0,y1,z0,z1,m,r=0)=>{if(!(x1>x0&&y1>y0&&z1>z0))return;[x0,x1,y0,y1,z0,z1]=clear([x0,x1,y0,y1,z0,z1],g);const w=x1-x0,h=y1-y0,d=z1-z0;if(w<=0||h<=0||d<=0)return;if(!r&&(m===white||m===char)&&Math.min(w,h,d)>.035&&Math.max(w,d)>.3)r=.009; // eased edges on the concrete and copings
    const e=r?new RoundedBoxGeometry(w,h,d,3,Math.min(r,w/2.01,h/2.01,d/2.01)):new T.BoxGeometry(w,h,d);e.translate((x0+x1)/2,(y0+y1)/2,(z0+z1)/2);add(g,e,m)};
  const box=(g,c0,r0,c1,r1,y0,y1,m,r)=>mbox(g,X(c0),X(c1),y0,y1,Z(r0),Z(r1),m,r);
  const F=(g,c0,r0,c1,r1,y0,y1,m,r)=>box(g,c0,r0,c1,r1,FL+y0,FL+y1,m,r);
  // tall pieces: full height in the normal view, 1.5 m in the cutaway
  const tall=fn=>{fn(hi,y=>y);fn(sg,y=>Math.min(y,1.5))};
  const rod=(g,a,b,rad,m,seg=10)=>{const A=new T.Vector3(...a),B=new T.Vector3(...b),d=B.clone().sub(A),e=new T.CylinderGeometry(rad,rad,d.length(),seg);e.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()));e.translate(...A.add(B).multiplyScalar(.5).toArray());add(g,e,m)};
  const cyl=(g,x,z,y0,y1,rad,m,rt=rad,seg=28)=>{const e=new T.CylinderGeometry(rt,rad,y1-y0,seg);e.translate(x,(y0+y1)/2,z);add(g,e,m)};
  const lathe=(g,x,y,z,pts,m,sx=1,sz=1)=>{const e=new T.LatheGeometry(pts.map(p=>new T.Vector2(...p)),36);e.scale(sx,1,sz);e.translate(x,y,z);e.computeVertexNormals();add(g,e,m)};
  const floor=(g,q,y,m)=>{const e=new T.PlaneGeometry((q[2]-q[0])*S,(q[3]-q[1])*S);e.rotateX(-Math.PI/2);e.translate((X(q[0])+X(q[2]))/2,y,(Z(q[1])+Z(q[3]))/2);add(g,e,m)};
  const put=(g,n,x,y,z,ry=0,s=1)=>{const o=gl[n].clone();o.position.set(x,y,z);o.rotation.y=ry;o.scale.multiplyScalar(s);o.traverse(e=>{if(e.isMesh){e.castShadow=!/glass|car-lamp/i.test(e.material.name);e.receiveShadow=e.material.name!=='car-plate';if(!all.includes(e.material))all.push(e.material)}});g.add(o);return o};
  gl['light-pendant-modern'].traverse(e=>{if(e.isMesh&&/glass/.test(e.material.name))Object.assign(e.material,{map:null,normalMap:null,roughnessMap:null,metalnessMap:null,metalness:0,roughness:.04,transparent:true,opacity:.24,depthWrite:false}),e.material.color.set(0x1c2120)});
  // leaves: light shines through from behind, and no two patches have quite the same green
  const leafy=m=>{if(m.userData.leafy)return;m.userData.leafy=1;m.side=T.DoubleSide;m.alphaToCoverage=!!m.alphaTest; /* soft leaf edges */ const old=m.onBeforeCompile;m.onBeforeCompile=(s,r)=>{old?.call(m,s,r);s.fragmentShader=s.fragmentShader
    .replace('#include <lights_physical_pars_fragment>',T.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );','reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor ) + saturate( -dot( geometryNormal, directLight.direction ) ) * directLight.color * material.diffuseColor * vec3( .30, .34, .08 );'))
    .replace('#include <alphatest_fragment>','#ifdef USE_ALPHATEST\ndiffuseColor.a=clamp((diffuseColor.a-alphaTest)/max(fwidth(diffuseColor.a),.0001)+.5,0.,1.);if(diffuseColor.a<.02)discard;\n#endif')
    .replace('#include <alphamap_fragment>','#include <alphamap_fragment>\nvec3 wp=(inverse(viewMatrix)*vec4(-vViewPosition,1.)).xyz;float lv=sin(wp.x*9.1+wp.y*5.3)*sin(wp.z*8.3-wp.y*6.1)+.6*sin(wp.x*31.+wp.z*23.+wp.y*19.);diffuseColor.rgb*=mix(vec3(.72,.80,.66),vec3(1.16,1.06,.78),clamp(.5+lv*.38,0.,1.));')}};
  for(const n of ['oak','ash','tree3'])gl[n].traverse(e=>{if(e.isMesh&&e.material.alphaTest){e.material.side=T.DoubleSide;e.material.name='leaf';leafy(e.material)}});for(const n of['plant-floor-tall','plant-floor-02'])gl[n].traverse(e=>{if(e.isMesh&&/leaves/.test(e.material.name))leafy(e.material)});


  // ---------- site
  const site=grp('site');
  const grassM=M('lawn',{color:0xffffff,roughness:1});grassM.map=tex.grass_c;grassM.userData.tile=3.1;
  // one ground surface: flat around the lot and the road, rolling further out; the shader draws the road into it
  const dirtM=M('dirt',{roughness:1});dirtM.map=tex.dirt_c;dirtM.userData.tile=2.6;
  const ss=(a,b,v)=>{v=Math.min(1,Math.max(0,(v-a)/(b-a)));return v*v*(3-2*v)},hill=(x,z)=>{const d=Math.hypot(Math.max(0,Math.abs(x)-4.6),Math.max(0,Math.abs(z)-11.6)),r=Math.abs(z-15.6);
    const n=Math.sin(x*.11+1.3)*Math.sin(z*.093+.4)+.55*Math.sin(x*.27+z*.19)+.25*Math.sin(x*.61-z*.53),f=Math.sin(x*.021+.8)*Math.cos(z*.026)+1;return ss(1,9,d)*ss(3.6,11,r)*(.38*n+.25+.018*d*f+ss(45,170,d)*4.5*f)-.012+(r<3.6?-.05*ss(3.6,2.2,r)+.02*Math.cos(x*.7)*ss(3.2,2,r):0)-ss(.18,0,Math.abs(r-.82)/1.2)*.028};
  {const n=light?120:220,w=v=>Math.sign(v)*Math.pow(Math.abs(v),2.6)*240+v*20,P=[],I=[],U=[];for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){const x=w(i/n*2-1),z=w(j/n*2-1)+(1-Math.abs(j/n*2-1))*3;P.push(x,hill(x,z),z);U.push(x/3.1,-z/3.1)}
   for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i;I.push(a,a+n+1,a+1,a+1,a+n+1,a+n+2)}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();const m=new T.Mesh(g,grassM);m.receiveShadow=true;m.name='ground';site.add(m);
   grassM.onBeforeCompile=s=>{s.uniforms.dT={value:tex.dirt_c};s.uniforms.dN={value:tex.dirt_n};s.vertexShader='varying vec3 gW;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ngW=position;');
    s.fragmentShader=`uniform sampler2D dT,dN;varying vec3 gW;float rd;
float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y);}
float fb(vec2 p){return vn(p)*.5+vn(p*2.1+7.)*.27+vn(p*4.3+3.)*.15+vn(p*9.1)*.08;}
`+s.fragmentShader.replace('#include <map_fragment>',`
 vec2 q=gW.xz;float big=fb(q*.16),mid=fb(q*.9+11.),z=abs(q.y-15.6);
 vec3 g1=texture2D(map,vMapUv).rgb,g2=texture2D(map,vMapUv*.37+mid*.15).rgb,lawn=mix(g1,g2,.45)*(.46+mid*.72);lawn=mix(vec3(dot(lawn,vec3(.3,.6,.1))),lawn,.86);
 lawn=mix(lawn,lawn*vec3(1.42,1.18,.72),smoothstep(.45,.75,big)*.75);lawn*=mix(vec3(.86,.95,.8),vec3(1.08),fb(q*3.1));
 vec3 d1=texture2D(dT,q/2.6).rgb,d2=texture2D(dT,q/7.3+.3).rgb,soil=mix(d1,d2,.4)*(.72+.5*fb(q*.55+4.));
 float e=z+(fb(q*vec2(.8,1.1))-.5)*1.5+(fb(q*4.)-.5)*.5;rd=smoothstep(3.35,2.75,e);
 float track=smoothstep(.55,.2,abs(z-.82)+(mid-.5)*.35),crown=smoothstep(.55,.1,z+(mid-.5)*.5)*smoothstep(.42,.6,fb(q*1.7+2.));
 soil=mix(soil,soil*vec3(.80,.78,.76),track*.55);rd*=1.-crown*.55;
 float bare=smoothstep(.69,.78,fb(q*.42+20.))*.55*smoothstep(3.,8.,z);rd=max(rd,bare);
 diffuseColor.rgb*=mix(lawn,soil,rd);`).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 {vec3 t=texture2D(dN,gW.xz/2.6).xyz*2.-1.;float gx=fb(gW.xz*7.)-fb(gW.xz*7.+vec2(.25,0.)),gz=fb(gW.xz*7.)-fb(gW.xz*7.+vec2(0.,.25));vec3 w=mix(vec3(gx*1.6,0.,gz*1.6),vec3(t.x,0.,-t.y)*.8,rd);normal=normalize(normal+(viewMatrix*vec4(w,0.)).xyz);}`)}}
  // a solid whose top follows the driveway, from row a to row b
  const along=(c0,c1,a,b,top,m,base=()=>-.05,n=46)=>{const P=[],x0=X(c0),x1=X(c1);const q=(A,B,C,E)=>P.push(...A,...B,...C,...A,...C,...E);
    for(let i=0;i<n;i++){const r=a+(b-a)*i/n,s=a+(b-a)*(i+1)/n,z=Z(r),w=Z(s),y=top(r),v=top(s),k=base(r),l=base(s);q([x0,y,z],[x0,v,w],[x1,v,w],[x1,y,z]);q([x0,k,z],[x0,l,w],[x0,v,w],[x0,y,z]);q([x1,y,z],[x1,v,w],[x1,l,w],[x1,k,z]);if(!i)q([x0,y,z],[x1,y,z],[x1,k,z],[x0,k,z]);if(i===n-1)q([x0,l,w],[x1,l,w],[x1,v,w],[x0,v,w])}
    const e=new T.BufferGeometry();e.setAttribute('position',new T.Float32BufferAttribute(P,3));e.computeVertexNormals();add(site,e,m)};
  along(12.004,17.2,23,46.6,rampY,pave);for(let r=24.5;r<46;r+=.9)along(12.1,17.1,r-.03,r+.03,q=>rampY(q)+.004,char,q=>rampY(q)-.01,1);          // grooves for grip
  along(17.2,17.8,23,46,q=>rampY(q)+.01,grassM);along(17.782,17.99,22.8,46,q=>rampY(q)+.12+.78*Math.min(1,(46-q)/6),white);along(17.74,18.04,23,46,q=>rampY(q)+.16+.78*Math.min(1,(46-q)/6),char,q=>rampY(q)+.12+.78*Math.min(1,(46-q)/6));
  box(site,12.004,.3,17.2,23,-.05,GL,pave);for(let r=3;r<23;r+=2.5)box(site,12.1,r-.015,17.14,r+.015,GL-.01,GL+.003,char);box(site,14.59,.3,14.61,23,GL-.01,GL+.0045,char);
  box(site,17.2,.3,17.8,23,-.05,GL+.01,grassM);
  // kerbs between paving and planting
  box(site,17.15,.3,17.235,23.02,-.05,GL+.035,char);along(17.15,17.235,23,46,q=>rampY(q)+.035,char);box(site,.3,2.665,12,2.735,GL-.03,GL+.022,char);
  // rear yard at garage level, with the wall around it
  box(site,.3,.3,12.004,4,-.05,GL-.02,xbase);box(site,.3,.3,12,2.7,GL-.02,GL+.005,grassM);box(site,.3,2.7,12,4,GL-.02,GL+.003,pave);for(const c of[2.7,5.1,7.5,9.9])box(site,c-.015,2.7,c+.015,4,GL-.01,GL+.006,char);
  for(const[a,b,c,d]of[[0,0,18,.3],[0,.3,.3,4],[17.78,.3,18,23]]){{const j=b===0?0:1;box(site,a,j?b-.16:b,c,d,-.05,GL+.9-.0006*j,white);box(site,a-.03,b-.03-.1*j,c+.03,d+(d===4||d===23?0:.03),GL+.89,GL+.95-.0012*j,char)}
    const v=d-b>c-a;for(let y=GL+1.03;y<GL+1.75;y+=.105)v?box(site,a+.06,b,c-.06,d,y,y+.07,fence):box(site,a,b+.1,c,d-.1,y,y+.07,fence);const n=v?Math.ceil((d-b)/3.5):6;for(let i=0;i<=n;i++){const k=(v?b:a)+((v?d-b:c-a)-.12)*i/n;v?box(site,a+.03,k,c-.03,k+.12,GL+.95,GL+1.78,xsteel):box(site,k,b+.06,k+.12,d-.06,GL+.95,GL+1.78,xsteel)}}
  // house base, raised above the flood line
  box(site,0,4,12,40,-.05,FL-.004,xbase);box(site,-.02,35.9,8.62,40.06,-.05,FL-.001,xbrick);box(site,8.6,39.9,12.02,40.06,-.05,FL-.001,char);
  let lift=0;floor(site,[.2,25.4,11.8,35.8],FL+.0004,oak);for(const o of rooms)if(!o.g&&!/^(Living|Dining|Kitchen)/.test(o.n))for(const q of o.r)floor(site,o.n==='Terrace'?[.5,36,12,40.06]:[q[0]-.1,q[1]-.1,q[2]+.1,o.n==='Hallway'?25.4:q[3]+.1],FL+(o.f==='wood'?0:.004)+(lift+=.0003),o.f==='wood'?oak:tile);
  // front steps: 9 risers of 178 mm, lit under each nosing
  {const n=9,h=FL/n,t=.56;for(let i=0;i<n-1;i++){const r=40+t*(n-1-i),y=(i+1)*h;box(site,8.7,r-t-.02,11.7,r,i?y-h-.01:-.05,y-.045,char);box(site,8.66,r-t-.02,11.74,r+.07,y-.045,y,pave,.006);box(site,8.8,r+.005,11.6,r+.025,y-.062,y-.05,xled)}
   for(const c of[8.72,11.68]){for(const[r,y]of[[44.3,h],[42.1,h*5],[40.05,FL]])rod(site,[X(c),y,Z(r)],[X(c),y+.9,Z(r)],.016,xsteel);rod(site,[X(c),h+.9,Z(44.3)],[X(c),FL+.9,Z(40.05)],.02,xsteel);rod(site,[X(c),h+.5,Z(44.3)],[X(c),FL+.5,Z(40.05)],.008,xsteel)}}
  // planters that step down from the terrace, and a low wall with the house number
  box(site,.3,40.06,8.4,41.2,-.05,.85,xbrick);box(site,.24,40.06,8.46,41.26,.85,.9,char);box(site,.42,40.14,8.28,41.08,.9,.905,M('dirt-bed',{color:0x3a2c20,roughness:1}));
  box(site,0,40,.3,46,-.05,.6,white);box(site,-.03,40,.33,46.03,.6,.64,char);box(site,.3,45.6,6.2,45.9,-.05,.6,white);box(site,.3,45.57,6.23,45.93,.6,.64,char);box(site,6.2,45.5,8.2,46,-.05,1.25,xbrick);box(site,6.15,45.45,8.25,46.05,1.25,1.3,char);
  // plants
  // scanned plants set into the soil (the pot stays below ground), with clumps of long grass between them
  const bladeG=(()=>{const P=[],N=[],C=[];for(let b=0;b<46;b++){const a=rnd()*6.283,h=.24+rnd()*.2,w=.0032+rnd()*.0022,l=h*(.25+rnd()*.75),ox=Math.cos(a)*rnd()*.035,oz=Math.sin(a)*rnd()*.035,dx=-Math.sin(a),dz=Math.cos(a),n=5,k=.7+rnd()*.6;
      const at=t=>[ox+Math.cos(a)*l*t*t,h*(t-.42*t*t*t),oz+Math.sin(a)*l*t*t];for(let i=0;i<n;i++){const t=i/n,u=(i+1)/n,A=at(t),B=at(u),p=w*(1-t*t),q=w*(1-u*u);for(const[v,o,s]of[[A,p,t],[A,-p,t],[B,q,u],[B,q,u],[A,-p,t],[B,-q,u]]){P.push(v[0]+dx*o,v[1],v[2]+dz*o);N.push(-Math.cos(a)*.5+dx*Math.sign(o)*.35,.9,-Math.sin(a)*.5+dz*Math.sign(o)*.35);C.push((.05+.1*s)*k,(.11+.12*s)*k,(.02+.03*s)*k)}}}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));g.normalizeNormals();return g})(),tuftM=M('tuft-leaf',{color:0xffffff,vertexColors:true,roughness:.6,side:T.DoubleSide});
  plants.forEach(([c,r,k,s,y],i)=>{if(y<0)y=rampY(r)+.005;if(light&&y<1&&i%2&&c>17)return;const x=X(c),z=Z(r),a=i*2.4;
    if(k==='grass'){const m=new T.Mesh(bladeG,tuftM);m.position.set(x,y,z);m.rotation.y=a;m.scale.setScalar(s*(.9+(i*7%5)*.07));m.castShadow=m.receiveShadow=true;site.add(m)}
    else put(site,k==='fig'?'plant-floor-tall':'plant-floor-02',x,y-(k==='fig'?0.56:0.37)*s,z,a,s)});
  // the street: concrete panels with tarred joints, a kerb on the far side, power poles with sagging wires
  {const mk=c=>M('street',{t:'concrete',tile:2.9,n:.9,roughness:.92,color:c}),tA=mk(0xc9c5bd),tB=mk(0xbab6ae),tone=[tA,tB,tA],tar=M('street-tar',{color:0x2e2d2c,roughness:.95}),post=tA,wire=M('wire',{color:0x17181a,roughness:.7}),porc=M('insulator',{color:0xd8d2c8,roughness:.25});
   mbox(site,-66,66,-.2,.012,12.9,18.3,tar);for(let i=0;i<30;i++)for(const k of[0,1]){const x=-66+i*4.4;mbox(site,x+.009,x+4.391,-.1,.03,k?15.609:12.91,k?18.29:15.591,tone[(i*7+k*4+(i>>2))%3])}
   const kerb=(a,b,z0,z1,m)=>{const n=Math.ceil((b-a)/2.2),d=(b-a)/n;for(let i=0;i<n;i++)mbox(site,a+i*d+.003,a+(i+1)*d-.003,-.2,.16,z0,z1,m)};kerb(-66,66,18.3,18.45,tone[0]);kerb(-66,-4.62,12.75,12.9,tone[1]);kerb(4.45,66,12.75,12.9,tone[2]);
   mbox(site,-4.6,4.43,-.2,.036,11.52,12.895,pave,.006);
   const px=light?[-16,13]:[-47,-16,13,44],top=[];for(const x of px){const z=19.3;cyl(site,x,z,-.3,8.6,.155,post,.1,20);mbox(site,x-.95,x+.95,7.95,8.07,z-.16,z-.07,post,.01);for(const q of[-.8,0,.8])cyl(site,x+q,z-.115,8.07,8.22,.035,porc,.025,12);for(const q of[6.1,6.35])cyl(site,x,z-.16,q-.03,q+.03,.03,porc,.03,10);top.push(x)}
   if(!light){cyl(site,13.42,19.3,6.75,7.6,.2,M('transformer',{color:0x8c9196,roughness:.5,metalness:.5}),.2,24);mbox(site,13.1,13.3,7,7.1,19.25,19.35,iron)}
   const span=(a,b,y,z,sag,r)=>{const P=[];for(let i=0;i<=16;i++){const t=i/16;P.push(new T.Vector3(a+(b-a)*t,y-sag*4*t*(1-t),z))}add(site,new T.TubeGeometry(new T.CatmullRomCurve3(P),24,r,5,false),wire)};
   const ends=[px[0]-31,...px,px[px.length-1]+31];for(let i=0;i<ends.length-1;i++){for(const q of[-.8,0,.8])span(ends[i]+q,ends[i+1]+q,8.22,19.185,.5,.008);span(ends[i],ends[i+1],6.35,19.11,.55,.011);span(ends[i],ends[i+1],6.1,19.11,.62,.016)}
   // plain neighbours far enough away to stay background
   const homes=[[-27,-9,.0,9,11,0xe6ddcd,0x6b4338],[25,3,.06,8.5,12,0xddd3c2,0x4a5258],[-22,30,3.1,11,9,0xe8e4db,0x7a4a36],[20,31,3.2,10,9,0xdfd3bf,0x50565a]];
   if(!light)homes.forEach(([x,z,a,w,d,c,rc],i)=>{const y=hill(x,z)-.25,W=M('home-'+i,{t:'plaster',tile:2.2,n:.5,color:c,roughness:.95}),Rf=M('home-roof-'+i,{color:rc,roughness:.6,metalness:.2}),G=M('home-window',{color:0x1b2329,roughness:.12,metalness:.1}),put2=(e,m)=>{e.rotateY(a);e.translate(x,y,z);add(site,e,m)},B=(x0,x1,y0,y1,z0,z1,m)=>{const e=new T.BoxGeometry(x1-x0,y1-y0,z1-z0);e.translate((x0+x1)/2,(y0+y1)/2,(z0+z1)/2);put2(e,m)};
    B(-w/2,w/2,-.6,3.3,-d/2,d/2,W);const sh=new T.Shape();sh.moveTo(-w/2,3.3);sh.lineTo(0,3.3+w*.2);sh.lineTo(w/2,3.3);const e=new T.ExtrudeGeometry(sh,{depth:d,bevelEnabled:false});e.translate(0,0,-d/2);put2(e,W);
    for(const q of[-1,1]){const L=Math.hypot(w/2+.6,(w/2+.6)*.4),r=new T.BoxGeometry(L,.09,d+1.2);r.rotateZ(-q*Math.atan(.4));r.translate(q*(w/2+.6)/2,3.34+w*.2-(w/2+.6)*.2+.04,0);put2(r,Rf)}
    for(const q of[-1,1]){for(const u of[-d*.3,d*.05,d*.33]){B(q>0?w/2-.02:-w/2-.03,q>0?w/2+.03:-w/2+.02,1,2.2,u-.65,u+.65,G);B(q>0?w/2:-w/2-.07,q>0?w/2+.07:-w/2,.9,1,u-.75,u+.75,W)}for(const u of[-w*.24,w*.24])B(u-.7,u+.7,1,2.2,q>0?d/2-.02:-d/2-.03,q>0?d/2+.03:-d/2+.02,G)}})}
  // loose stones along the road and the planting strip
  {const g=new T.IcosahedronGeometry(1,1),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=.8+.22*Math.sin(x*3.1+y*2.3)+.14*Math.sin(z*5.2-x*2.);p.setXYZ(i,x*k*1.25,y*k*.62,z*k)}g.computeVertexNormals();
   const n=light?160:900,m=new T.InstancedMesh(g,M('stone',{roughness:.95}),n),q=new T.Object3D(),c=new T.Color();for(let i=0;i<n;i++){const a=rnd(),x=(rnd()-.5)*44,z=rnd()<.25?12.1+rnd()*.5:18.55+rnd()*1.3*a,s=.008+Math.pow(rnd(),3.2)*.055;q.position.set(x,hill(x,z)+s*.2,z);q.rotation.set(rnd()*.6,rnd()*6.28,rnd()*.6);q.scale.setScalar(s);q.updateMatrix();m.setMatrixAt(i,q.matrix);const t=.10+rnd()*.15;m.setColorAt(i,c.setRGB(t*1.2,t,t*.8))}m.castShadow=m.receiveShadow=true;m.frustumCulled=false;site.add(m)}
  // trees in the neighbourhood: three grown species, different sizes, standing on the slope
  const kinds=['oak','ash','tree3'],far=light?9:26;for(let i=0;i<far;i++){const a=i/far*Math.PI*2+rnd()*.25,R=(i%3?30:19)+rnd()*26,x=Math.cos(a)*R*1.1,z=Math.sin(a)*R;if(Math.abs(z-15.6)<5.5||(z>12&&Math.abs(x)<13))continue;const s=.72+rnd()*.55;const o=put(site,kinds[i%3],x,hill(x,z)-.06,z,rnd()*6,s);o.rotation.z=(rnd()-.5)*.06;if(R>26)o.traverse(e=>{e.castShadow=false});o.userData.far=true}
  for(const[x,z,s,k]of[[-9.2,-4.5,.72,0],[-10.4,5.2,.82,2],[15.5,-7.5,.9,1],[10.2,1.5,.62,2],[-6.9,-15.5,.75,1]])put(site,kinds[k],x,hill(x,z)-.05,z,x,s);

  // the car, nose towards the back of the lot, the way you would drive in
  put(site,'ativ',X(CAR[0]),GL,Z(CAR[1]),Math.PI);
  // real grass blades
  const open=(u,v)=>u<-.15||u>18.15||v<-.15||(v>46.1&&(u<12||u>17.3))||(u>.35&&u<8.6&&v>41.35&&v<45.5),clump=(()=>{const P=[],N=[];for(let b=0;b<9;b++){const a=b*.7+rnd(),ox=(rnd()-.5)*.17,oz=(rnd()-.5)*.17,h=.05+rnd()*.055,w=.0027+rnd()*.0016,lx=Math.cos(a)*h*(.25+rnd()*.5),lz=Math.sin(a)*h*(.25+rnd()*.5),dx=-Math.sin(a)*w,dz=Math.cos(a)*w;
      const v=[[ox-dx,0,oz-dz],[ox+dx,0,oz+dz],[ox-dx*.8+lx*.3,h*.55,oz-dz*.8+lz*.3],[ox+dx*.8+lx*.3,h*.55,oz+dz*.8+lz*.3],[ox+lx,h,oz+lz]];for(const t of[0,1,2,1,3,2,2,3,4]){P.push(...v[t]);N.push(lx*3,1,lz*3)}}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.normalizeNormals();return g})();
  const bladeM=M('blade',{color:0xffffff,roughness:.7,side:T.DoubleSide}),count=light?9000:120000,blades=new T.InstancedMesh(clump,bladeM,count);
  const vn=(x,z)=>.5+.25*(Math.sin(x*1.3+2*Math.sin(z*.7))+Math.sin(z*1.7+2*Math.sin(x*.9+1)));
  {const m=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(),c=new T.Color();let i=0;while(i<count){let u,v,y,k=1;const h=i%12;
     if(h===0){u=.4+rnd()*11.5;v=.4+rnd()*2.2;y=GL+.003}else if(h===1||h===2){u=.35+rnd()*8.2;v=41.35+rnd()*4.1;y=-.012}
     else{const t=rnd();const a=rnd()*6.283,R=Math.pow(t,1.5)*(light?8:17);u=9+(Math.cos(a)*(4.6+R))*2;v=23+(Math.sin(a)*(11.6+R))*2;if(!open(u,v)||(u>-.1&&u<18.1&&v>-.1&&v<46))continue;const x=X(u),z=Z(v),r=Math.abs(z-15.6);if(r<2.9&&!(r<.35&&rnd()<.14))continue;if(r<3.5&&rnd()<.55)continue;y=hill(x,z)-.006;k=r<3?.45:.5+vn(x,z)*.62}
     const s=(.65+rnd()*.7)*k,x=X(u),z=Z(v);q.setFromEuler(e.set((rnd()-.5)*.3,rnd()*6.283,(rnd()-.5)*.3));m.compose(new T.Vector3(x,y,z),q,new T.Vector3(1.05+rnd()*.5,s,1.05+rnd()*.5));blades.setMatrixAt(i,m);const g=rnd(),dry=rnd()<.1+.16*vn(x*.4+3,z*.4)?1:0;blades.setColorAt(i,dry?c.setRGB(.30+g*.08,.27+g*.06,.12+g*.03):c.setRGB(.10+g*.085,.155+g*.09,.035+g*.02));i++}}
  blades.receiveShadow=true;blades.frustumCulled=false;blades.name='blades';site.add(blades);

  // ---------- walls (rebuilt when the cut height changes)
  const wg=grp('walls'),hi=grp('high'),sg=grp('stub');wg.userData.walls=true; // stub: tall pieces shortened for the cutaway view
  // each door has its own materials, so the viewer can swing it
  const doorM=doors.map(([,,,,n],i)=>[[{walnut,trim,veneer}[n],'door-'],[iron,'doorh-']].map(([m,k])=>{const q=m.clone();q.name=k+i;if(k==='door-'&&m===trim){q.color.set(0x565d64);q.roughness=.5}q.userData={...m.userData};all.push(q);return q}));
  let solids=[];
  const tiled=[['h',22.6,2.7,11.7,1,0,WH],['h',25.3,2.7,11.7,-1,0,WH],['v',2.6,22.7,25.2,1,0,WH],['v',11.85,22.7,25.2,-1,0,WH],['h',4.15,7.1,11.7,1,0,WH],['h',7.6,7.1,11.7,-1,0,WH],['v',7,4.3,7.5,1,0,WH],['v',11.85,4.3,7.5,-1,0,WH],['h',4.15,.3,6.9,1,0,WH],['v',7,4.3,7.5,-1,0,WH],['h',7.6,.3,6.9,-1,0,WH],['v',.15,4.3,7.5,1,0,WH]];
  const inner=(dir,f)=>dir==='h'?(f<20?1:-1):f<8?1:f>13?-1:-1;
  const skins=g=>{
    const quad=(pts,n,m)=>{const[a,b,c,d]=pts.map(p=>new T.Vector3(...p)),k=new T.Vector3().crossVectors(b.clone().sub(a),c.clone().sub(a)).dot(n)>0,e=new T.BufferGeometry();e.setAttribute('position',new T.Float32BufferAttribute((k?[a,b,c,a,c,d]:[a,c,b,a,d,c]).flatMap(v=>v.toArray()),3));e.computeVertexNormals();add(g,e,m)};
    for(const[dir,f,a,b,t,ops]of walls){const h=t/2/S,isExt=t===ext,V=dir==='v',in_=inner(dir,f),W=V?Z:X,F0=V?X:Z;
      for(const sd of[-1,1]){const outer=isExt&&sd!==in_,fc=f+sd*h;
        // cut the face where other walls meet it on this side
        const cuts=outer?[]:walls.filter(w=>w[0]!==dir&&w[1]>a-.01&&w[1]<b+.01&&w[2]-w[4]/2/S<fc+sd*.12&&w[3]+w[4]/2/S>fc+sd*.12).map(w=>[w[1]-w[4]/2/S,w[1]+w[4]/2/S]).sort((p,q)=>p[0]-q[0]);
        let p=a-h;const runs=[];for(const[u,v]of cuts){if(u>p+.05)runs.push([p,u]);p=Math.max(p,v)}if(b+h>p+.05)runs.push([p,b+h]);
        const live=f===.15&&V||f===11.85&&V||f===35.85; // these rise to the high ceiling of the living area
        for(const[u0,u1]of runs){const sh=(lo,hi_,y0,top,holes=true,eps=0)=>{const pts=[],P2=(u,y)=>pts.push(new T.Vector2(W(u),FL+y));P2(lo,y0);for(const[u,v,sill,head]of ops)if(holes&&!sill&&u>lo&&v<hi_){if(y0<.01){P2(u,y0);P2(u,head);P2(v,head);P2(v,y0)}}P2(hi_,y0);for(const q of top)pts.push(new T.Vector2(W(q[0]),q[1]));
            const s=new T.Shape(pts);for(const[u,v,sill,head]of ops)if(sill&&u>lo&&v<hi_&&head>y0){s.holes.push(new T.Path([[u,sill-eps],[v,sill-eps],[v,head],[u,head]].map(q=>new T.Vector2(W(q[0]),FL+q[1]))))}return s};
          const face=(s,at,m,d=0)=>{const e=d?new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:false}):new T.ShapeGeometry(s);
            if(V){e.rotateY(-Math.PI/2);if(d)e.translate(d/2,0,0);/* shape x is world z */}else if(d)e.translate(0,0,-d/2);
            let q=e.index?e.toNonIndexed():e;if(!d){const n=q.attributes.normal,want=sd;if((V?n.getX(0):n.getZ(0))*want<0){const P_=q.attributes.position.array;for(let i=0;i<P_.length;i+=9)for(let k=0;k<3;k++){const z=P_[i+3+k];P_[i+3+k]=P_[i+6+k];P_[i+6+k]=z}q.computeVertexNormals()}}
            V?q.translate(at,0,0):q.translate(0,0,at);add(g,q,m)};
          let top=[[u1,FL+WH],[u0,FL+WH]];
          if(outer&&f===11.85&&V){top=[[u1,roofY(Z(u1))+.02],[u0,roofY(Z(u0))+.02]]}
          else if(outer&&f===4.15)top=[[u1,roofY(Z(4))+.02],[u0,roofY(Z(4))+.02]];
          else if(!outer&&live&&(!V||u1>30.6)){if(V)top=[[u1,FL+LH],[30.6,FL+LH],[30.6,FL+WH],[u0,FL+WH]];else top=[[u1,FL+LH],[u0,FL+LH]]}
          const s0=sh(u0,u1,0,top);if(!outer&&f===35.85)s0.holes.push(new T.Path([[1.2,3.42],[10.8,3.42],[10.8,3.96],[1.2,3.96]].map(q=>new T.Vector2(X(q[0]),FL+q[1]))));
          face(s0,F0(fc),outer?wallM:inM);
          // tiles in one sheet, with real thickness
          for(const k of tiled)if(k[0]===dir&&k[1]===f&&k[4]===sd){const A=Math.max(u0,k[2]),B_=Math.min(u1,k[3]);if(B_>A+.05)face(sh(A,B_,Math.max(.0005,k[5]),[[B_,FL+k[6]-.001],[A,FL+k[6]-.001]],true,.001),F0(fc)+sd*.0065,wtile,.013)}
          // skirting, one piece from door to door
          if(!outer){let q=u0;const sk=(x0,x1)=>{if(x1-x0>.05&&!tiled.some(k=>k[0]===dir&&k[1]===f&&k[4]===sd&&k[2]<x1&&k[3]>x0)){const y1=FL+.08;V?box(g,Math.min(fc,fc+sd*.024),x0,Math.max(fc,fc+sd*.024),x1,FL,y1,trim):box(g,x0,Math.min(fc,fc+sd*.024),x1,Math.max(fc,fc+sd*.024),FL,y1,trim)}};
            for(const[u,v,sill]of ops)if(!sill||sill<.08&&sill>0){if(u>u0&&v<u1){sk(q,u);q=v}}sk(q,u1)}}
        // the sides of every window opening, half outside and half inside colour
        for(const[u,v,sill,head]of ops)if(sill){const f0=Math.min(f,fc),f1=Math.max(f,fc),m=outer?wallM:inM,P3=(x,y,w)=>V?[X(w),FL+y,Z(x)]:[X(x),FL+y,Z(w)],U=V?new T.Vector3(0,0,1):new T.Vector3(1,0,0);
          quad([P3(u,sill,f0),P3(u,sill,f1),P3(u,head,f1),P3(u,head,f0)],U,m);quad([P3(v,sill,f0),P3(v,sill,f1),P3(v,head,f1),P3(v,head,f0)],U.clone().negate(),m);quad([P3(u,head,f0),P3(v,head,f0),P3(v,head,f1),P3(u,head,f1)],new T.Vector3(0,-1,0),m);quad([P3(u,sill,f0),P3(v,sill,f0),P3(v,sill,f1),P3(u,sill,f1)],new T.Vector3(0,1,0),m)}}}};
  const setCut=cut=>{wipe(wg);takenW.clear();solids=[];const full=cut>=WH;
    const P=(dir,f0,f1,a,b,y0,y1,m,cap=true)=>{if(y0>=cut||full&&(m===wallM||m===inM||m===wtile||m===trim&&y0===0))return;const t=Math.min(y1,cut);dir==='h'?box(wg,a,f0,b,f1,FL+y0,FL+t,m):box(wg,f0,a,f1,b,FL+y0,FL+t,m);
      if(cap&&!full&&y1>cut){dir==='h'?box(wg,a,f0,b,f1,FL+t,FL+t+.004,capM):box(wg,f0,a,f1,b,FL+t-.001,FL+t+.005,capM)}};
    for(const[dir,f,a,b,t,ops]of walls){const h=t/2/S,isExt=t===ext;let p=a-h+.004;const end=b+h-.004,side=inner(dir,f);
      const solid=(u,v)=>solids.push(dir==='h'?[u,f-h,v,f+h]:[f-h,u,f+h,v]);
      const W=(u,v,y0,y1)=>{if(isExt){const s=side>0;P(dir,s?f-h:f,s?f:f+h,u,v,y0,y1,wallM);P(dir,s?f:f-h,s?f+h:f,u,v,y0,y1,inM)}else P(dir,f-h,f+h,u,v,y0,y1,inM)};
      const B=(u,v)=>{for(const s of isExt?[side]:[-1,1])P(dir,s>0?f+h:f-h-.024,s>0?f+h+.024:f-h,Math.max(u,a+(isExt?h:0)),Math.min(v,b-(isExt?h:0)),0,.08,trim,false)};
      const mine=tiled.filter(k=>k[0]===dir&&k[1]===f),Tl=(u,v,y0,y1)=>{for(const k of mine){const s=k[4],A=Math.max(u,k[2]),Bb=Math.min(v,k[3]),l=Math.max(y0,k[5]),m=Math.min(y1,k[6]);if(Bb>A&&m>l)P(dir,s>0?f+h:f-h-.026,s>0?f+h+.026:f-h,A,Bb,l,m,wtile,false)}};
      for(const[u,v,sill,head,np]of ops){W(p,u,0,WH);B(p,u);Tl(p,u,0,WH);solid(p,u);const e=.1; // e = 5 cm in squares
        if(sill){W(u,v,0,sill);B(u,v);Tl(u,v,0,sill);solid(u,v);
          const fr=(a0,b0,y0,y1,d)=>P(dir,f-d,f+d,a0,b0,y0,y1,bronze,false),d=.07;
          fr(u,v,sill,sill+.05,d);fr(u,v,head-.05,head,d);fr(u,u+e,sill,head,d);fr(v-e,v,sill,head,d);
          const n=np||Math.max(1,Math.round((v-u)*S/.75));for(let i=0;i<n;i++){const A=u+e+(v-u-2*e)*i/n,Bb=u+e+(v-u-2*e)*(i+1)/n,w=.07,k=.045;if(!i)fr(A,A+w,sill+.05,head-.05,k);fr(Bb-w,i<n-1?Bb+w:Bb,sill+.05,head-.05,k);fr(A+w,Bb-w,sill+.05,sill+.085,k);fr(A+w,Bb-w,head-.085,head-.05,k);P(dir,f-.006,f+.006,A+w,Bb-w,sill+.085,head-.085,glass,false)}
          const o=-side,bx=.16,fr2=(a0,b0,y0,y1)=>P(dir,o<0?f-h-bx:f+h-.0015,o<0?f-h+.0015:f+h+bx,a0,b0,y0,y1,white,false);if(dir==='v'&&head-sill>1){fr2(u-.1,v+.1,sill-.05,sill);fr2(u-.1,v+.1,head,head+.05);fr2(u-.1,u,sill,head);fr2(v,v+.1,sill,head)} // white box frame outside
          P(dir,o<0?f:f-h-.085,o<0?f+h+.085:f,u-.05,v+.05,sill-.026,sill+.003,trim,false)}
        else{const m=isExt?bronze:veneer;if(full&&!isExt)P(dir,f-h-.03,f+h+.03,u+.068,v-.068,-.002,.0105,veneer,false);for(const[a0,b0,y0,y1]of[[u,u+.07,0,head],[v-.07,v,0,head],[u,v,head-.035,head]])P(dir,f-h-.03,f+h+.03,a0,b0,y0,y1,m,false)}
        W(u,v,head,WH);p=v}
      W(p,end,0,WH);B(p,end);Tl(p,end,0,WH);solid(p,end)}
    for(const[i,[a,b,c,d]]of doors.entries()){const v=a===c,[m,mh]=doorM[i],tall_=i===7?2.5-.045:D-.012,top=Math.min(tall_,cut),L=(s0,s1,y0,y1,th,mm=m)=>{if(y0>=top)return;const A=v?Math.min(b,d):Math.min(a,c),n=Math.abs(v?d-b:c-a),q0=A+n*s0,q1=A+n*s1;v?box(wg,a-th,q0,a+th,q1,FL+y0,FL+Math.min(y1,top),mm):box(wg,q0,b-th,q1,b+th,FL+y0,FL+Math.min(y1,top),mm)};
      {const e=i===7?0:.022/Math.hypot(X(c)-X(a),Z(d)-Z(b));L(-e,1+e,.006,tall_,.022)}if(i===7)for(const q of[.2,.4,.6,.8])L(q-.0015,q+.0015,.03,tall_-.03,.027,mh);
      if(i===7&&cut>1.1){const x=X(a),z=Z(b+(d-b)*.9);for(const o of[-.062,.062]){rod(wg,[x+o,FL+.55,z],[x+o,FL+1.75,z],.014,mh);for(const y of[.7,1.6])rod(wg,[x,FL+y,z],[x+o,FL+y,z],.009,mh)}}else if(cut>1.1){const k=.93,x=X(a+(c-a)*k),z=Z(b+(d-b)*k),y=FL+1;for(const s of[-1,1]){const o=s*.055;v?rod(wg,[x,y,z],[x+o,y,z],.011,mh):rod(wg,[x,y,z],[x,y,z+o],.011,mh);v?rod(wg,[x+o,y,z+.005],[x+o,y,z+Math.sign(b-d)*.11],.009,mh):rod(wg,[x+.005*0,y,z+o],[x+Math.sign(a-c)*.11,y,z+o],.009,mh)}}}
    if(full)skins(wg);
    flush(wg);hi.visible=cut>=2.2;sg.visible=!hi.visible;return solids};

  // ---------- roof, firewall top, canopies and the front
  const rg=grp('roof');
  {const xa=X(.3),xb=X(13),za=Z(4)-.6,zb=Z(38.6),cs=Math.cos(RA);
   const slab=(x0,x1,z0,z1,off,h,m)=>{const e=new T.BoxGeometry(x1-x0,h,(z1-z0)/cs);e.rotateX(-RA);e.translate((x0+x1)/2,roofY((z0+z1)/2)+off+h/2,(z0+z1)/2);add(rg,e,m)};
   slab(xa,xb-.02,za+.02,Z(35.9),.012,.11,soffit);slab(xa,xb-.02,Z(35.9),zb-.02,.0,.03,teak);slab(xa,xb-.02,Z(35.9),zb-.02,.03,.09,soffit);
   slab(xb-.024,xb,za,zb,-.05,.24,char);mbox(rg,X(0),xb,roofY(zb)-.07,roofY(zb)+.2,zb-.012,zb+.03,char);mbox(rg,xa,xb,roofY(za)-.03,roofY(za)+.14,za-.012,za+.012,char);
   // trapezoidal rib sheet, real 25 mm ribs running down the slope
   const P=[],pitch=.19,prof=[[0,0],[.055,0],[.06,.004],[.065,0],[.12,0],[.136,.026],[.166,.026],[.182,0],[pitch,0]],at=(x,z,h)=>[x,roofY(z)+.13+h,z],z0=za-.05,z1=zb-.02,n=Math.ceil((xb-xa)/pitch),uvs=[];
   for(let i=0;i<n;i++)for(let k=0;k<prof.length-1;k++){const a=xa+i*pitch+prof[k][0],b=Math.min(xb-.025,xa+i*pitch+prof[k+1][0]);if(a>=b)continue;const h=prof[k][1],q=prof[k+1][1],A=at(a,z0,h),B=at(a,z1,h),C=at(b,z1,q),E=at(b,z0,q);
     P.push(...A,...B,...C,...A,...C,...E);for(const[x,z]of[[a,z0],[a,z1],[b,z1],[a,z0],[b,z1],[b,z0]])uvs.push(z/3,x/3)}
   const e=new T.BufferGeometry();e.setAttribute('position',new T.Float32BufferAttribute(P,3));e.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));e.computeVertexNormals();roofM.side=T.DoubleSide;add(rg,e,roofM,true);
   // gutter on the low side at the back, two downspouts
   const gy=roofY(za);mbox(rg,xa,xb,gy-.02,gy-.005,za-.14,za-.01,char);mbox(rg,xa,xb,gy-.02,gy+.1,za-.14,za-.125,char);for(const x of[xa,xb-.015])mbox(rg,x,x+.015,gy-.02,gy+.1,za-.14,za,char);
   for(const c of[.55,11.6]){const x=X(c),z=Z(4)-.05;rod(rg,[x,gy-.02,za-.075],[x,gy-.14,za-.075],.036,char,14);rod(rg,[x,gy-.14,za-.075],[x,gy-.4,z],.036,char,14);rod(rg,[x,gy-.4,z],[x,GL+.05,z],.036,char,14)}
   // upper walls: side profile under the slope. The firewall rises 0.45 m above the roof.
   const side=(c0,c1,r0,r1,bot,over,m)=>{const a=Z(r0),b=Z(r1),sh=new T.Shape([[-a,bot??roofY(a)+.5],[-a,roofY(a)+over],[-b,roofY(b)+over],[-b,bot??roofY(b)+.5]].map(p=>new T.Vector2(...p))),e=new T.ExtrudeGeometry(sh,{depth:X(c1)-X(c0),bevelEnabled:false});e.rotateY(Math.PI/2);e.translate(X(c0),0,0);add(rg,e,m)};
   side(-.006,.28,4,38.6,FL+WH,.58,wallM);side(-.03,.33,3.97,38.63,null,.62,char);side(11.72,11.98,4.02,35.98,FL+WH,.02,wallM);
   box(rg,.3,4.02,11.7,4.28,FL+WH,roofY(Z(4))+.02,wallM);
   // high front wall with the clerestory windows of the living area
   const cy=[FL+3.42,FL+3.96],cw=[1.2,10.8],ft=roofY(Z(35.8))+.02;box(rg,.3,35.72,11.7,36,FL+WH,cy[0],wallM);box(rg,.3,35.72,11.7,36,cy[1],ft,wallM);box(rg,.3,35.72,cw[0],36,cy[0],cy[1],wallM);box(rg,cw[1],35.72,11.7,36,cy[0],cy[1],wallM);
   {const k=6;for(let i=0;i<=k;i++){const c=cw[0]+(cw[1]-cw[0]-.1)*i/k;box(rg,c,35.76,c+.1,35.94,cy[0],cy[1],xsteel)}for(const y of[cy[0],cy[1]-.045])box(rg,cw[0],35.76,cw[1],35.94,y,y+.045,xsteel);box(rg,cw[0],35.84,cw[1],35.86,cy[0],cy[1],glass)}
   // the drop between the two ceilings
   const y0=FL+WH,y1=FL+LH;box(rg,.3,30.56,11.7,30.6,y0+.0005,y1,inM);
   // entrance canopy: thin white frame that wraps down into a column, wood underneath
   const c0=FL+3,c1=FL+3.34,rf=41.1;box(rg,0,36,12.2,rf,c0,c1,white);box(rg,.5,36,11.6,rf-.3,c0-.025,c0,teak);box(rg,-.02,rf-.02,12.22,rf+.02,c1,c1+.03,char);box(rg,11.7,39.9,12.2,rf,.0,c0,white);
   box(rg,0,36,.5,rf,-.05,c0,xbrick);box(rg,.5,40.62,11.7,40.68,c0-.032,c0-.024,xled);
   for(const[a,b]of[[2.6,37.4],[5.8,37.4],[9.8,37.4],[2.6,39.4],[5.8,39.4],[9.8,39.4]])spot(rg,X(a),Z(b),c0-.025,.058,char);
   // wood wall around the main door, and a screen of fins beside the terrace
   box(rg,7.47,36,8.66,36.06,FL,c0-.025,teak);box(rg,11.04,36,11.7,36.06,FL,c0-.025,teak);box(rg,8.66,36,11.04,36.06,FL+2.5,c0-.025,teak);for(let c=7.61;c<11.7;c+=.28)if(c<8.6||c>11.1)box(rg,c-.012,36.06,c+.012,36.064,FL,c0-.03,char);else box(rg,c-.012,36.06,c+.012,36.064,FL+2.5,c0-.03,char);
   // black trim: closes the sliver of wall beside the cladding, and a stop behind the front door leaf so no light shows round it
   {const st=M('x-stop2',{color:0x121314,roughness:.6});box(rg,7.38,36,7.5,36.075,FL,c0-.025,st);box(rg,8.6,36,8.72,36.075,FL,FL+2.55,st);box(rg,10.93,36,11.1,36.075,FL,FL+2.55,st);box(rg,11.68,36,12,36.075,FL,c0-.025,st);box(rg,.5,36,7.4,36.03,c0-.07,c0-.025,st);box(rg,8.6,36,11.08,36.075,FL+2.49,FL+2.55,st);
    box(rg,8.7,35.66,8.8,35.72,FL,FL+2.49,st);box(rg,10.84,35.66,10.99,35.72,FL,FL+2.49,st);box(rg,8.7,35.66,10.99,35.72,FL+2.43,FL+2.49,st)}
   for(let r=36.3;r<39.8;r+=.3)box(rg,11.78,r,12,r+.09,FL,c0,teak);box(rg,11.74,36,12.04,39.9,FL-.0005,FL+.05,char);box(rg,11.985,36.06,12.004,39.9,FL+.05,c0,M('x-fin-back',{color:0x5a3b2c,roughness:.8}));
   // wood panel by the kitchen
   box(rg,12,30.1,12.05,31.2,FL-.3,roofY(Z(30.6)),teak);for(let c=30.25;c<31.2;c+=.24)box(rg,12.05,c-.01,12.054,c+.01,FL-.3,roofY(Z(30.6)),char);
   // carport canopy hung from the house wall
   {const a=5,b=22.9,o=15.4,y=FL+2.56;box(rg,12,a,o,b,y,y+.12,white);box(rg,12.02,a+.1,o-.1,b-.1,y-.018,y,teak);box(rg,o-.02,a,o+.03,b,y-.03,y+.15,char);for(const[p,q]of[[a-.04,a+.05],[b-.05,b+.04]])box(rg,12.002,p,o+.03,q,y-.03,y+.15,char);
    for(const r of[7.5,12.6,17.4,22.2]){rod(rg,[X(12),Math.min(FL+3.25,roofY(Z(r))-.12),Z(r)],[X(14.9),y+.13,Z(r)],.012,xsteel)}for(const r of[7.2,11.4,15.6,19.8])cyl(rg,X(13.7),Z(r),y-.05,y-.018,.055,char),(()=>{const e=new T.CircleGeometry(.043,32);e.rotateX(Math.PI/2);e.translate(X(13.7),y-.0515,Z(r));add(rg,e,lampM,true)})()}
   // ceiling lights
   for(const[c,r]of[[4.9,28.9],[7.4,27.6],[9.6,28.9],[4.6,10.3],[9.8,8.8],[4.8,15.6],[9.8,16.6],[4.8,20],[9.8,19],[4.4,24],[7.4,24],[10.4,24],[8.3,6],[10.6,6],[2.2,6],[5,6]])recess(rg,X(c),Z(r),y0,.05);
   for(const[c,r]of[[2.2,31.6],[2.2,34.7],[9.8,31.6],[9.8,34.7]])recess(rg,X(c),Z(r),y1,.056);
   ceiling(rg,.3,4.3,11.7,30.56,y0,ceil);ceiling(rg,.3,30.56,11.7,35.7,y1,ceil);
   {const hl=M('led-hall',{color:0xfff6ea,emissive:0xffecd2,emissiveIntensity:.6}),hr=M('x-led-body',{color:0xe9e6e0,roughness:.5});box(rg,1.36,8.6,1.44,24.6,y0-.02,y0+.001,hl);for(const[a,b]of[[1.345,1.36],[1.44,1.455]])box(rg,a,8.585,b,24.615,y0-.022,y0+.001,hr);for(const[a,b]of[[8.585,8.6],[24.6,24.615]])box(rg,1.345,a,1.455,b,y0-.022,y0+.001,hr)}
   flush(rg)}

  // ---------- kitchen: flat fronts with a shadow gap instead of handles
  const kg=grp('kitchen');
  // box behind the fronts: same finish as the doors, with a dark strip that reads as the shadow gap
  const shell=(g,c0,r0,c1,r1,f,y0,y1,m,d=.03)=>{const w=f==='w'?d:0,n=f==='n'?d:0,e=f==='e'?d:0,o=f==='s'?d:0;F(g,c0+w,r0+n,c1-e,r1-o,y0,y1,m);F(g,f==='e'?c1-d:c0,f==='s'?r1-d:r0,f==='w'?c0+d:c1,f==='n'?r0+d:r1,y0+.001,y1-.001,iron)};
  const cab=(g,c0,r0,c1,r1,face,y0=.1,y1=.86,m=matte,wd=.5)=>{const al=face==='s'||face==='n',gap=.04,low=y0<.2;
    shell(g,c0+(face==='w'?gap:0),r0+(face==='n'?gap:0),c1-(face==='e'?gap:0),r1-(face==='s'?gap:0),face,y0,y1,m);if(low)F(g,c0+(face==='w'?.14:0),r0+(face==='n'?.14:0),c1-(face==='e'?.14:0),r1-(face==='s'?.14:0),0,y0,iron);
    const a=al?c0:r0,b=al?c1:r1,n=Math.max(1,Math.round((b-a)*S/wd));for(let i=0;i<n;i++){const u=a+(b-a)*i/n+.005,v=a+(b-a)*(i+1)/n-.005,q=[y0+.003,y1-(low?.028:.003)];
      if(face==='s')F(g,u,r1-gap,v,r1,...q,m);if(face==='n')F(g,u,r0,v,r0+gap,...q,m);if(face==='e')F(g,c1-gap,u,c1,v,...q,m);if(face==='w')F(g,c0,u,c0+gap,v,...q,m)}};
  const sink=(c,r,v)=>{const a=v?.3:.56,b=v?.56:.3,t=.014,q=[c-a,r-b,c+a,r+b];F(kg,...q,.70,.71,steel);F(kg,q[0],q[1],q[0]+t,q[3],.70,.901,steel);F(kg,q[2]-t,q[1],q[2],q[3],.70,.901,steel);F(kg,q[0],q[1],q[2],q[1]+t,.70,.901,steel);F(kg,q[0],q[3]-t,q[2],q[3],.70,.901,steel);cyl(kg,X(c),Z(r),FL+.71,FL+.713,.03,iron);return q};
  // counter slab with a hole for the sink
  const slab=(c0,r0,c1,r1,h,m)=>{const y=[.86,.90];if(!h){F(kg,c0,r0,c1,r1,...y,m);return}F(kg,c0,r0,c1,h[1],...y,m);F(kg,c0,h[3],c1,r1,...y,m);F(kg,c0,h[1],h[0],h[3],...y,m);F(kg,h[2],h[1],c1,h[3],...y,m)};
  const tap=(c,r,dx,dz)=>{const x=X(c),z=Z(r),y=FL+.9;cyl(kg,x,z,y,y+.02,.024,black);rod(kg,[x,y,z],[x,y+.3,z],.012,black,14);const t=new T.TorusGeometry(.075,.011,10,20,Math.PI);t.rotateY(dx?0:-Math.PI/2);t.translate(x+dx*.075,y+.3,z+dz*.075);add(kg,t,black);rod(kg,[x+dx*.15,y+.3,z+dz*.15],[x+dx*.15,y+.22,z+dz*.15],.012,black,14);rod(kg,[x,y+.07,z],[x+dz*.07,y+.09,z+dx*.07],.007,black)};
  const stove=(c,r)=>{F(kg,c-.6,r-.44,c+.6,r+.44,.9,.908,black,.003);for(const s of[-.3,.3]){const x=X(c+s),z=Z(r-.02),y=FL+.908;cyl(kg,x,z,y,y+.014,.045,steel);cyl(kg,x,z,y+.014,y+.022,.03,iron);
     for(let k=0;k<4;k++){const a=k*Math.PI/2+.785;rod(kg,[x+Math.cos(a)*.03,y+.034,z+Math.sin(a)*.03],[x+Math.cos(a)*.1,y+.034,z+Math.sin(a)*.1],.005,iron);rod(kg,[x+Math.cos(a)*.098,y,z+Math.sin(a)*.098],[x+Math.cos(a)*.098,y+.035,z+Math.sin(a)*.098],.005,iron)}cyl(kg,x,Z(r+.36),y,y+.016,.015,steel)}};
  // main kitchen: tall unit with the fridge, counter on the back wall, sink under the window
  tall((g,k)=>{F(g,6.3,25.42,6.36,26.84,0,k(2.68),veneer);F(g,7.86,25.42,7.92,26.84,0,k(2.68),veneer)});cab(hi,6.36,25.42,7.86,26.8,'s',1.92,2.68,veneer,.375);
  cab(kg,7.92,25.42,11.68,26.6,'s');cab(kg,10.5,26.6,11.68,30.1,'w');F(kg,10.5,30.1,11.68,30.147,0,.859,marble);
  {const h=sink(11.1,28.4,1);slab(7.92,25.42,11.69,26.64,null,marble);slab(10.46,26.64,11.69,30.15,h,marble);tap(11.52,28.4,-1,0);stove(9.2,26.02);
   F(kg,7.92,25.4,8.55,25.43,.9,1.5,marble);F(kg,8.55,25.4,9.85,25.43,.9,1.72,marble);F(kg,9.85,25.4,11.69,25.43,.9,1.5,marble);F(kg,11.67,25.43,11.7,26.78,.9,1.5,marble);F(kg,11.67,26.78,11.7,30.15,.9,1.022,marble)}
  cab(hi,7.92,25.42,8.55,26.16,'s',1.5,2.68,veneer,.4);cab(hi,9.85,25.42,11.68,26.16,'s',1.5,2.68,veneer,.45);cab(hi,8.55,25.42,9.85,26.16,'s',1.72,2.68,veneer,.4);F(hi,8.57,25.44,9.83,26.3,1.66,1.72,steel,.004);F(hi,8.53,26.08,8.5505,26.155,1.501,1.72,veneer);F(hi,9.8495,26.08,9.87,26.155,1.501,1.72,veneer);
  F(hi,7.95,26.02,8.52,26.06,1.4905,1.499,M('led-under',{color:0xfff3dc,emissive:0xffe4c4,emissiveIntensity:.22}));F(hi,9.88,26.02,11.6,26.06,1.4905,1.499,all[all.length-1]);
  {const x0=X(6.4),x1=X(7.82),z0=Z(25.5),z1=Z(26.78);const fr=M('fridge',{color:0x3a3d40,roughness:.35,metalness:.8});mbox(kg,x0,x1,FL+.02,FL+1.88,z0,z1,M('fridge-side',{color:0x2e3133,roughness:.5}),.01);const m=(x0+x1)/2;for(const[a,b]of[[x0,m-.002],[m+.002,x1]]){mbox(kg,a,b,FL+.05,FL+.74,z1,z1+.05,fr,.008);mbox(kg,a,b,FL+.75,FL+1.87,z1,z1+.05,fr,.008)}mbox(kg,m-.012,m+.012,FL+.05,FL+1.87,z1+.045,z1+.052,black);box(kg,(m-.015)/S+9,(z1+.045)/S+23,(m+.015)/S+9,(z1+.0535)/S+23,FL+.05,FL+1.87,Object.assign(M('seam',{color:0x0b0c0d,roughness:1}),{envMapIntensity:0}))}
  // dirty kitchen at the back: counter under the window, washer
  cab(kg,3,4.32,6.88,5.5,'s',.1,.86,matte);{const h=sink(5.9,4.92,0);slab(2.96,4.32,6.89,5.54,h,granite);tap(5.9,4.45,0,1);stove(4,4.92)}
  cab(hi,2.9,6.76,5.3,7.48,'n',1.5,2.3,veneer);
  flush(kg);

  // ---------- furniture and fittings
  const fg=grp('furniture');
  // make a cloth sheet face a given direction
  const face=(e,x,y,z)=>{e.computeVertexNormals();const n=e.attributes.normal;let d=0;for(let i=0;i<n.count;i++)d+=n.getX(i)*x+n.getY(i)*y+n.getZ(i)*z;if(d<0){e.index.array.reverse();e.computeVertexNormals()}return e};
  const noise=(x,y)=>Math.sin(x*3.1+y*1.7)*.5+Math.sin(x*7.3-y*5.1+1)*.25+Math.sin(x*13.7+y*11.9+2)*.12;
  const pillow=(g,x,y,z,w,d,h,m,ry=0,tilt=0)=>{const e=new T.SphereGeometry(1,40,24),p=e.attributes.position,q=(v,k)=>Math.sign(v)*Math.abs(v)**k;for(let i=0;i<p.count;i++){let a=p.getX(i),b=p.getY(i),c=p.getZ(i);const X1=q(a,.45),Z1=q(c,.45);p.setXYZ(i,X1*w/2*(1-.05*Z1*Z1),b*h/2*(1-.55*X1**4)*(1-.55*Z1**4)+noise(X1*2,Z1*2)*.008,Z1*d/2*(1-.05*X1*X1))}e.rotateZ(tilt);e.rotateY(ry);e.translate(x,y,z);e.computeVertexNormals();add(g,e,m)};
  const rbox=(x0,x1,y0,y1,z0,z1,m,r=.04)=>mbox(fg,x0,x1,y0,y1,z0,z1,m,r);
  // cloth laid over a flat top between x0 and x1, falling over both long sides and, if foot, over the x0 end
  const cloth=(x0,x1,zc,W,top,drop,foot,m,k=1)=>{const nx=64,nz=72,e=new T.PlaneGeometry(1,1,nx,nz),p=e.attributes.position,R=.055,Lx=x1-x0+(foot?drop:0),Lz=W+2*drop;
    // distance along the cloth -> position over a rounded edge
    const roll=(d,half)=>{const a=Math.abs(d),s=Math.sign(d),f=half-R,q=Math.PI*R/2;if(a<=f)return[d,0];if(a<=f+q){const t=(a-f)/R;return[s*(f+R*Math.sin(t)),R*(1-Math.cos(t))]}return[s*half,R+a-f-q]};
    for(let i=0;i<p.count;i++){const u=p.getX(i)+.5,v=p.getY(i)+.5,[z,dz]=roll((v-.5)*Lz,W/2);let x=x1-(1-u)*Lx,dx=0;if(foot){const h=(x1-x0);const[q,d]=roll(-((1-u)*Lx),h);x=x1+q;dx=d}
      const puff=.009*Math.sin(x*3.9+1)*Math.sin(z*5.1+x*1.6)+.004*noise(x*1.6,z*2.1),low=Math.max(dz,dx),fold=low>R?(low-R)*.10*Math.sin((dz>dx?x:z)*17+1):0; // same waves for every layer, so they never cross
      p.setXYZ(i,x-(dx>dz?Math.abs(fold):0),top+puff*(low>R?0:1)-low-.3*Math.min(dz,dx),zc+z+(dz>=dx?Math.sign(z)*Math.abs(fold):0))}
    add(fg,face(e,0,1,0),m)};
  const bed=(c0,r0,c1,r1,m,two)=>{const x0=X(c0),x1=X(c1),z0=Z(r0),z1=Z(r1),W=z1-z0,zc=(z0+z1)/2,hb=x1-.09;
    rbox(x0+.03,hb,FL+.07,FL+.3,z0,z1,uph,.03);for(const x of[x0+.18,hb-.15])for(const z of[z0+.15,z1-.15])mbox(fg,x-.03,x+.03,FL,FL+.08,z-.03,z+.03,iron);
    const n=Math.round((W+.06)/.17);for(let i=0;i<n;i++){const a=z0-.03+(W+.06)*i/n,b=z0-.03+(W+.06)*(i+1)/n;rbox(hb,x1,FL+.07,FL+1.12,a+.001,b-.001,uph,.035)}
    const gap=Object.assign(M('seam',{color:0x000000,emissive:0xffcfa0,emissiveIntensity:.005,roughness:1}),{envMapIntensity:0});for(let i=1;i<n;i++){const z=z0-.03+(W+.06)*i/n;mbox(hi,hb+.014,x1-.014,FL+.1,FL+1.104,z-.0075,z+.0075,gap)}
    rbox(x0+.06,hb-.005,FL+.3,FL+.52,z0+.02,z1-.02,linen,.055);
    const L=hb-x0,top=FL+.56;cloth(x0+.035,x0+L*.70,zc,W+.03,top,.24,true,greige);cloth(x0+L*.56,x0+L*.715,zc,W+.056,top+.02,.235,false,linen,.5);cloth(x0+.28,x0+.78,zc,W+.06,top+.016,.27,false,m,1);
    const k=two?2:1,pw=two?W/2-.06:W-.3;for(let i=0;i<k;i++){const z=zc+(two?(i?1:-1)*W/4:0);pillow(fg,hb-.14,FL+.74,z,.46,pw,.17,linen,0,1.12);pillow(fg,hb-.33,FL+.66,z,.42,pw-.06,.16,linen,.03*(i?1:-1),.72)}
    pillow(fg,hb-.5,FL+.645,zc,.30,two?.55:.42,.13,m,0,.75)};
  const robe=(c0,r0,c1,r1,face)=>tall((fg,k)=>{const g=.04;shell(fg,c0,r0+(face==='n'?g:0),c1,r1-(face==='s'?g:0),face,.07,k(2.66),veneer);F(fg,c0+.03,r0+.1,c1-.03,r1-.1,0,.07,iron);const n=Math.round((c1-c0)*S/.5);for(let i=0;i<n;i++){const u=c0+(c1-c0)*i/n+.006,v=c0+(c1-c0)*(i+1)/n-.006,z=face==='s'?[r1-g,r1]:[r0,r0+g];F(fg,u,z[0],v,z[1],.075,k(2.655),veneer);const x=i%2?u+.1:v-.1,o=face==='s'?r1:r0-.03;F(fg,x-.016,o,x+.016,o+.03,.9,1.5,bronze)}});
  const P=(n,c,r,ry,y=0,s=1,g=fg)=>put(g,n,X(c),FL+y,Z(r),ry*DG,s);
  // cut along its height so the baked light has points to follow
  const strip=(g,c0,r0,c1,r1,y0,y1,m)=>{const e=new T.BoxGeometry((c1-c0)*S,y1-y0-.03,(r1-r0)*S,1,Math.max(2,Math.round((y1-y0)/.3)),1);e.translate((X(c0)+X(c1))/2,FL+(y0+y1)/2,(Z(r0)+Z(r1))/2);add(g,e,m)};
  const slats=(c0,r0,c1,r1,y0,yt,m,n)=>tall((fg,k)=>{const y1=k(yt),v=r1-r0>c1-c0;v?F(fg,c0,r0,c0+.02,r1,y0,y1,iron):F(fg,c0,r0,c1,r0+.02,y0,y1,iron);for(let i=0;i<n;i++){const w=.62;if(v){const a=r0+(r1-r0)*i/n;strip(fg,c0+.02,a,c1,a+(r1-r0)/n*w,y0,y1,m)}else{const a=c0+(c1-c0)*i/n;strip(fg,a,r0+.02,a+(c1-c0)/n*w,r1,y0,y1,m)}}});
  const lampT=(c,r,y)=>{const x=X(c),z=Z(r),b=FL+y;cyl(fg,x,z,b,b+.012,.06,bronze);cyl(fg,x,z,b,b+.2,.008,bronze);const e=new T.CylinderGeometry(.075,.1,.15,28,1,true);e.translate(x,b+.25,z);e.index&&0;const sh=M('led-shade',{color:0x0d0a07,emissive:0xffc98a,emissiveIntensity:.27,roughness:1,side:T.DoubleSide});
    // a bulb behind linen: brightest at its height, fading to the rims, with a fine weave
    sh.emissiveMap??=canvasTex(256,256,(g,w)=>{const d=g.createLinearGradient(0,0,0,w);for(const[a,c]of[[0,'#6b5a42'],[.03,'#a8977c'],[.3,'#dccdb2'],[.62,'#fff'],[.85,'#eadcc2'],[.97,'#b7a68a'],[1,'#6b5a42']])d.addColorStop(a,c);g.fillStyle=d;g.fillRect(0,0,w,w);for(let i=0;i<w;i+=2){g.fillStyle=`rgba(70,50,25,${.02+.07*((i*7919)%13)/13})`;g.fillRect(i,0,1,w);g.fillRect(0,i,w,1)}},true);add(hi,e,sh)};
  const night=(c,r)=>{F(fg,c-.42,r-.4,c+.42,r+.4,.16,.5,veneer,.01);F(fg,c-.43,r-.38,c-.42,r+.38,.325,.335,iron);F(fg,c-.34,r-.3,c+.34,r+.3,0,.16,iron)};
  const desk=(c0,r0,c1,r1)=>{F(fg,c0,r0,c1,r1,.71,.745,veneer,.005);F(fg,c0,r0,c0+.07,r1,0,.71,veneer);F(fg,c1-.9,r0+.04,c1,r1-.04,.32,.71,veneer);F(fg,c1-.07,r0,c1,r1,0,.32,veneer)};
  // bedrooms: headboard to the right wall, clear floor beside the bed
  bed(7.45,9.7,11.37,12.7,sheet,true);night(10.93,9.1);lampT(10.93,9.1,.5);robe(2.8,11.7,7,12.88,'n');P('plant-floor-02',7.2,8.1,0,0,.62);F(fg,6.4,8.95,10.6,12.4,.002,.016,carpet);
  bed(7.55,13.3,11.37,15.72,sheetB);robe(2.8,13.12,6,14.3,'s');desk(7,16.62,9.9,17.68);P('chair-shell-stacking',8.1,16.35,180,0,.88);night(10.93,16.25);lampT(10.93,16.25,.5);
  bed(7.55,19.88,11.37,22.3,sheetC);robe(2.8,21.3,6,22.48,'n');desk(7,17.92,9.9,18.98);P('chair-shell-stacking',8.1,19.25,0,0,.88);night(10.93,19.35);lampT(10.93,19.35,.5);
  const ring=(x,y,z,r,g=hi)=>{const lat=(p,m)=>{const e=new T.LatheGeometry(p.map(q=>new T.Vector2(...q)),96);e.translate(x,y,z);add(g,e,m)};lat([[r-.004,-.018],[r+.01,-.018],[r+.01,.022],[r-.012,.022]],bronze);lat([[r-.012,.02],[r-.012,-.012],[r-.004,-.016]],xled)};
  // toilets: floating vanity with a vessel basin and a round mirror, toilet, glass shower
  for(const[r,a,v,t,gl]of[[22.7,3.9,1.15,7.1,8.3],[4.3,7.35,.62,9.15,10.25]]){const z=Z(r)+.014,x=X(t); // a = vanity start, v = its length in metres
    mbox(fg,x-.18,x+.18,FL+.34,FL+.78,z,z+.17,ceramic,.03);mbox(fg,x-.19,x+.19,FL+.78,FL+.8,z,z+.18,ceramic,.008);cyl(fg,x,z+.09,FL+.8,FL+.806,.022,steel);
    lathe(fg,x,FL,z+.4,[[.0,0],[.15,0],[.155,.05],[.15,.16],[.16,.28],[.188,.37],[.19,.4],[.0,.4]],ceramic,1,1.28);lathe(fg,x,FL+.4,z+.4,[[0,0],[.195,0],[.2,.01],[.198,.025],[.17,.034],[0,.036]],ceramic,1,1.28);
    const x0=X(a),xm=x0+v/2;mbox(fg,x0,x0+v,FL+.5,FL+.8,z,z+.44,veneer);mbox(fg,x0,x0+v,FL+.645,FL+.652,z+.43,z+.442,iron);mbox(fg,x0-.01,x0+v+.01,FL+.8,FL+.83,z,z+.455,marble);
    lathe(fg,xm,FL+.83,z+.24,[[0,.0],[.12,.0],[.17,.03],[.19,.12],[.18,.125],[.155,.045],[.1,.02],[0,.018]],ceramic);rod(fg,[xm,FL+.83,z+.045],[xm,FL+1.06,z+.045],.012,black,14);rod(fg,[xm,FL+1.055,z+.045],[xm,FL+1.05,z+.17],.011,black,14);
    const e=new T.CylinderGeometry(.3,.3,.012,56);e.rotateX(Math.PI/2);e.translate(xm,FL+1.55,z+.03);add(hi,e,mirror);const h=new T.TorusGeometry(.3,.006,10,64);h.translate(xm,FL+1.55,z+.022);add(hi,h,xledM);
    const zz=Z(r)+(r>9?1.24:1.58);{const gx=X(gl),ze=z+(zz-z)*.62,yt=FL+2.02;mbox(fg,gx-.005,gx+.005,FL+.012,yt-.006,z+.012,ze-.006,shower);mbox(fg,gx-.0049,gx+.0049,FL+.012,yt,ze-.006,ze,glassEdge);mbox(fg,gx-.0049,gx+.0049,yt-.006,yt,z+.012,ze-.006,glassEdge);
     mbox(fg,gx-.011,gx+.011,FL+.004,yt+.004,z-.001,z+.014,black);mbox(fg,gx-.009,gx+.009,FL+.004,FL+.014,z+.014,ze,black);for(const s of[-1,1])mbox(fg,gx+(s<0?-.024:.0052),gx+(s<0?-.0052:.024),yt-.06,yt-.012,ze-.075,ze-.03,black,.003);rod(fg,[gx,yt-.036,ze-.052],[gx,yt-.036,Z(r>9?25.17:7.47)],.009,black,14)}
    const sx=X(r>9?9.9:10.8);rod(fg,[sx,FL+1,z+.03],[sx,FL+2.1,z+.03],.01,black);rod(fg,[sx,FL+2.1,z+.03],[sx,FL+2.1,z+.34],.01,black);cyl(fg,sx,z+.34,FL+2.07,FL+2.085,.12,black);mbox(fg,sx-.11,sx+.11,FL+1,FL+1.05,z+.005,z+.06,black,.01)}
  // dining by the wood wall, away from the walk to the hallway
  {const gap=M('x-gap',{color:0x050505,roughness:1});gap.envMapIntensity=0;box(hi,2.75,25.4,6.25,25.432,FL,FL+.085,gap);box(hi,.3,31.1,.332,35.3,FL,FL+.085,gap)}
  slats(2.75,25.4,6.25,25.47,0,2.68,slatM,38);
  {const c0=3,r0=26.7,c1=5.9,r1=28.4;F(fg,c0,r0,c1,r1,.715,.75,veneer,.01);for(const a of[c0+.5,c1-.5]){F(fg,a-.06,r0+.25,a+.06,r1-.25,0,.715,iron)}F(fg,c0+.5,27.49,c1-.5,27.61,.1,.16,iron)}
  for(const c of[3.75,5.15]){P('chair-dining',c,26.3,180,0,.86);P('chair-dining',c,28.8,0,0,.86)}P('decor-vase-ceramic',4.45,27.55,0,.75,.62);
  P('light-pendant-modern',3.8,27.55,0,WH-.952*.62,.62,hi);P('light-pendant-modern',5.1,27.55,0,WH-.952*.62,.62,hi);
  // living: tv on the firewall, sofa facing it, clear path from the door behind the sofa
  slats(.3,31.1,.37,35.3,0,LH-.02,slatM,42);P('cabinet-wood-modern',.88,33.2,90,.02,.8);F(fg,.38,31.75,.47,34.65,1.0,1.84,black,.008);F(fg,.47,31.78,.475,34.62,1.02,1.82,M('screen',{color:0x050607,roughness:.06}));P('decor-vase-tall',.85,31.95,0,.565,1);P('plant-table',.85,34.5,20,.565,.85);
  F(fg,2.1,31.3,7.3,35.3,.002,.016,carpet);
  {const x0=X(6.5),x1=X(8.45),z0=Z(31.25),z1=Z(35.3),y=FL;rbox(x0+.02,x1,y+.1,y+.3,z0,z1,uph,.04);for(const x of[x0+.12,x1-.1])for(const z of[z0+.12,z1-.12])mbox(fg,x-.02,x+.02,y,y+.1,z-.02,z+.02,iron);rbox(x1-.2,x1,y+.28,y+.74,z0,z1,uph,.06);for(const[a,b]of[[z0,z0+.17],[z1-.17,z1]])rbox(x0+.02,x1,y+.28,y+.58,a,b,uph,.06);
   const n=3,w=(z1-z0-.34)/n;for(let i=0;i<n;i++){const a=z0+.17+w*i;rbox(x0,x1-.19,y+.29,y+.46,a+.004,a+w-.004,uph,.05);const e=new RoundedBoxGeometry(.17,.4,w-.012,5,.07);e.rotateZ(-.2);e.translate(x1-.29,y+.64,a+w/2);add(fg,e,uph)}
   pillow(fg,x1-.42,y+.62,z0+.42,.42,.44,.15,dark,.25,1.15);pillow(fg,x1-.42,y+.62,z1-.42,.42,.44,.15,sheet,-.25,1.15);pillow(fg,x1-.45,y+.6,z1-.75,.36,.38,.13,greige,-.1,1.1)}
  P('table-coffee-round',4.4,32.95,0,0,.72);P('plant-table',4.5,32.85,40,.353,.7);P('chair-arm-modern',4.5,34.9,0,0,.86);P('plant-floor-tall',1.05,35.0,30,0,.8);
  {const x=X(5),z=Z(33.2),y=FL+2.75;ring(x,y,z,.42);ring(x+.1,y+.28,z+.05,.26);for(const[a,b,r,h]of[[0,0,.42,0],[.1,.05,.26,.28]])for(let k=0;k<3;k++){const t=k*2.094+.4;rod(hi,[x+a+Math.cos(t)*r,y+h,z+b+Math.sin(t)*r],[x+a*.5,FL+LH-.02,z+b*.5],.0025,iron,5)}cyl(hi,x+.03,z+.01,FL+LH-.03,FL+LH,.09,bronze)}
  // hallway: art on the firewall
  {let q7=5;const rn=()=>(q7=q7*16807%2147483647)/2147483647,art=k=>canvasTex(k>2?744:512,k>2?512:744,(g,w,h)=>{const C=['#b5603c','#6d7355','#33465a','#d9b98c','#2c2a28'],cx=w/2,disc=(x,y,r,c,a=0,b=6.2832)=>{g.fillStyle=c;g.beginPath();g.arc(x,y,r,a,b);g.fill()},hillY=(y,a,c,p)=>{g.fillStyle=c;g.beginPath();g.moveTo(0,h);for(let x=0;x<=w;x+=8)g.lineTo(x,y+Math.sin(x/w*3.4+p)*a+Math.sin(x/w*7+p*2)*a*.3);g.lineTo(w,h);g.fill()};
    g.fillStyle='#f3ede2';g.fillRect(0,0,w,h);g.save();g.beginPath();const b=58;g.rect(b,b,w-2*b,h-2*b);g.clip();g.fillStyle=['#ead9bf','#e9e2d2','#e7d3bd','#ead9bf','#ece4d6'][k];g.fillRect(0,0,w,h);
    if(k===0){disc(cx+30,h*.36,92,C[0]);hillY(h*.56,40,C[3],.4);hillY(h*.68,34,C[1],2);hillY(h*.8,26,C[2],3.6)}
    if(k===1){for(const[r,c]of[[170,C[2]],[128,'#e9e2d2'],[112,C[3]],[72,'#e9e2d2'],[56,C[0]]])disc(cx,h*.62,r,c,Math.PI,0);g.fillStyle=C[2];g.fillRect(b,h*.62,w,10);disc(cx-70,h*.24,34,C[4])}
    if(k===2){g.strokeStyle=C[1];g.lineWidth=7;g.beginPath();g.moveTo(cx,h-b);g.quadraticCurveTo(cx-26,h*.5,cx+24,h*.17);g.stroke();for(let i=0;i<7;i++){const t=i/7,x=cx-4+t*26*(t>.4?1:-.4),y=h*.8-t*h*.58;for(const d of[-1,1]){g.fillStyle=i%2?C[1]:'#8a8f6c';g.beginPath();g.ellipse(x+d*56*(1-t*.45),y-26,64*(1-t*.45),21,-d*.62,0,6.2832);g.fill()}}}
    if(k===3){disc(w*.68,h*.38,64,C[0]);hillY(h*.52,38,C[3],1.2);hillY(h*.64,30,C[1],2.8);hillY(h*.78,22,C[2],.2)}
    if(k===4){disc(w*.34,h*.5,150,'#c98f5f');disc(w*.34,h*.5,150,C[0],1.57,4.712);g.fillStyle=C[2];g.fillRect(w*.56,h*.2,84,h*.6);g.fillStyle=C[1];g.fillRect(w*.56+96,h*.36,64,h*.44);disc(w*.8,h*.3,40,C[3]);g.strokeStyle=C[4];g.lineWidth=3;g.beginPath();g.moveTo(b,h*.8);g.lineTo(w-b,h*.8);g.stroke()}
    g.restore();for(let i=0;i<5200;i++){g.fillStyle=i%2?'rgba(255,255,255,.05)':'rgba(40,30,20,.05)';g.fillRect(rn()*w,rn()*h,2,2)}},true);
   const hang=(x,z,w,h,side,k)=>{const m=M('art-'+k,{roughness:.75});m.map=art(k);const e=new T.PlaneGeometry(w,h,6,8),y=FL+1.48,f=.018,q=(a0,a1,y0,y1)=>side?mbox(hi,x,x+.026,y0,y1,z+a0,z+a1,iron):mbox(hi,x+a0,x+a1,y0,y1,z,z+.026,iron);if(side)e.rotateY(Math.PI/2);e.translate(x+(side?.0235:0),y,z+(side?0:.0235));add(hi,e,m,true);
    q(-w/2-f,-w/2,y-h/2-f,y+h/2+f);q(w/2,w/2+f,y-h/2-f,y+h/2+f);q(-w/2,w/2,y+h/2,y+h/2+f);q(-w/2,w/2,y-h/2-f,y-h/2)};
   [10.8,14.6,20.8].forEach((r,k)=>hang(X(.305),Z(r),.55,.8,true,k));hang(X(6),Z(7.7),.8,.55,false,3);hang(X(.305),Z(27.7),1.3,.895,true,4)}
  // terrace: two chairs with a table, plants, glass railing
  P('outdoor-table-set',4.2,38,90,0,1);P('plant-floor-tall',1.1,39.2,10,0,.9);P('plant-floor-02',7.9,36.6,0,0,.7);P('plant-floor-02',1.1,36.7,0,0,.62);
  {const r=39.86;for(let i=0;i<4;i++)F(fg,.56+i*2,r-.012,.56+i*2+1.96,r+.012,.06,1,glass);F(fg,.5,r-.05,8.62,r+.05,0,.07,xsteel);F(fg,.5,r-.045,8.62,r+.045,1,1.035,xsteel)}
  // switches and outlets. c,r: a point on the wall; f: the way the plate faces; k: number of switches, or 0 for a twin outlet
  {const fix=(c,r,f,y,k)=>{const along=f[1]==='z',o=f[0]==='+'?1:-1,cx=X(c),cz=Z(r),B=(u0,u1,y0,y1,d0,d1,m,rad=0)=>{const a=Math.min(o*d0,o*d1),b=Math.max(o*d0,o*d1);along?mbox(hi,cx+u0,cx+u1,FL+y+y0,FL+y+y1,cz+a,cz+b,m,rad):mbox(hi,cx+a,cx+b,FL+y+y0,FL+y+y1,cz+u0,cz+u1,m,rad)};
    const w=k?.037+.0005:.06,h=.06;B(-w,w,-h,h,0,.008,plate,.0028);
    if(k){const n=k,H=.094,g=.0022,e=(H-g*(n-1))/n;B(-.0185,.0185,-H/2-.0022,H/2+.0022,.008,.0086,slot);for(let i=0;i<n;i++){const a=-H/2+i*(e+g);B(-.0165,.0165,a,a+e,.0086,.0118,rocker,.0014);B(-.0035,.0035,a+e-.0062,a+e-.0048,.0118,.0122,pilot)}}
    else for(const s of[-1,1]){const u=s*.0275;B(u-.0225,u+.0225,-.034,.034,.008,.0096,rocker,.0007);for(const q of[-.0064,.0064])B(u+q-.0011,u+q+.0011,.001,.0105,.0096,.0099,slot);B(u-.0024,u+.0024,-.0125,-.0078,.0096,.0099,slot)}};
   fix(8.3,35.7,'-z',1.2,3);fix(2.7,10,'+x',1.2,2);fix(2.7,15.5,'+x',1.2,2);fix(2.7,20.1,'+x',1.2,2);fix(2.5,23.1,'-x',1.2,2);fix(2.5,10,'-x',1.2,1);fix(9.4,7.7,'+z',1.2,2);fix(2.6,7.474,'-z',1.2,2);fix(.3,26,'+x',1.2,3);
   for(const r of[9.1,16.25,19.35])fix(11.7,r,'-x',.66,0);for(const[c,r,f]of[[9.5,17.7,'-z'],[9.5,17.9,'+z']])fix(c,r,f,.95,0);fix(8.22,25.43,'+z',1.14,0);fix(10.45,25.43,'+z',1.14,0);fix(11.7,31.1,'-x',.3,0);fix(.3,30.2,'+x',.3,0);fix(2.7,11.2,'+x',.3,0);fix(2.7,14.9,'+x',.3,0);fix(2.7,20.9,'+x',.3,0);fix(3.1,4.326,'+z',1.2,0)}
  // ---- lived-in details
  {const col=(n,c,o={})=>M(n,{color:c,roughness:.75,...o}),bk=['#8c3b2a','#26404f','#c9b48a','#4d5b46','#e6e0d4','#6b5a4b'].map((c,i)=>col('book-'+i,c)),page=col('paper',0xe9e3d6),towel=M('towel',{t:'cloth',tile:.5,n:1,color:0xe4ddd0,roughness:1}),towel2=M('towel-b',{t:'cloth',tile:.5,n:1,color:0x5d7074,roughness:1}),plastic=col('abs',0xeff0ee,{roughness:.38}),amber=col('amber',0x4a2410,{roughness:.12}),green=col('apple',0x7d9a35,{roughness:.35}),orange=col('orange',0xd9772a,{roughness:.55}),alu=col('alu',0x9a9da1,{roughness:.35,metalness:.9});
   const lay=(g,x,y,z,list)=>{let h=y;for(const[w,t,d,i,a]of list){const m=(e,mm)=>{e.rotateY(a);e.translate(x,h+t/2,z);add(g,e,mm)};for(const q of[-1,1]){const e=new T.BoxGeometry(w,.0025,d);e.translate(0,q*(t/2-.00125),0);m(e,bk[i])}const sp=new T.BoxGeometry(.003,t,d);sp.translate(-w/2,0,0);m(sp,bk[i]);const pg=new T.BoxGeometry(w-.008,t-.0052,d-.008);m(pg,page);h+=t+.0006}return h};
   const stand=(g,x,y,z,n,k)=>{let u=z;for(let i=0;i<n;i++){const t=.016+((i*7+k)%5)*.005,h=.19+((i*5+k)%4)*.017,d=.13+((i*3+k)%3)*.012;mbox(g,x-d/2,x+d/2,y,y+h,u,u+t,bk[(i*2+k)%6],.002);u+=t+.0008}};
   const laptop=(x,y,z,ry)=>{const A=(e,m)=>{e.rotateY(ry);e.translate(x,y,z);add(fg,e,m)};let e=new RoundedBoxGeometry(.31,.012,.215,3,.005);e.translate(0,.007,0);A(e,alu);e=new T.BoxGeometry(.27,.0012,.1);e.translate(0,.0137,-.03);A(e,iron);e=new T.BoxGeometry(.1,.0008,.06);e.translate(0,.0135,.06);A(e,rocker);
     e=new RoundedBoxGeometry(.31,.205,.007,3,.003);e.translate(0,.1025,0);e.rotateX(-.3);e.translate(0,.012,-.108);A(e,alu);e=new T.BoxGeometry(.296,.185,.001);e.translate(0,.105,.0042);e.rotateX(-.3);e.translate(0,.012,-.108);A(e,black)};
   const lampD=(x,y,z,sx)=>{cyl(fg,x,z,y,y+.014,.075,iron);rod(fg,[x,y+.01,z],[x,y+.36,z],.006,iron);rod(fg,[x,y+.36,z],[x+sx*.2,y+.43,z],.006,iron);const e=new T.CylinderGeometry(.03,.07,.08,32,1,true);e.translate(x+sx*.2,y+.395,z);add(fg,e,Object.assign(iron,{side:T.DoubleSide}))};
   // desks: laptop, books, lamp
   laptop(X(8.15),FL+.745,Z(17.12),Math.PI);lay(fg,X(9.35),FL+.745,Z(17.25),[[.17,.03,.24,1,.1],[.16,.022,.23,2,-.12],[.14,.018,.2,0,.25]]);lampD(X(7.3),FL+.745,Z(17.4),1);
   laptop(X(8.15),FL+.745,Z(18.5),0);stand(fg,X(7.3),FL+.745,Z(18.05),8,3);lampD(X(9.55),FL+.745,Z(18.2),-1);
   // night tables and the coffee table
   lay(fg,X(10.75),FL+.5,Z(9.32),[[.13,.02,.19,2,.3]]);lay(fg,X(10.72),FL+.5,Z(16.48),[[.13,.024,.2,1,-.2],[.12,.016,.18,4,.15]]);lay(fg,X(10.72),FL+.5,Z(19.58),[[.13,.02,.19,0,.2]]);
   lay(fg,X(4.15),FL+.3535,Z(33.25),[[.21,.02,.28,4,.5],[.19,.016,.25,1,.3]]);
   // kitchen: board, kettle, fruit, soap
   {const y=FL+.9;const e=new RoundedBoxGeometry(.3,.44,.022,3,.008);e.rotateX(-.16);e.translate(X(10.35),y+.215,Z(25.43)+.05);add(fg,e,walnut);
    const kx=X(10.95),kz=Z(25.95);lathe(fg,kx,y,kz,[[0,0],[.085,0],[.088,.012],[.082,.1],[.066,.165],[.05,.19],[.0,.196]],steel);cyl(fg,kx,kz,y+.196,y+.212,.011,iron);rod(fg,[kx-.075,y+.05,kz+.03],[kx-.125,y+.075,kz+.05],.009,iron);rod(fg,[kx-.125,y+.075,kz+.05],[kx-.118,y+.17,kz+.045],.009,iron);rod(fg,[kx-.118,y+.17,kz+.045],[kx-.06,y+.175,kz+.02],.009,iron);rod(fg,[kx+.06,y+.1,kz-.02],[kx+.135,y+.165,kz-.05],.011,steel);
    const bx_=X(11.1),bz=Z(29.45);lathe(fg,bx_,y,bz,[[0,.004],[.05,.002],[.055,.012],[.11,.05],[.14,.085],[.135,.086],[.1,.052],[.05,.018],[0,.016]],ceramic);for(const[a,b,c,m]of[[-.045,.055,.02,orange],[.04,.055,.035,green],[0,.055,-.05,orange],[.055,.06,-.03,green],[-.01,.105,.0,orange]]){const q=new T.SphereGeometry(.038,24,16);q.scale(1,.94,1);q.translate(bx_+a,y+b,bz+c);add(fg,q,m)}
    const sx_=X(11.52),sz=Z(27.75);cyl(fg,sx_,sz,y,y+.13,.03,amber,.03);cyl(fg,sx_,sz,y+.13,y+.15,.012,iron);rod(fg,[sx_,y+.15,sz],[sx_,y+.172,sz],.004,iron);rod(fg,[sx_,y+.172,sz],[sx_-.04,y+.168,sz],.0045,iron)}
   // dirty kitchen: dish rack and soap
   {const y=FL+.9,x0=X(4.75),z0=Z(4.55);for(let i=0;i<9;i++)rod(fg,[x0+i*.022,y+.012,z0],[x0+i*.022,y+.012,z0+.3],.0022,steel);for(const[a,b]of[[0,0],[.176,0],[0,.3],[.176,.3]])rod(fg,[x0+a,y,z0+b],[x0+a,y+.11,z0+b],.0028,steel);for(const h of[.05,.11]){for(const b of[0,.3])rod(fg,[x0,y+h,z0+b],[x0+.176,y+h,z0+b],.0026,steel);for(const a of[0,.176])rod(fg,[x0+a,y+h,z0],[x0+a,y+h,z0+.3],.0026,steel)}
    for(let i=0;i<4;i++){const e=new T.LatheGeometry([[0,0],[.06,.002],[.1,.014],[.101,.018],[.06,.006],[0,.004]].map(p=>new T.Vector2(...p)),40);e.rotateX(Math.PI/2-.12);e.translate(x0+.088,y+.115,z0+.05+i*.055);add(fg,e,ceramic)}}
   // bathrooms: towel on a rail, paper, soap, bin
   for(const[r,a,v,t,tx,w]of[[22.7,3.9,1.15,7.1,4.6,0],[4.3,7.35,.62,9.15,0,1]]){const z=Z(r)+.014,x0=X(a),y=FL+.83;const sx2=x0+v-.08,sz=z+.1;cyl(fg,sx2,sz,y,y+.12,.028,amber);cyl(fg,sx2,sz,y+.12,y+.137,.011,iron);rod(fg,[sx2,y+.137,sz],[sx2,y+.158,sz],.004,iron);rod(fg,[sx2,y+.158,sz],[sx2,y+.154,sz+.036],.0045,iron);
    const px=X(t)+(w?-.33:.34),py=FL+.72;rod(fg,[px-.06,py,z+.06],[px+.06,py,z+.06],.006,black);rod(fg,[px+.06,py,z],[px+.06,py,z+.06],.006,black);const e=new T.CylinderGeometry(.052,.052,.1,36);e.rotateZ(Math.PI/2);e.translate(px-.003,py-.0,z+.06);add(fg,e,page);
    // towel: folded over a bar on the opposite wall
    const wz=Z(w?7.474:25.174),tc=X(w?10.2:5.4),W2=.24,by=FL+1.25;rod(fg,[tc-.3,by,wz-.07],[tc+.3,by,wz-.07],.008,black,14);for(const q of[-.29,.29])rod(fg,[tc+q,by,wz],[tc+q,by,wz-.07],.008,black);
    for(const[o,L,m]of[[0,.56,w?towel2:towel],[.0,.56,w?towel2:towel]].slice(0,1)){const nx=26,ny=44,g2=new T.PlaneGeometry(1,1,nx,ny),p=g2.attributes.position;for(let i=0;i<p.count;i++){const u=p.getX(i)+.5,q=(p.getY(i)+.5)*(2*L+.05),s_=q-L;let yy,zz;if(s_<0){yy=by+s_;zz=-.07-.014}else if(s_>.05){yy=by-(s_-.05)*.82;zz=-.07+.014}else{const k=s_/.05*Math.PI;yy=by+Math.sin(k)*.014;zz=-.07-Math.cos(k)*.014}const f=Math.min(1,Math.abs(by-yy)*3);zz+=Math.sin(u*19+1)*.004*f*(s_<0?-1:.3)+(s_<0?-.006*f:0);p.setXYZ(i,tc+(u-.5)*W2*2*(1-.03*f),yy,wz+zz)}add(fg,face(g2,0,0,-1),Object.assign(m,{side:T.DoubleSide}))}}
   // split aircon units: living area and the three bedrooms
   const ac=(x,y,z,ry,w=.88)=>{const A=(e,m)=>{e.rotateY(ry);e.translate(x,y,z);add(hi,e,m)};const sh=new T.Shape();sh.moveTo(0,0);sh.lineTo(.12,0);sh.quadraticCurveTo(.2,.01,.212,.09);sh.lineTo(.214,.24);sh.quadraticCurveTo(.212,.285,.17,.29);sh.lineTo(0,.29);const e=new T.ExtrudeGeometry(sh,{depth:w-.02,bevelEnabled:true,bevelSize:.006,bevelThickness:.01,bevelSegments:3,curveSegments:10});e.translate(0,0,-w/2+.01);A(e,plastic);
     const s=new T.BoxGeometry(.004,.05,w-.1);s.rotateZ(-.62);s.translate(.178,.022,0);A(s,slot);const f=new T.BoxGeometry(.003,.062,w-.09);f.rotateZ(-.95);f.translate(.19,.03,0);A(f,plastic);const q=new T.BoxGeometry(.0015,.0015,w-.03);q.translate(.2205,.1,0);A(q,rocker)};
   ac(X(9.5),FL+2.26,Z(13)-.05,Math.PI/2);ac(X(9.2),FL+2.26,Z(17.8)-.05,Math.PI/2);ac(X(4.3),FL+2.26,Z(17.8)+.05,-Math.PI/2);ac(X(.3),FL+2.3,Z(29.3),0,1.0);
   // a low sideboard and a large print on the long wall of the dining area
  }
  // curtains
  const drape=(dir,f,a,b,y0,y1,side)=>{for(const[u,v]of[[a-.25,a+(b-a)*.17],[b-(b-a)*.17,b+.25]]){const n=70,e=new T.PlaneGeometry(1,1,n,14),p=e.attributes.position;for(let i=0;i<p.count;i++){const s=p.getX(i)+.5,t=p.getY(i)+.5,w=Math.sin(s*Math.PI*2*6+t*.8)*(.022+.012*(1-t))+noise(s*3,t*2)*.006,l=(u+(v-u)*s),y=FL+y0+(y1-y0)*t,o=f*1+0;const q=(dir==='h'?Z(o):X(o))+side*(.1+w);dir==='h'?p.setXYZ(i,X(l),y,q):p.setXYZ(i,q,y,Z(l))}add(hi,face(e,dir==='h'?0:side,0,dir==='h'?side:0),sheer)}
    const q=(dir==='h'?Z(f):X(f))+side*.1,A=a-.5,B=b+.5;dir==='h'?rod(hi,[X(A),FL+y1+.01,q],[X(B),FL+y1+.01,q],.01,bronze):rod(hi,[q,FL+y1+.01,Z(A)],[q,FL+y1+.01,Z(B)],.01,bronze)};
  for(const[a,b]of[[8.8,11.8],[13.9,16.9],[18.7,21.7]])drape('v',11.7,a,b,.04,2.5,-1);drape('v',11.7,31.4,34.8,.04,2.62,-1);drape('h',35.7,1.3,7.2,.04,2.62,-1);
  // washer, door towards the room
  {const x0=X(5.55),x1=X(6.8),z0=Z(6.25),z1=Z(7.46),zc=(z0+z1)/2,y=FL+.42;mbox(fg,x0,x1,FL+.02,FL+.86,z0,z1,enamel,.018);mbox(fg,x0+.03,x1-.03,FL,FL+.03,z0+.03,z1-.03,iron);const t=new T.TorusGeometry(.165,.022,12,48);t.rotateY(Math.PI/2);t.translate(x0-.006,y,zc);add(fg,t,steel);const q=new T.SphereGeometry(.155,32,16);q.scale(.18,1,1);q.translate(x0-.004,y,zc);add(fg,q,black);mbox(fg,x0-.005,x0,FL+.72,FL+.83,z0+.03,z1-.22,iron);const k=new T.CylinderGeometry(.03,.032,.022,28);k.rotateZ(Math.PI/2);k.translate(x0-.011,FL+.775,z1-.11);add(fg,k,steel);mbox(fg,x0+.001,x1,FL+.69,FL+.694,z0-.001,z1,iron)}
  flush(fg);flush(hi);flush(sg);flush(site);

  const B=(x,y,z,i)=>[x,y,z,i],I=(c,r,h)=>[X(c),FL+h,Z(r),1];
  const angles={harap:[33,B(7.6,1.75,21.5),B(-.4,2.75,7)],harap2:[33,B(-4.6,1.7,21.5),B(-.9,2.7,8)],terrace:[20,I(8.2,39.4,1.55),I(2.6,36.4,1.2)],garahe:[24,B(X(16.9),3.02,Z(3.6)),B(X(13.7),2.35,Z(12.5))],likod:[30,B(10.5,5.6,-17.5),B(-.3,2.6,-2)],taas:[38,B(14.5,11,20.5),B(.2,1.6,1.2)],dollhouse:[44,B(16.5,19,13),B(.2,1,.1)],
   sala:[18,I(11.2,31.2,1.55),I(2.6,33.6,1.55)],sala2:[18,I(1.4,30.4,1.5),I(8,34,1.45)],dining:[20,I(8.6,32,1.5),I(4.6,26,1.25)],kusina:[20,I(6.5,30.9,1.55),I(9.9,26,1.3)],kwarto:[19,I(3,8.3,1.5),I(10.6,11.6,1)],kwarto2:[19,I(3,17.2,1.5),I(10.6,14,1)],kwarto3:[19,I(3,18.4,1.5),I(10.6,21.6,1)],banyo:[17,I(3,24.4,1.55),I(9,23.3,1.2)],banyo2:[16,I(8.3,7.2,1.55),I(9,4.3,1.1)],dirty:[18,I(1.1,7.1,1.5),I(6,4.6,1.1)]};
  return{angles,hill,world,site,roof:rg,walls:wg,high:hi,stub:sg,kitchen:kg,furniture:fg,setCut,mats:all,tex,blades,models:gl};
}

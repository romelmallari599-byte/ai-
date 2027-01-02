// A flat mirror that shows the real room: the scene is drawn once more from the mirrored camera.
// Based on Reflector from the three.js examples (MIT), kept in linear light so it goes through the same film look.
import * as T from 'three';
export const mirrorDisc=(radius,size)=>{
  const m=new T.Mesh(new T.CircleGeometry(radius,72)),cam=new T.PerspectiveCamera(),tm=new T.Matrix4(),rt=new T.WebGLRenderTarget(size,size,{samples:4,type:T.HalfFloatType});
  const plane=new T.Plane(),n=new T.Vector3(),p=new T.Vector3(),c=new T.Vector3(),rot=new T.Matrix4(),look=new T.Vector3(),v=new T.Vector3(),t=new T.Vector3(),q=new T.Vector4(),clip=new T.Vector4();
  m.material=new T.ShaderMaterial({name:'mirror-live',toneMapped:false,uniforms:{d:{value:rt.texture},tm:{value:tm},R:{value:radius}},vertexShader:'uniform mat4 tm;varying vec4 u;varying vec2 k;void main(){u=tm*vec4(position,1.);k=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    // a thin bevel near the rim bends the picture a little, as on a real polished edge
    fragmentShader:'uniform sampler2D d;uniform float R;varying vec4 u;varying vec2 k;void main(){float b=smoothstep(R-.012,R-.009,length(k));vec2 s=u.xy/u.w+normalize(k+1e-5)*b*.035;gl_FragColor=vec4(texture2D(d,s).rgb*mix(vec3(.90,.925,.915),vec3(1.02,1.04,1.03),b),1.);}'});
  m.name='mirror-live';
  m.userData.resize=(w,h)=>{const k=Math.min(1,1400/Math.max(w,h));rt.setSize(Math.round(w*k),Math.round(h*k))};
  m.onBeforeRender=(r,scene,camera)=>{p.setFromMatrixPosition(m.matrixWorld);c.setFromMatrixPosition(camera.matrixWorld);rot.extractRotation(m.matrixWorld);n.set(0,0,1).applyMatrix4(rot);v.subVectors(p,c);if(v.dot(n)>0||m.userData.seen&&!m.userData.seen(c))return;
    v.reflect(n).negate().add(p);rot.extractRotation(camera.matrixWorld);look.set(0,0,-1).applyMatrix4(rot).add(c);t.subVectors(p,look).reflect(n).negate().add(p);
    cam.position.copy(v);cam.up.set(0,1,0).applyMatrix4(rot).reflect(n);cam.lookAt(t);cam.far=camera.far;cam.updateMatrixWorld();cam.projectionMatrix.copy(camera.projectionMatrix);
    tm.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse).multiply(m.matrixWorld);
    plane.setFromNormalAndCoplanarPoint(n,p).applyMatrix4(cam.matrixWorldInverse);clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
    const e=cam.projectionMatrix.elements;q.set((Math.sign(clip.x)+e[8])/e[0],(Math.sign(clip.y)+e[9])/e[5],-1,(1+e[10])/e[14]);clip.multiplyScalar(2/clip.dot(q));e[2]=clip.x;e[6]=clip.y;e[10]=clip.z+1;e[14]=clip.w;
    // only the part of the picture that the glass shows is drawn
    let x0=1,x1=0,y0=1,y1=0,all=false;for(let i=0;i<16;i++){const g=i*Math.PI/8;q.set(Math.cos(g)*radius*1.03,Math.sin(g)*radius*1.03,0,1).applyMatrix4(tm);if(q.w<.02){all=true;break}x0=Math.min(x0,q.x/q.w);x1=Math.max(x1,q.x/q.w);y0=Math.min(y0,q.y/q.w);y1=Math.max(y1,q.y/q.w)}
    if(all){x0=y0=0;x1=y1=1}x0=Math.max(0,x0-.045);y0=Math.max(0,y0-.045);x1=Math.min(1,x1+.045);y1=Math.min(1,y1+.045);if(x1<=x0||y1<=y0)return;
    rt.scissorTest=true;rt.scissor.set(Math.floor(x0*rt.width),Math.floor(y0*rt.height),Math.ceil((x1-x0)*rt.width),Math.ceil((y1-y0)*rt.height));
    m.visible=false;const a=r.getRenderTarget(),s=r.shadowMap.autoUpdate,u=r.shadowMap.needsUpdate,o=scene.overrideMaterial,ac=r.autoClear;scene.overrideMaterial=null;r.shadowMap.autoUpdate=false;r.shadowMap.needsUpdate=false;r.autoClear=true;r.setRenderTarget(rt);r.state.buffers.depth.setMask(true);r.render(scene,cam);
    r.shadowMap.autoUpdate=s;r.shadowMap.needsUpdate=u;scene.overrideMaterial=o;r.autoClear=ac;r.setRenderTarget(a);m.visible=true};
  return m};

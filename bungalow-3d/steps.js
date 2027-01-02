// Footsteps for walk mode. Sound starts only after a click, tap or key, and the page works without it.
let ac=null,out,lib=null,gone=0,prev=-1,muted=false;
const wake=()=>{if(ac)return;const A=window.AudioContext||window.webkitAudioContext;if(!A)return;
  ac=new A();out=ac.createGain();out.gain.value=.7;out.connect(ac.destination);
  Promise.all(['wood','concrete'].map(k=>Promise.all([0,1,2,3,4].map(i=>fetch(`sound/${k}${i}.mp3`).then(r=>r.arrayBuffer()).then(b=>ac.decodeAudioData(b)))))).then(([wood,concrete])=>{lib={wood,concrete}}).catch(e=>console.warn('sound',e.message))};
for(const e of['pointerdown','keydown'])addEventListener(e,wake,{passive:true});
export const mute=m=>{muted=m};
// d: metres walked since the last call
export const walked=(d,wood)=>{gone+=d;if(gone<.68)return;gone=0;if(!lib||muted)return;if(ac.state==='suspended')ac.resume();
  let i;do i=Math.floor(Math.random()*5);while(i===prev);prev=i;
  const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=lib[wood?'wood':'concrete'][i];s.playbackRate.value=.9+Math.random()*.16;f.type='lowpass';f.frequency.value=wood?1900:2600;g.gain.value=.55+Math.random()*.25;s.connect(f).connect(g).connect(out);s.start()};

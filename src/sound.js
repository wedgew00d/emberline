// The air, water and distant railway bell use an audio-rate noise buffer and resonators.
let audio=null,audible=false;
function soundSystem(ac=new AudioContext()){
 const master=ac.createGain();
 const buf=ac.createBuffer(2,ac.sampleRate*5,ac.sampleRate);
 for(let i=0;i<2;i++){let s=buf.getChannelData(i);for(let k=0;k<s.length;k++)s[k]=Math.random()*2-1}
 master.gain.value=0;master.connect(ac.destination);
 function band(freq,width,pitch){
 let s=ac.createBufferSource(),f=ac.createBiquadFilter(),gain=ac.createGain();
 s.buffer=buf;s.loop=true;s.playbackRate.value=pitch;
 f.type='bandpass';f.frequency.value=freq;f.Q.value=width;
 gain.gain.value=0;s.connect(f);f.connect(gain);gain.connect(master);s.start();
 return gain.gain
 }
 const leaves=band(2530,1.04,.69),fronds=band(5230,1.27,.81);
 const air=band(145,.57,.72),foam=band(1050,.25,.92),pour=band(4350,.68,1.12),train=band(67,2.44,.51);
 const echo=ac.createDelay(2),feedback=ac.createGain(),tone=ac.createBiquadFilter();
 echo.delayTime.value=.667;feedback.gain.value=.37;tone.frequency.value=1240;
 echo.connect(feedback);feedback.connect(tone);tone.connect(echo);tone.connect(master);
 function ring(freq,t,v,life){
 let s=ac.createOscillator(),g=ac.createGain();s.frequency.value=freq;
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.034);g.gain.exponentialRampToValueAtTime(.00001,t+life);
 s.connect(g);g.connect(master);g.connect(echo);s.start(t);s.stop(t+life+.1)
 }
 // The sound front travels from the distant storm to the listener. The two
 // low bands decay at different rates so the roll survives on small speakers.
 const rollLow=band(71,1.36,.46),rollHigh=band(196,.76,.71);
 let next=0,step=0;
 function refresh(p,t,now=ac.currentTime){
 const reach=Math.min(...mistSources.map(m=>Math.hypot(p[0]-m[0],p[1]-.2*m[2],p[2]-m[1])));
 const squall=opt.sky&&opt.light===3;
 const drift=opt.drift??1;
 const gust=opt.sky?.048*sin((t*drift+(opt.anchor||0))*.65)*drift:0;
 air.setTargetAtTime(.23+.042*sin(t*.57)+.08*clamp(p[1]/100)+gust,now,.91);
 const foliage=opt.grove&&opt.dense&&opt.wind&&!opt.freeze;
 const canopy=foliage?Math.min(1,Math.exp(-Math.hypot(p[0]+24,p[1]-29,p[2]+54)/25)+
  Math.exp(-Math.hypot(p[0]-6,p[1]-12,p[2]-62)/8)+Math.exp(-Math.hypot(p[0]-15,p[1]-13,p[2]+35)/12)+
  Math.exp(-Math.hypot(p[0]+2,p[1]-1,p[2]-8)/9)):0;
 const front=p[0]*.47+p[2]*.19-t*1.48;
 let swish=canopy*(opt.breeze||0)*(.41+.39*sin(front)+.19*sin(front*2.37+t*1.2136+p[2]*.57));
 if(foliage&&(opt.foliage&4)&&opt.leafLight&&opt.colonies&&opt.organic&&opt.trained){
  // Match the phase and envelope of gustFront. Listen to both directions
  // of travel and leave the short release to the gain smoothing below.
  const phi=.47*p[0]-.31*p[2],u=t-.14;
  const pulse=.5+.5*sin(.69*u-.47*phi+1.3);
  const stream=(.51+.59*pulse*pulse)*(sin(1.48*u-phi)+.32*sin(2.34*u-1.32*phi)+.17*sin(3.73*u-1.78*phi));
  const lip=Math.exp(-Math.hypot(p[0]-8,p[1]-19,p[2]+42)/6);
  swish=Math.min(1,canopy+.61*lip)*opt.breeze*(.13+.86*abs(stream));
 }
 leaves.setTargetAtTime(Math.max(0,swish)*.114,now,.21);
 fronds.setTargetAtTime(Math.max(0,swish)*(.042+.019*cos(t*6.1)),now,.105);
 const delay=Math.hypot(p[0]-64,p[1]-76,p[2]+575)/343;
 const since=((t-(opt.stormStart||0)+13.8)%17)-delay;
 const heard=squall&&opt.thunder&&!opt.freeze&&since>0&&since<6;
 const rumble=heard?(1-Math.exp(-since*24))*Math.exp(-since*.89):0;
 rollLow.setTargetAtTime(rumble*2.88*(.88+.21*sin(since*13.1)),now,.074);
 rollHigh.setTargetAtTime(rumble*(.41+.64*Math.exp(-Math.max(0,since)*4.)),now,.047);
 foam.setTargetAtTime(.022+.14*Math.exp(-reach/30)+.022*Math.exp(-p[1]*.37),now,.63);
 pour.setTargetAtTime(opt.light===3?.11+(squall?.027*sin(.99*t):0):.006+.041*Math.exp(-reach*.038),now,.58);
 train.setTargetAtTime(.16+.12*cos(.42*t),now,.95);
 if(now>=next){
 const f=[293.665,440,329.63,220,440,392,293.665,246.94][step++%8];
 for(let [m,v,life] of [[1,.029,7.6],[2.005,.014,4.9],[2.98,.004,3.8],[4.125,.0028,1.7]])ring(f*m,now+.07,v,life);
 if(step%2===0)ring(f*.5,now+.53,.012,9.2);
 next=now+([3.2,8.4,5.1,14.8][step%4]);
 }
 }
 // Short, non-looping sole transient plus a surface-specific tail.
 function foot(event,r){
  const t=ac.currentTime,water=r.floor===-1,metal=r.floor===STEEL||r.floor===TRUNK;
  const slide=event==='slide',land=event==='land';
  const power=slide?.8:land?clamp(.6+r.landing/14,1,1.6):event==='jump'?.54:r.crouched?.29:.62+.26*r.sprint;
  function tap(hz,q,gain,delay,life){
   const s=ac.createBufferSource(),filter=ac.createBiquadFilter(),g=ac.createGain(),a=t+delay;
   s.buffer=buf;s.playbackRate.value=.91+.18*Math.random();
   filter.type='bandpass';filter.Q.value=q;filter.frequency.value=hz;
   filter.frequency.exponentialRampToValueAtTime(hz*.6,a+life);
   g.gain.setValueAtTime(.00001,a);g.gain.linearRampToValueAtTime(gain*power,a+.009);
   g.gain.exponentialRampToValueAtTime(.00001,a+life);
   s.connect(filter);filter.connect(g);g.connect(master);s.start(a,Math.random()*3);s.stop(a+life+.03)
  }
  tap(water?231:metal?186:116,.8,1.62,0,slide?.41:.225);
  tap(water?2850:metal?1790:950,water?.39:1.3,water?.18:.31,.017,slide?.69:water?.39:.18);
  if(metal)ring(305+Math.random()*13,t,.015*power,.28);
  if(water)tap(5200,.58,.063,.064,land?.63:.29)
 }
 return {ac,refresh,master,foot}
}
async function setAudio(flag){
 if(flag&&!audio)audio=soundSystem();
 if(!audio)return;
 audible=flag;
 if(flag)await audio.ac.resume();
 audio.master.gain.setTargetAtTime(flag?.67:0,audio.ac.currentTime,.23);
 if(!flag)setTimeout(()=>{if(!audible)audio.ac.suspend()},1300);
 sync()
}

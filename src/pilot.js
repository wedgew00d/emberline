// Aim is applied on the input event, without lerp, acceleration or frame time.
let walker=null,willJump=false,focusHeld=false,lastSpawn=0;
const walkPrefs={motion:75,angle:103,sensitivity:100};
const locked=()=>document.pointerLockElement===canvas;
function unlockView(){if(locked())document.exitPointerLock()}
function fallbackLook(){
 if(walker&&!locked())notify('マウスをドラッグで視点操作　WASD で移動',3500)
}
async function lockView(){
 if(mobile||!walker||locked()||!$('panel').hidden)return;
 if(!canvas.requestPointerLock){fallbackLook();return}
 try{await canvas.requestPointerLock({unadjustedMovement:true})}
 catch(error){
  if(error.name==='NotSupportedError'||error.name==='TypeError'){
   try{await canvas.requestPointerLock();return}catch{}
  }
  fallbackLook()
 }
}
function lookBy(dx,dy,touch=false){
 if(!walker||saving||!$('panel').hidden)return;
 const k=(touch?2.44/Math.max(300,Math.min(innerWidth,innerHeight)):.0017)
         *walkPrefs.sensitivity*.01*(1-.32*walker.zoom);
 walker.yaw+=dx*k;walker.pitch=clamp(walker.pitch-dy*k,-1.51,1.51)
}
function startWalk(id=lastSpawn,lock=false,hint=true){
 const first=!walker;
 if(opt.compare)opt.compare=false;
 panel(false);playing=false;free=false;history=0;
 walker=newRunner(id);clearRipples();lastSpawn=id;sync();
 if(hint)notify(first?(mobile?'左で移動・大きく倒して疾走　右で視点':'WASD 移動　Shift 疾走　C 滑走　Space 跳躍　Esc マウス解放'):starts[id][0],first?4200:1200);
 if(lock)lockView()
}
function leaveWalk(){
 if(!walker)return;
 walker=null;clearRipples();history=0;unlockView();resetKeys();$('msg').hidden=true
}
function toggleWalk(){walker?select(index,progress,false):startWalk(lastSpawn,true)}
function walkTick(dt){
 if(!$('panel').hidden)return;
 const key=k=>Number(keys.has(k));
 advanceRunner(walker,{
  x:key('KeyD')-key('KeyA')+joy[0],y:key('KeyW')-key('KeyS')-joy[1],
  fast:key('ShiftLeft')||key('ShiftRight')||joy[1]<-.82,
  focus:focusHeld,low:key('KeyC')||key('PadLow'),jump:willJump
 },dt);
 willJump=false;
 for(const e of walker.events){
  if(audible)audio.foot(e,walker);
  if(walker.floor===-1&&!opt.freeze)wake(e,walker)
 }
 if(!opt.freeze&&walker.floor===-1&&walker.slide>0&&globalTime-waves[2]>.095)wake('skid',walker);
 walker.events.length=0
}
function walkKey(e){
 const k=e.code;
 if(['KeyW','KeyS','KeyA','KeyD','ShiftLeft','ShiftRight','KeyC','Space'].includes(k)){
  e.preventDefault();
  if(k==='Space'){if(!e.repeat)willJump=true}else keys.add(k);
  return true
 }
 let id=/^Digit[1-4]$/.test(k)?Number(k.slice(-1))-1:k==='KeyR'?walker.id:
  k==='ArrowRight'?(walker.id+1)%4:k==='ArrowLeft'?(walker.id+3)%4:-1;
 if(id<0)return false;
 e.preventDefault();if(!e.repeat)startWalk(id);
 return true
}
function choosePass(id,hint=false){
 opt.lightDebug=0;
 if(opt.inspect)debugSurface(0);
 opt.gi=id!==0;opt.indirect=id===2;history=0;
 sync();
 if(hint)notify(['ボクセル GI　OFF','ボクセル GI　ON','間接光のみ'][id],1200)
}
function toggleGI(){choosePass(opt.gi&&!opt.indirect?0:1,true)}
function initPilot(button){
 ['オフ','完成画','間接光のみ'].forEach((s,i)=>button('passes',s,()=>choosePass(i)));
 starts.forEach(([s],i)=>button('spawns',s,()=>startWalk(i,true)));
 try{
  const saved=JSON.parse(localStorage.getItem('emberline-view-v3'));
  for(const k in walkPrefs)if(Number.isFinite(saved?.[k]))walkPrefs[k]=saved[k]
 }catch{}
 for(const k of ['gain',...Object.keys(walkPrefs)]){
  const el=$(k);
  el.value=k==='gain'?Math.round(opt.gain*100):walkPrefs[k];
  el.oninput=e=>{
   const v=Number(el.value);$(k+'Val').textContent=v+(k==='angle'?'°':'%');
   if(k==='gain'){opt.gain=v*.01;history=0}
   else{
    walkPrefs[k]=v;
    if(e)try{localStorage.setItem('emberline-view-v3',JSON.stringify(walkPrefs))}catch{}
   }
  };
  el.oninput()
 }
 $('keysWalk').innerHTML=mobile?'左側をドラッグして移動。奥まで倒すと疾走。右側で視点、跳でジャンプ。疾走中に滑を長押しでスライド。':
 'X 一人称の切替　1–4 開始地点　R 戻る<br>WASD 移動　Shift 疾走　Space ジャンプ<br>C 長押しでしゃがむ・疾走中はスライド<br>右クリック長押しで注視　Esc マウス解放<br>画面をクリックで再開　G 設定';
 document.addEventListener('pointerlockchange',()=>{
  if(locked()&&(!walker||!$('panel').hidden)){unlockView();return}
  body.classList.toggle('locked',locked());
  if(!locked()){resetKeys();awake()}
  else{touches.clear();canvas.focus({preventScroll:true})}
 });
 document.addEventListener('pointerlockerror',fallbackLook);
 document.addEventListener('mousemove',e=>{if(locked())lookBy(e.movementX,e.movementY)});
 addEventListener('mouseup',e=>{if(e.button===2)focusHeld=false});
 for(const id of ['lower','leap']){
  let el=$(id);
  el.onpointerdown=e=>{
   if(!walker)return;
   el.setPointerCapture(e.pointerId);
   if(id==='lower')keys.add('PadLow');else willJump=true
  };
  if(id==='lower')el.onlostpointercapture=()=>keys.delete('PadLow')
 }
}

// The four most recent contacts are stored in world space. Waves survive
// turning around, irrespective of the camera and the simulation tick rate.
const waves=new Float32Array(16);
function clearRipples(){waves.fill(0)}
function wake(event,r){
 waves.copyWithin(4,0,12);
 const normal=event==='step',right=normal?(floor(r.travel)%2===1?.132:-.132):0;
 const power=normal?.68+.23*r.sprint:event==='land'?clamp(r.landing*.19,1.27,2.1):event==='skid'?.61:1;
 waves.set([r.x+cos(r.yaw)*right,r.z+sin(r.yaw)*right,globalTime,power])
}

// Ground movement is a separate, fixed-clock system. Camera transforms never
// feed back into the mover, so changing FOV or view bob cannot change a jump.
const stepTime=1/120,feetRadius=.305,bodyH=1.81,crouchH=1.16,stepH=.39;
const fieldMap=new Map(),emptyCell=[];
const cellKey=(x,z)=>floor(x/6)*4096+floor(z/6);
const railPoint=(x,y,z)=>add([0,0,-48],apply(yaw(.39),[x,y,z]));
const starts=[
 ['十七番ホーム',[7.6,11.22,65.8],-.081,.08],
 ['高架線路',railPoint(58,17.1,-2.11),.39-PI/2,.02],
 ['水没街路',[-7.65,-.17,13],.08,.117],
 ['列車の屋根',railPoint(40,21.31,-.34),.39-PI/2,-.075]
];
function addCollider(x,y,z,axes,dims,mat,version=0){
 const half=dims.map(v=>v*.5);
 const ext=[0,1,2].map(j=>axes.reduce((sum,a,i)=>sum+abs(a[j])*half[i],0));
 if(x+ext[0]<-177||x-ext[0]>177||z+ext[2]<-238||z-ext[2]>137||y+ext[1]<-.25)return;
 let o={x,y,z,version,lo:y-ext[1],hi:y+ext[1],axes,half,mat,radii:axes.map(a=>Math.hypot(a[0],a[2]))};
 let R=feetRadius+.12;
 for(let i=floor((x-ext[0]-R)/6);i<=floor((x+ext[0]+R)/6);i++){
  for(let k=floor((z-ext[2]-R)/6);k<=floor((z+ext[2]+R)/6);k++){
   let key=i*4096+k;
   if(!fieldMap.has(key))fieldMap.set(key,[]);
   fieldMap.get(key).push(o)
  }
 }
}
function buildSolids(){
 fieldMap.clear();
 for(let cell of bins.values()){
  const a=cell.items;
  if(cell.proxy)continue;
  for(let k=0;k<a.length;k+=14){
   const mat=a[k+13];
   if(![CON,WINDOW,TRUNK,STEEL,GLASS,ROAD,RED,PAINT].includes(mat))continue;
   const axes=[3,6,9].map(j=>a.slice(k+j,k+j+3));
   const dims=axes.map(v=>Math.hypot(...v));
   const sorted=dims.slice().sort((a,b)=>a-b);
   if(sorted[2]<.38||sorted[1]<.175&&sorted[2]<2.7||sorted[0]<.072)continue;
   if(mat===TRUNK&&sorted[1]<.195)continue;
   if(mat===STEEL&&sorted[1]<.16&&Math.abs(a[k+7]/dims[1])<.87&&dims[0]<1.36)continue;
   if(mat===ROAD&&dims[0]>44)dims[1]+=.108;
   addCollider(a[k],a[k+1],a[k+2],axes.map(norm),dims,mat,cell.edition)
  }
 }
 // Thick woody cores only. The flexible leaves never catch the player.
 for(let cell of craft.values())if(cell.growth&&cell.lod===0){
  for(let page of cell.parts)for(let i=0;i<page.used;i+=9){
   if(page.u[i*4+33]!==153)continue;
   const a=i*2+6,axes=[0,3,6].map(k=>Array.from(page.s.subarray(a+k,a+k+3),v=>v/1024));
   const size=axes.map(v=>Math.hypot(...v));
   if(size[0]<.52)continue;
   addCollider(page.f[i],page.f[i+1],page.f[i+2],axes.map(norm),size,25,cell.edition)
  }
 }
 // Solid inner cores follow the two logs. No hitbox for their foliage.
 if(typeof snags!=='undefined')for(const [id,pts] of snags.entries())for(let j=1;j<pts.length;j++){
  const p=pts[j-1],q=pts[j],d=sub(q,p),w=mix(id?.48:.724,.32,(j-.5)/(pts.length-1));
  addCollider(...mix3(p,q,.5),basis(norm(d)),[w,w,Math.hypot(...d)+.06],TRUNK,3)
 }
 // Sealed hulls and roof vents are shared by both display densities.
 for(let [x,y,a] of [[12.9,16.26,.102],[32.66,17.19,0],[52.5,17.19,0]]){
  let m=compose(yaw(.39),roll(a)),base=railPoint(x,y,.55);
  function hull(u,h,w,d,l){addCollider(...add(base,apply(m,[u,h,0])),m,[w,d,l],STEEL)}
  hull(0,2.12,19.23,3.99,3.415);
  for(let u of [-6.7,-2.82,3.2,6.81])hull(u,4.288,2.66,.364,1.92)
 }
}
// Project a vertical cylinder onto each oriented slab. Solve the vertical
// interval and the shallowest lateral exit. Decorative leaves are not solid.
function span(o,x,z,r){
 if(o.version===3?!(floorMode()&2):o.version&&o.version!==(opt.dense&&opt.ruins?2:1))return false;
 if(o.mat===25&&(!opt.dense||!opt.grove))return false;
 let lo=-1e7,hi=1e7,dx=x-o.x,dz=z-o.z;
 for(let j=0;j<3;j++){
  const a=o.axes[j],d=dx*a[0]+dz*a[2],h=o.half[j]+o.radii[j]*r;
  if(abs(a[1])<.0001){if(abs(d)>=h)return false;continue}
  let mid=o.y-d/a[1],slice=h/abs(a[1]);
  lo=Math.max(lo,mid-slice);hi=Math.min(hi,mid+slice);
  if(lo>=hi)return false
 }
 o.bottom=lo;o.top=hi;return true
}
function at(x,z){return fieldMap.get(cellKey(x,z))||emptyCell}
function floorAt(x,z,limit,r=feetRadius){
 let floorY=-.17,material=-1;
 for(const o of at(x,z)){
  if(o.hi<=floorY||o.lo>limit||!span(o,x,z,r))continue;
  if(o.top<=limit&&o.top>floorY){floorY=o.top;material=o.mat}
 }
 return [floorY,material]
}
function clearAt(x,z,foot,height){
 for(const o of at(x,z)){
  if(o.hi<=foot+.003||o.lo>=foot+height)continue;
  if(span(o,x,z,feetRadius-.001)&&o.top>foot+.003&&o.bottom<foot+height)return false
 }
 return true
}
function moveBody(r,dt){
 let x=r.x+r.vx*dt,z=r.z+r.vz*dt,foot=r.y;
 const step=r.grounded?stepH:0;
 for(let n=0;n<4;n++){
  let moved=false;
  for(const o of at(x,z)){
   if(o.hi<=foot+step+.001||o.lo>=foot+r.height)continue;
   if(!span(o,x,z,feetRadius)||o.top<=foot+step+.001||o.bottom>=foot+r.height)continue;
   let best=1e5,nx=0,nz=0;
   for(let j=0;j<3;j++){
    let a=o.axes[j],k=o.radii[j];if(k<.48)continue;
    let d=(x-o.x)*a[0]+(foot+r.height*.5-o.y)*a[1]+(z-o.z)*a[2];
    let depth=(o.half[j]+abs(a[1])*r.height*.5-abs(d))/k+feetRadius;
    if(depth<best){
     best=depth;let s=(d<0?-1:1)/k;nx=a[0]*s;nz=a[2]*s
    }
   }
   if(best<=0||best>1.35)continue;
   x+=nx*(best+.0001);z+=nz*(best+.0001);
   let inward=Math.min(0,r.vx*nx+r.vz*nz);r.vx-=nx*inward;r.vz-=nz*inward;moved=true
  }
  if(!moved)break
 }
 x=clamp(x,-156,156);z=clamp(z,-218,119);
 let [ground,material]=floorAt(x,z,foot+step+.001);
 if(ground>foot+.001&&!clearAt(x,z,ground,r.height)){x=r.x;z=r.z;[ground,material]=floorAt(x,z,foot+.001)}
 r.x=x;r.z=z;
 let vy=r.vy-dt*23.2,y=foot+(r.vy+vy)*.5*dt;
 if(vy>0){
  for(const o of at(x,z)){
   if(o.lo>y+r.height||o.hi<foot+r.height)continue;
   if(span(o,x,z,feetRadius)&&o.bottom>=foot+r.height-.004&&o.bottom<=y+r.height){
    y=o.bottom-r.height-.001;vy=0
   }
  }
 }
 if(vy<=0&&y<=ground+(r.grounded?.34:0)){
  if(!r.grounded&&vy< -2.7){
   r.impact=Math.min(.128,-vy*.013);
   r.land=-Math.min(.092,-vy*.008);r.landing=Math.abs(vy);r.events.push('land')
  }
  if(r.grounded&&abs(ground-foot)>.002)r.lift=clamp(r.lift+foot-ground,-.38,.31);
  r.y=ground;r.vy=0;r.grounded=true;r.floor=material
 }else{r.y=y;r.vy=vy;r.grounded=false}
}
function newRunner(id=0){
 const [,p,yaw,pitch]=starts[id];
 let [y,mat]=floorAt(p[0],p[2],p[1]+.4);
 return {id,x:p[0],z:p[2],y,yaw,pitch,vx:0,vz:0,vy:0,grounded:true,floor:mat,
  height:bodyH,eye:1.666,lift:0,grace:.091,queue:0,slide:0,slideCD:0,crouched:false,
  lean:0,sprint:0,travel:0,pulse:0,weight:0,zoom:0,impact:0,land:0,landing:0,
  events:[],clock:0,elapsed:0,justCrouched:false}
}
const approach=(a,b,k,dt)=>mix(a,b,1-Math.exp(-k*dt));
function runStep(r,cmd,dt=stepTime){
 r.elapsed+=dt;
 const mag=Math.max(1,Math.hypot(cmd.x,cmd.y)),right=cmd.x/mag,forward=cmd.y/mag;
 const sx=sin(r.yaw),cx=cos(r.yaw),wx=cx*right+sx*forward,wz=sx*right-cx*forward;
 let v=Math.hypot(r.vx,r.vz);
 if(r.grounded)r.grace=.092;else r.grace=Math.max(0,r.grace-dt);
 r.slideCD=Math.max(0,r.slideCD-dt);
 let sprint=cmd.fast&&forward>.38&&!cmd.focus;
 if(cmd.low&&!r.justCrouched&&r.grounded&&v>6.4&&!r.slideCD){
  r.slide=.67;r.slideCD=.94;
  const boost=Math.min(10.45,v+1.3)/v;
  r.vx*=boost;r.vz*=boost;r.events.push('slide')
 }
 r.justCrouched=cmd.low;
 if(!cmd.low||!r.grounded||v<3.35)r.slide=0;
 if(r.queue>0&&r.grace>0&&clearAt(r.x,r.z,r.y,bodyH+.035)){
  r.vy=7.25;r.grace=0;r.queue=0;r.grounded=false;r.slide=0;r.events.push('jump')
 }
 r.queue=Math.max(0,r.queue-dt);
 r.crouched=cmd.low||r.crouched&&!clearAt(r.x,r.z,r.y,bodyH);
 r.height=r.crouched?crouchH:bodyH;
 sprint=sprint&&!r.crouched;
 const running=sprint&&r.grounded;
 let speed=(cmd.focus?2.46:r.crouched?2.72:sprint?8.95:5.28)*(forward<0?.85:1);
 if(r.slide>0){
  r.slide=Math.max(0,r.slide-dt);
  const damping=Math.exp(-dt*(.61+.52*(1-r.slide/.67)));
  const deflect=clamp(right,-1,1)*1.21*dt;
  let vx=r.vx;
  r.vx=(vx-r.vz*deflect)*damping;r.vz=(r.vz+vx*deflect)*damping;
 }else if(r.grounded){
  // Independent braking and acceleration, without exponential drift at rest.
  let dx=wx*speed-r.vx,dz=wz*speed-r.vz;
  const reversing=wx*r.vx+wz*r.vz<-.05,acc=(!forward&&!right)?63:reversing?80:sprint?52:58;
  const k=Math.min(1,acc*dt/(Math.hypot(dx,dz)||1));
  r.vx+=k*dx;r.vz+=k*dz
 }else{
  const wanted=Math.hypot(wx,wz);
  if(wanted>.01){
   const projection=(wx*r.vx+wz*r.vz)/wanted;
   let gain=clamp(speed*wanted-projection,0,dt*16.8*wanted);
   r.vx+=gain*wx/wanted;r.vz+=gain*wz/wanted;
   const limit=Math.max(10.6,v),k=limit/Math.max(limit,Math.hypot(r.vx,r.vz));r.vx*=k;r.vz*=k
  }
 }
 moveBody(r,dt);
 v=Math.hypot(r.vx,r.vz);
 const stride=v*(r.crouched?.88:sprint?.47:.6)*dt;
 if(r.grounded&&!r.slide){
  let old=floor(r.travel);r.travel+=stride;
  if(floor(r.travel)!==old&&v>1.1)r.events.push('step')
 }
 r.lift=approach(r.lift,0,21,dt);
 r.eye=approach(r.eye,r.slide?.866:r.crouched?1.033:1.666,r.slide?24:18,dt);
 r.impact=approach(r.impact,0,16,dt);r.land=approach(r.land,0,12,dt);
 r.weight=approach(r.weight,r.grounded&&!r.slide?clamp(v/6.5):0,14,dt);
 r.zoom=approach(r.zoom,cmd.focus?1:0,22,dt);
 r.sprint=approach(r.sprint,(running||r.slide||!r.grounded)?clamp((v-4.9)/4.07):0,13,dt);
 r.lean=approach(r.lean,clamp((cx*r.vx+sx*r.vz)/6.8,-1,1),16,dt)
}
function advanceRunner(r,cmd,dt){
 if(cmd.jump)r.queue=.126;
 r.clock+=clamp(dt,0,.125);
 while(r.clock+1e-10>=stepTime){runStep(r,cmd);r.clock-=stepTime}
}
function groundView(r,hfov=103,bob=.75,ratio=16/9){
 const p=r.travel*PI,w=r.weight*bob*(1-r.zoom*.81),dx=sin(p)*.023*w;
 const eye=[r.x+cos(r.yaw)*dx,r.y+r.eye+r.lift+(sin(2*p-.56)*.023*w+r.land*bob),r.z+sin(r.yaw)*dx];
 const pitch=r.pitch+r.impact*bob*-.14+sin(2*p)*.0017*w;
 const look=[sin(r.yaw)*cos(pitch),sin(pitch),-cos(r.yaw)*cos(pitch)];
 let f=2*Math.atan(Math.tan((hfov+r.sprint*6.4-r.zoom*22)*PI/360)/(16/9))*180/PI;
 if(ratio<1.23)f=Math.min(93,f+(1.23-ratio)*19);
 return [eye,add(eye,look),f]
}

// New growth follows existing branch orientation, colour and canopy size.
function canopies(){
 for(let cell of bins.values()){
  let a=cell.items;
  for(let i=0;i<a.length;i+=14){
   let m=a[i+13],x=a[i],y=a[i+1],z=a[i+2];
   if((m!==LEAF&&m!==MOSS)||abs(x)>142||z< -264||z>146)continue;
   let c=a[i+12],w=Math.hypot(a[i+3],a[i+4],a[i+5]),h=Math.hypot(a[i+6],a[i+7],a[i+8]),d=Math.hypot(a[i+9],a[i+10],a[i+11]);
   edition=cell.retired?.has(i)?1:0;
   if(m===MOSS){
    if(h>.68)vine(x,y+h*.5,z,h,w,c);
    continue
   }
   if(w<.33||h<.12||d<.17)continue;
   let near=abs(x)<72&&z<81&&z> -128;
   let n=(w>1.25?5:w>.72?3:1)+(near?1:0);
   for(let j=0;j<n;j++){
    let u=range(-.48,.48),v=range(-.42,.48),t=range(-.48,.48);
    if(j%3===0)v=.49;else if(j%3===1)t=pick([-1,1])*.49;else u=pick([-1,1])*.49;
    let X=x+u*a[i+3]+v*a[i+6]+t*a[i+9],Y=y+u*a[i+4]+v*a[i+7]+t*a[i+10],Z=z+u*a[i+5]+v*a[i+8]+t*a[i+11];
    let r=clamp(w*.21,.087,.54)*range(.66,1.17),co=tint(c,range(.8,1.3)+v*.56);
    box(X,Y,Z,r*1.57,r*.68,r*1.43,co,LEAF);
    let turns=near?5:3;
    for(let k=0;k<turns;k++){
     let angle=2.4*k+j,l=r*range(.45,.83),s=r*range(.24,.71),f=range(-.35,.51);
     box(X+l*cos(angle),Y+f*r,Z+l*sin(angle),s*1.27,s*.66,s*1.14,tint(co,.98+f*.56+range(-.19,.31)),LEAF)
    }
   }
  }
 }
 edition=0
}
function vine(x,y,z,h,w,c){
 const dir=pick([-1,1]),offset=range(.03,.18),n=Math.min(36,Math.ceil(h*4));
 let prev=[x,y,z];
 layer(h>3?2:3,()=>{
  for(let j=1;j<=n;j++){
   let u=j/n,X=x+sin(u*6+z)*offset+dir*w*.39,Y=y-h*(u*1.22),Z=z+w*.4+.12*cos(x+u*6);
   let pos=[X,Y,Z],s=range(.065,.19)*(1.16-.42*u);
   beam(prev,pos,.028,.032,0x605532,TRUNK);prev=pos;
   for(let k of [-1,1])box(X+k*s*.56,Y+.048*k,Z,s,s*1.14,s*.64,tint(c,range(.93,1.98)),LEAF)
  }
 })
}
const straw=[0xe6bb6a,0xf6cf7e,0xd38f39,0xe4b85a,0xdabc7a],grass=[0x728e36,0x54743e,0x8c9c35,0x99b346,0xc4b949,0x477343];
function tuft(x,y,z,size,kind=0){
 let col=pick(grass),n=kind?7:5;
 meadowMark=64;
 layer(size>.72?3:4,()=>{
  for(let j=0;j<n;j++){
   let a=j*2.397+x,dx=cos(a),dz=sin(a),h=size*range(.31,.92),r=range(.12,.57)*size;
   let p=[x+r*.16*dx,y-.051,z+r*.16*dz],q=[x+dx*r*.42,y+.56*h,z+dz*r*.42],top=[x+r*dx,y+h,z+r*dz];
   beam(p,q,.026,.033,tint(col,.74),REED);
   beam(q,top,.022,.027,tint(col,range(.9,1.29)),REED);
  }
  if(!kind){
   if(typeof registerPlant==='function')registerPlant([x,y,z],[x,y+size,z],0,true);
   return
  }
  let u=x+range(-.21,.21),v=z+range(-.14,.14),H=y+size*range(.97,1.33);
  if(typeof registerPlant==='function')registerPlant([x,y,z],[u,H,v],kind,true);
  if(kind>=2)meadowMark=32;
  beam([x,y-.025,z],[u,H,v],.02,.021,col,REED);
  if(kind===1){
   let c=pick(straw);
   for(let j=0;j<8;j++){
    let f=j/8,k=.061*(1-.47*f);
    box(u+.156*f,H+f*.239,v,k,.076,k,tint(c,.8+.4*f),REED);
    box(u+.156*f-.029,H+f*.239+.039,v+.032,k*.7,.084,k*.7,c,REED)
   }
  }else{
   let c=kind===2?pick([0xf24911,0xff9a1c,0xeb3710]):0xfff2ca;
   for(let j=0;j<6;j++)box(u+.061*cos(j*1.047),H+range(-.017,.013),v+.061*sin(j*1.047),.067,.047,.068,c,REED);
   box(u,H+.023,v,.076,.056,.071,kind===2?0x8c4116:0xffaf0c,REED)
  }
 })
 meadowMark=0
}
const platformTiles=new Set();
function platform(){
 const top=11.208;
 // Broken joints, yellow tactile paving, inset brass studs and the original safety kerb.
 for(let i=-30;i<=30;i++)for(let j=0;j<16;j++){
  let x=i*.72,z=60.637+j*.72,b=j===2;
  let c=b?pick([0xdb9020,0xc98925,0xe4ae39]):tint(pick([0x847761,0x928776,0x776f5f]),range(.93,1.06));
  if(!b&&chance(.038))continue;
  platformTiles.add(i*32+j);
  layer(2,()=>box(x,top-.034,z,.703,.074,.701,c,b?PAINT:CON));
  if(b)layer(3,()=>{
   for(let l=0;l<6;l++)for(let m=0;m<6;m++)if(chance(.98))box(x+(l-2.5)*.112,top+.022,z+(m-2.5)*.112,.059,.035,.058,0xffbe35,PAINT)
  });
  if(j===0){
   box(x,top+.012,z-.226,.714,.02,.127,0xd7c9a4,PAINT);
   for(let p of [-.24,.24])box(x+p,11.495,60,.049,.022,.066,iron,STEEL)
  }
  if(!b&&chance(.36)){
   let p=[x-.36,top+.008,z+range(-.17,.17)];
   for(let k=0;k<6;k++){
    let q=[p[0]+.12,p[1],p[2]+range(-.121,.121)];
    beam(p,q,.012,.019,0x353429,STEEL);p=q
   }
  }
 }
 for(let i=0;i<5200;i++){
  let x=range(-19,21),z=range(60.48,70.78),s=range(.018,.092);
  let c=chance(.33)?pick(autumn):pick([0xcda445,0x614f29,0x86702c,0x9a8145,0xbb844c]);
  const saved=flex;
  if(x>4.5&&x<11.7&&z<68)flex=252;
  if(i<2800)box(x,top+.014,z,s,.021,s*range(.57,1.54),c,REED);
  else box(x,top+.014,z,s,s*.82,s*.89,tint(pick(stone),range(.37,.88)));
  flex=saved
 }
 for(let x=-21;x<22;x+=1.4)if(x<4||x>11){
  box(x-.892,11.57,60,.28,.19,.29,iron,STEEL);
  // The base rail starts at -22, its fittings use a different origin.
  // Keep the two unsupported clips in the platform gap for old views.
  const saved=flex;
  if(x-.892>5.98&&x-.892<11.6)flex=251;
  for(let h of [12.03,12.53])box(x-.892,h,60,.16,.118,.119,alum,STEEL);
  flex=saved
 }
 // Golden seed heads framing the view. No billboard transparency.
 for(let i=0;i<850;i++){
  let x=range(-15,19),z=range(60.24,64.18),edge=clamp((abs(x-8.1)-1.35)*.37);
  if(edge<.23&&chance(.88))continue;
  let size=range(.29,1.12)*(.28+edge*.76);
  tuft(x,top,z,size,pick([0,0,0,1,1,2,3]))
 }
 for(let i=0;i<173;i++){
  let x=range(2.3,5.71),z=range(62.28,65.53);
  tuft(x,top,z,range(.27,1.17)*clamp(1.09-.32*(x-3.91)),pick([0,1,1,1,2,3,3]))
 }
 for(let i=0;i<47;i++)tuft(range(6.05,7.83),top,range(60.18,61.49),range(.39,1.13),pick([1,2,2,3]));
 place([1.5,11.21,60.27],yaw(-.34),()=>{
  for(let j=0;j<3;j++){
   let y=3.56+j*.61;
   for(let k of [-1,1]){
    box(k*.256,y+.065,.56,.043,.37,.41,carbon,STEEL);
    box(k*.212,y+.208,.59,.078,.087,.34,carbon,STEEL)
   }
   for(let i=-2;i<=2;i++)box(i*.083,y,.556,.013,.397,.024,j==2?0xbf4310:0x424a47,STEEL)
  }
  for(let x of [-.402,.402]){
   box(x,4.16,.21,.055,2.024,.11,0x8a6345,STEEL);
   for(let i=0;i<10;i++)box(x,3.22+i*.21,.285,.037,.037,.058,alum,STEEL)
  }
  box(0,5.304,.12,1.043,.098,.89,iron,STEEL);
  cable([.38,3.12,0],[.06,1.36,.16],1.033,.042,dark,20)
 })
}
function mound(cx,cz,rise,radius){
 let s=.26,n=Math.ceil(radius/s);
 for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){
  let l=Math.hypot(i,j*1.29)/n,x=cx+i*s,z=cz+j*s;
  let h=rise*(1-l*l)+range(-.16,.144);
  if(h<.01)continue;
  let moss=h>.16&&chance(.74),c=moss?pick([0x536234,0x768434,0x566232]):pick([0x605643,0x575747,0x554a40,0x5f574c]);
  layer(1,()=>box(x,h*.5-.166,z,s,h+.332,s,c,moss?MOSS:CON));
  for(let a=0;a<5;a++){
   let t=range(.043,.126);
   box(x+range(-.12,.12),h,z+range(-.11,.11),t,t*.82,t*1.16,tint(c,range(.69,1.55)),moss?MOSS:CON)
  }
  if(moss&&chance(.83))tuft(x,h,z,range(.26,.97),pick([0,0,0,1,1,2,2,3]));
  else if(h<.176&&chance(.17))tuft(x,h,z,range(.92,1.58),1)
 }
}
function wetland(){
 for(let [x,z,h,r] of [[-2.98,7.96,.45,1.87],[3.53,5.3,.64,2.23],[-13.61,5.88,.79,2.28],[-14,-13,.6,2.54],[13.96,-23,.4,2.81],[-11,-67,.58,3.23],[18,-77,.55,3.56]]){
  mound(x,z,h,r);
  for(let j=0;j<67;j++){
   let a=j*2.4,l=range(r,r+2.66),w=range(.07,.27),u=x+l*cos(a),v=z+l*sin(a);
   layer(3,()=>{
    let c=pick([0x657b39,0x7d932e,0x647e29,0x345b2c]);
    box(u,.053,v,w,.026,w*.61,c,REED);box(u,.056,v,w*.63,.023,w*.89,c,REED);
    if(chance(.138))for(let k=0;k<6;k++)box(u+cos(k*1.047)*.046,.102,v+sin(k*1.047)*.042,.041,.082,.05,0xffe9ae,REED)
   })
  }
 }
 for(let x of [-13.44,3.98]){
  place([x,.09,5.48],roll(x<0?.18:-.32),()=>{
   box(0,0,0,.91,2.63,1.2,0x71655a);
   box(0,1.236,0,1,.22,1.311,0x98917a);
   for(let j=0;j<8;j++){
    let u=range(-.36,.36),v=range(-.51,.51);
    beam([u,1.27,v],[u+range(-.39,.38),range(1.45,2.46),v],.046,.047,rust)
   }
   for(let k=0;k<5;k++)vine(range(-.44,.44),1.358,.61,range(.37,1.3),.17,pick(leaf));
   for(let j=0;j<29;j++)tuft(range(-.43,.43),1.353,range(-.47,.57),range(.22,.65),pick([0,0,1,3]))
  })
 }
}

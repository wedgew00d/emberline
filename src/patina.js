// Secondary structures, surface breakup and hand-placed framing elements.
function passage(p,a,len,damaged=false){
 place(p,yaw(a),()=>{
 for(let j=0;j<len;j+=5){
 let x=j-len/2+2.5;
 if(damaged&&Math.abs(x)<12)continue;
 let gap=damaged&&Math.abs(x)<18;
 box(x,0,0,5.04,1.5,7.2,0x8d8677);
 box(x,-1.13,0,5.04,.99,6.22,0x4a4840,STEEL);
 for(let k of [-1,1]){
 box(x+.1,1.4,3.35*k,5,.23,.22,rust,STEEL);
 box(x+2.42,2.62,3.15*k,.41,5.56,.44,iron,STEEL);
 if(!gap)beam([x-2.52,.57,3.14*k],[x+2.52,4.84,3.14*k],.33,.38,0x856445)
 }
 if(!gap){box(x,5.23,0,5.01,.63,7,bone);if(chance(.67))bush(x,5.6,1,2.6)}
 if(chance(.43))ivy(x,.64,3.68,range(6,17),1.44);
 if(gap){
 for(let i=0;i<7;i++)beam([x,.1,range(-3.2,3.2)],[x-Math.sign(x)*range(3,7),range(-6,.8),range(-3,3)],.19,.17,iron);
 }
 }
 for(let j=0;j<5;j++)cable([-len/2,-1,2+j*.33],[len/2,-1,2+j*.33],range(4,len*.25),range(.093,.24))
 })
}
function weir(x,z,h,w,a){
 place([x,0,z],yaw(a),()=>{
 for(let k of [-1,1]){
 let x=k*w*.814;
 box(x,h*.5,-3,w*.55,h*1.12,9,0x8a8370);
 box(x,h*.61,1.51,w*.417,h*.86,1.37,0x444c48);
 for(let j=0;j<4;j++)box(x-1.85+j, h*.49,2.5,.48,h,1.03,j==1?rust:iron,STEEL)
 for(let j=0;j<h;j+=4)box(x,j,1.66,5.71,.52,3,0x9a8371)
 box(x,h+1.1,-1,w*.71,2.3,7.5,0xa8a590)
 tree(x,h+2,-2,9,k>0,1)
 for(let j=0;j<3;j++){ivy(x+range(-2.,2.),h+1.95,3.2,range(5,h*.77),1.4);bush(x+range(-2.,2.),h+2,1,1.9)}
 }
 for(let i=0;i<8;i++)box(0,i*h/8,-w*.86,2*w,.91,w*1.45,0x676356)
 box(0,h+.5,-3,2*w,1,4,rust,STEEL)
 for(let i=0;i<32;i++){
 let dx=range(-.56,.56)*w;
 box(dx,h*.5,.75+range(.05,.35),range(.074,.39),h*1.001,.21,tint(0xf4ffff,range(.71,1)),CASCADE)
 }
 })
}
function reclaim(x,z,w,d,H){
 let state=seed;
 place([0,0,0],I,()=>{
 for(let sign of [-1,1]){
 for(let i=0;i<4;i++){
 let u=range(-.45,.45)*w,y=range(6,H*.72),r=range(1.2,4.45),b=d*.5;
 if(chance(.26))continue;
 box(u,y,b+.45,r+2,1.18,3.29,0x726859);
 for(let j=0;j<3;j++)bush(u+range(-r,r)*.5,y+.42,b+1.2,range(1,r),pick(leaf),5)
 for(let j=0;j<3;j++)ivy(u+range(-r,r)*.51,y+.44,b+2.15,range(2,18),range(.52,1.42))
 }
 if(Math.hypot(x,z)<174){
 let u=sign*(w*.5-.46),H0=H*range(.32,.82);
 for(let j=0;j<4;j++)box(u+sign*j*.46,H0*.5,d*.44,.24,H0,.32,j==3?rust:iron,STEEL);
 for(let j=0;j<H0;j+=4)box(u+sign*.67,j,d*.44,2.6,.17,.65,iron,STEEL)
 for(let j=0;j<4;j++){
 let y=range(.11,.6)*H;
 let dz=range(-.35,.35)*d;box(u+sign*2,y,dz,4,1.27,6,0x827b68);
 ivy(u+sign*3.7,y+.62,dz,range(2,11),1.48)
 }
 }
 }
 })
 seed=state
}
function smallGrowth(){
 // Decorate visible sides of foliage with clusters of smaller voxels.
 let clusters=[];
 // Use the original cell insertion order even when a train is in a separate draw batch.
 for(let key of plantOrder){
 let b=bins.get(key);if(!b)continue;
 let a=b.items;
 for(let i=0;i<a.length;i+=14){
 if(a[i+13]!=LEAF)continue;
 let x=a[i],y=a[i+1],z=a[i+2],s=Math.hypot(a[i+3],a[i+4],a[i+5]);
 if(s<.45||z<-240||Math.abs(x)>130)continue;
 let n=(Math.abs(x)<48&&z>-80&&z<80?5:Math.abs(x)<90?2:1);
 let h=Math.hypot(...a.slice(i+6,i+9)),d=Math.hypot(...a.slice(i+9,i+12));
 for(let j=0;j<n;j++){
 let dx=range(-.61,.61),dy=range(-.37,.56),dz=range(-.63,.63);
 if(j%3==0)dy=.51;else if(j%3==1)dz=pick([-1,1])*.497;else dx=pick([-1,1])*.51;
 let k=s*range(.112,.41);
 clusters.push([b.retired?.has(i)?1:0,x+dx*s,y+dy*h,z+dz*d,k*range(.7,1.48),k*range(.53,1.34),k*range(.78,1.32),tint(a[i+12],range(.56,1.17)+dy*.28),LEAF])
 }
 }
 }
 const retiredCluster={clip:()=>true};
 for(let [e,...v] of clusters){cutSet=e?retiredCluster:null;box(...v)}cutSet=null;
}
function roots(){
 for(let i=0;i<178;i++){
 let k=pick([-1,1]),x=k*range(25,93),z=range(-116,60),r=range(1,3.78);
 if(abs(x)<35&&z>-7&&z<18)continue;
 let h=range(1,8);
 box(x,h*.5-1,z,r*1.57,h+2,r*1.24,0x565646);
 bush(x,h,z,r);
 if(chance(.58))tree(x,h,z,range(4,12),chance(.052),1)
 if(chance(.7))ivy(x,h,z+r*.68,h,1.19)
 }
 for(let i=0;i<330;i++){
 let x=range(-20,21),z=range(58.7,62.1);
 if(x>5&&x<13)continue;
 let y=range(11.29,12.11),h=range(.21,.94);
 box(x,y-.33,z,.057,h+.7,.046,pick(leaf),MOSS);
 if(chance(.38))box(x,y+h*.5,z,.14,.104,.15,pick([0xffce49,0xf68a2d,0xeac486]),PAINT)
 }
}
// Traces of the railway: markers and maintenance equipment. The light is shared by water and ground.
function signal(x,y,z,a){
 place([x,y,z],yaw(a),()=>{
 box(0,2.26,0,.2,4.68,.2,iron,STEEL);
 box(0,1.06,0,.36,2.1,.34,0x9c8c6d,STEEL);
 box(0,4.17,0,.92,2.16,.42,0x2c3130,STEEL);
 box(0,4.17,.24,.72,2.03,.29,0x18181a,STEEL);
 for(let j=0;j<3;j++){
 box(0,3.56+j*.61,.44,.42,.42,.21,j==2?0xff3309:0x3b3830,j==2?LAMP:GLASS);
 box(0,3.85+j*.61,.5,.59,.08,.67,dark,STEEL)
 }
 box(0,2.2,.18,.87,.72,.07,bone,PAINT);digits(0,2.2,.232,.063,'17',iron);
 for(let i=0;i<10;i++)box(.24,.37+i*.43,-.21,.56,.04,.06,rust,STEEL);
 box(.5,2.31,-.21,.07,4.38,.07,rust,STEEL)
 })
}
function aged(){
 passage([-81,42,-78],.24,74,true);
 passage([80,35,-90],.13,58);
 passage([-7,57,-249],.22,168,true);
 passage([95,68,15],-1.13,122,true);
 passage([-9,83,198],-.24,197,true);
 for(let j=0;j<7;j++){
 cable([-50,43+j*.53,26],[63,51+j*.16,-2],range(9,24),.064);
 cable([62,51+j*.16,-2],[82,65,-79],range(4,17),.078);
 cable([-58,67,-30],[-49,48,-100],range(7,22),.119)
 }
 weir(-38,-63,29,11,-.69);weir(38,-105,38,9,.92);weir(20,-178,22,14,.54);
 roots();
 signal(1.5,11.21,60.27,-.34);
 place([0,0,-48],yaw(.39),()=>{
 signal(-16.6,16.85,3.89,-.49);signal(22.6,16.91,4.22,.39);
 for(let i=0;i<146;i++){
 let z=range(3.1,5.44),x=range(8,50);
 box(x,17.18,z,.11,range(.3,1.25),.095,pick(leaf),LEAF);
 if(chance(.31))box(x,17.64,z,.23,.22,.16,0xffb346,PAINT);
 }
 for(let i=0;i<7;i++)cable([28,24,2.9],[48,range(17.56,20),3.19],range(.4,2),.04)
 });
 // Fractured pylon. The upper section slipped towards the river.
 place([-55,0,-194],yaw(-.24),()=>{
 for(let i=0;i<7;i++)box((i-3)*4,23,0,4,range(41,57),19,pick(stone));
 place([0,43,0],roll(-.319),()=>{
 for(let i=0;i<7;i++){
 let x=(i-3)*4,h=120-i*6+range(-8,11);
 box(x,h*.5,0,4,h,18,0x776b59,WINDOW);
 for(let j of [-1,1]){
 box(x-1.65,h*.5,9.22*j,.68,h,1.44,bone);
 if(i%3==1)box(x,h*.39,j*10,1.24,h*.8,2.72,rust,STEEL)
 }
 box(x,h+.37,0,3.7,1.43,19.1,bone);
 if(chance(.65))tree(x,h,2,8,false,1);
 if(chance(.64))mast(x,h,4,range(6,13));
 for(let j=1;j<h/4;j++){
 box(x,j*4,0,4.08,j%4==1?1.35:.5,j%4==1?21.5:20.3,pick(stone))
 if(chance(.093))ivy(x,j*4,11,range(3,17),1.8)
 }
 }
 })
 })
 smallGrowth()
}

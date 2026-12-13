// Hierarchical voxel scene. Static oriented blocks are packed by cell and projected scale.
const CON=0, STEEL=1, WINDOW=2, LEAF=3, GLASS=4, LAMP=5, TRUNK=6, CASCADE=7, SPRAY=8, MOSS=9, PAINT=10, RED=11, BEACON=12, ROAD=13, SKYLINE=14;
const stone=[0xb9b19e,0x918d7d,0xb6b3a4,0x9da19a,0xa39582,0xadab97,0x797d78,0x928676],
iron=0x48423c,rust=0x99502e,dark=0x303834, bone=0xd5c7a7,verm=0xdf3b14,
leaf=[0x91a83c,0x4f8326,0x396e3b,0x61983b,0x9fac3c,0x356042,0x7b9f51,0x467642],
autumn=[0xcf570c,0xaf320f,0x932607,0xc97113],mistSources=[];
// The unmodified generators retain the v0.7 random sequence. Only the
// objects cut by a demolition volume need an alternate representation.
let edition=0,cutSet=null,meshProxy=false;
const bins=new Map(),plantOrder=new Set();let count=0,towers=0,trees=0,origin=[0,0,0],basisM=I,farLevel=0;
function place(p,m,fn){const a=origin,b=basisM;origin=add(a,apply(b,p));basisM=compose(b,m);fn();origin=a;basisM=b}
function put(x,y,z,w,h,d,c,m=0,axes=basisM){
 if(w<=0||h<=0||d<=0)return;
 let replace=cutSet&&!carProxy&&cutSet.clip(x,y,z,w,h,d,c,m,axes,adding);
 if(adding){
  let e=edition;if(replace)edition=1;
  packDetail(x,y,z,w,h,d,c,m,axes);edition=e;return
 }
 if(carProxy)proxyCount++;
 let longest=Math.max(w,h,d),mid=Math.max(Math.min(w,h),Math.min(w,d),Math.min(h,d));
 let lod=farLevel|| (longest>=6||mid>2?0:longest>1.8||mid>.63?1:longest>.58?2:3);
 let cell=lod>=2?20:64;let key=edition*1e9+(carProxy?1e8:0)+(floor(x/cell)+100)*100000+(floor(z/cell)+100)*100+floor(y/cell)*5+lod,bin=bins.get(key);
 if(!bin){plantOrder.add(carProxy?key-1e8:key);bin={edition,proxy:carProxy,items:[],min:[1e5,1e5,1e5],max:[-1e5,-1e5,-1e5],lod};bins.set(key,bin)}
 let a=axes[0],b=axes[1],e=axes[2];
 if(meshProxy)(bin.mesh??=new Set()).add(bin.items.length);
 if(replace)(bin.retired??=new Set()).add(bin.items.length);
 bin.items.push(x,y,z,a[0]*w,a[1]*w,a[2]*w,b[0]*h,b[1]*h,b[2]*h,e[0]*d,e[1]*d,e[2]*d,c,m);
 let p=[x,y,z];for(let i=0;i<3;i++){let r=.5*(abs(a[i]*w)+abs(b[i]*h)+abs(e[i]*d));bin.min[i]=Math.min(bin.min[i],p[i]-r);bin.max[i]=Math.max(bin.max[i],p[i]+r)}
 count++;
}
function box(x,y,z,w,h,d,c,m=0){
 let a=basisM[0],b=basisM[1],e=basisM[2];
 put(origin[0]+x*a[0]+y*b[0]+z*e[0],origin[1]+x*a[1]+y*b[1]+z*e[1],origin[2]+x*a[2]+y*b[2]+z*e[2],w,h,d,c,m);
}
function beam(p,q,w,d,c,m=STEEL){
 let v=sub(q,p),u=norm(v),r=norm(cross(u,abs(u[2])>.96?I[0]:I[2]));
 put(...add(origin,apply(basisM,mix3(p,q,.5))),w,Math.hypot(...v)+w*.25,d,c,m,compose(basisM,[r,u,cross(r,u)]))
}
function cable(p,q,k,t=.053,c=dark,N=16){
 if(typeof captureCable==='function'&&!cutSet&&(edition===2||Math.hypot(...sub(p,q))>32&&p[1]===23.82)){
  captureCable(p,q,k,t,c,N);return
 }
 let a=p;for(let i=1;i<=N;i++){let f=i/N,b=mix3(p,q,f);b[1]-=4*k*f*(1-f);beam(a,b,t,t,c);a=b}
}
function pole(x,y,z,h=9){
 box(x,y+h/2,z,.24,h,.24,iron,STEEL);
 for(let dy of [h-.18,h-1.36]){box(x,y+dy,z,3.36,.13,.16,rust,STEEL);for(let dx of [-1.48,-.85,.85,1.48])box(x+dx,y+dy+.18,z,.16,.36,.16,bone,GLASS)}
 beam([x-1.6,y+h-.18,z],[x,y+h-1.95,z],.07,.07,iron);beam([x+1.6,y+h-.18,z],[x,y+h-1.95,z],.07,.07,iron)
}
function bush(x,y,z,r,c=pick(leaf),n=6){
 for(let j=0;j<n;j++){
 let u=range(-.8,.8),v=range(-.72,.72),s=r*range(.4,1.16);
 box(x+u*r,y+r*(.22+range(-.16,.49)-.17*(u*u+v*v)),z+v*r,s,s*range(.4,1.1),s*range(.6,1.25),tint(c,range(.7,1.24)),LEAF)
 }
}
function tree(x,y,z,h,red=false,detail=1){
 trees++;
 let pal=red?autumn:leaf,c=pick(pal),lean=range(-.13,.13)*h,step=h/21;
 beam([x,y-.45,z],[x+lean,y+h*.78,z],h*.064,h*.061,0x443323,TRUNK);
 let n=detail==2?12:detail?7:3;
 for(let j=0;j<n;j++){let a=j*2.4+z,b=j/n,r=h*(.31-.23*b)*range(.68,1.34),bx=x+lean+cos(a)*r,bz=z+sin(a)*r,by=y+h*(.53+.41*b+range(-.08,.06));
 if(detail)beam([x+lean*.54,y+h*(.28+b*.34),z],[bx,by,bz],step*.62,step*.6,0x513623,TRUNK)
 let co=tint(chance(.22)?pick(pal):c,.83+.33*b);
 bush(bx,by,bz,h*(.194-.063*b)*(detail?1:1.43),co,detail==2?13:detail?6:3);
 if(detail==2)for(let i=0;i<10;i++)box(bx+range(-.21,.21)*h,by+range(-.08,.16)*h,bz+range(-.19,.19)*h,step*range(.3,1.72),step*.61,step*range(.63,2.27),tint(co,range(.7,1.45)),LEAF)
 }
}
function ivy(x,y,z,h,w=1,c=pick(leaf)){
 for(let i=0;i<5;i++){let l=h*range(.17,1),s=w*range(.06,.36),dx=x+range(-w,w);
 box(dx,y-l*.48,z,s,l,s*.75,tint(c,range(.48,1)),MOSS);
 for(let j=0;j<3;j++)box(dx+range(-s,s),y-rand()*l,z+s*.36,s*range(.8,2.2),s*range(1,3),s*1.1,tint(c,range(.62,1.3)),LEAF)
 }
}
function mast(x,y,z,h){
 box(x,y+h*.5,z,h*.032,h,h*.032,rust,STEEL);box(x,y+h*.22,z,h*.085,h*.45,h*.085,iron,STEEL)
 for(let i=0;i<3;i++)box(x,y+h*(.52+.109*i),z,h*(.26-.06*i),.16,.32,dark,STEEL);
 box(x,y+h,z,.48,.54,.48,0xff2908,BEACON)
}
const glyphs={'0':['01110','11011','11011','11011','11011','11011','01110'],'1':['01100','11100','01100','01100','01100','01100','11110'],'7':['11111','11111','00011','00110','00110','01100','01100'],'2':['11110','00011','00011','01110','11000','11000','11111'],'4':['00111','01111','11011','11011','11111','00011','00011'],'8':['01110','11011','11011','01110','11011','11011','01110']};
function digits(x,y,z,s,str,c=bone){
 for(let k=0;k<str.length;k++)glyphs[str[k]].forEach((row,j)=>{for(let i=0;i<5;i++)if(row[i]=='1')box(x+(i-2+(k-(str.length-1)/2)*6)*s,y+(3-j)*s,z,s*1.002,s*1.002,s*.12,c,PAINT)})
}
function crown(x,y,z,w,d,detail){
 let n=detail?int(3,7):2;
 for(let a=0;a<n;a++){
 let u=x+range(-.36,.36)*w,v=z+range(-.34,.34)*d,h=range(1.4,6);
 box(u,y+h*.5,v,range(2,6),h,range(2,5),pick(stone));
 if(chance(.32))mast(u,y+h,v,range(6,19))
 }
}
function backdrop(x,z,w,d,h,depth){
 towers++;let c=pick(stone);
 place([x,0,z],yaw(pick([0,0,.08,-.14,.29])),()=>{
 let top=h*range(.62,.91);
 box(0,top*.5-1,0,w,top+3,d,c,SKYLINE);
 for(let i=0;i<(depth?4:2);i++){
 let dx=range(.24,.63)*w,dz=range(.5,1.04)*d,H=range(.89,1.18)*h;
 box(range(-.38,.38)*(w-dx),H*.5,range(-.5,.5)*(d-dz),dx,H,dz,tint(c,range(.75,1.24)),SKYLINE)
 if(depth&&chance(.6))box(0,H+5,0,2,21,2,iron)
 }
 if(depth){
 let g=range(-.4,.4)*w;
 box(g,top*.52,d*.49,w*.15,top*1.08,3,chance(.3)?rust:tint(c,.72));
 if(chance(.45))mast(0,h,0,range(20,47));
 for(let i=1;i<5;i++)box(0,top*i*.2,0,w+1,1.4,d+1,tint(c,1.1));
 }
 })
}
// Carve a jagged volume from a shell. Floor plates, spandrels and broken supports remain separate.
function ruin(x,z,nx,nz,levels,a=0,detail=1,style=0){
 towers++;const s=4,w=nx*s,d=nz*s,h=levels*s,C=pick(stone),trim=tint(C,range(.85,1.28)),glass=pick([0x526568,0x486060,0x334846,0x525954]),green=pick(leaf);
 place([x,0,z],compose(yaw(a),roll(x==60?.166:x==-68?-.117:x==81?.071:x==-62?.081:0)),()=>{
 if(detail&&typeof planRuin==='function')cutSet=planRuin(x,z,w,d,h);
 if(detail)reclaim(x,z,w,d,h);
 let cut=pick([-1,1]),steep=range(.21,.7),top=[],max=0;
 for(let i=0;i<nx;i++){
 let j=cut>0?i:nx-1-i;
 top[i]=Math.max(1,levels-floor(Math.max(0,(j/nx-.27))*levels*steep)-int(0,Math.max(1,floor(levels*.09))));
 max=Math.max(top[i],max)
 }
 if(cutSet)quarries[quarries.length-1].roof=top;
 // Core walls with exposed ends.
 for(let i=0;i<nx;i++){
 let t=top[i]*s,u=(i+.5)*s-w/2;
 box(u,t*.5-2,0,s+.01,t+2,d-7,tint(C,range(.54,.82)),WINDOW);
 if(detail||chance(.45)){let p=range(-.25,.25)*d;
 box(u,t+range(-1,1),p,s*range(.4,1.1),range(2,6),range(3,9),C);
 if(chance(.42))tree(u,t-.5,p,range(4,10),chance(.06),0)
 }
 }
 let shaft=-cut*(w/2-3);box(shaft,max*2,0,5,max*4+4,d+1,trim);
 if(detail){crown(shaft,max*4+2,0,5,d,1)}
 for(let face=0;face<4;face++){
 let N=face%2?nz:nx,L=face%2?w:d,H=face===1?top[nx-1]:top[0],notch=range(.15,.9)*N,cy=range(.34,.9)*max,R=range(.14,.42)*N;
 place([0,0,0],yaw(-face*PI/2),()=>{
 let limit=face%2?H:max;
 if(face%2)box(0,H*2-.5,L/2-1.7,N*s-6,H*s+1,2.5,glass,WINDOW);
 for(let i=0;i<N;i++){
 let u=(i+.5-N/2)*s,t=face%2?H:top[face==0?i:N-1-i],j0=clamp(floor(cy-Math.sqrt(Math.max(0,R*R-(i-notch)**2))*1.2-rand()),0,t),j1=clamp(Math.ceil(cy+(cy-j0)*.83+rand()),0,t);
 if(abs(i-notch)>R)j1=j0=t;
 let wall=style==1?i%4==0:style==2?i%3==0:chance(.18);
 let cc=tint(trim,range(.86,1.07));
 for(let [lo,hi] of [[0,j0],[j1,t]]){
 if(hi<=lo)continue;
 extra(()=>facade(u,L/2,lo,hi,wall,cc,style,detail));
 let height=(hi-lo)*s;
 box(u,(lo+hi)*2,L*.5-(wall?.32:1),s-.01,height,wall?1.3:.7,wall?cc:glass,wall?CON:WINDOW);
 if(!wall||style==1)box(u-s*.5,(lo+hi)*2,L*.5-.32,style==2?1.16:.47,height,1.32,cc);
 }
 if(j1>j0&&chance(.6))box(u-2,2*(j0+j1),L/2-1,.39,(j1-j0)*4,1,iron,STEEL)
 if(j1>j0&&detail){
 extra(()=>fracture(u,j0*4,L/2,cc,j1-j0));
 for(let j=j0;j<j1;j++)if(chance(.6)){
 box(u,j*s,L/2-2.3,4,.54,range(2,5),cc);
 if(chance(.27))bush(u,j*s+.15,L/2-.4,1.64,green);
 }
 for(let j=0;j<4;j++)box(u+range(-1.8,1.8),j0*s+rand()*.35,L/2-1,range(.38,1.6),range(.5,3.1),2,C)
 }
 if(detail&&chance(.44))ivy(u,t*s,L/2+.8,range(2,14),1.5,green)
 if(chance(.67))box(u,t*s-.15,L/2-1.7,s,.65,4.65,trim);
 if(detail&&chance(.47))bush(u,t*s,L/2-1,2.5,green,5)
 if(chance(.34))box(u-1.1,t*s+1,L/2-.73,.26,range(2,7),.33,iron,STEEL)
 }
 for(let j=1;j<=limit;j+=detail?1:2){
 let a=0,b=N;
 if(!(face%2)){
 while(a<N&&top[face?N-1-a:a]<j)a++;
 while(b>a&&top[face?N-b:b-1]<j)b--;
 }
 if(a>=b)continue;
 let balcony=style==2||j%5==0;
 let hole=abs(j-cy)<R&&j>1?floor(Math.sqrt(R*R-(j-cy)**2)):0;
 let span=(lo,hi)=>{
 if(lo>=hi)return;
 let u=(lo+hi-N)*2;
 box(u,j*4-.36,L/2-.93,(hi-lo)*4+.15,balcony?1.02:.62,balcony?4.47:2.76,trim);
 if(balcony&&detail){
 box(u,j*4+.65,L/2+1.13,(hi-lo)*4,.17,.21,iron);
 if(chance(.47)){let v=range(lo,hi)*4-N*2;bush(v,j*4+.06,L/2+1,1.8,green);ivy(v,j*4,L/2+1.4,range(3,9),1.2,green)}
 }
 };
 if(hole){span(a,Math.min(b,floor(notch)-hole));span(Math.max(a,floor(notch)+hole),b)}else span(a,b)
 }
 if(detail){
 let u=range(-.37,.37)*N*4,f=limit*range(2.1,3.75);
 for(let j=0;j<3;j++)box(u+j*.44,f*.5,L/2+1.04,.21,f,.27,j?iron:rust,STEEL)
 for(let j=0;j<f;j+=4)box(u+.44,j,L/2+.91,1.58,.18,.74,iron,STEEL)
 }
 })
 }
 })
 cutSet=null
}
// The old intake towers, a pair of hollow pylons linked by service galleries.
function intake(){
 place([-111,0,-356],yaw(.24),()=>{
 for(let side of [-1,1]){
 let h=side<0?251:202;
 place([side*38,0,0],side<0?roll(.025):roll(-.085),()=>{
 let c=side<0?0xc9b599:0xb0a795;
 for(let i=0;i<7;i++){
 let x=(i-3)*7,t=h-(side<0?6-i:i)*range(3,7)-int(0,7);
 box(x,t/2,0,7,t,55,tint(c,range(.7,1)),WINDOW);
 for(let j of [-1,1]){
 box(x-2.65,t/2,28*j,1.85,t,5,c);
 box(x,t/2,28*j,.55,t,4,iron,STEEL)
 }
 box(x,t+range(1,7),0,4,17,range(6,24),c);
 mast(x,t+8,range(-15,15),range(9,29))
 if(chance(.68))tree(x,t,-7,9,false,0)
 }
 for(let i of [-1,1])for(let k=0;k<5;k++){
 let t=h-range(16,57),z=11*k-22;
 box(i*24.5,t*.5,z,5,t,10,c);box(i*27,t*.5,z,1,t,3,rust);
 }
 for(let i=0;i<18;i++){let y=i*11+6;
 if(y>h-29)break;
 box(0,y,0,56,1.5,61,c);
 if(i%3==0){box(0,y+1,0,58,1.2,64,iron,STEEL);for(let k=0;k<4;k++)bush(range(-24,24),y+2,30,range(3,6))}
 }
 box(-8*side,h*.43,31,12,h*.86,7,c);
 box(-7*side,h*.4,35,2,h*.78,2,0xb64923,STEEL);
 box(0,h-48,37,29,34,3,0xa64221,PAINT);digits(0,h-48,38.8,2,'0'+(side<0?'7':'8'));
 for(let i=0;i<22;i++)box(range(-15,14),h-66,37,range(.18,1.9),range(1,30),2.85,0x865137,STEEL);
 for(let k=0;k<12;k++){
 let x=range(-24,24),t=range(32,117);
 box(x,t/2,34,range(4,11),t,range(7,18),pick(stone));
 }
 })
 }
 for(let y of [47,76,143,152]){
 box(3,y,0,61,y==143?6:2,26,iron,STEEL);
 box(4,y,13,60,1.6,2,rust,STEEL);
 }
 for(let k=0;k<7;k++)beam([-22+k*7,142,12],[-15+k*7,152,12],1.2,1.2,iron);
 for(let k=0;k<6;k++)cable([-21,188+k*2,22],[35,158+k*3,24],range(17,56),range(.23,.64))
 for(let k=0;k<8;k++)cable([-41,183,k*3],[0,85,-82],range(14,40),.38)
 })
}
function car(x,y,z,tip,id){
 place([x,y,z],roll(tip),()=>{
 extra(()=>coach(id));carProxy=true;
 box(0,.64,0,18.8,.83,3.28,iron,STEEL);
 box(0,1.53,0,19.2,1.32,3.36,0xca2911,RED);
 box(0,2.75,0,19.08,1.26,3.25,0x233030,GLASS);
 box(0,3.51,0,19.16,.38,3.35,0xe23b13,RED);
 box(0,3.84,0,19.18,.33,3.21,0x9e9280,STEEL);
 box(0,4.06,0,18.76,.19,2.82,0x696862,STEEL);
 for(let k of [-1,1]){
 box(0,1.98,k*1.7,19.16,.19,.036,0xffd689,PAINT);
 box(0,1.65,k*1.7,19.16,.073,.043,bone,PAINT);
 for(let i=-9;i<=9;i++){
 let door=abs(i)==6||i==0;
 box(i,2.76,1.645*k,door?.47:.128,1.21,.074,0xbf2d0c,RED);
 if(door){
 box(i,1.61,k*1.729,1.53,1.23,.077,0xad321a,RED);
 for(let dx of [-.8,0,.8])box(i+dx,2.23,k*1.775,.044,2.54,.065,dark,STEEL)
 }
 }
 for(let u of [-6.3,6.3])box(u,.43,k*1.2,3.28,.8,.64,0x282929,STEEL)
 for(let u of [-1,0,1])box(k*9.55,2.71,u*1.43,.14,1.42,.15,0xe5421b,RED)
 for(let u of [-1,1]){
 box(k*9.66,1.69,u*1.19,.22,.41,.41,dark,STEEL);
 box(k*9.79,1.69,u*1.19,.08,.25,.29,id==0?0xffb972:bone,id==0?LAMP:GLASS)
 }
 box(k*9.64,1.05,0,.27,.36,3.48,0xc1b79a,STEEL)
 for(let i=0;i<2;i++){
 let u=k*(3+i*3.52);
 box(u,4.29,0,2.68,.41,1.98,0x968678,STEEL);
 for(let j=0;j<6;j++)box(u-1+j*.39,4.5,0,.19,.12,1.5,dark,STEEL)
 }
 }
 digits(-4.48,1.39,1.728,.087,'12',bone);
 carProxy=false;
 for(let i=0;i<11;i++){let u=range(-8,9);bush(u,4.11,range(-1.2,1),range(.3,1.25),pick(leaf));if(chance(.33))ivy(u,4,1.84,range(.7,3.7),.67)}
 if(id==1)tree(-4,4,.2,5,true,2)
 })
}
function railbridge(){
 place([0,0,-48],yaw(.39),()=>{
 for(let p of [-86,-54,-22,19,51,83]){
 box(p,1.2,0,7.4,4.4,12.4,0x605f51);
 box(p,8,0,4.7,14,9,pick(stone));
 for(let k of [-1,1]){
 box(p+k*2.12,8,.26,.87,14,10.16,0xa49a84);
 box(p+k*2.6,13,0,1.45,4.9,9.42,0xb4ac9d);
 for(let i=0;i<4;i++)box(p+k*(3.3+i*1.15),11+i*1.02,0,1.34,5-i*.21,8.6,0x827a6b);
 if(p===19&&k===-1||p===-22&&k===1)cutSet={clip:()=>true};
 beam([p+k*2,7.7,4.27],[p+k*13,15.8,4.27],.67,.66,rust);
 cutSet=null
 }
 box(p,14.66,0,13,1.32,10.26,0xa19987);
 box(p,7,4.67,3.14,4.66,.23,0x773f26,PAINT);
 digits(p,7,4.84,.226,p<0?'17':'18')
 for(let k=0;k<10;k++)bush(p+range(-3,3),3.36,range(3.7,6.3),range(.5,2.37))
 for(let k=0;k<6;k++)ivy(p+range(-4,4),14.71,5.17,range(2,11),1.1);
 }
 if(typeof planDeck==="function")cutSet=planDeck();
 for(let side of [-1,1]){
 let L=side<0?13:9,W=102-L,x=side*(L+W*.5);
 for(let j=0;j<6;j++){let a=range(-3,3);box(x+side*a/2,15.76,j*1.7-4.25,W-a,1.85,1.74,pick(stone))}
 for(let z of [-5.1,5.1]){
 box(x,15.53,z,W,1.6,.28,0x6d4930,STEEL);
 for(let y of [14.77,16.34])box(x,y,z,W,.19,.61,0xa54d22,STEEL)
 box(x,16.8,z,W,.62,.59,bone);
 for(let y of [17.38,17.94])box(x,y,z,W,.083,.087,iron,STEEL)
 }
 for(let z of [-2.21,-.82,1.1,2.56])box(x,17,z,W+2,.2,.19,0x7c6352,STEEL)
 for(let k=L;k<102;k++){
 for(let z of [-1.5,1.83])box(k*side,16.8,z,.35,.26,2.78,iron,TRUNK)
 if(k%2==0)for(let z of [-5.1,5.1])box(k*side,17.48,z,.12,1.17,.12,iron,STEEL)
 if(k%3==0)box(k*side,15.57,5.36,.22,1.6,.28,rust,STEEL)
 if(chance(.68)){let z=range(3,5.6),r=range(.45,1.74);bush(k*side,16.98,z,r);if(chance(.24))ivy(k*side,17.2,5.56,range(1.5,7),r)}
 if(chance(.35))bush(k*side,17,-3,range(1,2.45))
 }
 for(let i=0;i<34;i++){
 let p=side*(L+range(-1,2)),z=range(-5,5);
 const start=[p,range(15,16.7),z],end=[p-side*range(1,5),range(12.5,16.8),z];
 // Keep v0.1 debris for comparisons. Bend intruding rebars below the carriage sill.
 carProxy=side>0&&abs(z-.55)<1.79&&Math.max(start[1],end[1])>15.95;
 beam(start,end,.09,.09,iron);
 if(carProxy)extra(()=>beam([p,15.57,z],[end[0],Math.min(15.18,end[1]),z],.067,.065,rust));
 carProxy=false;
 }
 for(let i=0;i<24;i++)box(side*(L+range(-2,3)),15.86,range(-5,5),range(.6,2.2),range(.7,2.48),1.2,pick(stone))
 }
 cutSet=null;
 for(let x of [-70,-41,-19,26,52,79]){
 for(let z of [-4.7,4.7]){
 for(let dx of [-.26,.26])box(x+dx,20.67,z,.17,8.18,.21,iron,STEEL);
 for(let j=0;j<6;j++)beam([x-.26,17+j,z],[x+.26,18+j,z],.08,.08,rust)
 }
 box(x,24.72,0,.57,.42,10.05,rust,STEEL);
 for(let z of [-2.1,1.9])box(x,24.22,z,.22,1.25,.21,bone,GLASS)
 }
 for(let [a,b] of [[-70,-41],[-41,-19],[-19,26],[26,52],[52,79]]){
 for(let z of [-2.1,1.9,4.68])cable([a,23.82,z],[b,23.82,z],a==-19?range(8,17):range(.5,1.9),.055)
 }
 for(let j=0;j<6;j++){
  if(j!==2&&j!==5)cutSet={clip:()=>true};
  cable([-14,15,4-j],[10,15.1,3.8-j],range(4,12),range(.074,.156));
  cutSet=null
 }
 car(12.9,16.26,.55,.102,0);car(32.66,17.19,.55,0,1);car(52.5,17.19,.55,0,2);
 cutSet={clip:()=>true};tree(-22,16.73,2,10,false,2);cutSet=null;tree(-35,16,-2,6,true,1);
 for(let i=0;i<190;i++){let x=range(-53,-13);box(x,17,range(-4,4),range(.15,.92),range(.2,1.1),range(.36,1.44),pick(stone))}
 })
}
function fall(x,z,h,w,a){
 place([x,0,z],yaw(a),()=>{
 box(0,h/2-1.4,-w*.77,w*1.45,h+2,w*1.35,0x495048);
 box(0,h-1,-w*.64,w*1.74,1.19,w*1.25,0x978578)
 for(let i=0;i<22;i++){
 let dx=range(-.5,.5)*w;
 box(dx,h*.5,range(-.16,.46),range(.18,.17*w),h+rand()*.72,.63,tint(0xcaf6ec,range(.68,1.02)),CASCADE)
 }
 for(let i=0;i<70;i++)box(range(-.56,.56)*w,range(.1,1.9),range(.01,2.19),range(.25,1.6),range(.42,2.31),range(.25,1.8),0xddffff,SPRAY)
 for(let dx of [-.66,.66]){tree(dx*w,h,-1,7,false,1);ivy(dx*w,h,.44,h*.69,1.45)}
 })
 mistSources.push([x,z,h,w])
}
function bank(x,z,w,d,h,n){
 box(x,h/2-2,z,w,h+3,d,0x605c4c);
 for(let i=0;i<n;i++){
 let dx=range(-.55,.55)*w,dz=range(-.55,.55)*d,k=clamp(1.28-Math.max(abs(dx)/w,abs(dz)/d)*1.69);
 let t=h*(k+range(-.36,.4)),r=range(.7,4);
 if(t<.2)continue;
 box(x+dx,t*.5-1,z+dz,r,t+2,r*range(.78,1.57),pick(stone));
 if(chance(.72))bush(x+dx,t,z+dz,r*.8,pick(leaf),4);
 if(chance(.079))tree(x+dx,t,z+dz,range(4,14),chance(.08),1)
 }
}
function makeCity(){
 // Broken skyline. Distant blocks are still geometry, visible in reflections.
 for(let i=-19;i<=19;i++)for(let j=-22;j<=16;j++){
 let x=i*62+range(-13,13),z=j*62+range(-13,13),R=Math.hypot(x,z+60);
 if(R<390||R>1350||chance(.18))continue;
 let h=range(45,173)*(.79+.44*cos(i*.66+j*.32))*(chance(.1)?1.76:1);
 if(abs(x+115)<90&&z>-560&&z<-300)continue;
 if(z<0&&x>0&&x/(-z)<.51)h*=.56;
 backdrop(x,z,range(21,56),range(24,58),h,R<660)
 }
 for(let i=-7;i<=7;i++)for(let j=-9;j<=5;j++){
 let x=i*47+range(-4,4),z=j*47+range(-5,5),R=Math.hypot(x,z+60);
 if(R<180||R>405||abs(x)<46&&z<200||abs(x+114)<103&&z<-256||chance(.16))continue;
 let h=range(28,146)*(1+.26*sin(i*.9+j));
 if(z<0&&x>=0&&x/-z<.6)h*=.51;
 if(R>273||chance(.31))backdrop(x,z,range(26,39),range(22,41),h,1);
 else ruin(x,z,int(5,9),int(5,9),floor(h/4),range(-.2,.2),0,int(0,2))
 }
 intake();
 for(let q of [[-54,35,9,8,14,.18,1,2],[-68,-9,8,7,29,.11,1,1],[-89,-64,9,10,21,-.12,1,0],[-62,-110,8,9,17,.31,1,2],[-102,-140,11,8,33,-.07,1,1],[-46,-189,6,8,12,-.17,1,0],[-118,-192,8,7,21,.04,1,1],[64,45,8,8,21,-.22,1,0],[81,4,7,9,33,.16,1,1],[84,-49,10,8,25,-.21,1,2],[60,-89,7,8,14,.09,1,0],[110,-116,8,9,37,.14,1,2],[59,-148,9,8,25,-.19,1,1],[19,-217,7,8,13,.19,1,0],[-107,55,7,8,32,-.19,1,1],[113,61,7,8,14,0,1,0],[9,105,6,8,18,.16,1,2],[-49,94,10,7,25,-.17,1,2]])ruin(...q)
 for(let i=0;i<21;i++){let x=pick([-1,1])*range(32,125),z=range(-227,71);bank(x,z,range(13,28),range(15,38),range(3,17),43)}
 bank(-50,-26,27,46,13,176);bank(59,-51,33,49,8,148);bank(-37,-144,29,56,11,97);
 fall(-38,-63,29,11,-.69);fall(38,-105,38,9,.92);fall(20,-178,22,14,.54);
 railbridge();
 shore();aged();
 extra(()=>{canopies();platform();wetland();place([0,0,-48],yaw(.39),trestle);finishingTouches()});
}
function shore(){
 bank(-31,26,26,48,5,130);bank(46,22,16,52,5,90);
 bank(5,83,74,33,11,140);
 for(let i=0;i<136;i++){
 let k=pick([-1,1]),x=range(12,45)*k,z=range(-166,84);
 let s=range(.48,2.75);box(x,0,z,s,s*.68,s*1.34,pick(stone));
 if(chance(.64))bush(x,.34*s,z,s*.94)
 }
 place([0,0,0],I,()=>{
 box(0,4.5,66,44,13,12,0x888675);box(0,10.96,66,45,.39,12.4,0x736856,ROAD);
 for(let x=-22;x<22;x+=1.4){
 box(x,11.3,60,1.32,.37,.54,bone);
 if(x<5||x>11){
 box(x,11.91,60,.085,1.32,.088,iron,STEEL);
 for(let y of [12.03,12.53])box(x+.67,y,60,1.45,.08,.08,rust,STEEL)
 }
 }
 for(let i=0;i<160;i++){
 let x=range(-22,22),z=range(59.8,63.2);
 if(x>4&&x<16)continue;
 box(x,11.1,z,range(.4,2.21),range(.4,1.88),range(.72,2.25),pick(stone));
 bush(x,11.66,z,range(.43,1.36),pick(leaf),6)
 }
 tree(-6,11.27,60.12,12.4,true,2);tree(-10,11.27,57.74,16,false,2);tree(21,11,61,13,false,2);
 pole(17.1,11,59.9,12);pole(-19.2,11,59.9,12)
 for(let i of [-1.4,-.84,.8,1.46]){cable([-19.2+i,23,60],[17.1+i,23,60],range(.8,1.55));cable([17.1+i,23,60],[32+i,14,13],range(2.3,4.2))}
 });
 for(let i=0;i<10;i++){
 let x=31+2.6*sin(i*.5),z=13-i*5;
 box(x,2,z,5,6,5.01,0x837968);box(x,5,z,5.41,.57,5.5,bone);
 if(i%3==0)tree(x,5,z,range(5.6,10),i==3,2);
 for(let k=0;k<13;k++)bush(x+range(-2.65,2.6),5.3,z+range(-2,2),range(.45,1.49))
 }
 pole(32,5,13,9);pole(31,5,-9,9);
 for(let i of [-1.4,-.84,.8,1.46])cable([32+i,14,13],[31+i,14,-9],range(.6,2))
}

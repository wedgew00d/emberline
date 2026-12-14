// A small analytic environment for the coach glass. Draw the silhouette
// of successive tiers of branches just once, with wraparound at tile edges.
function canopyTile(w,h){
 const sheet=document.createElement('canvas');
 sheet.width=w;sheet.height=h;
 const c=sheet.getContext('2d');
 let state=420196;
 const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
 c.lineCap='round';
 function branch(x,y,a,L,n){
  const dx=cos(a)*L,dy=sin(a)*L,bx=x+dx,by=y+dy;
  c.lineWidth=.75+.26*n*n;
  c.strokeStyle='#46392b';c.beginPath();c.moveTo(x,y);
  c.quadraticCurveTo(x+dx*.64+dy*.081,y+dy*.56-dx*.094,bx,by);c.stroke();
  if(n){
   for(let sign of [-1,1])branch(bx,by,a+sign*(.24+.73*rand()),L*(.52+.32*rand()),n-1);
   if(n<4&&rand()<.47)branch(bx,by,a-.19,L*.8,n-1)
  }else{
   for(let j=0;j<(bootProfile.lite?9:17);j++){
    const angle=rand()*TAU,d=rand()*L*1.51;
    c.beginPath();c.ellipse(bx+cos(angle)*d,by+sin(angle)*d,2+rand()*2,3+rand()*6,angle+.76,0,TAU);
    c.fillStyle=rand()<.12?'#96aa53':rand()<.45?'#364c36':'#122925';c.fill()
   }
  }
 }
 const initial=state;
 for(let k=-1;k<=1;k++){
  state=initial;c.setTransform(1,0,0,1,k*w,0);
  for(let j=0;j<4;j++)branch(j*138,20,1.7+rand()*.34,105+rand()*56,bootProfile.lite?4:6);
  branch(w*.8,h-5,-1.15,125,bootProfile.lite?4:6)
 }
 return new Uint8Array(c.getImageData(0,0,w,h).data.buffer)
}

// 512 texels / metre. Two independent periodic height fields in the weather
// array. RG encodes downhill slope, B height, A aggregate / oxide coverage.
function reliefTile(w,h,steel){
 let state=steel?0x82827:0xa75c3;
 const r=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
 const N=w*h,H=new Float32Array(N),mask=new Float32Array(N);
 const index=(x,y)=>(y&(h-1))*w+(x&(w-1));
 function field(sx,sy){
  const cols=w/sx,rows=h/sy,grid=Float32Array.from({length:cols*rows},r),out=new Float32Array(N);
  for(let y=0;y<h;y++){
   let t=y/sy,j=t|0,v=t-j;v*=v*(3-2*v);
   const a=j*cols,b=((j+1)%rows)*cols;
   for(let x=0;x<w;x++){
    let s=x/sx,i=s|0,k=(i+1)%cols,u=s-i;u*=u*(3-2*u);
    out[y*w+x]=mix(mix(grid[a+i],grid[a+k],u),mix(grid[b+i],grid[b+k],u),v)
   }
  }
  return out
 }
 const clump=field(64,64),chips=field(16,16),grit=field(4,4),drag=field(32,2),run=field(4,64);
 for(let i=0;i<N;i++){
  const noise=r()-.5;
  if(steel){
   const crust=.45*clump[i]+.29*chips[i]+.17*grit[i]+.09*run[i]+.063*noise;
   const bare=clamp((crust-.599)*42),rim=Math.max(0,1-abs(crust-.585)*30);
   mask[i]=bare;
   H[i]=.6-.31*bare+.206*rim+.057*(drag[i]-.5)+.043*(run[i]-.5)+
        (.047+.25*bare)*noise+.205*bare*grit[i]+.033*(grit[i]-.5)
  }else{
   H[i]=.27+.17*clump[i]+.11*chips[i]+.14*grit[i]+noise*.133;
   mask[i]=.37+.16*noise
  }
 }
 if(steel){
  // Narrow dragged scratches, with the raised burr kept on one side.
  for(let j=0;j<N/1160;j++){
   let x=r()*w,y=r()*h,l=7+floor(r()*r()*112),k=(r()-.5)*.32;
   for(let i=0;i<l;i++){
    const a=floor(x+i),b=floor(y+k*i),t=sin(PI*i/l)*(.22+.78*r());
    H[index(a,b)]-=.19*t;H[index(a,b+1)]+=.087*t
   }
  }
 }else{
  // Gravel fragments (sloped facets and recessed perimeters) and air voids.
  for(let j=0;j<N/37;j++){
   const x=floor(r()*w),y=floor(r()*h),pit=r()<.38;
   const radius=pit?1.2+3.8*r():1.6+13*Math.pow(r(),3);
   const breadth=radius*(.42+.55*r()),a=r()*TAU,c=cos(a),s=sin(a);
   const tint=pit?.03:.52+.48*r(),lift=pit?-.31:.07+.21*r(),tilt=.21*(r()-.5);
   const limit=Math.ceil(radius*1.21);
   for(let v=-limit;v<=limit;v++)for(let u=-limit;u<=limit;u++){
    const id=index(x+u,y+v),px=(c*u+s*v)/radius,py=(-s*u+c*v)/breadth;
    const d=Math.max(abs(px),abs(py+.19*px),abs(.65*px+.76*py),abs(.86*px-.53*py))+.18*(grit[id]-.5);
    if(d>1.12)continue;
    const f=clamp((1-d)*4.8),lip=clamp(1-abs(.95-d)*6);
    H[id]=mix(H[id],.49+lift+tilt*px-.049*abs(py)+.082*r(),f)-.083*lip;
    mask[id]=mix(mask[id],tint,f)
   }
  }
 }
 const data=new Uint8Array(N*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  let i=y*w+x;
  data[4*i]=Math.round(255*clamp(.5+(H[index(x-1,y)]-H[index(x+1,y)])*.97));
  data[4*i+1]=Math.round(255*clamp(.5+(H[index(x,y-1)]-H[index(x,y+1)])*.97));
  data[4*i+2]=Math.round(255*clamp(H[i]));
  data[4*i+3]=Math.round(255*clamp(mask[i]))
 }
 return data
}

const reliefCode=`
uniform float microOn;
void surfaceRelief(vec3 p,vec3 g,vec3 view,float footprint,float depth,bool stone,bool coat,
 float edge,float rust,float chip,float wet,float pool,float shade,float wear,float line,
 inout vec3 base,inout vec3 n,inout float rough,inout float metal,inout vec3 diffuse){
 #ifndef MIRROR
 float gain=(1.-smoothstep(.013,.042,footprint))*(1.-smoothstep(19.,46.,depth));
 if(stone)gain*=mix(.46,1.,smoothstep(.08,.36,edge));
 if(gain<=.001)return;
 // Rotate the tangent frame with the railway. A coarse box fall-back for
 // the rest of the city keeps the footprints metric on vertical faces.
 vec3 X=vec3(.924909,0.,.380188),Z=vec3(-.380188,0.,.924909);
 vec3 q=vec3(dot(p,X),p.y,dot(p,Z)+44.395);
 if(abs(q.z)>10.||p.y<6.||p.y>25.){X=vec3(1.,0.,0.);Z=vec3(0.,0.,1.);}
 vec3 U=abs(dot(g,X))>abs(dot(g,Z))?Z:X;
 vec3 V=vec3(0.,1.,0.);
 if(abs(g.y)>max(abs(dot(g,X)),abs(dot(g,Z)))){U=X;V=Z;}
 vec2 resolution=vec2(1.,.5)*(stone?.81:1.095);
 float lod=max(0.,log2(footprint*512.*resolution.x)-.38);
 vec3 uv=vec3(vec2(dot(p,U),dot(p,V))*resolution,stone?1.:2.);
 float height=stone?.025:mix(.004,.013,clamp(rust+.54*chip+.17,0.,1.));
 float facing=abs(dot(view,g));
 vec2 delta=vec2(dot(view,U),dot(view,V))*height*resolution/max(.36,facing);
 vec4 tile=textureLod(boltMap,uv,lod);
 #ifndef FAST
 if(footprint<.019){
  // Search down from the top, then interpolate across the first crossing.
  float w=(1.-smoothstep(.006,.019,footprint))*smoothstep(.12,.45,facing);
  vec2 stepUV=delta*w;
  float prev=1.,hit=-.45;
  for(int i=0;i<5;i++){
   float h=.95-.22*float(i);
   float gap=h-textureLod(boltMap,uv+vec3(stepUV*(h-.55),0.),lod).b;
   if(gap<=0.){hit=h+.22*clamp(-gap/max(.0001,prev-gap),0.,1.)-.55;break;}
   prev=gap;
  }
  uv.xy+=stepUV*hit;
  tile=textureLod(boltMap,uv,lod);
 }
 #endif
 float activity=stone?1.:clamp((coat?.21:.49)+rust*.68+chip*.39+.93*smoothstep(.45,.77,wear),.0,1.);
 vec2 slope=(tile.rg-.5)*(stone?2.28:mix(.58,2.04,activity));
 vec3 bend=U*slope.x+V*slope.y;
 #ifndef FAST
 // At arm's length, sample a second grain size between gravel fragments.
 // Shift both scales by the same parallax, then filter the fine one first.
 if(footprint<.008){
  float detail=gain*(1.-smoothstep(.0015,.008,footprint));
  vec2 unscaled=uv.xy/resolution;
  vec2 st=stone?mat2(.8,.6,-.6,.8)*unscaled:unscaled;
  vec4 sand=textureLod(boltMap,vec3(st*vec2(4.36,2.18),uv.z),max(0.,log2(footprint*2048.)-.5));
  vec2 grad=sand.rg-.5;
  if(stone)grad=mat2(.8,-.6,.6,.8)*grad;
  bend+=(U*grad.x+V*grad.y)*(stone?1.66:1.17*activity)*detail;
  float fines=stone?1.4*(sand.b-.56)+.33*(sand.a-.52):activity*(1.47*(sand.b-.57)-.36*sand.a);
  base*=max(.5,1.+detail*fines);
  rough+=detail*(.57-sand.b)*.29;
 }
 #endif
 vec3 before=n;
 n=normalize(n+(bend-g*dot(g,bend))*gain*(1.-.89*pool));
 float cavity=clamp(.54-tile.b,-.35,.46);
 float crest=0.;
 #ifndef FAST
 vec2 rayUV=vec2(dot(sun,U),dot(sun,V))*resolution;
 float nl=max(0.,dot(sun,g));
 for(int i=1;i<=2;i++){
  float reach=.0075*float(i*i);
  float block=textureLod(boltMap,uv+vec3(rayUV*reach,0.),lod+.32*float(i)).b;
  crest=max(crest,block-tile.b-reach*nl/height-.038);
 }
 #endif
 float puddle=wet*smoothstep(.0,.21,cavity)*gain;
 if(stone){
  vec3 gravel=mix(vec3(.80,.80,.77),vec3(1.35,1.35,1.31),smoothstep(.53,.94,tile.a));
  base*=mix(vec3(1.),gravel*clamp(1.02-1.14*cavity-.37*puddle,.46,1.39),gain);
  rough+=gain*(.05-.23*tile.a)-.25*puddle;
 }else{
  float oxidation=activity*tile.a;
  float scratch=smoothstep(.057,.138,cavity)*(1.-tile.a);
  base=mix(base,vec3(.24,.088,.027)*(.33+tile.b),gain*oxidation*.84);
  base*=1.+gain*(.48*scratch-cavity*activity*1.47+.31*(line-.5)*wet);
  rough+=gain*(.32*oxidation-.17*scratch)-.31*puddle;
  metal=mix(metal,.12,gain*oxidation);
 }
 rough=clamp(rough,.14,.97);
 vec3 key=solar*shade;
 vec3 bounce=ambient*(n.y-before.y)*.54;
 diffuse=max(vec3(.0),diffuse+bounce+key*(max(0.,dot(sun,n))*(1.-gain*min(.85,crest*2.4))-max(0.,dot(sun,before)))*.81);
 #endif
}
`;

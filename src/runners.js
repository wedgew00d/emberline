// Near plants grow in rail coordinates. Forks, petioles and leaf midribs
// share endpoints. The colour and habit of a shoot depend on its age.
function runnerGeometry(colonies=false){
 let seed=9357251;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const range=(a,b)=>mix(a,b,rand()),pick=a=>a[floor(rand()*a.length)];
 const world=yaw(.39),cant=roll(.102);
 const point=p=>add([0,0,-48],apply(world,p));
 const coach=p=>add([12.9,16.26,.55],apply(cant,p));
 const groups=[],stems=[],blades=[];
 function part(dst,a,b,x,c,shape){
  dst.push(...point(a),...apply(world,b),...apply(world,x),(c>>16)/255,(c>>8&255)/255,(c&255)/255,shape)
 }
 function link(a,b,r,c=0x655332){
  const axis=sub(b,a);
  const w=norm(cross(axis,abs(norm(axis)[2])>.92?I[1]:I[2]));
  part(stems,a,axis,mul(w,r),c,-1)
 }
 function group(p,r,fn){
  const first=stems.length/13,leaf=blades.length/13;
  fn();
  groups.push({center:point(p),radius:r,first,links:stems.length/13-first,start:leaf,count:blades.length/13-leaf})
 }
 const deep=[0x477443,0x416437,0x5b813f,0x548351,0x527339];
 const old=[0x334f37,0x335d36,0x4e6732,0x426639,0x39583b];
 const young=[0x98ae42,0xafbb52,0x80a644,0xb5bf5b,0x97b347];
 function sprout(a,t,side,size,twig=false,flush=0){
  let dir=norm([side*range(.24,1.1),range(-.8,.35)+(twig?.43:0),range(.25,.94)]);
  let b=add(a,mul(dir,size*range(.22,.51)));
  link(a,b,.0045,0x808141);
  let delta=norm([side*range(.21,.94),range(-1.17,-.1)+(twig?.83:0),range(.13,.75)]);
  if(twig)delta[2]-=.48;
  if(colonies){
   // Petioles seek the light. New blades unfold upward while older ones hang.
   delta=norm(add(delta,[.13*side,.21*flush+.29*t*t,twig?.06:.04]));
  }
  let w=norm(cross(delta,[range(-.45,.45),range(.19,.91),1]));
  const c=colonies?tint(pick(rand()<.016+.41*t*t*t+.14*flush?young:rand()<.65*(1.-t)?old:deep),range(.88,1.22)):
   tint(pick(rand()<.13+.59*t*t?young:deep),range(.88,1.24));
  part(blades,b,mul(delta,size),mul(w,size*range(.45,.65)*(twig?.66:1)),c,twig?2:range(.61,1.28))
 }
 // A searching tip bends toward the open side of the gutter. Only the
 // first two nodes carry buds, leaving the fine spiral readable in silhouette.
 function feeler(a,side,r){
  let phi=0;
  for(let j=0;j<12;j++){
   phi+=.063+.081*j;
   let b=add(a,mul([side*sin(phi),-cos(phi),.22],r*(1-.048*j)));
   link(a,b,.0038-.00019*j,0x959044);
   if(j===1||j===4)sprout(b,.97,side,r*(j===1?2.73:1.46),false,1);
   a=b
  }
 }
 function runner(anchor,length,drift,radius,branch=false){
  let a=anchor,phase=rand()*TAU,lean=rand()<.5?-1:1;
  const n=Math.max(4,Math.ceil(length/range(.081,.124)));
  const out=range(.042,.17);
  const gap=colonies?range(.26,.79):0;
  const forkAt=colonies?range(.17,.44):.33;
  for(let j=1;j<=n;j++){
   let t=j/n,curve=phase+5.3*t;
   let x=drift*t+.114*(sin(curve)-sin(phase))*(branch?.52:1);
   let b=add(anchor,[x,-length*t+(branch?.122*sin(t*PI):0),out*(1-Math.exp(-9*t))+.046*sin(t*PI)*sin(curve*1.7)]);
   if(colonies){
    b[2]+=.095*sin(PI*t)*(.69+.63*cos(phase+t*7));
    b[0]+=.11*t*sin(t*7+phase);
   }
   link(a,b,(branch?.007:.013)*(1-.64*t),j<n*.44?0x60422a:0x747434);
   if(colonies){
    // Cohorts share short internodes. Leave a bare section at a fork,
    // then a burst of young leaves; don't fill the gaps between runners.
    const flush=.5+.5*cos(phase+t*(length*6.1+1.8));
    const bare=(abs(gap-t)<.086&&length>.7)||t>.9&&j<n;
    if(!bare&&(flush>.24||rand()<.41||j===1||j===n)){
     let size=radius*(.81+.41*flush)*range(.84,1.1)*(1.-.62*t*t);
     sprout(b,t,lean,size,false,flush);
     if(flush>.79&&t<.82&&rand()<.65)sprout(b,t,-lean,size*.71,false,flush)
    }
    if(!branch&&length>.96&&j===Math.ceil(n*.61)&&rand()<.68)
     runner(b,range(.18,.37),lean*range(.18,.33),radius*.64,true);
    if(j===n&&!branch&&length>.78&&rand()<.8)feeler(b,lean,range(.023,.049))
   }else if(j<n*.88||rand()<.75){
    let size=radius*range(.69,1.16)*(1-.6*t*t);
    sprout(b,t,lean,size);
    if(rand()<.18&&t<.7)sprout(b,t,-lean,size*.76)
   }
   if(!branch&&j===Math.ceil(forkAt*n)&&length>1.1)
    runner(b,length*range(.28,.6),-lean*range(.22,.5),radius*.7,true);
   a=b;if(rand()>.11)lean=-lean
  }
 }
 function lip(x,roof,width,falls){
  let root=u=>roof?coach([x+u,3.82,1.76]):[x+u,17.116,5.423];
  const previous=root(-width*.5);
  let a=roof?coach([x-width*.5-.16,3.95,1.54]):add(previous,[-.12,-.081,-.28]);
  let n=Math.ceil(width/.103);
  for(let j=0;j<=n;j++){
   let f=j/n,u=(f-.5)*width;
   let p=add(root(u),[0,.048+.044*sin(u*8)+.016*cos(u*13),.055+.052*cos(5*u)]);
   link(a,p,.036-.022*f,0x6a4932);
   if(colonies&&j%7===2){
    // Alternating rising leader and lateral fan rooted on the actual lip.
    let b=p,side=rand()<.47?-1:1,h=range(.12,.29);
    for(let k=1;k<=5;k++){
     let q=add(p,[side*k*.055,h*sin(k*.45),.031*k]);
     link(b,q,.009-.001*k);
     if(k!==2)sprout(q,k*.2,k%2?side:-side,range(.09,.18)*(1.-.07*k),true,.61);
     b=q
    }
   }
   if(j%2===0)sprout(p,.72,rand()>.5?1:-1,range(.13,.224),true);
   for(let [offset,h,d,b] of falls)if(j===Math.round((offset/width+.5)*n))runner(p,h,d,b);
   a=p
  }
 }
 // Off-centre fans over the window mullions. Leave the door lights open.
 for(let x of [-3.34,4.68,7.86]){
  let hero=x<0;
  group(coach([x,3,1.8]),4.3,()=>lip(x,true,hero?3.92:2.36,hero&&colonies?
   [[-1.86,.48,.14,.147],[-1.61,.69,.12,.206],[-1.29,.32,.14,.21],[-.94,1.04,.22,.163],
    [-.56,.65,-.19,.202],[-.37,2.31,-.03,.237],[-.2,1.66,.16,.204],[-.14,1.27,.33,.225],
    [.08,.84,.19,.251],[.32,1.51,.08,.19],[.58,.72,-.11,.25],[.86,.58,-.14,.186],
    [1.35,.39,-.24,.164],[1.64,1.09,.31,.134]]:hero?
   [[-1.84,.65,.23,.13],[-1.46,.51,.12,.203],[-1.23,.33,.32,.17],[-.94,1.19,.39,.17],[-.59,.51,-.17,.22],[-.27,2.36,-.15,.231],
    [-.17,1.63,-.12,.19],[-.02,1.24,-.21,.26],[.18,.68,.17,.268],[.46,1.72,.22,.212],[.77,.96,-.32,.187],[.89,.74,-.09,.21],[1.35,.48,-.32,.17],[1.64,1.22,.29,.15]]:
   [[-1.03,.6,.29,.16],[-.72,1.5,-.12,.19],[-.39,.98,-.16,.239],[-.13,1.12,.06,.242],[.22,.58,.33,.234],[.58,1.89,.03,.189],[.95,.39,.21,.18]]))
 }
 // Bridge parapets. Different species occupy cracks and joints.
 for(let x of [10.73,13.88,17.29,21.51,30.7,-14.95,-19.51,-24.4]){
  group([x,16.1,5.32],5.4,()=>{
   let falls=[];
   for(let i=0;i<10;i++){
    let u=i/9-.5;
    if(colonies)u=.47*(i<6?-1:1)+.52*(i<6?1:-1)*rand()**1.6;
    falls.push([u*3.24,range(.49,3.54)*(1-1.05*abs(u)),range(-.53,.53),range(.17,.316)])
   }
   lip(x,false,3.31,falls)
  })
 }
 function shrub(p,height,spread){
  function fork(a,dir,L,n){
   const bend=range(-.47,.47),count=n===0?(colonies?pick([4,6,7]):5):3;
   let b=a;
   for(let k=1;k<=count;k++){
    let f=k/count,pt=add(a,mul([dir[0]+bend*f,dir[1]+.16*sin(f*PI),dir[2]+.14*f],L*f));
    link(b,pt,(.006+n*n*.0042)*(1-.38*f),pick([0x543827,0x644527,0x775737]));
    if(n>0&&k>=2&&(!colonies||k===count||rand()>.19)){
     let sign=k===2?-1:1;
     fork(pt,[.59*dir[0]+sign*range(.22,.93),range(.33,1.03),range(-.5,.59)],L*range(.54,.82),n-1)
    }
    if(colonies&&n===0&&k>1){
     const side=k%2?1:-1;
     sprout(pt,f,side,range(.109,.219)*(1.25-.46*f),true,f);
     if(k>=count-2)sprout(pt,.83*f,-side,range(.088,.16),true,f)
    }else if(!colonies&&(n===0||n===1&&k===3)){
     sprout(pt,f,k%2?1:-1,range(.083,.184),true);
     if(k===count)sprout(pt,f,-1,.119,true)
    }
    b=pt
   }
  }
  for(let i=0;i<3;i++)fork(p,[(i-1)*spread,.81+rand()*.37,range(-.37,.39)],height*(colonies?range(.29,.56):.48),3)
 }
 for(let [x,z,h] of [[9.99,4.69,2.2],[11.56,3.35,1.34],[13.15,4.73,1.12],[16.52,4.68,1.23],[-14.78,4.61,1.36]]){
  let p=[x,16.55,z];group(add(p,[0,1,0]),4.5,()=>shrub(p,h,.61))
 }
 // Thin fans in the longitudinal joint, with sparse plumes rising above.
 for(let [x,z] of [[9.29,3.74],[9.52,4.28],[10.36,4.12],[10.58,4.94],[13.76,4.23],[-14.71,4.57]]){
  const root=[x,16.59,z];
  group(root,2.25,()=>{
   const size=colonies?range(.7,1.17):1;
   for(let j=0;j<(colonies?39:27);j++){
    const a=2.4*j+range(-.3,.3),h=range(.46,1.24),radius=range(.19,.68);
    const b=colonies?[cos(a)*radius+.21*h,(h+.54*(.5-radius))*size,sin(a)*radius]:
     [cos(a)*radius,h,sin(a)*radius];
    const w=mul(norm(cross(b,I[1])),range(.004,.012));
    part(blades,add(root,[.081*cos(a),0,.053*sin(a)]),b,w,pick([0x9eab3e,0x779640,0x567434,0xa7a841]),3)
   }
   for(let j=0;j<4;j++){
    let peak=add(root,[range(-.29,.21),range(.81,1.38),range(-.24,.25)]);
    link(root,peak,.004,0x9f914b);
    let side=j%2?1:-1;
    for(let k=0;k<8;k++){
     let f=k/8,p=add(peak,[side*(.009+.021*f),.037-.032*f,.009]);
     link(peak,p,.003,0xe0be78);
     for(let d of [-1,1]){
      let b=[.059*side*f+d*.025,.063*(1.-.5*f),range(-.022,.022)];
      part(blades,peak,b,mul(norm(cross(b,I[2])),.008*(1.-.52*f)),pick([0xf2d983,0xffedb3,0xcc9a52]),4)
     }
     peak=p
    }
   }
  })
 }
 for(let g of groups)g.start+=stems.length/13;
 return {groups,plants:new Float32Array(stems.concat(blades))}
}

// A closed tapered cross-section for wood, five vertices across each folded
// blade. Knots stay fixed while only the lamina catches local gusts.
const shootVert=common+`
layout(location=0) in vec3 origin;
layout(location=1) in vec3 lengthAxis;
layout(location=2) in vec3 widthAxis;
layout(location=3) in vec3 color;
layout(location=4) in float shape;
uniform float windTime,breeze,mirror,gain;
out vec2 uv;
out vec3 norm;
flat out vec4 pigment;
flat out vec3 tangent;
flat out float bladeID;
void main(){
 int row=gl_VertexID/5,col=gl_VertexID%5;
 float s=float(col)*.5-1.,t=float(row)/12.;
 float seed=fract(dot(origin,vec3(5.73,2.31,5.81)));
 // Identical in the camera and depth passes, even after group culling.
 bladeID=floor(1.+56.*fract(37.1547*seed));
 vec3 along=normalize(lengthAxis),right=normalize(widthAxis),face=normalize(cross(right,along));
 vec3 p=origin;
 tangent=right;
 if(shape<0.){
  t=float(row);
  norm=cos(s*3.14159265)*right+sin(s*3.14159265)*face;
  p+=lengthAxis*t+norm*(length(widthAxis)*gain*(1.13-.18*t));
 }else{
  const float profile[13]=float[13](.012,.59,.94,1.05,.81,.73,.91,.66,.43,.33,.24,.138,.002);
  float W=profile[row],L=length(lengthAxis);
  W*=1.+(seed-.5)*.13*sin(t*9.);
  if(shape>1.5)W=.006+pow(max(.0,sin(t*3.14159265)),.78);
  float bend=shape>1.5?.78:shape;
  float twist=(seed-.5)*1.48*t;
  vec3 across=right*cos(twist)+face*sin(twist);
  vec3 folded=face*cos(twist)-right*sin(twist);
  float a=abs(s);
  float gust=windTime<0.?0.:breeze*(.74*sin(1.48*windTime-dot(origin.xz,vec2(.47,-.31)))+.26*sin(4.58*windTime+seed*6.28));
  float edge=(shape>1.5?.031:.197)*a*W*pow(1.-t,1.9);
  vec3 blade=lengthAxis*(t-edge)+across*(length(widthAxis)*W*s*(1.+.15*s*(seed-.5)));
  blade+=folded*L*bend*(.41*t*(1.-t)-.127*W*a+.116*gust*t*t);
  blade.y-=L*(.27*bend*t*t+.075*a*a*W);
  if(shape>2.5){
   float arch=shape<3.5?.59:.07;
   blade=lengthAxis*t+right*length(widthAxis)*s*(1.-t*t);
   blade.y-=arch*L*t*t*t;
   blade.xz+=vec2(.061,.031)*L*gust*t*t;
   folded=normalize(face+vec3(0.,.43,0.));
   bend=.48;
  }
  p+=blade*gain;
  norm=folded+across*s*(.45+.22*W)+along*bend*((t-.41)*1.17-.15*gust);
  if(dot(eye-p,norm)<0.)norm=-norm;
  tangent=across;
 }
 if(mirror>.5)p.y=max(-.03,p.y);
 vec3 v=(p-eye)*cam;
 #ifdef CANOPY_CAST
 gl_Position=vec4(v.xy/lens,v.z/12.,1.);
 #else
 gl_Position=vec4(v.xy/lens+jit*v.z,v.z-2.*nearP,v.z);
 #endif
 uv=vec2(s,t);pigment=vec4(color,shape<0.?-1.:shape>2.5?shape:seed);
}
`;
const shootFrag=`
in vec2 uv;
in vec3 norm;
flat in vec4 pigment;
flat in vec3 tangent;
flat in float bladeID;
uniform float tissue;
layout(location=0) out vec4 color;
layout(location=1) out vec4 normedge;
// Split the 11 available bits between a 5-bit transmittance and 56 leaf
// tags. Zero in the normal buffer still identifies untagged distant foliage.
void storeLeaf(vec3 albedo,vec3 n,float pass){
 float hi=floor(.5+7.*pass),lo=0.;
 if(tissue>.5){
  hi=mod(bladeID-1.,8.);
  lo=(1.+floor((bladeID-1.)/8.))*32.+floor(.5+31.*pass);
 }
 color=vec4(albedo,(3.+32.*hi)/255.);
 normedge=vec4(.5+.5*n,lo/255.);
}
void main(){
 float s=abs(uv.x),t=uv.y,seed=pigment.w;
 vec3 albedo=pigment.rgb,n=normalize(norm);
 if(seed<0.){
  color=vec4(albedo,25./255.);
  normedge=vec4(.5+.5*n,0.);return;
 }
 float pixel=max(fwidth(uv.x),fwidth(t));
 float detail=1.-smoothstep(.062,.39,pixel);
 float phase=t*(19.+seed*4.)+seed*5.+uv.x;
 float tooth=.029*fract(phase);
 if(tissue>.5&&seed<1.){
  float cut=abs(t-.5+.03*sin(seed*43.+uv.x));
  tooth+=.079*(1.-smoothstep(.0,.066,cut))+.018*sin(53.*t+seed*11.);
 }
 float nick=.17*(1.-smoothstep(.006,.054,abs(t-.25-.51*seed)))*step(.62,seed)*step(.0,uv.x);
 if(s>1.-(tooth+nick)*detail)discard;
 if(seed>1.){
  storeLeaf(albedo*(.66+.48*t),n,3./7.+.5*t);return;
 }
 // Three principal veins fan from the petiole. Fine veins disappear first.
 float rib=1.-smoothstep(.003,.023+.65*pixel,s);
 float fan=min(abs(t-.022-s*(.186+.039*s)),abs(t-.032-s*(.48-.041*s)));
 float fine=abs(fract((t-.20*s-.068*s*s)*8.+.5)-.5);
 float vein=(1.-smoothstep(.0,.012+.39*pixel,fan))*.88+
            (1.-smoothstep(.006,.044+.83*pixel,fine))*.37;
 float lace=(.64*rib+vein*(1.-.55*s))*detail;
 float rim=smoothstep(.91-min(.24,pixel),1.,s);
 float curl=sin(34.*t-10.*s+seed*8.);
 n=normalize(n+(.087*curl*detail+.18*lace*sign(uv.x))*tangent+vec3(0.,.23,0.));
 float mottling=sin(27.*t+sin(15.*uv.x+seed*48.))*sin(18.*uv.x+seed*35.+.82*curl);
 albedo*=.68+.28*t+.157*s+(.048*curl+.078*mottling)*detail+.126*seed;
 albedo=mix(albedo,vec3(.51,.308,.089),.76*nick*detail+step(.91,seed)*smoothstep(.76,.97,s)*.48);
 albedo+=vec3(.38,.315,.12)*lace+vec3(.128,.092,.015)*rim;
 float pass=clamp(.22+.46*t+.29*rim+.12*seed-.25*lace,.0,1.);
 if(tissue>.5&&detail>.001){
  // Secondary veins split off from the midrib. Curl the edges of older
  // blades and let dry patches travel inwards from the margin.
  float lateral=t-.285*s-.053*sin(s*5.+t*4.)+.012*sin(uv.x*21.+seed);
  float ribs=abs(fract(lateral*6.+.5)-.5);
  float crossVein=abs(fract(17.*lateral+4.*s+seed+.3*sin(t*17.))-.5);
  float faint=1.-smoothstep(.012,.047+pixel*2.,crossVein);
  float branch=(1.-smoothstep(.008,.051+pixel,ribs))*(1.-.86*s);
  float ridges=(branch+.29*faint)*(1.-smoothstep(.009,.065,pixel));
  float age=smoothstep(.37,.82,seed);
  float dry=smoothstep(.69,.965,s+.12*mottling+.056*curl)*age*detail;
  float chip=length((uv-vec2(-.37+.13*curl,.38+.22*seed))*vec2(.62,1.));
  if(seed>.84&&chip<.026*detail)discard;
  dry+=step(.84,seed)*(1.-smoothstep(.024,.038,chip))*detail;
  float freckles=sin(t*73.+sin(uv.x*51.))*sin(uv.x*59.+cos(t*43.)+seed);
  albedo*=1.+.066*freckles*(1.-smoothstep(.014,.091,pixel));
  albedo=mix(albedo,vec3(.57,.321,.091),.77*dry);
  albedo+=vec3(.214,.153,.043)*ridges+vec3(.16,.089,.01)*lace;
  n=normalize(n+tangent*(.16*ridges+.126*mottling*detail+.12*dry));
  pass=clamp(pass-.1*ridges+.052*mottling*detail,.0,1.);
 }
 storeLeaf(albedo,n,pass);
}
`;

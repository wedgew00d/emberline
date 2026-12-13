// Near plants grow in rail coordinates. Forks, petioles and leaf midribs
// share endpoints. The colour and habit of a shoot depend on its age.
function runnerGeometry(colonies=false,arbour=false,lace=false){
 let seed=9357251;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const range=(a,b)=>mix(a,b,rand()),pick=a=>a[floor(rand()*a.length)];
 const world=yaw(.39),cant=roll(.102);
 const point=p=>add([0,0,-48],apply(world,p));
 const coach=p=>add([12.9,16.26,.55],apply(cant,p));
 const groups=[],stems=[],blades=[];
 // A node keeps the root phase and the length of the path to its
 // attachment. Branches inherit both values at the fork, including buds.
 const nodes=new WeakMap(),woodRig=[],bladeRig=[],knots=[];
 const rigFor=a=>{
  let w=point(a);
  return nodes.get(a)||[.47*w[0]-.31*w[2],0]
 };
 function part(dst,a,b,x,c,shape){
  if(shape>=0){
   const [phase,arc]=rigFor(a);
   bladeRig.push(phase,arc,arc,shape===3?1.26:1)
  }
  dst.push(...point(a),...apply(world,b),...apply(world,x),(c>>16)/255,(c>>8&255)/255,(c&255)/255,shape)
 }
 function link(a,b,r,c=0x655332,pinned=false){
  const axis=sub(b,a);
  const [phase,u]=rigFor(a),v=pinned?0:u+Math.hypot(...axis);
  if(!pinned)nodes.set(b,[phase,v]);
  woodRig.push(phase,u,v,1);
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
   link(a,p,.036-.022*f,0x6a4932,true);
   if(roof&&x<0)knots.push(p);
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
 // Shoots growing along the gutter reach out over the windows. The
 // small outer leaflets also cast broken shadows through the openings.
 if(arbour){
  const base=x=>coach([x,3.82,1.76]);
  const twin=(a,b,r)=>link(a,b,r,0x605032);
  function leaflet(a,side,f,size){
   const b=add(a,[side*.037,.026,.019]);
   link(a,b,.0026,0x81713a);
   const dir=norm([side*range(.21,1.1),range(-.7,.33),range(.16,.93)]);
   const w=norm(cross(dir,[.15,1,.27]));
   part(blades,b,mul(dir,size),mul(w,size*range(.32,.59)),tint(pick(f>.72?young:deep),range(.8,1.09)),range(.69,1.27))
  }
  group(base(-2.88),4.4,()=>{
   for(let j=0;j<11;j++){
    const root=knots[Math.min(knots.length-1,Math.round(j*3.78+range(0,1.19)))];
    let a=root;
    const h=range(.22,.48),reach=range(.49,1.11),slant=range(-.48,.39);
    for(let k=1;k<=8;k++){
     const u=k/8;
     const b=add(root,[slant*u+.063*sin(u*5),h*sin(2.11*u)+.09*u,reach*u]);
     twin(a,b,.0086-.005*u);
     if(k===2||k===3)leaflet(b,k===2?-1:1,u,.139);
     if(k===2&&j%3===0){
      let tip=b;
      for(let m=1;m<=30;m++){
       const f=m/30,angle=f*f*17.,r=.016-.009*f;
       const tip2=add(tip,[r*(sin(angle)+.32),-r*(cos(angle)+.43),.002]);
       link(tip,tip2,.0024-.0014*f,0xb9a656);tip=tip2
      }
     }
     if(k>=3&&k%2===0){
      let q=b,side=k%4===0?-1:1;
      for(let i=0;i<5;i++){
       const t=i/4;
       let next=add(q,[side*range(.035,.084),.038-.067*t,.037]);
       twin(q,next,.005-.002*t);
       if(i>0||rand()<.57)leaflet(next,i%2?side:-side,t,range(.086,.179)*(1.-.33*t));
       q=next
      }
     }
     if(k>3)leaflet(b,k%2?-1:1,u,range(.083,.163));
     a=b
    }
   }
   // Fine branchlets hanging between the larger runners. Keep the
   // original instance ranges so comparison doesn't duplicate the buffer.
   if(lace){
    const ends=[stems.length/13,blades.length/13];
    for(let j of [2,6,12,16,21,27,30,33,36,39]){
     let root=knots[j],a=root,tilt=range(-.36,.36),phase=rand()*TAU;
     const len=range(.76,1.44),reach=range(.23,.59);
     for(let k=1;k<=15;k++){
      const t=k/15;
      const b=add(root,[tilt*t+.095*sin(t*8.+phase)*t,-len*t,reach*(.63*t+.37*sin(2.73*t))]);
      twin(a,b,.0061-.003*t);
      if(k>=4&&k%2===0){
       let q=b,side=k%4===2?1:-1;
       for(let l=0;l<4;l++){
        const tip=add(q,[side*range(.031,.069),.021-.027*l,range(.007,.044)]);
        twin(q,tip,.0029);
        leaflet(tip,l%2?-side:side,t,range(.064,.123)*(1.-.28*t));
        if(rand()<.42)leaflet(tip,l%2?side:-side,t,range(.056,.106));
        q=tip
       }
      }
      a=b
     }
    }
    knots.ends=ends
   }
  })
 }
 if(knots.ends){
  const g=groups[groups.length-1];
  g.original={links:knots.ends[0]-g.first,count:knots.ends[1]-g.start}
 }
 for(let g of groups)g.start+=stems.length/13;
 return {groups,plants:new Float32Array(stems.concat(blades)),joints:new Float32Array(woodRig.concat(bladeRig))}
}

// The casting and camera passes share the same positions down to the
// last segment of a petiole. A finer lattice is selected only up close.
const shootVert=common+gustCode+`
layout(location=0) in vec3 origin;
layout(location=1) in vec3 lengthAxis;
layout(location=2) in vec3 widthAxis;
layout(location=3) in vec3 color;
layout(location=4) in float shape;
layout(location=5) in vec4 joint;
uniform float windTime,breeze,mirror,gain,windField,filigree;
vec3 motion(float arc){
 if(arc<=0.||windField<.5||windTime<0.||breeze<=0.)return vec3(0.);
 float u=windTime-.28*arc;
 float a=gustFront(u,joint.x);
 float slow=sin(2.07*u-.86*joint.x);
 float k=(.038*arc+.041*arc*arc/(1.+arc))*min(breeze,2.);
 return k*vec3(1.18*a+.21*slow,.11*a+.12*a*a,.49*slow+.35*a);
}
out vec2 uv;
out vec3 norm;
flat out vec4 pigment;
flat out vec3 tangent;
flat out float bladeID;
void main(){
 bool fineGrid=gl_VertexID>=65;
 int vertex=fineGrid?gl_VertexID-65:gl_VertexID;
 int row=fineGrid?vertex/7:vertex/5,col=fineGrid?vertex%7:vertex%5;
 float s=float(col)/(fineGrid?3.:2.)-1.,t=float(row)/(fineGrid?18.:12.);
 float seed=fract(dot(origin,vec3(5.73,2.31,5.81)));
 // Identical in the camera and depth passes, even after group culling.
 bladeID=floor(1.+56.*fract(37.1547*seed));
 vec3 along=normalize(lengthAxis),right=normalize(widthAxis),face=normalize(cross(right,along));
 vec3 p=origin+motion(shape<0.&&row>0?joint.z:joint.y);
 tangent=right;
 if(shape<0.){
  t=float(row);
  norm=cos(s*3.14159265)*right+sin(s*3.14159265)*face;
  p+=lengthAxis*t+norm*(length(widthAxis)*gain*(1.13-.18*t));
 }else{
  const float profile[13]=float[13](.012,.59,.94,1.05,.81,.73,.91,.66,.43,.33,.24,.138,.002);
  float W=profile[min(12,row)],L=length(lengthAxis);
  if(filigree>.5&&shape<=1.5){
   // Cordate base, two side points and a long pointed central lobe.
   const float margin[13]=float[13](.01,.62,.91,1.03,.92,.79,.98,.65,.49,.38,.23,.132,.002);
   float asym=(seed-.5)*s;
   float f=clamp(t+(seed-.48)*.041*sin(6.28*t)+asym*.049*sin(3.14*t),0.,1.)*12.;
   int k=min(11,int(f));
   W=mix(margin[k],margin[k+1],f-float(k))*(.98+.067*seed);
  }
  W*=1.+(seed-.5)*.13*sin(t*9.);
  if(shape>1.5)W=.006+pow(max(.0,sin(t*3.14159265)),.78);
  float bend=shape>1.5?.78:shape;
  float twist=(seed-.5)*1.48*t;
  float flick=0.,wave=0.;
  if(windField>.5&&windTime>=0.){
   float clock=windTime-.28*joint.y;
   wave=gustFront(clock-.14*t,joint.x);
   flick=breeze*(.22+.78*abs(wave))*sin(clock*(7.1+2.67*seed)+seed*19.-t*1.9);
   twist+=t*(.27*wave*breeze+.18*flick);
  }
  vec3 across=right*cos(twist)+face*sin(twist);
  vec3 folded=face*cos(twist)-right*sin(twist);
  float a=abs(s);
  float gust=windTime<0.?0.:breeze*(.74*sin(1.48*windTime-dot(origin.xz,vec2(.47,-.31)))+.26*sin(4.58*windTime+seed*6.28));
  if(windField>.5)gust=joint.w*(.79*breeze*wave+.76*flick);
  float edge=(shape>1.5?.031:.197)*a*W*pow(1.-t,1.9);
  vec3 blade=lengthAxis*(t-edge)+across*(length(widthAxis)*W*s*(1.+.15*s*(seed-.5)));
  blade+=folded*L*bend*(.41*t*(1.-t)-.127*W*a+.116*gust*t*t);
  blade.y-=L*(.27*bend*t*t+.075*a*a*W);
  if(filigree>.5&&shape<2.5){
   float flute=sin(t*17.+seed*21.+s*1.5);
   float lift=.037*flute*a*a*W+.049*(seed-.4)*sin(t*6.);
   float curl=smoothstep(.61,1.,t);
   blade+=folded*L*(lift+curl*(seed-.41)*.24+.052*flick*t*a);
   blade+=across*L*(.093*(seed-.5)*t*t+.012*flick*t);
   folded+=along*(.23*flute*a*W-.41*curl*(seed-.5))-.15*flute*s*across;
  }
  if(windField>.5&&shape<=2.5){
   blade+=L*t*t*vec3(.12*gust,.05*flick,.043*wave*breeze);
  }
  if(shape>2.5){
   float arch=shape<3.5?.59:.07;
   blade=lengthAxis*t+right*length(widthAxis)*s*(1.-t*t);
   blade.y-=arch*L*t*t*t;
   blade.xz+=vec2(.061,.031)*L*gust*t*t;
   if(windField>.5)blade.xz+=vec2(.108,.042)*L*wave*breeze*t*t;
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
// Sample the same torn edge from the camera and from the light. Suppress
// details narrower than the pixel footprint to keep the outline stable.
const cuticleCode=`
uniform float filigree;
float marginAt(vec2 uv,float seed,float pixel){
 float x=uv.x,t=uv.y;
 float z=t*(17.+seed*6.)+.42*sin(16.*t+seed*11.)+.24*x;
 float tooth=1.-abs(fract(z)*2.-1.);
 float wear=smoothstep(.45,.89,seed+.22*sign(x));
 float cut=abs(t-.51+.034*sin(seed*43.+x));
 float bite=abs(t-.16-.52*seed-.043*sign(x));
 float lip=.039+.069*tooth+.029*sin(49.*t+seed*17.+x);
 lip+=.128*(1.-smoothstep(.004,.073,cut))+.138*wear*(1.-smoothstep(.01,.041,bite));
 return 1.-abs(x)-lip*(1.-smoothstep(.03,.27,pixel));
}
float biteAt(vec2 uv,float seed){
 vec2 p=uv-vec2(.46-.75*seed,.32+.24*seed);
 float a=length(p*vec2(.57,1.));
 return seed>.73?a-(.029+.005*sin(93.*p.x)+.006*cos(90.*p.y)):1.;
}
`;
const shootFrag=cuticleCode+`
uniform float wetLeaf;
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
 float margin=marginAt(uv,seed,pixel);
 float hole=biteAt(uv,seed);
 if(filigree>.5&&seed<=1.){
  if(margin<0.||hole<0.&&pixel<.044)discard;
 }else if(s>1.-(tooth+nick)*detail)discard;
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
 if(filigree>.5&&detail>.001){
  // Trace each side vein back to a main rib. Branching capillaries are
  // thinner and less translucent than surrounding tissue.
  float visible=1.-smoothstep(.018,.10,pixel);
  float u=t+.008*sin(s*8.+seed*9.)*s;
  float v=u-s*(.31+.055*u)+.031*s*s;
  float branch=abs(fract(v*7.4+.5)-.5)/7.4;
  float minor=abs(fract(26.*(v-.25*branch*sin(34.*s))+s*2.+.5)-.5)/26.;
  float fork=min(abs(u-.034-s*(.26-.041*s)),abs(u-.021-s*(.57-.089*s)));
  float trace=min(min(fork,.37*s),branch+.0028+.0018*s);
  float veins=1.-smoothstep(.001,.006+.18*pixel,trace);
  float web=(1.-smoothstep(.0,.002+.084*pixel,minor))*(1.-smoothstep(.007,.034,pixel));
  float lip=1.-smoothstep(.0,.059+pixel,margin);
  float damage=(1.-smoothstep(.0,.115,margin+.088*mottling))*smoothstep(.44,.89,seed+.23*curl)
              +1.-smoothstep(.0,.015,hole);
  vec2 q=vec2(uv.x*.54,t)*39.+seed*31.;
  vec2 cell=floor(q);
  float signal=fract(52.982*fract(dot(cell,vec2(.06711056,.00583715))));
  float dotMask=smoothstep(.952,1.,signal)*(1.-smoothstep(.11,.51,length(fract(q)-.5)));
  albedo*=vec3(.73,.88,.81)*(1.-visible*.19*dotMask);
  albedo+=vec3(.31,.25,.053)*visible*(.70*veins+.24*web+.79*lip);
  albedo=mix(albedo,vec3(.59,.319,.084),clamp(.81*damage*visible,.0,1.));
  n=normalize(n+tangent*visible*(.13*(web-.5)+.14*veins*sign(uv.x)+.11*lip*curl));
  pass=clamp(pass+visible*(.29*lip-.12*veins-.062*web),0.,1.);
  if(wetLeaf>.01&&visible>.01){
   // Condensation follows the blade in rest-space. Only a few cells
   // develop beads, with a dark foot and a tiny directional catchlight.
   vec2 a=uv*vec2(4.17,8.43)+seed*13.;
   float h=fract(52.982*fract(dot(floor(a),vec2(.06711056,.00583715))));
   vec2 b=fract(a)-.5+vec2(sin(35.*h),cos(26.*h))*.22;
   float bead=(1.-smoothstep(.108,.196,length(b)))*step(.74,h)*visible*wetLeaf;
   float spark=1.-smoothstep(.013,.083,length(b-vec2(.051,-.062)));
   n=normalize(n+tangent*(b.x*4.7*bead));
   albedo=albedo*(1.-.39*bead)+bead*vec3(.74,.87,.89)*(.093+spark+.51*smoothstep(.097,.162,b.y));
  }
 }
 storeLeaf(albedo,n,pass);
}
`;

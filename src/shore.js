// In metres. Keep shoreline embellishments separate from collision, the RNG of
// the city and the 0.20 geometry. 1 = patina, 2 = live margin, 4 = flotsam.
const shoreScene={cells:[],tracks:[],visible:0,floats:0,stamps:0};
function fringeMode(){
 return opt.dense&&opt.tide&&!opt.lightDebug&&!opt.inspect&&!opt.indirect?opt.fringe:0
}
function marginMask(){
 const m=fringeMode();
 // At zero density keep the UI selection, but skip the contact pass and
 // its sampling just as if floating debris were switched off.
 return [m&1,(m>>1)&1,opt.wrack>0?(m>>2)&1:0,opt.wrack]
}
function bankRng(start){
 let state=start;
 return (lo=0,hi=1)=>mix(lo,hi,(state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296)
}
// A plate rendered to a spare array slice carries contact, bubbles, wake
// gradients and near-shore darkening. Keep its texels fixed to world axes.
const strandGL=`
uniform vec4 margin;
uniform vec2 markOrigin;
vec4 waterMarks(vec2 p){
 vec2 uv=(p-markOrigin)/vec2(16.,32.)+.5;
 float clip=1.-smoothstep(.408,.5,max(abs(uv.x-.5),abs(uv.y-.5)));
 if(clip<=0.)return vec4(0.);
 return textureLod(boltMap,vec3(uv,9.),0.)*clip;
}
// This horizontally sheared profile is shared by submerged walls and foam.
float runup(vec2 p){
 return .048+.029*sin(dot(p,vec2(.71,1.52))-tm*1.93)
        +.023*sin(dot(p,vec2(-2.75,.83))-tm*2.68)+.016*cos(4.71*p.y-3.11*tm);
}
void highWater(vec3 p,vec3 g,vec2 q,float z,float footprint,bool stone,bool bark,
 float pores,float line,float micro,inout vec3 base,inout vec3 n,inout float metal,
 inout float rough,inout float wet,inout float varnish,inout vec3 illumination){
 float reach=1.-smoothstep(37.,94.,z);
 float face=1.-smoothstep(.55,.99,abs(g.y));
 float lod=max(0.,log2(footprint*82.));
 vec3 warp=patinaAt(q*vec2(.13,.079)+.718,max(0.,lod-2.)).rgb;
 vec3 rocky=patinaAt(q*vec2(.35,.14)+.033*warp.rb+.55,lod).rgb;
 vec3 grit=patinaAt(q*vec2(.78,.49)+.009*warp.rb+.27,lod+.54).rgb;
 float leak=patinaAt(q*vec2(.64,.018)+.004*warp.rb,lod+.65).r;
 float leak2=patinaAt(q*vec2(1.56,.062)+.018*warp.rb,lod+1.23).b;
 float run=.41*leak+.28*leak2+.18*line+.13*pores;
 float sand=.35*rocky.b+.29*grit.b+.21*micro+.15*pores;
 vec3 tangent=normalize(cross(g,abs(g.y)<.85?vec3(0,1,0):vec3(0,0,1)));
 vec3 bitan=cross(tangent,g);
 float grain=.65*(sand-.5)+.35*(warp.r-.5);
 float flake=.46*grit.r+.39*rocky.r+.15*pores;
 float cut=smoothstep(.14,.79,max(rocky.g,grit.g*.63));
 float h=p.y+.17*(warp.r-.5)+.14*(rocky.r-.5)+.08*grain;
 float sea=runup(p.xz);
 float dark=1.-smoothstep(.01,.44,h-sea);
 float cap=1.-smoothstep(.0,.084,h-sea);
 float poresOpen=smoothstep(.21,.47,grit.b);
 float gritLight=.5+.74*sand+.43*pores;
 float moss=0.;
 if(margin.x>.5){
  float a=reach*(1.-smoothstep(3.85,5.1,p.y));
  vec3 substrate=base;
  if(stone){
   // Broken silt horizons are independent of the animated wet front.
   float top=2.18+.046*sin(p.x*1.3+p.z*.77)+.041*(leak-.5);
   float high=h-top;
   float low=h-(.74+.61*(warp.r-.5)+.29*(rocky.r-.5));
   float w=.106+.31*warp.r;
   float pocket=smoothstep(.31,.52,warp.r*.63+rocky.r*.37);
   float silt=(1.-smoothstep(w-.04,w+.04,abs(high)))*face*(.32+.68*pocket);
   float bleached=1.-smoothstep(.024,.074,abs(abs(high)-w-.015));
   float drips=smoothstep(.52,.695,run+.06*rocky.r)*smoothstep(-1.44,-.16,high)*(1.-smoothstep(-.07,.13,high));
   float scar=1.-smoothstep(-.044,.049,low);
   float edge=1.-smoothstep(.003,.051,abs(low));
   float salt=face*sat(bleached*.56+drips*1.8+.25*edge)*smoothstep(.2,.46,flake);
   vec3 dry=vec3(.236,.211,.178)*(.33+1.68*grain+.78*rocky.r);
   substrate=mix(substrate,dry,.48+.37*silt);
   substrate=mix(substrate,vec3(.43,.124,.038)*gritLight,silt*smoothstep(.29,.49,flake)*.91);
   substrate*=.88+.65*grain-.46*smoothstep(.5,.68,run);
   substrate=mix(substrate,vec3(.65,.578,.421)*gritLight,salt*(.49+.41*pores));
   float dimple=smoothstep(.47,.61,sand+.13*(warp.r-.5));
   vec3 scree=mix(vec3(.021,.024,.021),vec3(.216,.188,.129),dimple)*gritLight;
   substrate=mix(substrate,scree,scar*.91);
   substrate*=1.-.75*edge-.33*(1.-poresOpen);
   float bed=.37*warp.r+.21*rocky.r+.17*leak+.15*grit.b+.1*pores;
   moss=lichen*smoothstep(.53,.664,bed+.16*scar+.095*(1.-smoothstep(.1,1.3,low)));
   vec3 green=mix(vec3(.026,.044,.009),vec3(.266,.348,.038),smoothstep(.44,.78,bed)*grit.b);
   substrate=mix(substrate,green*(.48+pores+.52*micro),moss*.95);
   substrate*=1.-.79*cut-.39*warp.g;
   substrate*=1.-.42*dark;
   rough=mix(rough,.78-.35*dark,a*.68);
  }else if(bark){
   float rib=sin(q.x*130.+31.*rocky.r+6.*p.y+3.*leak);
   substrate=mix(substrate,vec3(.15,.068,.021)*(.37+.32*rib+.98*grain+leak),.61);
  }else{
   float iron=smoothstep(.42,.48,.44*warp.r+.27*rocky.r+.14*leak+.15*sand);
   float lip=1.-smoothstep(.01,.092,abs(iron-.45));
   vec3 oxide=mix(vec3(.082,.031,.012),vec3(.64,.194,.049),smoothstep(.32,.72,run+.26*grain));
   substrate=mix(substrate,vec3(.043,.055,.055)*gritLight,.65);
   substrate=mix(substrate,oxide*(.46+1.6*grain+.61*grit.b),iron);
   substrate*=1.-cut*.71;
   substrate+=vec3(.48,.31,.171)*lip;
   illumination+=vec3(.114,.072,.045)*(1.-night)*a*(.46+iron);
   metal*=1.-iron*a*.95;
   rough=mix(rough,.24+.53*iron,a);
  }
  base=mix(base,max(substrate,vec3(.002)),a);
  float bump=(.47+.48*moss+.39*cut+.31*dark)*a*(1.-smoothstep(.018,.11,footprint));
  n=normalize(n+bump*(tangent*(grit.b-grit.r+grain)+bitan*(pores-rocky.b+.5*cut)));
  illumination*=1.-a*(.24*cut+.18*dark);
 }
 if(margin.y>.5){
  mat2 R;
  vec4 pool=plungePool(p.xz,R);
  float spray=torrent.x*(1.-smoothstep(1.,8.4,pool.w))*min(1.4,torrent.w);
  float wash=smoothstep(.4,.72,run+.21*dark+.08*sin(tm*1.63+p.y*2.3+leak*13.));
  float wetH=h-.48*run-.76*wash-sea-spray*(1.8+wash);
  float damp=reach*(1.-smoothstep(.0,.61,wetH));
  float film=reach*sat(cap+dark*wash+spray*(.28+.72*wash)+.36*wash*damp);
  base*=1.-(stone?.44:.21)*damp;
  wet=max(wet,damp);
  rough=mix(rough,.095+.09*pores,film);
  varnish=max(varnish,film);
  n=normalize(mix(n,g,.39*film)+bitan*film*.12*sin(45.*h+7.*tm+leak*8.));
 }
}
// ID 21 is reserved for the fractured edges, shoreline plants and flotsam.
// The mask lane differentiates basalt, moss, leaves and stripped bark.
vec3 wrackLight(vec3 p,vec3 n,vec3 al,vec3 rd,float kind){
 float sh=shade(p,n)*aperture(p);
 float f=pow(1.-sat(dot(-rd,n)),4.);
 float up=sat(n.y);
 float scatter=sat(dot(n,sun));
 bool plant=kind>.28&&kind<.76;
 vec3 v=al*al*(ambient*(.55+up*.83)+solar*(sh*(.11+scatter*.83))+.026);
 if(plant)v+=al*al*(ambient*.53+solar*sh*.12);
 if(kind>.55&&kind<.76)v+=al*al*(.23-.19*night);
 if(kind<.25)v*=vec3(1.19,.99,.63);
 if(kind>.28&&kind<.55)v*=vec3(1.3,1.06,.9);
 float gloss=kind>.55?.18:.035;
 v+=(ambient*(.11+f)+solar*sh*pow(sat(dot(reflect(rd,n),sun)),68.)*.84)*gloss;
 return v;
}
`;

// A coarse vortex in the lee of each support. Generated GLSL and the track
// integrator use the same centres, signs and radii, even when the camera cuts.
const eddies=[
 [11.93,-34.88,1.56,.61],[18.15,-33.32,1.85,-.44],
 [-26.52,-50.17,1.86,.47],[-19.46,-47.27,1.35,-.52],
 [24.95,-166.66,2.77,-.91],[10.04,-178.18,2.24,.85],
 [27.47,7.58,2.32,.63],[27.32,-12.04,2.3,-.46],
 [-35.32,-54.52,2.72,.83],[35.4,-97.62,2.09,-.73]
];
const eddyCode=`
vec3 spinFlow(vec2 pos,vec4 e){
 vec2 d=(pos-e.xy)/e.z;
 float f=max(0.,1.-dot(d,d)*.615);
 return vec3(vec2(-d.y,d.x)*f*f*e.w*2.56,f*f);
}
vec3 bankFlow(vec2 pos){
 vec3 a=vec3(0.);
 `+eddies.map(e=>'a+=spinFlow(pos,vec4('+e.map(x=>x.toFixed(4)).join(',')+'));').join('\n')+`
 return a;
}
`;
function driftCell(grid,x,z){
 const {x:a,z:b,w,h,step}=basin;
 let i=floor((x-a)/step),j=floor((z-b)/step);
 return i<0||j<0||i>=w||j>=h?-1:(i+w*j)*4
}
function currentAt(grid,x,z){
 let i=driftCell(grid,x,z);
 if(i<0||!grid[i])return [0,0];
 let vx=(grid[i+2]-128)/74,vz=(grid[i+3]-128)/74;
 for(const [a,b,r,w] of eddies){
  let dx=(x-a)/r,dz=(z-b)/r,f=1-(dx*dx+dz*dz)*.615;
  if(f<=0)continue;
  let k=f*f*2.56*w,drag=1-.98*f*f;
  vx=vx*drag-dz*k;vz=vz*drag+dx*k
 }
 return [vx,vz]
}
// Advect paths once at load. The grid holds distance to solid walls. A short
// tangent slide or a stop near a snag keeps sticks from swimming through piers.
function driftPaths(grid){
 const r=bankRng(607081),tracks=[];
 function source(x,z,wood,local=false){
  const size=wood?r(.32,1.14):r(.092,.242),space=wood?.31+size*.5:.28;
  const ok=(x,z)=>{let i=driftCell(grid,x,z);return i>=0&&grid[i+1]>space*25.5};
  if(!ok(x,z))return;
  const path=[x,z],phase=r(0,33),turn=r(-1,1),bias=r(0,TAU);
  for(let k=0;k<124;k++){
   let [u,v]=currentAt(grid,x,z);
   let d=.091*(local?1:.88);
   let dx=d*(u+.087*cos(k*.088+bias)),dz=d*(v+.057*sin(k*.115+phase));
   if(!ok(x+dx,z+dz)){
    if(ok(x+dx,z))dz=0;
    else if(ok(x,z+dz))dx=0;
    else break
   }
   x+=dx;z+=dz;
   path.push(x,z)
  }
  if(path.length<40)return;
  tracks.push({path:new Float32Array(path),size,phase,turn,bias,wood,id:tracks.length,local})
 }
 for(const [x,z,radius] of eddies)for(let i=0;i<71;i++){
  let angle=r(0,TAU),d=r(.17,1.55)*radius;
  source(x+d*cos(angle),z+d*sin(angle),i%12===0,true)
 }
 // Sparse shoals: a few open-water leaves and many more along banks.
 for(let i=0;i<3400;i++){
  let x=r(-48,48),z=r(-195,67),j=driftCell(grid,x,z);
  if(grid[j+1]<116||r()<.095)source(x,z,r()<.108)
 }
 // Long branches turn more slowly close to the retaining wall. Seed these
 // just upstream, using the same solid test as the scattered leaves.
 for(const [x,z] of [[11.4,-34.78],[12.08,-34.76],[24.61,-166.29],[27.54,6.74]]){
  let n=tracks.length;
  source(x,z,true,true);
  if(n<tracks.length){
   let obj=tracks[n];
   obj.phase=.02;obj.turn=.14;obj.bias=.28;obj.feature=true
  }
 }
 return tracks
}
function driftPose(track,t){
 let {path,size,phase,turn,bias,wood}=track;
 let last=path.length/2-1,step=(t+phase)*6.4%last;
 if(step<0)step+=last;
 let i=floor(step)*2,u=step%1;
 let x=mix(path[i],path[i+2],u),z=mix(path[i+1],path[i+3],u);
 let life=clamp(Math.min(step,last-step)*.14);
 return [x,z,bias+turn*step*.036+.34*sin(t*.92+phase),size*life]
}
// Each packed vertex is XYZ and one RGBA8 (sRGB colour, surface family).
// Store facets explicitly so wet edges can resolve distinct normal highlights.
function strandMesh(){
 const data=[];
 function vertex(p,c,k){data.push(p[0],p[1],p[2],(c>>16)+(c&65280)+((c&255)<<16)+(k<<24))}
 function tri(a,b,c,pigment,f){vertex(a,pigment,f);vertex(b,pigment,f);vertex(c,pigment,f)}
 function quad(a,b,c,d,p,f){tri(a,b,c,p,f);tri(a,c,d,p,f)}
 function tube(a,b,w,h,p,f,n=5){
  let v=norm(sub(b,a)),s=norm(cross(v,abs(v[1])>.95?I[0]:I[1])),d=cross(v,s);
  let u,v0;
  for(let i=0;i<=n;i++){
   let t=i*TAU/n,q=add(mul(s,cos(t)),mul(d,sin(t))),left=add(a,mul(q,w)),right=add(b,mul(q,h));
   if(i)quad(u,left,right,v0,tint(p,.69+.36*sin(1.9*i+1.6)),f);
   u=left;v0=right
  }
 }
 function flush(){
  const out=new Float32Array(data.length),packed=new Uint32Array(out.buffer);
  for(let j=0;j<data.length;j+=4){out[j]=data[j];out[j+1]=data[j+1];out[j+2]=data[j+2];packed[j+3]=data[j+3]}
  data.length=0;return out
 }
 return {tri,quad,tube,flush}
}
function makeBanks(emit){
 let faceID=0;
 // Faces are taken from the dimensions of railbridge, shore and weir.
 function face(x,z,angle,width,top,apron=false,scar=null){
  const r=bankRng(602041+faceID++*41357);
  const mesh=strandMesh(),{tri,quad,tube}=mesh,stamps=[];
  const c=cos(angle),s=sin(angle);
  const pt=(u,y,v)=>[x+c*u-s*v,y,z+s*u+c*v];
  const stone=0x978775;
  function nodule(u,y,v,a,b,d,p,k){
   let high=pt(u+r(-.39,.39)*a,y+b,v),low=pt(u,y-b,v);
   let first,last;
   for(let j=0;j<=6;j++){
    const phi=j*PI/3;
    const du=a*cos(phi)*r(.71,1.19),dv=d*sin(phi)*r(.69,1.13),edge=r(-.22,.21);
    let pair=j===6?first:[pt(u+du,y+b*(.5+edge),v+dv),pt(u+du*.88,y+b*(edge-.54),v+dv*.86)];
    if(j){
     tri(last[0],pair[0],high,tint(p,r(.83,1.13)),k);
     quad(last[0],pair[0],pair[1],last[1],tint(p,r(.62,1.07)),k);
     tri(last[1],pair[1],low,tint(p,r(.43,.84)),k)
    }else first=pair;
    last=pair
   }
  }
  function fern(u,y,v,scale){
   for(let j=0;j<5;j++){
    const a=r(-1.31,1.31),len=scale*r(.55,1.22),rise=r(.18,.72);
    const blade=(t,side)=>pt(u+len*(sin(a)*t+side*cos(a)),y+len*(rise*sin(t*2.64)-.42*t*t),v+len*(cos(a)*t-side*sin(a)));
    let prev=blade(0,0);
    for(let i=1;i<=9;i++){
     let t=i*.11,tip=blade(t,0),w=.129*sin(t*PI)**.69;
     quad(blade(t-.11,-.008),blade(t-.11,.008),blade(t,.005),blade(t,-.005),0x827535,103);
     for(let d of [-1,1]){
      let point=blade(t+.071,w*d*r(.89,1.18)),outer=blade(t-.047,w*d*.51);
      let p=tint(0x8a9c42,r(.41,1.07)*(.67+.58*t));
      tri(prev,point,outer,p,104);tri(prev,tip,point,tint(p,.78),104)
     }
     prev=tip
    }
   }
  }
  // Sparse detail on supports outside the central canal.
  const count=Math.ceil(width/(abs(x)>33?.425:.246));
  const h=apron?.162:.53;
  for(let i=0;i<count;i++){
   let u=(i+.38+r(-.22,.22))*width/count-width/2;
   let bulge=.45+.26*sin(2.61*u+z)+.24*cos(4.11*u+x)+r(-.13,.13);
   let b=h*(.24+.96*bulge);
   // Fragments and exposed gravel at three physical scales. The upper
   // contour has holes through which the original wall remains visible.
   for(let j=0;j<(apron?2:5);j++){
    let y=r(-.024,b),q=r(.044,.213)*(1.04-.46*y/h);
    let d=apron?.073:r(.063,.157)*(.49+bulge);
    let p=tint(r()<.39?0x716c34:stone,r(.39,.91));
    nodule(u+r(-.13,.13),y,-.012,q,q*r(.37,1.09),d,p,33);
    if(y<.115)stamps.push([u,.09,d+.13,.16]);
    if(j<3)nodule(u+r(-.11,.11),y,d*.31,.034,.032,.041,tint(stone,r(.62,1.41)),38)
   }
   if(bulge>.31){
    let y=apron?.256:b*.69;
    for(let j=0;j<5;j++){
     let q=r(.064,.14);
     nodule(u+r(-.14,.14),y+r(-.076,.044),r(-.011,.034),q*1.17,q*.78,q*1.11,tint(0x748944,r(.30,.81)),91)
    }
    for(let j=0;j<7;j++){
     let off=u+r(-.09,.09),l=r(.26,1.17)*Math.min(y+.06,.47),v=r(.074,.133);
     let p=tint(0x73832b,r(.36,.81));
     tube(pt(off,y+.03,v),pt(off+r(-.04,.04),y-l,v*.55),r(.007,.025),.001,p,91,3)
    }
    if(r()<(apron?.38:.205))fern(u,y,.075,r(.31,.67))
   }
   if(!apron&&r()<.26){
    let y=r(.51,Math.min(2.83,top)),u0=u;
    for(let j=0;j<6;j++){
     let x1=u0+r(-.105,.105),dy=r(.047,.171);
     quad(pt(u0,y,.004),pt(u0+.011,y,.004),pt(x1+.009,y-dy,.006),pt(x1,y-dy,.006),0x241d14,18);
     if(j===2&&r()<.39)fern(u0,y,.003,r(.21,.44));
     u0=x1;y-=dy
    }
   }
   if(apron){
    for(let j=0;j<6;j++){
     let a=pt(u,.256,-r(.025,.21)),q=r(.062,.283);
     tri(a,add(a,[.018,0,.008]),add(a,[r(-.14,.14),q,r(-.092,.11)]),tint(0xada049,r(.52,1.1)),110)
    }
   }
  }
  // A dark inset behind rusted reinforcing bars. Their ends disappear into
  // the ragged lip and the old collision face stays where it was.
  if(scar){
   const [u0,y0,dx,dy,slant]=scar;
   const pt0=(u,y,d)=>pt(u+u0,y+y0,d);
   let R=bankRng(7813+z*121),last,first;
   for(let k=0;k<=34;k++){
    let a=k*TAU/34,l=R(.81,1.15),dv=dy*l*sin(a);
    let du=dx*l*cos(a)+slant*dv;
    if(slant){
     du+=.094*sin(4*a);
     dv+=.063*cos(3*a)
    }
    let rim=k===34?first:[pt0(du,dv,.009),pt0(du*1.14,dv*1.15,R(.047,.089)),pt0(du*1.26,dv*1.28,-.019)];
    if(k){
     tri(pt0(0,0,.01),rim[0],last[0],tint(slant?0x615138:0x31291c,R(.58,.93)),27);
     quad(rim[0],last[0],last[1],rim[1],tint(0x786650,R(.4,1.24)),32);
     quad(rim[1],last[1],last[2],rim[2],tint(0x898171,R(.62,1.12)),32)
    }else first=rim;
    // Broken aggregate occludes the rim and some of the steel.
    if(slant&&k<34){
     for(let j=0;j<(sin(a*3+.51)>.31?4:1);j++){
      const f=R(.61,1.08),b=R(.063,.155);
      nodule(u0+du*f,y0+dv*f,.027,b*1.36,b,.65*b,tint(stone,R(.43,1.12)),32)
     }
    }
    last=rim
   }
   for(let dir=0;dir<2;dir++){
    const a=dir?dx:dy,b=dir?dy:dx;
    for(let j=-floor(a/.26);j<=floor(a/.26);j++){
     let off=j*.24+R(-.023,.023),span=b*sqrt(1-(off/a)**2);
     const bar=(at,w)=>dir?pt0(off+w,at,.039):pt0(at+slant*off,off+w,.064);
     tube(bar(-span,-.012),bar(span,.009),.024,.018,0xd57338,219);
     for(let n=-span;n<span;n+=.081)tube(bar(n,0),bar(n+.012,0),.026,.026,0xf49351,217)
    }
   }
   fern(u0-dx*.83,y0-dy*.46,.072,.54);
   fern(u0+dx*.3,y0+dy,.046,.31);
   fern(u0-.57,top-.19,.02,.85)
  }
  if(top<4&&!apron&&abs(c)>.9&&z>-60){
   // Roots concentrate silt and split the outer course in patches.
   const plant=bankRng(780+floor(z*100));
   for(let i=0;i<10;i++){
    const u=plant(-.46,.46)*width,h=plant(.21,1.22);
    for(let j=0;j<17;j++){
     let d=plant(.026,.154),y=plant(.031,h);
     let k=u+plant(-.33,.33)*(.94-.37*y);
     nodule(k,y,.026,d*1.21,d,.96*d+.021,tint(0x8d764b,plant(.28,.94)),31);
     if(j%3===1)nodule(k,y+d,.02,d*.83,d*.84,d*1.16,tint(0x6a771b,plant(.34,.84)),84)
    }
    fern(u,h,.01,plant(.29,.61))
   }
  }
  emit([x,1,z],width*.5+2,mesh.flush(),stamps.map(([u,w,d,h])=>{
   let p=pt(u,0,.049);return [p[0],p[2],angle,w,d,h]
  }))
 }
 const a=.39;
 for(let i of [-54,-22,19,51]){
  const point=(x,z)=>[cos(a)*(i+x)-sin(a)*z,sin(a)*(i+x)+cos(a)*z-48];
  for(let k of [-1,1]){
   face(...point(0,k*6.2),a+(k<0?PI:0),7.4,3.4);
   face(...point(3.7*k,0),a-k*PI*.5,12.4,3.4)
  }
 }
 // Leave intact panels between spalls. Position, half extents and
 // shear are in wall space. The back two panels sit in deeper shade.
 const scars={
  0:[-.56,1.38,.71,.38,-.53],
  2:[-.23,2.29,.74,.89,.39],
  5:[.81,1.68,.86,.39,-.63],
  8:[-0.05760444991688339,2.567603781106836,0.7960402970894409,0.5077549567162716,0],
  9:[0.06826342547938415,2.2401606996734813,0.666456537997341,0.8004806146735155,0]
 };
 for(let i=0;i<10;i++){
  let x=31+2.6*sin(i*.5),z=13-i*5;
  face(x-2.5,z,PI*.5,5,4.95,false,scars[i]);
  if(i===0||i>=4)face(x,z+2.505,0,5,4.95)
 }
 for(let [i,[x,z,h,w]] of mistSources.entries()){
  let a=[-.69,.92,.54][i];
  for(let k of [-1,1]){
   let d=w*.814*k;
   face(x+d*cos(a)-3.16*sin(a),z+d*sin(a)+3.16*cos(a),a,5.71,.26,true)
  }
 }
}

// Curled leaves, torn lobes and tapered branches. The floating meshes are
// built once per frame, then reused for the colour pass and its reflection.
function flotsam(t,c,mesh,stamp){
 const {tri,tube}=mesh;
 const colors=[0xc67322,0xe5ac42,0xa93912,0xb68133,0xd05118,0x92511c,0xb28528,0xaa9b4d,0x8d451b];
 let N=0;
 if(!opt.wrack)return 0;
 for(const tr of shoreScene.tracks){
  const {id,bias,phase,wood}=tr;
  if((tr.feature?.13:id*.61803%1)>=opt.wrack*.65||(!opt.quality&&!tr.feature&&id%3===2))continue;
  let [x,z,a,size]=driftPose(tr,t);
  let dx=x-c.eye[0],dz=z-c.eye[2],dd=dx*dx+dz*dz+c.eye[1]*c.eye[1];
  if(dd>961||size<.016||dx*c.b[2][0]+dz*c.b[2][2]-c.b[2][1]*c.eye[1]<-1.4)continue;
  size*=clamp((961-dd)*.0025);
  if(size<.016||dd>size*size*11500)continue;
  N++;
  let h=sin(t*2.1-x*.76-z*1.4),heave=sin(phase+2.25*t);
  let y=.009+.004*h+.003*heave;
  let ca=cos(a),sa=sin(a);
  const at=(u,v,w)=>[x+size*(ca*u-sa*v),y+size*(w+u*.038*h+.035*v*heave),z+size*(sa*u+ca*v)];
  stamp(x,z,a,size*.49,size*(wood?.048:.26),wood?.42:.17);
  if(wood){
   let start=at(-.51,0,.009),mid=at(-.16,.031,.023),end=at(.5,-.027,.004),fork=at(.135,-.01,.018);
   tube(start,mid,.039*size,.034*size,0xb77e44,233);
   tube(mid,fork,.036*size,.026*size,0x935328,233);
   tube(fork,end,.027*size,.013*size,0x8b633e,233);
   tube(fork,at(.34,.14,.076),.018*size,.003*size,0xae7436,233,4);
   tube(mid,at(.05,-.19,.018),.014*size,.004*size,0xac722c,233,4);
   tube(end,at(.505,-.027,.003),.016*size,.002*size,0xebbf77,231,6);
   continue
  }
  let col=colors[id%colors.length],maple=id%4===1;
  const base=at(-.39,0,.004),spine=at(.0,.021,.053),point=at(.58,.02,.033+.058*h);
  for(let d of [-1,1]){
   if(maple){
    let last=base;
    for(let [u,v] of [[-.36,.34],[-.154,.22],[-.132,.435],[.064,.292],[.33,.39],[.171,.133],[.362,.108]]){
     let tip=at(u,d*v,.016+.13*v*cos(d*3.12+u*8+bias));
     tri(spine,last,tip,tint(col,.89+.22*sin(u*27)),165);last=tip
    }
    tri(spine,last,point,col,165)
   }else{
    let w=.134+.089*sin(id*2.1);
    const a=at(-.17,d*w,.029),b=at(.126,d*w*1.19,.066+.041*heave*d),l=at(.35,d*w*.68,.036);
    tri(base,a,spine,tint(col,.79),164);tri(a,b,spine,tint(col,1+.13*d),164);
    tri(spine,b,l,col,164);tri(spine,l,point,tint(col,.87),164)
   }
  }
  if(dd<105){
   tube(at(-.67,-.04,.03),base,.009*size,.013*size,0xb98441,161,3);
   tri(at(-.42,-.014,.014),at(-.42,.014,.014),add(spine,[0,.002,0]),0xffc562,164)
  }
 }
 return N
}
const bankVS=`
layout(location=0) in vec3 pos;
layout(location=1) in vec4 tint;
out vec3 point;
flat out vec4 dye;
void main(){
 point=pos;dye=tint;
 vec3 v=(pos-eye)*cam;
 gl_Position=vec4(v.xy/lens+jit*v.z,v.z-2.*nearP,v.z);
}`;
const bankFS=`
in vec3 point;
flat in vec4 dye;
uniform sampler2D noiseMap;
uniform float mirror;
layout(location=0) out vec4 color;
layout(location=1) out vec4 normedge;
void main(){
 if(mirror>.5&&point.y<.0)discard;
 vec3 n=normalize(cross(dFdx(point),dFdy(point)));
 vec2 st=vec2(point.x+point.z*.77,point.y+.46*point.z);
 vec3 f=texture(noiseMap,st*vec2(.15,.24)).rgb-.5;
 float power=dye.a<.55?.67:.28;
 n=normalize(n+power*f);
 float shade=.94+.58*f.r+.26*f.b;
 if(dye.a>.28&&dye.a<.393){
  float f0=texture(noiseMap,st*.035).g;
  shade*=.53+f0+.73*f.g;
  n=normalize(.31*n+vec3(.05,.74,.15)+f);
 }
 if(dye.a<.25){
  vec3 stone=texture(noiseMap,st*vec2(.047,.079)).rgb;
  shade*=.4+1.13*stone.r+.46*f.g;
  n=normalize(n+.71*(stone-.5));
 }
 if(dye.a<.55)shade*=.54+.56*smoothstep(-.03,.28,point.y);
 color=vec4(dye.rgb*shade,21./255.);
 normedge=vec4(n*.5+.5,dye.a);
}`;
const printVS=`
layout(location=0) in vec3 centre;
layout(location=1) in vec3 params;
uniform vec2 markOrigin;
out vec2 rel;
flat out vec3 shape;
void main(){
 vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2)-1.;
 rel=q*(params.xy+.313);
 float c=cos(centre.z),s=sin(centre.z);
 vec2 world=centre.xy+mat2(c,s,-s,c)*rel;
 gl_Position=vec4((world-markOrigin)/vec2(8.,16.),0.,1.);
 shape=params;
}`;
const printFS=`
in vec2 rel;
flat in vec3 shape;
uniform float clock;
out vec4 outC;
void main(){
 vec2 q=abs(rel);
 float a=max(.001,shape.x-shape.y);
 float d=length(vec2(max(0.,q.x-a),rel.y))-shape.y;
 float wave=cos(66.*d-clock*5.1);
 float power=shape.z;
 float radius=.065+.149*power;
 float foam=(.5+.5*wave)*(1.-smoothstep(0.,radius,d));
 float lid=1.-smoothstep(-.019,.046,d);
 float rim=1.-smoothstep(.0,.039,abs(d-.021));
 outC=vec4(foam*power,lid,rim*min(.99,1.72*power),1.-smoothstep(-.025,.109,d));
}`;
// Static banks repeat two complete vertices per quad. Share a vertex only
// when both the float bits and packed material agree, preserving seams.
function indexBank(data){
 const raw=new Uint32Array(data.buffer,data.byteOffset,data.length);
 const n=raw.length/4,ids=new Uint16Array(n);
 let length=1,used=0;while(length<2*n)length*=2;
 const slot=new Uint32Array(length);
 for(let i=0;i<n;i++){
  const j=4*i,x=raw[j],y=raw[j+1],z=raw[j+2],w=raw[j+3];
  let h=Math.imul(x^Math.imul(y^Math.imul(z^w,16777619),16777619),16777619);
  h=(h^(h>>>16))&(length-1);
  while(slot[h]){
   const k=4*(slot[h]-1);
   if(raw[k]===x&&raw[k+1]===y&&raw[k+2]===z&&raw[k+3]===w)break;
   h=(h+1)&(length-1)
  }
  if(!slot[h]){
   if(used===65535)throw Error("Bank exceeds index range");
   raw.copyWithin(used*4,j,j+4);slot[h]=++used
  }
  ids[i]=slot[h]-1
 }
 return {vertices:data.subarray(0,used*4),ids}
}
function strandBuffer(data){
 const vao=G.createVertexArray(),vbo=G.createBuffer();
 G.bindVertexArray(vao);G.bindBuffer(G.ARRAY_BUFFER,vbo);
 G.vertexAttribPointer(0,3,G.FLOAT,false,16,0);
 G.vertexAttribPointer(1,4,G.UNSIGNED_BYTE,true,16,12);
 G.enableVertexAttribArray(0);G.enableVertexAttribArray(1);
 const indexed=data&&data.length/4<65536&&indexBank(data);
 if(indexed){
  G.bufferData(G.ARRAY_BUFFER,indexed.vertices,G.STATIC_DRAW);
  G.bindBuffer(G.ELEMENT_ARRAY_BUFFER,G.createBuffer());
  G.bufferData(G.ELEMENT_ARRAY_BUFFER,indexed.ids,G.STATIC_DRAW)
 }else if(data)G.bufferData(G.ARRAY_BUFFER,data,G.STATIC_DRAW);
 G.bindVertexArray(null);
 return {vao,vbo,indexed:!!indexed,count:data?data.length/4:0}
}
function initShore(){
 const b=shoreScene;
 b.shader=createProgram(common+bankVS,bankFS);
 b.mark=createProgram(printVS,printFS);
 b.drifts=strandBuffer();b.mesh=strandMesh();
 makeBanks((pos,r,data,points)=>b.cells.push({...strandBuffer(data),pos,r,points}));
 b.target=G.createFramebuffer();
 G.bindFramebuffer(G.FRAMEBUFFER,b.target);
 G.framebufferTextureLayer(G.FRAMEBUFFER,G.COLOR_ATTACHMENT0,boltMap,0,9);
 if(G.checkFramebufferStatus(G.FRAMEBUFFER)!==G.FRAMEBUFFER_COMPLETE)throw Error('Water contact atlas');
 G.bindFramebuffer(G.FRAMEBUFFER,null);
 b.vao=G.createVertexArray();b.vbo=G.createBuffer();
 G.bindVertexArray(b.vao);G.bindBuffer(G.ARRAY_BUFFER,b.vbo);
 for(let i=0;i<2;i++){
  G.enableVertexAttribArray(i);G.vertexAttribDivisor(i,1);
  G.vertexAttribPointer(i,3,G.FLOAT,false,24,i*12)
 }
 G.bindVertexArray(null)
}
function planShore(c,t){
 const b=shoreScene,mask=marginMask(),v=c.b[2];
 b.visible=b.floats=b.stamps=0;b.drifts.count=0;
 const center=[c.eye[0]+v[0]*3,c.eye[2]+v[2]*5].map(x=>Math.round(x*32)/32);
 const args={margin:mask,markOrigin:center};
 if(!fringeMode())return args;
 const points=[];
 function stamp(x,z,a,w,d,power){
  if(abs(x-center[0])<8.9&&abs(z-center[1])<16.9)points.push(x,z,a,w,d,power)
 }
 if(mask[1]){
  if(mask[0])for(const cell of b.cells)for(const pt of cell.points)stamp(...pt);
  if(floorMode()&2)for(const pt of understory.contacts)stamp(...pt);
  if(arborMode()){for(const pt of timber.contacts)stamp(...pt)}
  else if(opt.grove)for(const i of [-22,19])for(const d of [-1,1])for(let j=0;j<(i<0?5:3);j++){
   const x=i+d*(3.73+.335*j),z=6.89;
   stamp(x*cos(.39)-z*sin(.39),x*sin(.39)+z*cos(.39)-48,.39,.23,.17,.89)
  }
 }
 if(mask[2]&&c.eye[1]<31){
  b.floats=flotsam(t,c,b.mesh,stamp);
  if((floorMode()&3)===3&&opt.wrack>0)b.floats+=caughtLeaves(t,c,b.mesh,stamp);
  const data=b.mesh.flush();
  b.drifts.count=data.length/4;
  G.bindBuffer(G.ARRAY_BUFFER,b.drifts.vbo);
  G.bufferData(G.ARRAY_BUFFER,data,G.DYNAMIC_DRAW)
 }
 if(!mask[1]&&!mask[2])return args;
 b.stamps=points.length/6;
 G.bindFramebuffer(G.FRAMEBUFFER,b.target);G.viewport(0,0,512,1024);
 G.clearBufferfv(G.COLOR,0,new Float32Array(4));
 if(b.stamps){
  G.disable(G.DEPTH_TEST);G.enable(G.BLEND);G.blendEquation(G.MAX);
  use(b.mark,{markOrigin:center,clock:t});
  G.bindVertexArray(b.vao);G.bindBuffer(G.ARRAY_BUFFER,b.vbo);
  G.bufferData(G.ARRAY_BUFFER,new Float32Array(points),G.STREAM_DRAW);
  G.drawArraysInstanced(G.TRIANGLES,0,3,b.stamps);
  G.bindVertexArray(null);G.disable(G.BLEND);G.blendEquation(G.FUNC_ADD)
 }
 G.bindFramebuffer(G.FRAMEBUFFER,null);return args
}
function drawShore(c,mirror){
 const b=shoreScene,m=fringeMode();
 if(!(m&1)&&!b.drifts.count)return;
 use(b.shader,{eye:c.eye,cam:c.b.flat(),lens:c.tan,jit:c.jit,noiseMap:noiseTex,mirror:+mirror});
 function draw(cell){
  G.bindVertexArray(cell.vao);
  if(cell.indexed)G.drawElements(G.TRIANGLES,cell.count,G.UNSIGNED_SHORT,0);
  else G.drawArrays(G.TRIANGLES,0,cell.count);account(cell.count/3);
  if(!mirror)b.visible+=cell.count/3
 }
 if(m&1)for(let cell of b.cells){
  const d=sub(cell.pos,c.eye),r=cell.r,z=dot(d,c.b[2]);
  if(z< -r||dot(d,d)>(r+(opt.quality?64:37))**2)continue;
  if(abs(dot(d,c.b[0]))>c.tan[0]*z+r*Math.hypot(1,c.tan[0])||abs(dot(d,c.b[1]))>c.tan[1]*z+r*Math.hypot(1,c.tan[1]))continue;
  draw(cell)
 }
 if(b.drifts.count)draw(b.drifts);
 G.bindVertexArray(null)
}

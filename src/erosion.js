// RGB shares the periodic discharge texture. Keep alpha and the world RNG intact.
// R: mineral blooms and erosion, G: undercut fracture, B: exposed aggregate.
function packWeathering(pixels,w,h){
 let state=0x63a710f2;
 const rnd=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
 const map=length=>Float32Array.from({length},rnd);
 const sat=x=>Math.max(0,Math.min(1,x));
 function fbm(){
  const out=new Float32Array(w*h);
  let a=.56;
  for(let s=64;s>=1;s>>=1){
   const cols=w/s,rows=h/s,tile=map(cols*rows);
   for(let y=0;y<h;y++){
    const j=y/s|0,row=j*cols,next=((j+1)%rows)*cols;
    const v=y/s-j,f=v*v*(3-2*v);
    for(let x=0;x<w;x++){
     const i=x/s|0,k=(i+1)%cols,u=x/s-i,g=u*u*(3-2*u);
     const left=tile[row+i]*(1-f)+tile[next+i]*f;
     const right=tile[row+k]*(1-f)+tile[next+k]*f;
     out[y*w+x]+=((1-g)*left+g*right-.5)*a
    }
   }
   a*=.694
  }
  return out
 }
 const stain=fbm(),warp=fbm();
 // F2-F1 on a torus. Offset the coarse cells with a second, smaller warp,
 // then interrupt the network so it doesn't form continuous polygons.
 function field(fracture,cols){
  const rows=cols*2,scale=cols/w;
  const ax=map(cols*rows),ay=map(cols*rows),tone=map(cols*rows);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const k=x+y*w,s=stain[k],t=warp[k];
   const u=x*scale+(fracture?.86:.23)*s,v=y*scale+(fracture?.79:.21)*t;
   const i=Math.floor(u),j=Math.floor(v);
   let a=10,b=10,id=0;
   for(let dy=-1;dy<=1;dy++){
    const row=((j+dy+rows)%rows)*cols;
    for(let dx=-1;dx<=1;dx++){
     const idx=row+(i+dx+cols)%cols;
     const du=i+dx+.1+.8*ax[idx]-u,dv=j+dy+.1+.8*ay[idx]-v;
     const d=du*du+dv*dv;
     if(d<a){b=a;a=d;id=idx}else if(d<b)b=d
    }
   }
   if(fracture){
    const d=(Math.sqrt(b)-Math.sqrt(a))/scale;
    const active=sat(.56+2*s-1.9*t);
    pixels[4*k]=Math.round(255*sat(.5+s));
    pixels[4*k+1]=Math.round(255*active*sat(1.32-d/(1.4+2*active)))
   }else{
    const pebble=sat((.29-a)*5.2);
    pixels[4*k+2]=Math.round(255*sat(.27+.27*t+pebble*(.13+.55*tone[id])+.18*(rnd()-.5)))
   }
  }
 }
 field(true,7);field(false,116)
}


// Included by the material shader; main and reflected views share world coordinates.
const erosionCode=`
uniform float ageGain;
float closeTo(float x,float radius){return 1.-smoothstep(.16*radius,radius,abs(x));}
// Project gravity along each coach. The lead car has a different cant and height.
// X = distance to a frame, Y = height above its sill, Z = distance to a rivet row.
vec3 coachJoints(vec3 p,vec3 n){
 vec2 axis=vec2(.924909,.380188);
 vec2 delta=p.xz+vec2(0.,48.);
 float x=dot(delta,axis),side=dot(delta,vec2(-axis.y,axis.x))-.55;
 bool lead=x<22.8;
 vec2 q=vec2(x-(lead?12.9:x<42.58?32.66:52.5),p.y-(lead?16.26:17.19));
 if(lead)q=mat2(.994802,-.101823,.101823,.994802)*q;
 if(abs(side)>2.31||abs(q.x)>10.1||q.y<.62||q.y>4.1)return vec3(9.);
 float u=abs(q.x);
 float post=min(min(abs(u-.95),abs(u-3.)),min(abs(u-5.05),abs(u-6.95)));
 post=min(post,min(abs(u-7.97),abs(u-9.4)));
 if(abs(dot(n.xz,axis))>.75)post=min(abs(abs(side)-.546),abs(abs(side)-1.55));
 float row=min(abs(q.y-1.14),min(abs(q.y-1.83),abs(q.y-3.54)));
 return vec3(post,q.y-2.16,row);
}
vec3 ageSurface(vec3 p,vec3 g,vec2 st,int m,float sill,float gap,float footprint,
                float amount,bool slender,float up,float pores,float line,float pool,
                inout vec3 base,inout vec3 n,inout float rough,inout float metal,
                inout float wet,inout float rust,inout float chip){
 bool stone=m==0||m==13,facade=m==2||m==14;
 bool iron=m==1||m==20,coat=m==10||m==11||m==17;
 bool timber=m==25;
 if(!(stone||facade||iron||coat||timber||m==4))return vec3(0.);
 float wall=1.-smoothstep(.45,.95,abs(g.y));
 float fade=1.-smoothstep(.038,.32,footprint);
 float lod=log2(max(.01,73.*footprint));
 // The second projection breaks repetition and makes broad porous damage
 // visible even after fine chips shrink below the pixel footprint.
 vec2 ref=st*vec2(1.,.5)/7.;
 vec3 coarse=textureLod(boltMap,ref*vec2(.347,.283)+.47,max(0.,lod-1.68)).rgb;
 vec2 tc=ref+vec2(.051,.019)*(coarse.r-.5);
 vec3 pat=textureLod(boltMap,tc,max(0.,lod)).rgb;
 vec3 small=textureLod(boltMap,ref*3.37-.173,max(0.,lod+1.75)).rgb;
 float grain=.56*small.r+.28*pat.b+.16*pores;
 float wear=.56*pat.r+.25*coarse.r+.19*grain;
 vec2 flowUV=vec2(st.x*.37+.009*pat.r,st.y*.011+.037*coarse.r);
 vec3 flow=textureLod(boltMap,flowUV,max(0.,lod+1.23)).rgb;
 float channel=.51*flow.r+.21*flow.b+.13*pat.r+.15*line;
 float streak=wall*smoothstep(.46,.71,channel);
 float trail=streak*(.34+.66*sill);
 float relief=0.,bleach=0.,scale=0.;
 vec3 old=base;
 float oldWet=wet,oldR=rough,oldM=metal,oldRust=rust,oldChip=chip;
 float fracture=pat.g*fade;
 if(stone||facade){
  // Exposed cement lightens; water from ledges and ferrous fixings stains it.
  float washed=smoothstep(.39,.69,wear+.1*sill);
  float oxide=wall*smoothstep(.59,.79,channel+.1*sill+.11*(coarse.r-.5));
  float rim=gap*(.56+.44*pat.b);
  float damage=smoothstep(.49,.68,wear+.22*rim+.14*fracture+.05*up);
  relief=sat(fracture*1.4+.87*damage);
  float pit=(1.-smoothstep(.14,.34,pat.b+.13*(small.r-.5)))*fade;
  float pebbles=(pat.b-.467)*fade;
  vec3 cement=base*vec3(1.17,1.066,.996)+vec3(.044,.038,.032)*washed;
  cement*=.89+.6*(coarse.r-.5)+.85*(grain-.41)+.42*pat.r;
  vec3 stoneTint=mix(vec3(.113,.101,.081),vec3(.542,.48,.387),sat(.41+pebbles*1.65));
  cement=mix(cement,stoneTint,damage*(.17+.35*fade));
  cement*=1.+damage*(pebbles*.79-.32*pit)+rim*.21;
  cement*=1.-.76*fracture-.16*small.g*fade;
  cement*=mix(vec3(1.08,1.07,1.04),vec3(.28,.274,.226),trail);
  cement=mix(cement,vec3(.143,.052,.015)*(.64+pat.b),oxide*.69);
  // Capillary action leaves a dark algae bed and a broken pale salt rim.
  float h=p.y-1.14-.61*(coarse.r-.5)-.26*pat.r-.13*grain;
  float damp=(1.-smoothstep(-.18,.42,h))*wall;
  float salt=closeTo(h,.12+.06*flow.r)*wall;
  if(lichen>.5){
   float moss=smoothstep(.584,.74,wear+.135*trail+.21*damp+.14*sill*wall+.058*up);
   cement=mix(cement,mix(vec3(.018,.029,.005),vec3(.169,.194,.046),grain),moss*(.63+.33*damp));
  }
  cement*=1.-.33*damp;
  cement+=vec3(.155,.146,.121)*salt*(.18+grain);
  if(facade){
   // Glass retains its sky colour, interrupted by pale mineral smears.
   base=base*vec3(1.13,1.05,.98)*(.87+.36*grain-.43*trail);
   base+=vec3(.059,.055,.046)*trail;
   base=mix(base,cement,.27+.24*gap);
  }else base=cement;
  wet=sat(wet+.27*damp+.29*trail*(.34+rain));
  rough=clamp(rough+.12*damage-.31*trail-.076*washed-.14*damp,.14,.96);
  bleach=sat(.55*washed+.76*salt);scale=stone?.75:.16;
 }else if(coat||iron){
  vec3 seam=coachJoints(p,g);
  float below=smoothstep(-1.22,-.34,seam.y)*(1.-smoothstep(-.04,.064,seam.y));
  float drip=below*closeTo(seam.x,.029+.117*grain);
  float lip=closeTo(seam.y,.059)+closeTo(seam.z,.046);
  float paintEdge=sat(.52*gap+.31*lip+.42*drip+.15*sill);
  float metalWear=.37*pat.r+.235*grain+.245*small.r+.15*pores;
  float stress=metalWear+.149*paintEdge+.048*fracture+.051*streak;
  if(slender)stress-=.186;
  float bare=smoothstep(.679,.76,stress);
  float primer=smoothstep(.632,.698,stress)-bare;
  float oxide=smoothstep(.629,.756,stress+.137*drip+(iron?(m==20?.154:.038):-.03));
  float scuff=fracture*(.34+.66*small.r)*smoothstep(.45,.71,grain);
  trail=sat(.61*trail+.98*drip+.26*lip*channel);
  if(slender)trail*=.23;
  if(coat){
   bleach=smoothstep(.30,.71,wear+.084*up);
   // Sun-bleached vermilion, off-white primer, bare metal and iron oxide.
   if(m==17){
    base=base*vec3(.934,1.22,1.22)+vec3(.023,.013,.011);
    base=mix(base,vec3(.69,.185,.121)*(.66+.49*grain),.21+.405*bleach);
   }else base*=vec3(1.11,1.08,1.06);
   base*=.876+.29*grain+.36*(pat.r-.5);
   base+=vec3(.165,.136,.109)*(1.04*streak*grain+scuff);
   base=mix(base,vec3(.54,.451,.331)*(.55+.92*pat.b),primer*.84);
   base=mix(base,vec3(.083,.074,.061)+.109*grain,bare);
   chip=sat(bare+primer*.59+chip*.44);
   rough=mix(rough,.52+.18*grain,.55*bleach+.27*primer);
  }else{
   base*=vec3(1.26,1.086,.957)*(.71+.72*grain);
   base+=vec3(.095,.068,.04)*gap*(.32+pat.b)*(slender?.19:1.);
   chip=sat(.36*gap+.48*bare);
  }
  rust=sat(max(oxide,.82*rust)+.46*trail+.13*drip);
  vec3 ochre=mix(vec3(.042,.014,.006),vec3(.406,.143,.046),smoothstep(.27,.79,wear+.32*(pat.b-.42)));
  base=mix(base,ochre,rust*.86);
  base*=1.-.52*trail;
  metal=mix(metal,.81,bare)*(1.-.96*rust);
  rough=mix(rough,.865,rust*(1.-.58*wet));
  wet=sat(wet+trail*(.09+rain*.38));
  rough-=trail*.19;scale=iron?.32+rust*.32:.048+.29*rust+.19*chip;
  relief=sat(.71*primer+.86*bare);
 }else if(timber){
  relief=smoothstep(.36,.58,channel);
  base*=vec3(1.36,1.13,.95)*(.51+.82*relief+.23*grain-.42*fracture);
  scale=.65;
 }else{
  float mist=sat(.51*gap+.72*streak+.22*pat.r);
  base+=vec3(.083,.079,.071)*mist;
  rough+=.16*mist;scale=.026;
 }
 #ifndef MIRROR
 if(fade>.0){
  vec2 e=vec2(exp2(max(0.,lod)),0.);
  vec3 fx=textureLod(boltMap,tc+e.xy/512.,max(0.,lod)).rgb;
  vec3 fy=textureLod(boltMap,tc+e.yx/1024.,max(0.,lod)).rgb;
  vec3 heights=vec3(.59,stone?-.86:-.33,.31+.54*relief);
  vec2 slope=vec2(dot(pat-fx,heights),dot(pat-fy,heights));
  vec3 a=abs(g.y)>.7||abs(g.z)>=abs(g.x)?vec3(1,0,0):vec3(0,0,1);
  vec3 b=abs(g.y)>.7?vec3(0,0,1):vec3(0,1,0);
  vec3 bump=a*slope.x+b*slope.y;
  n=normalize(n+(bump-g*dot(g,bump))*scale*amount*fade*(1.-pool*.85));
 }
 #endif
 base=max(vec3(.001),mix(old,base,amount));
 rough=clamp(mix(oldR,rough,amount),.121,.98);
 wet=sat(mix(oldWet,wet,amount));metal=sat(mix(oldM,metal,amount));
 rust=sat(mix(oldRust,rust,amount));chip=sat(mix(oldChip,chip,amount));
 return clamp(vec3(relief,trail,bleach)*amount,0.,1.);
}
`;

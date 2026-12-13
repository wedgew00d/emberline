// One refracted ray to a variable-depth street bed, planar reflected colour,
// atmospheric in-scatter on the camera side. All coordinates are in metres.
const canalCode=eddyCode+`
uniform sampler2D bedMap,stateTex;
uniform float foamOn,refractOn,waveGain;
vec2 basinUV(vec2 p){return (p+vec2(80.,216.))/vec2(160.,320.);}
float inBasin(vec2 p){
 vec2 edge=min(p,1.-p);
 return smoothstep(.0,.042,min(edge.x,edge.y));
}
float cascadeDistance(vec2 q){
 return min(length(q-vec2(-36.,-61.)),min(length(q-vec2(36.,-103.)),length(q-vec2(19.,-176.))));
}
vec2 advected(vec2 p,vec2 velocity,float t){
 float a=fract(t*.246),b=fract(a+.5);
 vec2 rate=velocity*4.065;
 vec2 q1=(p-rate*(a-.5))*vec2(1.12,3.5);
 vec2 q2=(p-rate*(b-.5))*vec2(1.12,3.5)+vec2(32.11,8.44);
 vec2 r1=textureLod(noiseMap,q1/512.,0.).rg;
 vec2 r2=textureLod(noiseMap,q2/512.,0.).rg;
 return mix(r1,r2,abs(2.*a-1.));
}
// A moving network of light ridges, projected in the refracted solar direction.
float caustic(vec2 p,float time,float deep){
 vec2 w=p*1.91+vec2(.24,-.32)*time;
 vec2 warp=textureLod(noiseMap,(w*.69-time*.31)/512.,0.).ga;
 w+=(warp-.5)*1.84;
 vec3 f=textureLod(noiseMap,(w+vec2(time*.23,.0))/512.,0.).rgb;
 vec3 q=textureLod(noiseMap,(mat2(.84,-.54,.54,.84)*w+time*.15)/512.,0.).bga;
 vec3 h=abs(f*.58+.42*q-.5);
 float l=min(h.r,min(h.g,h.b));
 return exp(-l*(51.-11.*sat(deep)))*smoothstep(.13,.68,warp.x)*sat(1.4-deep*.31);
}
vec3 submergedRoad(vec2 x,float waterDepth,float width){
 // Fractured lanes and an old crossing run through the flooded avenue.
 vec2 st=vec2(x.x+x.y*.072,x.y);
 vec2 q=floor(st*6.5)*.153846;
 float blot=noise(st*1.18);
 float gravel=cells(floor(x*15.));
 float crack=noise(st*vec2(7.,1.2)+blot*1.1);
 vec3 bed=mix(vec3(.089,.113,.084),vec3(.209,.189,.133),noise(q*.57));
 bed*=.58+.41*blot+.39*gravel;
 vec2 tile=abs(fract(st*vec2(.63,.81))-.5);
 float seams=smoothstep(.466,.5,max(tile.x,tile.y));
 bed*=1.-seams*.36*(1.-width);
 float crossing=(1.-smoothstep(1.67,1.76,abs(st.y-4.3)))*(1.-smoothstep(.235,.263,abs(fract(st.x*.96)-.5)));
 float lane=(1.-smoothstep(.043,.072,abs(abs(st.x)-.171)))*smoothstep(2.,2.4,abs(st.y-4.3));
 float line=max(crossing,lane)*(1.-smoothstep(6.3,6.6,abs(st.x)));
 float intact=smoothstep(.23,.46,.56*crack+.28*gravel+.16*blot);
 bed=mix(bed,mix(vec3(.64,.382,.067),vec3(.61,.61,.474),crossing),line*intact*.83*(1.-width));
 float algae=smoothstep(.51,.77,noise(q*.54)*.65+.35*blot);
 return mix(bed,vec3(.046,.139,.071),algae*.73);
}
// The high-frequency crests follow the same outlet as the coarse height
// field. Retard the launch pulse by its time of travel across the pool.
vec4 breakingWaves(vec4 q,mat2 R,vec2 flow){
 float x=q.x,r=q.w;
 float bend=max(0.,abs(x)-q.z);
 vec2 dir=vec2(sign(x)*bend,q.y)/max(.13,r);
 float retarded=tm-r*.48;
 float kick=pressure(x,retarded);
 vec2 st=q.xy-vec2(.05,.35)*tm;
 vec2 twist=textureLod(noiseMap,(st*.79+vec2(.31,-.39)*tm)/512.,0.).rg-.5;
 float along=r+.63*twist.y+.36*kick+.23*sin(1.3*x-2.4*tm);
 float a=along*3.83-6.58*tm;
 float b=(along-twist.y*.85)*6.33-8.2*tm+.52*sin(1.7*x+tm);
 float crest=.53*cos(a)+.25*cos(b)+.22*cos(7.4*x-7.92*tm+3.2*q.y);
 float roll=.62*sin(a)+.27*sin(b)+.11*sin(2.9*x+2.39*q.y-5.3*tm);
 vec2 material=advected(q.xy+twist*.78,dir*(1.22+1.26*kick)+(flow*R)*.29,tm)-.5;
 vec2 small=textureLod(noiseMap,(st*vec2(6.,14.)+2.7*material+twist*4.-vec2(2.,7.)*tm)/512.,0.).rg-.5;
 vec2 turbulence=material*.52+small*.29;
 vec2 normal=R*(dir*roll*.37+turbulence+vec2(.09*sin(4.73*x+a),.02));
 float front=.34*crest+.41*material.x+.24*small.g+.19*twist.g+.23*kick;
 vec2 pores=q.xy+twist*.79+.51*material+.067*small;
 vec3 bubbles=textureLod(noiseMap,(pores*vec2(11.,14.)-vec2(.13,2.52)*tm)/512.,0.).rgb-.5;
 float foamLine=abs(.33*small.r+.27*bubbles.r+.68*material.y);
 float lace=1.-smoothstep(.008,.073,foamLine);
 float comb=front-.042*r+.24*bubbles.g;
 float froth=smoothstep(.04,.33,comb)*(.42+.58*lace)+.32*smoothstep(-.17,.08,comb)*lace;
 float fade=1.-smoothstep(3.8,16.,r);
 float roller=1.-smoothstep(.018,.14,abs(.54+roll+.64*small.r+.31*bubbles.r));
 froth+=roller*smoothstep(-.16,.23,comb+.06)*(.48+.33*lace);
 float wash=(1.-smoothstep(.22,4.7,r))*(.37+.38*material.x+.38*small.x+.28*lace);
 return vec4(normal*fade,sat((wash+froth)*fade),fade)*min(1.35,torrent.w);
}
vec3 canal(vec3 p,vec3 rd,float t,float geomGap,vec2 oldRipple,float crest){
 vec2 st=p.xz,coord=basinUV(st);
 float inside=inBasin(coord);
 vec4 bed=textureLod(bedMap,coord,0.);
 float bottom=mix(4.1,max(.115,bed.r*5.),inside);
 float coast=mix(10.,bed.g*10.,inside);
 vec2 flow=mix(vec2(.07,.52),(bed.ba*255.-128.)/74.,inside);
 vec4 prints=vec4(0.);
 vec3 eddy=vec3(0.);
 if(margin.y+margin.z>.5&&t<46.)prints=waterMarks(st);
 if(margin.y>.5&&t<96.){
  eddy=bankFlow(st);
  flow=flow*(1.-.98*eddy.z)+eddy.xy;
 }
 vec2 dx=vec2(.005,0.),dz=vec2(0.,.0025);
 vec4 wave=textureLod(stateTex,coord,0.);
 vec2 slope=vec2(textureLod(stateTex,coord+dx,0.).r-textureLod(stateTex,coord-dx,0.).r,
                 textureLod(stateTex,coord+dz,0.).r-textureLod(stateTex,coord-dz,0.).r)*inside;
 float whirl=1.-smoothstep(1.,11.5,cascadeDistance(st));
 float shoal=1.-smoothstep(.1,2.4,coast);
 float near=1.-smoothstep(17.,82.,t);
 vec2 field=advected(st,flow,tm);
 vec2 q=st+vec2(.22,.27)*field;
 // Differentiated, nonparallel wave fronts. Wind and the current travel
 // in different directions. Filter the short fronts at grazing angles.
 vec2 swells=vec2(.44,.90)*cos(dot(q,vec2(.71,1.52))-tm*1.93)*.036;
 swells+=vec2(-.952,.305)*cos(dot(q,vec2(-2.75,.83))-tm*2.68)*.025;
 swells+=vec2(-.32,.95)*cos(dot(q,vec2(-1.57,4.71))-tm*3.11)*.018;
 float hf=sat(near+.34);
 vec2 ripple=oldRipple*(.58+.17*rain+.58*crest)+waveGain*(
    (swells*.92+vec2(.058,.099)*(field-.5)*hf)*(1.+whirl+rain*.52)
    +slope*.89+whirl*(field.gr-.5)*.165);
 vec4 whitewater=vec4(0.);
 if(torrent.z>.5){
  mat2 R;
  vec4 fall=plungePool(st,R);
  if(fall.w<16.){
   whitewater=breakingWaves(fall,R,flow);
   ripple+=whitewater.xy*waveGain;
  }
 }
 float fringe=margin.y*near*(1.-smoothstep(.12,3.86,coast));
 float streaks=0.,curl=0.;
 if(fringe+prints.a+eddy.z>.001){
  vec2 roll=advected(st*2.16+field*.186,flow*1.86,tm)-.5;
  vec3 sheen=textureLod(noiseMap,(st*vec2(27.,43.)+roll*2.56+field*5.4-tm*flow*7.73)/512.,0.).rgb-.5;
  float bands=dot(st,vec2(6.14,14.02))-tm*3.3+5.65*roll.g+5.4*field.x;
  float arch=sin(bands+1.91*field.r+sheen.x*.47);
  float finger=length(eddy.xy);
  vec2 whorl=vec2(-eddy.y,eddy.x);
  float spiral=sin(6.2*finger+7.9*eddy.z+1.54*roll.g+2.2*field.r-1.34*tm);
  float broken=smoothstep(.03,.29,roll.g*.42+sheen.b*.28+field.r*.64-.24);
  curl=(1.-smoothstep(.017,.135,abs(spiral+.86*sheen.r)))*smoothstep(.065,.35,eddy.z)*broken;
  streaks=(1.-smoothstep(.012,.19,abs(arch+roll.r+.83*sheen.y)))*broken;
  ripple+=waveGain*(fringe*(vec2(arch*.047,arch*.072)+roll*.148+sheen.xy*.107)
          +whorl*.13*spiral+(.047*prints.a+prints.x*.175)*vec2(arch+sheen.y,roll.y+sheen.x));
 }
 ripple*=1.-.83*smoothstep(109.,368.,t);
 vec3 n=normalize(vec3(ripple.x,1.,ripple.y));
 vec3 r=reflect(rd,n);
 float nv=sat(dot(n,-rd)),nl=sat(dot(n,sun));
 float reflection=.024+.952*fifth(1.-nv);
 float sh=shade(p,vec3(0.,1.,0.))*aperture(p);
 vec3 through=refract(rd,n,.75019);
 vec2 path=through.xz/max(.42,-through.y);
 float approx=mix(bottom,max(.09,textureLod(bedMap,basinUV(st+path*bottom),0.).r*5.),.63*inside);
 float depth=min(approx,max(.04,geomGap*abs(rd.y)));
 vec2 bedPoint=st+mix(rd.xz/max(.26,-rd.y),path,refractOn)*depth;
 float lengthInWater=depth/max(.41,-through.y);
 vec3 trans=exp(-vec3(1.61,.704,.423)*lengthInWater);
 vec3 bottomColor=vec3(.08,.121,.09);
 if(t<85.){
  bottomColor=submergedRoad(bedPoint,depth,1.-near);
  // A single screen-space correction samples real submerged debris. Reject
  // off-screen rays, sky samples and foreground geometry above the surface.
  if(refractOn>.5){
   vec3 b=vec3(bedPoint.x,-depth,bedPoint.y);
   vec2 bx=projected(b-eye);
   if(dot(b-eye,cam[2])>.1&&all(greaterThan(bx,vec2(.002)))&&all(lessThan(bx,vec2(.998)))){
    float terrain=dist(textureLod(depthTex,bx,0.).r);
    vec3 at=eye+ray(bx)*terrain;
    if(at.y<-.02&&at.y>-depth-.14&&length(at.xz-bedPoint)<2.){
     vec3 stain=textureLod(albedo,bx,0.).rgb;
     bottomColor=mix(bottomColor,stain*stain,.78);
     trans=exp(-vec3(1.61,.704,.423)*(-at.y)/max(.41,-through.y));
    }
   }
  }
 }
 vec2 sunFloor=bedPoint+sun.xz*depth*.92;
 float focus=near*causticOn*caustic(sunFloor,tm,depth)*sh;
 vec3 lamp=(ambient*.86+solar*sh*(.13+.68*sun.y))*(.52+.48*smoothstep(.0,.63,coast));
 vec3 floorLight=bottomColor*(lamp+solar*vec3(.37,.72,.82)*focus*.93);
 vec3 deep=mix(vec3(.009,.104,.122),vec3(.018,.19,.178),noise(st*.082+field*.44));
 vec3 body=deep*(ambient*.93+solar*sh*(.081+.36*nl));
 vec3 col=body*(1.-trans)+floorLight*trans;
 col+=vec3(.001,.013,.014)*(1.-night)*sat(.41+sun.y);
 if(giGain>0.){
  vec3 loc=(p+vec3(160.,2.,228.))/vec3(320.,192.,320.);
  vec3 scatter=cone(cityFlux,loc,normalize(r+vec3(0.,.35,0.)),1./vec3(160.,96.,160.));
  col+=deep*scatter*giGain*gridEdge(vec3(loc.x,.42,loc.z))*.79;
 }
 float breakage=sat(whirl+rain*.5+length(slope)*2.+crest);
 vec2 offset=(ripple*vec2(.121,.248))*smoothstep(0.,.61,geomGap);
 vec2 reflectUV=clamp(uv+offset,.001,.999);
 float level=clamp(.21+1.56*breakage+.73*smoothstep(28.,140.,t)+.36*abs(field.r-.5),0.,3.3);
 vec3 mirror=hasMirror>.5?unpackColor(textureLod(mirrorTex,reflectUV,level)):mix(ambient*.59,skyTop,sat(r.y));
 col=mix(col,mirror,sat(reflection+.08+.081*breakage));
 // Shore return: interrupt the rigid line where the planar reflection
 // meets the occluder. Kill the bright shallow shelf under tangled roots.
 float rimWash=0.;
 float lee=sat(fringe+.77*eddy.z);
 if(lee>.0){
  col*=mix(vec3(1.),vec3(.96,.62,.438),lee);
  col=mix(col,vec3(.022,.038,.035)*ambient+mirror*.48,lee*.26);
 }
 if(fringe+prints.a>.0){
  float lap=max(0.,geomGap)*(.59+nv);
  float damp=max(fringe*.58,prints.a);
  vec3 dark=vec3(.009,.036,.031)*(.38+ambient);
  col=mix(col,mix(dark,mirror,.29),fringe*(.54+.23*(1.-nv)));
  col*=1.-.47*prints.g-.24*prints.a;
  float live=.077+.073*(field.r-.32)+.57*runup(st);
  float shut=1.-smoothstep(.025,.3,lap);
  rimWash=sat(prints.b*.64+prints.r*.23+fringe*(1.-smoothstep(.0,.081,abs(lap-live)))*.94);
  col*=1.-.51*shut*fringe;
  col+=ambient*(.069*streaks+.013*field.g)*damp*(.2+.86*(1.-nv));
 }
 float gleam=max(dot(sun,r),.0);
 col+=solar*sh*(pow(gleam,660.)*1.27+.071*pow(gleam,68.)+pow(gleam,3150.)*2.65);
 // Narrow advected capillary rims at obstacles, larger aerated patches at the weirs.
 float foam0=1.-smoothstep(.01,.15,max(0.,geomGap)*(.64+nv));
 float foam1=1.-smoothstep(.02,.21+field.g*.43,coast);
 float lace=noise((st+field*.31)*6.2+tm*vec2(-.21,.29));
 float pockets=smoothstep(.34,.73,.58*lace+.42*field.r);
 float foam=sat(max(foam0*.58,foam1*.72)*(.10+.88*pockets)+whirl*(.23+.92*pockets)*(.38+.62*whirl)
                +wave.b*inside*.79+crest*.76);
 vec3 froth=vec3(.54,.741,.697)*(ambient*.78+solar*sh*(.33+.41*nl))+.041*(1.-night*.7);
 froth*=1.-whirl*.34;
 float turbulent=min(whitewater.w,1.);
 foam*=1.-.86*turbulent;
 if(turbulent>.001){
  float scatter=sat(whitewater.z+wave.b*.25)*foamOn;
  vec3 under=vec3(.015,.106,.118)*(ambient+solar*(.03+.22*sh*nl));
  col=mix(col,under,.62*turbulent);
  float sparkle=pow(max(0.,dot(r,sun)),72.);
  col+=turbulent*(solar*sh*sparkle*.51+ambient*.17*fifth(1.-nv));
  vec3 fizz=vec3(1.,1.,.94)*(ambient*(1.23+.84*lace)+solar*(.035+.08*sh));
  col=mix(col,fizz,scatter);
 }
 foam*=1.-.93*fringe;
 float beaded=0.;
 if(rimWash+curl+streaks>.001){
  vec3 drop=textureLod(noiseMap,(st*vec2(94.5,87.)+field*1.62-flow*tm*4.11)/512.,0.).rgb;
  float cells=abs(.53*drop.r+.22*drop.b+.25*lace-.52);
  float gaps=smoothstep(.31,.64,.53*lace+.47*field.g);
  beaded=(1.-smoothstep(.044,.173,cells))*gaps+.43*smoothstep(.67,.91,drop.g);
 }
 float frothLine=fringe*(.107+.24*eddy.z)*streaks*smoothstep(.43,.68,field.r);
 foam=max(foam,sat(rimWash*(.025+1.36*beaded)+frothLine+curl*(.13+.58*beaded)));
 col=mix(col,froth,foamOn*foam*.88);
 col+=vec3(.027,.45,.44)*smoothstep(.781,.934,lace*.51+field.r*.49)*night*(.19+foam);
 return col;
}
`;

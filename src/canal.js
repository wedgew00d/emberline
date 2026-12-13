// One refracted ray to a variable-depth street bed, planar reflected colour,
// atmospheric in-scatter on the camera side. All coordinates are in metres.
const canalCode=`
uniform sampler2D bedMap,stateTex;
uniform float causticOn,foamOn,refractOn,waveGain;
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
vec3 canal(vec3 p,vec3 rd,float t,float geomGap,vec2 oldRipple,float crest){
 vec2 st=p.xz,coord=basinUV(st);
 float inside=inBasin(coord);
 vec4 bed=textureLod(bedMap,coord,0.);
 float bottom=mix(4.1,max(.115,bed.r*5.),inside);
 float coast=mix(10.,bed.g*10.,inside);
 vec2 flow=mix(vec2(.07,.52),(bed.ba*255.-128.)/74.,inside);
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
 col=mix(col,froth,foamOn*foam*.88);
 col+=vec3(.027,.45,.44)*smoothstep(.781,.934,lace*.51+field.r*.49)*night*(.19+foam);
 return col;
}
`;

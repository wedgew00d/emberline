// All internal lengths use the drawing coordinates in rail.js. The bank key
// represents the bright sky across the canal and is independent of the sun.
const leadAxes=compose(yaw(.39),roll(.102));
const carCentre=add([0,0,-48],apply(yaw(.39),[12.9,16.26,.55]));
const bankRay=[.347,.389,1];
const carGlass=add(carCentre,apply(leadAxes,[.98,2.76,1.78]));
const carScreen=crownAxes(norm(apply(leadAxes,bankRay))).flat(),carLens=[1.94,8.46];
function carLightOptions(){
 const mode=opt.dense?opt.cabin:0;
 return {cabin:[mode&1,mode&2?opt.windowGain:0,(mode>>2)&1,+!!mode],
  leadAxes:leadAxes.flat(),carCentre,bankRay,carGlass,carLens,carScreen,transoms}
}
const cabinCode=`
uniform vec4 cabin,drench;
uniform float windowCast,fogOn;
uniform vec3 carCentre,bankRay,carGlass,transoms;
uniform mat3 leadAxes,carScreen;
uniform vec2 carLens;
const mat2 carRoll=mat2(.9948025,.1018232,-.1018232,.9948025);
float sideOpening(vec2 h,float w,float side,int car){
 float a=abs(h.x);
 float through=min(min(h.y-2.193,3.281-h.y),min(a-1.081,9.286-a));
 through=min(through,max(a-7.08,4.918-a));
 through=min(through,min(abs(a-3.)-.138,abs(a-7.97)-.139));
 if(through<=-w)return 0.;
 float pane=1.;
 if(a<5.){
  float crossbar=min(abs(a-1.99),abs(a-4.01))-.028;
  through=min(through,min(crossbar,abs(h.y-3.04)-.021));
  int slot=(side<0.?4:0)+(h.x<0.?0:2)+(a>3.?1:0);
  if((int(transoms[car])&(1<<slot))!=0)pane-=.69*smoothstep(3.04-w,3.06+w,h.y);
 }
 return pane*smoothstep(-w,w,through);
}
float dayBank(){
 return (1.-night)*(1.-rain)*mix(1.-.58*overcast,1.17,afterRain);
}
// The orthographic layer contains only plants on the exterior of the
// coach. One texture fetch per volume step with a wider filter on solids.
float leafyPane(vec2 h,float spread){
 vec3 o=carCentre+leadAxes*vec3(h,1.64);
 if(windowCast<.5){
  if(leafRange<=.0)return 1.;
  vec3 s=(o-crownOrigin)*bankLeaves;
  vec2 uv=.5+.5*s.xy/vec2(4.4,8.8);
  return 1.-.83*textureLod(boltMap,vec3(clamp(uv,.002,.998),5.),0.).b;
 }
 vec2 uv=.5+.5*((o-carGlass)*carScreen).xy/carLens;
 float frame=1.-smoothstep(.463,.499,max(abs(uv.x-.5),abs(uv.y-.5)));
 if(frame<=0.)return 1.;
 vec3 at=vec3(uv,8.);
 float block=textureLod(boltMap,at,0.).b;
 #if !defined(FAST) && !defined(MIRROR)
 if(spread>.0){
  vec3 d=vec3(spread/vec2(512.,1024.),0.);
  vec3 e=d*vec3(-1.,1.,0.);
  float b=textureLod(boltMap,at+d,0.).b+textureLod(boltMap,at-d,0.).b
         +textureLod(boltMap,at+e,0.).b+textureLod(boltMap,at-e,0.).b;
  block=.36*block+.16*b;
 }
 #endif
 return 1.-.984*block*frame;
}
uniform vec3 fitMask;
float railShadow(vec3 p,vec3 L,int car){
 bool curved=(int(fitMask[car])&2)!=0;
 // Two lines of stanchions. Project each post back along the window ray.
 float mask=1.;
 for(int s=-1;s<=1;s+=2){
  float t=(float(s)*(curved?.79:.91)-p.z)/L.z;
  if(t<=.02)continue;
  float x=abs(p.x+t*L.x);
  float gap=curved?min(abs(x-.793),min(abs(x-5.185),abs(x-6.875))):min(abs(x-1.),min(abs(x-5.),abs(x-7.)));
  mask*=mix(.095,1.,smoothstep(.021,.039+.009*t,gap));
 }
 return mask;
}
float skylight(vec3 p,int car,float w){
 float t=1.64-p.z;
 vec2 h=p.xy+t*bankRay.xy;
 float f=sideOpening(h,w,1.,car);
 if(f>.0&&car==0)f*=leafyPane(h,.71+.37*t);
 return f*railShadow(p,bankRay,car);
}
// Approximate a row of finite ceiling diffusers with two nearest panels.
// The unpowered lenses reflect the aisle rather than emitting light.
float panelPower(float i){
 if(i<0.||i>10.)return 0.;
 if(i==3.||i==7.||i==10.)return 1.;
 if(i==1.||i==5.||i==9.)return .22*night;
 return 0.;
}
vec3 fluorescent(vec3 p,vec3 n){
 float j=floor((p.x+8.31)/1.64);
 float flux=0.;
 for(int k=0;k<2;k++){
  float i=j+float(k);
  vec3 r=vec3(-8.31+1.64*i,3.195,clamp(p.z,-.47,.47))-p;
  float r2=dot(r,r)+.092;
  float cosines=sat((dot(n,r)+.09)*max(r.y,.0)/r2);
  flux+=panelPower(i)*(.067+.93*cosines)/r2;
 }
 return vec3(1.,.506,.194)*flux*(.32+1.57*night+.32*rain);
}
float interiorEdge(float x,float w){return 1.-smoothstep(.0,w,abs(x));}
vec3 coachLight(vec3 world,vec3 normal,vec3 viewDir,int m,vec3 albedo,float edge,float ao,float depth,vec3 scene,int finishID){
 if(world.y<16.||world.y>21.||world.x<1.||world.x>60.)return scene;
 vec3 p=(world-carCentre)*leadAxes;
 if(abs(p.z)>1.86)return scene;
 vec3 n=normal*leadAxes,v=viewDir*leadAxes;
 int car=0;
 if(p.x>10.){
  p.xy=carRoll*p.xy;
  n.xy=carRoll*n.xy;v.xy=carRoll*v.xy;
  car=p.x>29.7?2:1;
  p.xy-=vec2(car==1?19.76:39.6,.93);
 }
 if(abs(p.x)>9.63||p.y<1.09||p.y>3.4)return scene;
 float az=abs(p.z);
 float face=n.z*sign(p.z);
 bool fixture=m==18;
 bool furniture=m==16;
 bool floorPanel=furniture&&p.y<1.205&&n.y>.81;
 bool cloth=finishID==28,metal=finishID==29,ivory=finishID==30;
 bool seat=cloth||(finishID==0&&furniture&&p.y>1.36&&p.y<2.27&&az>.817&&albedo.g<.20&&albedo.r>.14);
 bool pole=finishID==0&&furniture&&!seat&&!floorPanel&&p.y<3.15&&abs(az-.91)<.045;
 bool wall=finishID==31||az>1.49&&az<1.67&&face<-.68;
 bool roof=p.y>3.18&&n.y<-.75;
 bool interior=furniture||fixture||wall||roof||az<1.54;
 float weight=1.-smoothstep(48.,90.,depth);
 float day=dayBank(),lamp=0.;
 float panel=floor((p.x+8.31)/1.64+.5);
 float atm=cabin.x,windows=cabin.y,lamps=cabin.z;
 if(!interior){
  // Warm grazing light on the lintel, folded into the existing leaf pass.
  if(p.z>1.49&&p.y>3.27&&p.y<3.75&&car==0&&face>.63&&m!=3&&m!=19){
   float leaf=leafyPane(p.xy,1.);
   vec3 sunlight=vec3(1.,.73,.39)*albedo*day*leaf;
   scene+=weight*windows*(sunlight*.62-scene*(.07+.26*(1.-leaf))*day);
  }
  return max(scene,vec3(0.));
 }
 if(m==3||m==19||m==9)return scene;
 float port=1.-smoothstep(.0,1.05,abs(p.y-2.63));
 port*=smoothstep(.1,1.52,az)*smoothstep(.56,1.32,abs(mod(p.x+3.,6.)-3.));
 float shelter=.08+.92*sat(ao);
 float cavity=smoothstep(1.16,1.78,p.y);
 float lightWell=.05+.39*port+.18*cavity;
 vec3 tint=vec3(.42,.61,.86)*(.069+.197*lightWell);
 float age=noise(p.xy*27.+p.z*41.);
 float foot=max(.00045,depth*lens.y*2./(res.y*max(.21,dot(n,v))));
 vec3 fabric=albedo;
 float seam=0.;
 vec3 glint=vec3(0.);
 if(cloth){
  fabric*=vec3(.80,.685,.671);
 }else if(seat){
  // Seams follow the actual chair pads. Fade the weave before it aliases.
  float x=abs(p.x),dx=min(abs(x-1.35),min(abs(x-3.),abs(x-4.65)));
  if(x>6.)dx=min(abs(x-7.44),abs(x-8.52));
  float u=n.y>.5?az-.84:p.y-1.365;
  float line=min(abs(dx-.428),min(abs(u-.031),abs(u-(n.y>.5?.543:.841))));
  seam=(1.-smoothstep(.002,.007+foot,line))*(1.-smoothstep(.009,.036,foot));
  float grain=noise(vec2(p.x,u)*vec2(41.,84.));
  float fibre=.63+.31*grain+.29*age;
  fabric*=vec3(.78,.66,.59)*fibre*(1.-.59*seam);
  glint+=vec3(.017,.01,.007)*edge*edge*(.18+port)*(.5+age)*shelter;
  float wear=noise(vec2(p.x*12.,u*23.));
  fabric*=.71+.43*smoothstep(.17,.76,wear);
  fabric*=1.-.26*interiorEdge(dx-.42,.035);
 }
 // Cool sky in shadow, diffuse return from the lower enamel and upholstery.
 vec3 dark=scene*tint+fabric*(ambient*(.064+.31*lightWell)+vec3(.052,.025,.013)*cavity*(1.-night))*shelter;
 if(floorPanel)dark*=.36;
 if(wall||roof)fabric=mix(fabric,vec3(.09,.098,.104),roof?.81:.19);
 if(roof)dark=mix(dark,vec3(.027,.032,.039),.64);
 if(wall){dark*=.71;fabric*=vec3(.73,.72,.65);}
 if(pole||finishID==0&&furniture&&p.y>2.61)fabric*=.52;
 if(roof)dark*=.31;
 if(pole)dark*=.33;
 vec3 lit=mix(scene,dark,atm);
 float lift=0.;
 if(windows>0.){
  float w=clamp(.009+foot*1.29,.012,.044);
  vec3 key=normalize(bankRay);
  float beam=skylight(p,car,w)*day;
  if(floorPanel){
   // Upper sky incident from the same side grazes the floor past the seat bases.
   vec2 h=p.xy+(1.64-p.z)*vec2(.48,.724);
   beam+=.87*day*sideOpening(h,w+.011,1.,car)*railShadow(p,vec3(.48,.724,1.),car)
      *(car==0?leafyPane(h,1.9):1.);
  }
  // Sun enters from the opposite bank only when the projected point is
  // below the roof and above the sill. Wide transom glass absorbs light.
  vec3 s=sun*leadAxes;
  if(car>0)s.xy=carRoll*s.xy;
  float sunlit=0.;
  if(s.z<-.16){
   float d=(-1.64-p.z)/s.z;
   sunlit=sideOpening(p.xy+d*s.xy,w,-1.,car)*railShadow(p,s,car);
  }
  float wrap=.016+.984*sat(dot(n,key));
  float decay=.46+.54*shelter;
  vec3 honey=mix(vec3(1.,.82,.54),vec3(1.,.667,.308),afterRain);
  vec3 keyFlux=honey*beam*wrap*(seat?2.31:1.23);
  vec3 reverse=solar*sunlit*(.007+.16*sat(dot(n,s)))*(1.-.81*rain);
  lift=(keyFlux.r+reverse.r);
  vec3 reflected=ambient*(.031+.29*port)*sat(.54+.45*n.y);
  reflected+=vec3(.043,.036,.018)*day*port;
  lit+=windows*decay*fabric*(keyFlux+reverse+reflected);
  // A narrow velvet edge catches the key even when the seat faces away.
  if(seat)lit+=windows*honey*beam*(.006+.023*edge)*(.5+.5*age);
 }
 if(lamps>0.){
  vec3 flux=fluorescent(p,n);
  lit+=flux*lamps*fabric*(.23+.53*shelter)*(roof?.47:1.);
  lamp=flux.r;
 }
 if(fixture){
  float on=panelPower(panel);
  float rim=max(abs(p.z)/.55,abs(p.x+8.31-1.64*panel)/.16);
  float glass=1.-smoothstep(.8,.97,rim);
  float shade=.86+.21*age+.04*sin(p.z*240.);
  vec3 lensCol=vec3(.036,.029,.024)*(.19+.81*glass)*shade;
  lensCol+=vec3(1.,.492,.143)*on*(1.67+1.29*night+.23*rain)*shade*(.16+.84*glass*glass);
  lit=mix(lit,lensCol,lamps);
 }
 if(floorPanel){
  // Ribbed non-slip flooring. The specular streaks are in coach space.
  float d=abs(fract(p.z*31.)-.5);
  float grooves=smoothstep(.29,.45,d)*(1.-smoothstep(.006,.026,foot));
  float puddle=smoothstep(.24,.73,noise(p.xz*vec2(4.,13.))*.72+.28*age);
  vec3 r=reflect(-v,n);
  float along=abs(r.z);
  vec2 pane=p.xy+r.xy*((sign(r.z)*1.64-p.z)/max(.08,along)*sign(r.z));
  float ref=sideOpening(pane,.14,sign(r.z),car)*smoothstep(.07,.26,along);
  float strip=interiorEdge(p.z,.53)*(.4+.6*noise(p.xz*vec2(15.,2.)));
  float wet=.28+.72*max(afterRain,rain);
  vec3 silver=ambient*ref*(.15+.74*puddle)+vec3(1.,.57,.19)*strip*(.15+.39*lamp);
  lit*=1.-.31*grooves*atm;
  float streak=noise(vec2(p.x*42.,p.z*5.7))*age;
  float catchLight=smoothstep(.37,.69,streak)*(.11+.89*puddle)*wet;
  glint+=vec3(.46,.34,.19)*catchLight*(lift+.27*day+.63*lamp);
  glint+=vec3(.056,.087,.13)*ref*wet*(.46+1.4*streak);
  glint+=silver*(.04+.83*wet)*(.4+.6*age)*(1.-.65*grooves)*(.34+.66*pow(1.-sat(n.y*v.y),3.));
  glint+=vec3(.087,.055,.024)*lift*age*puddle;
 }
 if(roof&&!fixture){
  float panelLine=interiorEdge(abs(mod(p.x+8.31+.82,1.64)-.82)-.81,.026);
  float joint=interiorEdge(az-.635,.019)+interiorEdge(az-1.23,.034);
  lit*=1.-atm*min(1.,panelLine+joint)*.67;
  glint+=vec3(.033,.023,.012)*edge*age;
  float strip=interiorEdge(az-.56,.096)+interiorEdge(az-1.396,.11);
  glint+=vec3(.084,.061,.036)*strip*age*(.17+.6*day+lamp);
 }
 if(metal||ivory){
  // Reflect the bright strips of sky in the curved steel and varnish.
  vec3 R=reflect(-v,n);
  float streak=pow(abs(R.z),12.)*(.18+.82*smoothstep(-.94,.32,R.y));
  float sunStrip=pow(sat(dot(R,normalize(vec3(.24,.25,.9)))),23.);
  float rim=pow(1.-sat(dot(n,v)),3.);
  vec3 gloss=mix(vec3(.28,.42,.57),vec3(.92,.545,.186),smoothstep(-.4,.4,R.z));
  glint+=(gloss*streak*.91+vec3(1.,.64,.27)*sunStrip+vec3(.19,.14,.096)*rim)*edge*(.17+.77*day+.53*lamp);
  if(ivory)lit+=albedo*(.045+.137*day+.099*lift)*(.34+.66*sat(n.y+.55))*shelter;
  if(metal)lit*=.71;
 }else if(pole||finishID==0&&furniture&&p.y>2.61){
  float rim=pow(1.-sat(dot(n,v)),3.);
  // The apparent half-cylinder in the thin brass stanchions. Avoid using
  // the bright centre of the box as the only highlight.
  float side=pow(sat(dot(normalize(v+vec3(.27,.07,.95)),n)),22.);
  if(pole){
   float dx=p.x-sign(p.x)*clamp(floor(abs(p.x)*.5)*2.+1.,1.,7.);
   vec3 across=vec3(dx,0.,p.z-sign(p.z)*.91);
   vec3 roundN=normalize(across+.0002*n);
   float stripe=pow(sat(dot(roundN,normalize(v+vec3(.39,0.,.87)))),13.);
   float cool=pow(sat(dot(roundN,normalize(v+vec3(.01,.0,-.94)))),19.);
   glint+=(vec3(.44,.267,.088)*stripe+vec3(.16,.21,.23)*cool)*(.14+.69*day+lamp)*(.64+age);
  }
  glint+=vec3(.62,.43,.24)*(side*.41+edge*edge*.035+rim*.16)*(.17+day*.31+lift+.42*lamp);
 }
 if(floorPanel&&(int(fitMask[car])&1)!=0){
  float x=abs(p.x),dx=min(abs(x-1.35),min(abs(x-3.),abs(x-4.65)));
  if(p.x>6.)dx=min(abs(x-7.44),abs(x-8.52));
  vec2 off=vec2(dx,abs(az-1.16));
  float under=1.-smoothstep(0.,.195,length(max(off-vec2(.35,.24),0.)));
  glint*=1.-under*.87;
  lit*=1.-.64*under;
 }
 // Local response on upholstered edges, dull brass and chipped enamel.
 if(drench.x>0.&&depth<24.){
  float humid=drench.x*drench.w*(1.-smoothstep(10.,24.,depth));
  if(cloth){
   float wick=1.-smoothstep(1.415,1.59,p.y+.077*age+.041*sin(p.x*11.));
   lit*=1.-humid*(.38*wick+.18*smoothstep(1.2,1.48,az));
  }else if(metal||wall||ivory){
   vec2 uv=vec2(p.x+.41*p.z,p.y-.24*p.z);
   float stroke=noise(uv*vec2(187.,8.));
   float nick=noise(uv*vec2(18.,344.));
   float grit=textureLod(noiseMap,(uv*178.+.5)/512.,max(0.,log2(max(.01,foot*192.)))).r;
   float fine=1.-smoothstep(.0028,.009,foot);
   float film=humid*(.16+.84*fine)*smoothstep(.24,.79,.41*stroke+.35*grit+.24*age);
   vec3 H=normalize(v+normalize(vec3(.48,.35,sign(n.z+.001))));
   float line=pow(sat(dot(n,H)),19.);
   lit*=1.-film*(metal?.09:.27);
   glint*=1.+humid*(.24+.32*(nick-.46)*fine);
   glint+=vec3(1.,.615,.287)*(.061+.66*lift+.51*day+.73*lamp)*film*
     ((metal?.31:.09)*line+fine*smoothstep(.718,.91,grit)*(.022+.056*edge)*(.21+.79*line));
  }
 }
 lit+=glint*atm;
 return mix(scene,max(lit,vec3(.0)),weight);
}

// Integrate only the visible segment inside the tilted saloon. Stop at
// geometry depth so posts, sill and seats block the airborne light as well.
vec3 aisleAir(vec3 rd,float limit,vec3 color){
 vec3 start=(eye-carCentre)*leadAxes;
 if(abs(start.z)>7.||abs(start.x)>13.||abs(start.y-2.2)>4.)return color;
 vec3 dir=rd*leadAxes;
 vec3 inv=vec3(1.)/(sign(dir)*max(abs(dir),vec3(.00001))+vec3(.0000001));
 vec3 a=(vec3(-7.66,1.19,-1.535)-start)*inv;
 vec3 b=(vec3(9.22,3.28,1.535)-start)*inv;
 vec3 lo=min(a,b),hi=max(a,b);
 float from=max(.0,max(lo.x,max(lo.y,lo.z)));
 float to=min(limit,min(hi.x,min(hi.y,hi.z)));
 if(to<=from)return color;
 float reach=min(to-from,7.3);
 float volume=.0;
 float day=dayBank();
 #ifndef FAST
 if(day>.01&&windowCast>.5){
  const int taps=16;
  float jitter=.15+.70*randP(gl_FragCoord.xy+phase*.618);
  for(int i=0;i<taps;i++){
   vec3 p=start+dir*(from+reach*(float(i)+jitter)/float(taps));
   vec2 h=p.xy+(1.64-p.z)*bankRay.xy;
   float f=sideOpening(h,.047,1.,0);
   if(f>.01)volume+=f*leafyPane(h,0.)*(.43+.57*smoothstep(-1.42,1.51,p.z));
  }
  volume*=reach/float(taps);
 }
 #endif
 float scatter=1.-exp(-reach*(.017+.014*rain));
 vec3 air=mix(ambient*.22,vec3(.12,.082,.051),day*.68);
 float k=.013+.058*pow(sat(dot(dir,normalize(bankRay))),4.);
 return mix(color,air,scatter*min(1.,cabin.y))+vec3(1.,.723,.384)*cabin.y*day*volume*k;
}
`;


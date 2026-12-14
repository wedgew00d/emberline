// Recovery path. Keep the same camera, collisions, mesh generators and
// material IDs, but the lighting pass reads just three 2D textures.
// No half-float targets, cascades, texture arrays, volume or mirror passes.
let simpleLighting,daylight,directGrid=null;
// Reuse the city voxelizer and solar sweep. X and Y are contiguous in
// g.rgba, so a single flat RGBA8 upload needs no transpose or mip chain.
// One 3840 x 80 atlas, two bilinear fetches per probe, no volume sampler.
function bakeCityLight(light,sun){
 const g=directGrid,key=[opt.light,opt.dense,opt.grove,opt.ruins].join('/');
 if(g.key===key)return;
 g.stats=inject(g,light,sun,opt.dense,null,opt.grove,opt.ruins);
 if(!g.tex)g.tex=tex(g.nx*g.ny,g.nz,G.RGBA8,G.LINEAR);
 G.bindTexture(T,g.tex);
 G.texSubImage2D(T,0,0,0,g.nx*g.ny,g.nz,G.RGBA,G.UNSIGNED_BYTE,g.rgba);
 g.key=key
}
function sunKey(){
 return [opt.quality,opt.light,opt.dense,opt.grove,opt.ruins,useWorks(),interiorMode(),arborMode(),meadowMode(),floorMode(),fanMode(),flowMask()[0]].join('/')
}
// The first visible frames use the exact compatibility material path.
// Afterwards warm two static depth maps, without allocating any HDR,
// temporal, mirror, atmospheric or blur surfaces.
function* prepareDaylight(){
 if(directGrid){
  try{
   yield '間接光の転送';
   const light=lights[opt.light];
   bakeCityLight(light,norm(light.sun));
   yield '街の間接光';
   daylight=createProgram(screen,simpleFrag,'#define DAYLIGHT\n#define CITY_GI');
   yield '間接光の確認'
  }catch(e){
   // An optional atlas must never take the shadow path down with it.
   if(G.isContextLost()||e.glCode===G.OUT_OF_MEMORY)throw e;
   if(directGrid.tex)G.deleteTexture(directGrid.tex);
   if(daylight)G.deleteProgram(daylight.p);
   daylight=directGrid=null;opt.gi=false;
   $('bounceRow').hidden=true;$('fxNote').hidden=false;
   $('fxNote').textContent='街の間接光を省略しました。'+e.message
  }
 }
 if(!daylight)daylight=createProgram(screen,simpleFrag,'#define DAYLIGHT');
 if(!bootProfile.lite)prepareMeadowShadow();
 shadow=createProgram(boxesVert,'void main(){}','#define SHADOW');
 yield '日射の準備';
 const key=sunKey(),sunCam=basis(mul(norm(lights[opt.light].sun),-1));
 yield* shadowSteps(sunCam,true);
 shadowKey=key
}
function* simpleBoot(){
 yield '街区の材質';
 geo=createProgram(boxesVert,boxesFrag);
 simpleLighting=createProgram(screen,simpleFrag);
 prepareNoise();initSpillway();
 yield '車内と植生';
 botany=uploadBotany();prepareIvy();prepareInterior();
 yield '構造物';prepareWorks();
 if(!bootProfile.lite){
  // Read geometry while it is still resident on the CPU. No GPU work
  // for indirect lighting until the first three frames have succeeded.
  yield '間接光の格子';
  if(G.getParameter(G.MAX_TEXTURE_SIZE)>=3840){
   directGrid=lightGrid(80,48,80,4,[-160,-2,-228]);
   fillGrids([directGrid])
  }else{
   opt.gi=false;$('fxNote').hidden=false;
   $('fxNote').textContent='テクスチャサイズの上限に合わせ、街の間接光を省略しました。'
  }
 }
 yield '細部の整理';uploadDetail();
 yield '幹と林床';initArbor();
 yield '枝先';initFans();
 yield '草花';initMeadow();
 yield '街区の転送';upload();
 yield '描画サイズ'
}
function nearestPlume(eye){
 for(const [i,[x,z]] of mistSources.entries()){
  if((eye[0]-x)**2+(eye[2]-z)**2<36*36)return i
 }
 return -1
}
function* simpleFrame(p,look,fov,t,split){
 const light=lights[opt.light],l=Math.tan(fov*PI/360);
 const c={eye:p,b:basis(norm(sub(look,p))),tan:[l*W/H,l],jit:[0,0]};
 if(walker)c.b=compose(c.b,roll(-walker.lean*.014*walkPrefs.motion*.01*(1-.8*walker.zoom)));
 frameBudget(c);submitted=drawnFine=calls=rendered=0;
 wildlife(t,c);
 const g=target.geom,sun=norm(light.sun);
 let illumination={};
 if(daylight&&opt.directSun){
  const sunCam=basis(mul(sun,-1)),key=sunKey();
  if(key!==shadowKey){yield* shadowSteps(sunCam,split);shadowKey=key}
  illumination={sunCam:sunCam.flat(),nearSh:cascades[0].z,farSh:cascades[1].z,
    shStep:cascades.map(s=>1/s.w)}
  if(directGrid){
   if(opt.gi)bakeCityLight(light,sun);
   illumination.indirectMap=directGrid.tex;
   illumination.giGain=opt.gi?opt.gain:0
  }
 }
 yield* geometrySteps(g,c,false,t,split);
 if(split)yield daylight?'日射の合成':'街の合成';
 quad(null,hasDistrict()?district.light:daylight&&opt.directSun?daylight:simpleLighting,{
  torrent:opt.flowLook===2?flowMask():[0,0,0,1],plumeSource:nearestPlume(p),
  weatherMap:noiseTex,wetSeason:surfaceWetness(),...light,...illumination,eye:p,cam:c.b.flat(),lens:c.tan,jit:c.jit,sun,
  tm:t,albedo:g.t[0],normTex:g.t[1],depthTex:g.z,expGain:light.expGain*opt.exposure});
 trimPages();previous=c;history++;frameNo++
}
const simpleFrag=common+`
in vec2 uv;
out vec4 outC;
uniform sampler2D albedo,normTex,depthTex;
uniform vec3 sun,solar,ambient,skyTop,horizon,fogCol;
uniform float tm,expGain,haze,night,overcast;
#ifdef CITY_GI
uniform sampler2D indirectMap;
uniform float giGain;
vec4 probe(vec3 p){
 // Filtering stays inside one Y slice. Blend with the next slice in
 // the shader so that a wall never samples the other side of the city.
 vec3 q=(p-vec3(-160.,-2.,-228.))*.25-.5;
 vec3 edge=min(q,vec3(79.,47.,79.)-q);
 float w=smoothstep(-.5,2.,min(edge.x,min(edge.y,edge.z)));
 if(w==0.)return vec4(0.);
 q=clamp(q,vec3(0.),vec3(79.,46.999,79.));
 vec2 st=vec2(80.*floor(q.y)+q.x+.5,q.z+.5)/vec2(3840.,80.);
 vec4 a=textureLod(indirectMap,st,0.);
 vec4 b=textureLod(indirectMap,st+vec2(1./48.,0.),0.);
 return mix(a,b,fract(q.y))*vec4(4.,4.,4.,1.)*w;
}
#endif
#ifdef DAYLIGHT
uniform mat3 sunCam;
uniform sampler2DShadow nearSh,farSh;
uniform vec2 shStep;
float sunExposure(vec3 p,float pad){
 vec3 q=((p-vec3(0.,44.,-62.))*sunCam)/vec3(246.,246.,2320.)+.5;
 if(max(abs(q.x-.5),abs(q.y-.5))<.496){
  q.z-=pad/2320.;
  vec2 o=vec2(.58,.28)*shStep.x;
  return .25*(texture(nearSh,q+vec3(o,0.))+texture(nearSh,q-vec3(o,0.))+
    texture(nearSh,q+vec3(o.y,-o.x,0.))+texture(nearSh,q-vec3(o.y,-o.x,0.)));
 }
 q=((p-vec3(0.,74.,-183.))*sunCam)/vec3(974.,974.,2320.)+.5;
 if(max(abs(q.x-.5),abs(q.y-.5))>.496)return .91;
 q.z-=(pad+shStep.y*230.)/2320.;
 return texture(farSh,q);
}
float shafts(vec3 rd,float reach){
 float stepM=min(reach,68.)/8.;
 vec3 delta=rd*stepM;
 vec3 pos=eye+delta*.5;
 float amount=0.;
 for(int i=0;i<8;i++){
  vec3 q=((pos-vec3(0.,44.,-62.))*sunCam)/vec3(246.,246.,2320.)+.5;
  float edge=smoothstep(.0,.07,.5-max(abs(q.x-.5),abs(q.y-.5)));
  amount+=edge*textureLod(nearSh,q,0.)*exp(-.034*stepM*float(i));
  pos+=delta;
 }
 return amount*stepM;
}
#endif
// The RGB of the procedural water is streak intensity / aeration / optical
// depth, all linear. This is also true of surfaces hit by a reflected ray.
bool packedFlow(int code){return code>=28&&code<=30;}
vec3 frothLight(float sunlit){
 vec3 ambientWhite=ambient*vec3(1.72,1.19,.831);
 return (ambientWhite+solar*(.023+.093*sunlit))*(1.-.29*night);
}
vec3 waterScatter(vec3 channels,float fresnel){
 float silk=channels.r, foam=channels.g, thick=channels.b;
 vec3 pool=mix(vec3(.116,.245,.255),vec3(.017,.052,.054),thick);
 float air=clamp(.61*foam*foam+.12*foam+.22*silk*silk+.069*fresnel,0.,1.);
 return mix(pool,vec3(1.),air)*(.56+1.08*silk);
}
vec3 waterReflection(vec4 surface,vec3 lit){
 int code=int(surface.w*255.+.5);
 if(!packedFlow(code))return surface.rgb*surface.rgb*lit;
 return waterScatter(surface.rgb,.2)*frothLight(.24)*.72;
}
vec3 spillLight(vec4 base,vec4 detail,vec3 n,vec3 rd,vec3 p,float visibility){
 int id=int(base.w*255.+.5);
 float silk=base.r;
 float face=clamp(abs(dot(n,rd)),0.,1.);
 float rim=pow(1.-face,3.);
 vec3 white=frothLight(visibility);
 if(id==30)return white*(.20+.82*base.g);
 vec3 col=waterScatter(base.rgb,rim)*white;
 col*=.76+.17*n.y+.21*dot(n,vec3(-.55,.41,.72));
 if(id==29){
  float crest=smoothstep(.015,.62,p.y);
  col*=.58+.46*crest;
  col+=white*(.044+.076*crest);
 }else{
  float depth=base.b;
  float glisten=smoothstep(.53,.99,silk)*silk;
  col*=.69-.27*depth;
  col+=white*(.031+.26*glisten);
 }
 vec3 reflection=reflect(rd,n);
 float glint=pow(sat(dot(reflection,sun)),68.);
 col+=solar*(.26*visibility*glint+.028*silk*silk);
 if(id==28&&detail.a<.65){
  // The shallow feeder is seen at grazing angles from the upper walkway.
  col=col*.68+white*(.09+.54*rim)*(.48+silk)*smoothstep(-.29,.55,reflection.y);
 }
 return col;
}
#ifdef WEATHERED
`+spillField+`
#endif
`+estuaryGL+`
float hazeSun(vec3 d){return max(0.,dot(sun,d));}
vec3 sky(vec3 d){
 float g=hazeSun(d);
 #ifdef WEATHERED
 return clouds(d,g);
 #else
 vec3 base=mix(horizon,skyTop,smoothstep(-.03,.62,d.y));
 return base+solar*(.23*pow(g,9.)+.72*pow(g,86.)+3.2*pow(g,2350.))*(1.-overcast*.94);
 #endif
}
vec3 mist(vec3 colour,vec3 rd,float r,float height){
 float a=1.-exp(-r*haze*(.91+.93*exp(-max(height,0.)*.025)));
 vec3 air=fogCol*(1.38-.35*night)+solar*(.014+.216*pow(hazeSun(rd),8.));
 #ifdef WEATHERED
 // The humid layer thickens behind the viaduct. Keep the first meters
 // clear, with a low strip of reflected sky just above the water.
 float farBias=smoothstep(35.,180.,r);
 float low=exp(-max(0.,height)*.083);
 float thickness=r*haze*(.52+.41*low+.94*farBias);
 a=1.-exp(-thickness);
 float f=hazeSun(rd);
 air=fogCol*(.86-.18*night)+solar*(.005+.068*pow(f,14.)*(.45+.55*farBias)
   +.146*pow(f,110.)*(.4+.6*farBias)*(1.-overcast*.79));
 #elif defined(CITY_GI)
 // Leave headroom for the sun shafts where distant facades meet the sky.
 air-=solar*.090*pow(hazeSun(rd),8.);
 a*=.9+.1*smoothstep(110.,480.,r);
 #endif
 return mix(colour,air,a);
}
float contact(vec2 offset,float z){
 float delta=z-dist(texture(depthTex,uv+offset).r);
 return smoothstep(.003,.027,delta)*(1.-smoothstep(.08,.86,delta));
}
vec3 lightSurface(vec4 base,vec4 detail,vec3 p,vec3 rd,float z){
 vec3 n=normalize(detail.xyz*2.-1.);
 if(dot(n,rd)>0.)n=-n;
 int code=int(base.a*255.+.5),id=code&31;
 bool tissue=(id==3||id==22||id==23||id==24||(id==26&&code>31));
 float nl=dot(n,sun),up=.5+.5*n.y;
 vec2 texel=1./vec2(textureSize(depthTex,0));
 vec2 dx=vec2(texel.x*2.1,0.),dy=vec2(0.,texel.y*2.1);
 float occ=1.-.14*(contact(dx,z)+contact(-dx,z)+contact(dy,z)+contact(-dy,z));
 float bounce=.72+.45*up;
 vec3 k=base.rgb*base.rgb;
 float shade=.74+.26*smoothstep(-.52,.39,sin(.39*p.x+.32*p.z)+.36*cos(.64*p.y-.42*p.z));
 #ifdef DAYLIGHT
 float visibility=sunExposure(p+n*.073,.065+.17*(1.-abs(nl)));
 shade=.11+.89*visibility;
 #endif
 if(packedFlow(code))return spillLight(base,detail,n,rd,p,shade);
 vec3 diff=k*(ambient*bounce+vec3(.047,.04,.027)+solar*max(0.,nl)*shade*.58);
 float rim=pow(1.-sat(dot(n,-rd)),3.);
 if(tissue){
  float tr=id==26?detail.a:.56;
  diff+=solar*mix(k,base.rgb,.17)*(.06+tr*(.076+.17*rim+.35*max(0.,-nl)+.29*pow(hazeSun(rd),6.)));
 }else{
  diff*=1.-.29*detail.a;
  float wet=id==2||id==4?.32:id==1||id==11?.087:.029;
  diff+=wet*(rim*skyTop+solar*pow(sat(dot(reflect(rd,n),sun)),38.));
  if(id==5||id==12||id==18)diff+=base.rgb*(.46+night*3.7);
  if(id==7||id==8)diff+=vec3(.18,.34,.41)*(1.-.89*night);
  if(id==15)diff+=base.rgb*(.24+night*2.);
 }
 #ifdef DAYLIGHT
 // Suppress transmission and specular highlights behind the buildings.
 vec3 indirect=k*(ambient*(bounce+.08)+vec3(.044,.035,.024));
 vec3 direct=diff-k*(ambient*bounce+vec3(.047,.04,.027)+solar*max(0.,nl)*shade*.58);
 float emit=(id==5||id==12||id==15||id==18)?1.:shade;
 #ifdef CITY_GI
 vec4 scatter=probe(p+n*2.35)*.59+probe(p+n*4.4-vec3(0.,3.8,0.))*.41;
 indirect+=k*min(scatter.rgb,vec3(1.6))*(.49-.23*visibility)*giGain;
 #ifdef WEATHERED
 // Reuse the coverage stored with the voxel GI. Screen-space contacts
 // handle narrow edges where the four metre grid is too coarse.
 float ao=jointAO(p-eye,n,texel,z);
 float cover=clamp(scatter.a,0.,1.);
 float shelter=1.-.38*cover;
 float litFace=smoothstep(.0,.75,nl)*visibility;
 bool masonry=id==0||id==13;
 bool iron=id==1||id==10||id==11||id==17||id==20||id==27;
 bool glass=id==2||id==4||id==14;
 float reflected=dot(reflect(rd,n),sun);
 if(!tissue){
  indirect*=shelter*(.58+.30*up);
  if(iron)indirect+=k*vec3(.055,.043,.035);
  direct+=k*vec3(.075,.046,.018)*litFace;
  if(masonry||iron||glass){
   float facing=pow(1.-sat(dot(n,-rd)),4.);
   float damp=(.12+.63*wetSeason)*(.38+.62*up);
   float gloss=glass?.47:iron?.255:.23*damp;
   vec3 R=reflect(rd,n);
   float shone=pow(sat(reflected),iron?71.:glass?123.:44.);
   direct+=solar*(shone*gloss)*(.43+.57*damp);
   indirect+=mix(fogCol,skyTop,smoothstep(.0,.86,R.y))*(glass?.115:.012)*
     (.11+facing)*shelter*(.28+.72*up);
   if(masonry){
    float lip=smoothstep(.0,.66,float(code>>5)/7.);
    indirect*=1.-.21*lip;
    // A thin film catches skylight on paving and along top edges.
    float puddle=wetSeason*smoothstep(.83,.99,n.y)*shelter;
    float skyAngle=max(.0,dot(reflect(rd,n),sun));
    indirect+=puddle*(.055*skyTop*(.28+facing)+solar*(.006+.074*pow(skyAngle,24.)));
    vec2 q=vec2(p.x+.62*p.z,p.y)*vec2(.69,1.38);
    float ripple=mottling(q+vec2(.23,.42)*tm,0.).r;
    indirect+=k*vec3(.031,.116,.12)*(1.-up)*exp(-.146*max(0.,p.y))*(.16+1.6*ripple);
   }
  }
  occ=mix(1.,occ,.66)*ao;
 }else{
  indirect*=.86+.14*up;
  occ*=mix(1.,ao,.33);
 }
 #endif
 #endif
 diff=indirect+k*solar*max(0.,nl)*shade*.65+direct*emit;
 diff+=k*vec3(.046,.089,.087)*(1.-up)*exp(-.068*max(0.,p.y));
 #endif
 return diff*occ;
}
vec3 canal(vec3 p,vec3 d){
 vec2 wave=vec2(sin(.62*p.x+1.45*p.z+tm*1.25),sin(3.1*p.z+.49*p.x-tm*1.36));
 wave+=.48*sin(p.zx*vec2(7.41,4.59)+tm*1.75);
 vec3 n=normalize(vec3(wave.x*.043,1.,wave.y*.047));
 vec3 refl=reflect(d,n);
 float f=.14+.68*pow(1.-sat(-dot(n,d)),4.);
 vec3 c=vec3(.019,.133,.128)*(.8*ambient+solar*.42);
 vec3 rev=(refl*cam);
 vec2 q=.5+.5*rev.xy/(lens*max(.1,rev.z));
 vec3 m=sky(refl);
 if(rev.z>.1&&all(lessThan(abs(q-.5),vec2(.49)))&&texture(depthTex,q).r<.99998){
  vec4 b=texture(albedo,q);
  m=mix(m,waterReflection(b,ambient+.32*solar),.87);
 }
 return mix(c,m,f)+solar*.54*pow(hazeSun(refl),170.);
}
void main(){
 vec3 ray0=ray(uv),d=normalize(ray0);
 float depth=texture(depthTex,uv).r,z=dist(depth);
 vec3 p=eye+ray0*z,c;
 if(d.y<-.0001&&p.y<0.&&eye.y>0.){
  float r=-eye.y/d.y;
  #ifdef WEATHERED
  c=mist(river(eye+d*r,d),d,r,0.);
  #else
  c=mist(canal(eye+d*r,d),d,r,0.);
  #endif
 }else if(depth>=1.)c=sky(d);
 else c=mist(lightSurface(texture(albedo,uv),texture(normTex,uv),p,d,z),d,length(ray0)*z,p.y);
 #ifdef DAYLIGHT
 float reach=min(1500.,z*length(ray0));
 if(d.y<-.0001&&eye.y>0.)reach=min(reach,eye.y/-d.y);
 #ifdef WEATHERED
 c=sprayCloud(c,d,reach);
 #endif
 float forward=hazeSun(d);
 if(night<.5&&reach>.25){
  float amount=shafts(d,reach);
  #ifdef WEATHERED
  amount*=.32+.27*smoothstep(.83,.998,forward);
  #elif defined(CITY_GI)
  amount*=.62;
  #endif
  c+=solar*amount*(.00046+.0068*pow(forward,10.))*(1.-overcast*.9);
 }
 c*=vec3(.94,1.025,1.035);
 #endif
 vec2 edge=uv-.5;
 #ifdef WEATHERED
 // Retain amber backlight, counter the cyan veil in the shaded city.
 c*=expGain*(1.035-.59*dot(edge,edge));
 c*=mix(vec3(.90,.97,1.01),vec3(1.052,1.,.97),smoothstep(.09,.7,dot(c,vec3(.24,.66,.1))));
 #else
 c*=expGain*(1.13-.46*dot(edge,edge));
 #endif
 c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);
 #ifdef DAYLIGHT
 float luma=dot(c,vec3(.22,.7,.08));
 c=mix(vec3(luma),c,1.086)*mix(vec3(.78,.98,1.04),vec3(1.04,.993,.89),smoothstep(.10,.82,luma));
 #ifdef WEATHERED
 c=mix(vec3(luma),c,.87);
 #endif
 c=clamp(c,0.,1.);
 #endif
 outC=vec4(pow(c,vec3(.455)),1.);
}`;

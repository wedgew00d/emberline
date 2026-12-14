// Standard mode after the first daylight frame. All samples use the
// existing G-buffer. Evaluate the fine texture on the mesh, before the
// 16-bit depth buffer quantizes positions (particularly with the FPS lens).
const masonryGL=`
#ifdef WEATHERED
in vec3 wallPoint;
uniform sampler2D aggregate,weatherMap;
uniform float wetSeason;
vec4 field2(vec2 coord,float span){
 return textureLod(weatherMap,(coord+.5)/512.,max(0.,log2(max(span,1.))));
}
void exposureMarks(int m, float edge, float lip, float px, inout vec3 paint, inout vec3 normal){
 bool stone=m==0||m==13;
 bool metal=m==1||m==20;
 bool enamel=m==10||m==11||m==17;
 bool glass=m==2||m==4||m==14;
 if(!(stone||metal||enamel||glass))return;
 float distFade=1.-smoothstep(.25,.97,px);
 if(distFade<.001)return;
 vec3 u=tangentX,v=tangentY;
 bool upright=abs(N.y)<.65;
 if(upright&&abs(u.y)>abs(v.y)){
  u=tangentY;v=tangentX;
 }
 if(v.y<0.)v=-v;
 // Anchored to the object axes, including the railway's tilted girders.
 vec2 st=vec2(dot(wallPoint,u),dot(wallPoint,v));
 vec4 basin=field2(st*vec2(.48,.36)+dot(wallPoint,N)*.28,px);
 vec4 stain=field2(st*vec2(1.47,1.23)+basin.rb*.9,px*1.47);
 vec2 drip=st*(upright?vec2(11.2,.56):vec2(3.7,1.96));
 vec4 flow=field2(drip+basin.rb*1.23+stain.ra*.17,px*(upright?10.:3.));
 vec4 chip=field2(st*22.+stain.bg*2.75,px*22.);
 float detail=1.-smoothstep(.046,.25,px);
 float wear=.38*basin.r+.27*stain.g+.22*flow.b+.13*chip.a;
 float face=clamp(.46*stain.b+.3*basin.a+.24*flow.b,0.,1.);
 float water=1.-smoothstep(.17,.82,wallPoint.y-.26*flow.g-.23*basin.b);
 float line=smoothstep(.42,.75,.55*flow.r+.24*stain.r+.21*chip.b);
 float trail=upright?smoothstep(.36,.74,.46*flow.g+.31*basin.g+.23*stain.b)*(.58+.56*lip):.0;
 float moisture=clamp(water+wetSeason*(.09+line*.43+.28*max(N.y,0.)),0.,1.);
 vec3 base=paint;
 vec2 bump=vec2(0.);
 if(stone){
  // Cast slab seams, two form-tie sockets per bay, darker at the
  // base of a pour. Filter before they shrink below a pixel.
  vec2 size=upright?vec2(2.85,1.48):vec2(3.6,1.71);
  vec2 cell=st/size;
  vec2 local=fract(cell);
  vec2 seam=min(local,1.-local)*size;
  float scale=smoothstep(1.12,2.78,max(sideSize.x,sideSize.y));
  float width=.012+.5*min(.18,px);
  float lineMask=scale*(1.-smoothstep(.052,.24,px));
  vec2 cuts=1.-smoothstep(vec2(.004),vec2(width+.018),seam);
  float joint=max(cuts.x,cuts.y)*lineMask;
  float socket=length((abs(local-.5)-vec2(.36,.31))*size);
  float hole=(1.-smoothstep(.022,.044+px*.41,socket))*lineMask;
  float collar=(1.-smoothstep(.041,.075+px*.5,socket))*lineMask-hole;
  float variation=field2(floor(cell),1.).r-.5;
  float efflorescence=smoothstep(.595,.772,face+.083*flow.a)*(.27+.73*chip.g);
  vec4 rock=textureLod(aggregate,st*.281,max(0.,log2(max(1.,px*136.))));
  float pit=(1.-smoothstep(.21,.39,rock.b))*detail;
  float grit=(rock.a-.52)*detail;
  // Cement wash, mineral runs, pitting and a warm exposed core.
  base*=.91+.14*variation*scale+.36*(basin.g-.5)+.25*(stain.a-.5)
    +.16*(flow.r-.5)+.32*grit+.19*(chip.r-.5)-.36*pit;
  base*=1.-.34*joint-.48*hole+.11*collar;
  base=mix(base,vec3(.16,.135,.104),.43*trail);
  base+=vec3(.16,.139,.10)*efflorescence;
  float leach=smoothstep(.53,.72,.44*stain.r+.38*flow.a+.18*chip.g);
  base=mix(base,vec3(.38,.187,.086),leach*(.14+.49*lip)*trail);
  base*=1.-.17*edge*(.5+face);
  bump=(rock.rg-.5)*.68*detail+(chip.rg-.5)*.12;
  bump+=sign(local-.5)*cuts*lineMask*.28;
  float moss=smoothstep(.626,.746,wear+.29*water+.065*edge+.085*max(N.y,0.));
  base=mix(base,vec3(.12,.164,.065)*(.66+chip.r),moss*.84);
  base*=1.-.17*water;
 }else if(glass){
  // Small-scale window rhythms keep the skyline from becoming flat slabs.
  if(upright){
   vec2 bay=st/vec2(m==14?2.75:1.61,3.87);
   vec4 pane=field2(floor(bay),1.);
   vec2 border=abs(fract(bay)-.5);
   float frame=smoothstep(.40,.476,max(border.x,border.y));
   float clarity=1.-smoothstep(.22,.89,px);
   vec3 tint=mix(vec3(.51,.66,.76),vec3(.97,1.,1.05),pane.b);
   base*=mix(vec3(1.),tint*(.74+.51*pane.r)*(1.-.47*frame),clarity);
   base+=vec3(.058,.082,.098)*pane.g*clarity;
   base*=1.-.31*trail;
  }
 }else{
  float corrosion=smoothstep(.59,.73,wear+.132*edge+.058*lip+(m==20?.088:0.));
  if(enamel)corrosion*=.48;
  float fleck=smoothstep(.69,.85,chip.g+.17*flow.g)*detail;
  vec3 oxide=mix(vec3(.155,.083,.042),vec3(.634,.288,.075),.27*flow.r+.73*chip.r);
  base*=.94+.31*(stain.g-.5)+.23*(flow.r-.5)+.23*(chip.b-.5);
  base=mix(base,oxide,corrosion*(.55+.4*chip.g));
  base=mix(base,vec3(.55,.49,.392),fleck*(.13+.55*edge)*(1.-corrosion));
  base*=1.-.21*trail;
  bump=(chip.rb-.5)*(.072+.39*corrosion)*detail;
 }
 base*=1.-moisture*(stone?.198:.097);
 paint=mix(paint,clamp(base,0.,1.),distFade);
 normal=normalize(normal+(bump.x*u+bump.y*v)*distFade);
}
#endif
`;

// Reuse the seeded noise already bound by the structural mesh. No second
// city render, temporal history, HDR allocation or post-effect surfaces.
const estuaryGL=`
#ifdef WEATHERED
uniform sampler2D weatherMap;
uniform float wetSeason;
vec4 mottling(vec2 st,float level){
 return textureLod(weatherMap,(st+.5)/512.,level);
}
vec3 clouds(vec3 d,float s){
 float h=max(.0,d.y);
 vec2 p=d.xz/(h+.085)*vec2(3.14,4.9)+vec2(11.+tm*.019,5.);
 vec3 x=mottling(p,0.).rgb,y=mottling(p*2.23+x.bg*.44,0.).rgb;
 float f=.495*x.r+.273*y.g+.131*mottling(p*5.47+y.rg,0.).g+.068*mottling(p*13.21,.0).a+
    .033*mottling(p*35.03+x.gb,0.).b;
 float base=.573-.272*overcast;
 float mass=smoothstep(base-.08,base+.21,f);
 float edge=smoothstep(base-.14,base+.02,f)-smoothstep(base+.016,base+.16,f);
 float rim=pow(s,9.);
 vec3 blue=mix(horizon*.72,skyTop*.77,1.-exp(-4.5*h));
 vec3 glow=solar*vec3(1.,.93,.78)*(.078*rim+.35*pow(s,58.)+1.53*pow(s,470.)+
     5.1*pow(s,3140.))*(1.-overcast*.944);
 vec3 vapour=ambient*(1.53-1.05*f)+solar*(.032+edge*(.092+.22*rim))*(1.-.85*night);
 vec3 c=mix(blue,vapour,smoothstep(.0,.23,h)*mass*.93);
 return c+glow*(1.-.49*mass);
}
float corner(vec2 at,vec3 rel,vec3 n,float bias,float reach){
 vec3 v=ray(at)*dist(textureLod(depthTex,at,0.).r)-rel;
 float r=dot(v,v);
 return max(0.,dot(v,n)-bias)*inversesqrt(max(.0001,r))*(1.-smoothstep(.0,reach*reach,r));
}
float jointAO(vec3 v,vec3 n,vec2 px,float z){
 float r=clamp(.34/(z*lens.y*px.y),3.,12.);
 vec2 a=px*r*vec2(.95,.29),b=px*r*vec2(-.29,.95);
 float bias=.008+z*z*.000037;
 float reach=.76+.022*z;
 float h=corner(uv+a,v,n,bias,reach)+corner(uv-a,v,n,bias,reach)+
         corner(uv+b,v,n,bias,reach)+corner(uv-b,v,n,bias,reach);
 return 1.-min(.65,h*.38)*(1.-smoothstep(46.,130.,z));
}
// Match the reflected ray to the actual depth beyond the point where it
// meets the canal. Short iterations give near piers a longer reflected
// footprint than the skyline. Out-of-view rays fall back to sky light.
vec3 waterImage(vec3 p,vec3 reflected,vec3 skyColour){
 vec3 base=(p-eye)*cam,dir=reflected*cam;
 if(dir.z<=.08)return skyColour;
 float travel=63.;
 vec2 st=vec2(0.);
 float dep=0.;
 for(int j=0;j<3;j++){
  vec3 v=base+dir*travel;
  st=.5+.5*v.xy/(lens*v.z);
  if(max(abs(st.x-.5),abs(st.y-.5))>=.5)return skyColour;
  dep=dist(textureLod(depthTex,st,0.).r);
  travel=clamp((dep-base.z)/dir.z,1.,345.);
 }
 float edge=.5-max(abs(st.x-.5),abs(st.y-.5));
 vec4 alb=textureLod(albedo,st,0.);
 vec3 normal=textureLod(normTex,st,0.).xyz*2.-1.;
 float along=max(.0,dot(normal,sun));
 vec3 reflectedLight=waterReflection(alb,ambient*.74+solar*(.025+.38*along));
 reflectedLight=mix(reflectedLight,fogCol*.76,1.-exp(-travel*haze*.72));
 float hit=smoothstep(0.,.038,edge)*(1.-smoothstep(360.,710.,dep))*smoothstep(-.04,.32,dep-base.z);
 return mix(skyColour,reflectedLight,hit*.98);
}
// Only on the enhanced standard path. Intersect a low ellipsoid over the
// nearest strike line and clip the ray to the nearer of the city and canal.
// All three outlets are more than 72 m apart; fade before changing outlets.
uniform float plumeSource;
vec3 sprayCloud(vec3 colour,vec3 d,float limit){
 if(plumeSource<0.||torrent.y<.5)return colour;
 int id=int(plumeSource);
 vec4 o=sluice(id);
 vec2 axis=bankAxis(id);
 mat2 frame=mat2(axis,vec2(-axis.y,axis.x));
 vec2 a=(eye.xz-o.xy)*frame,b=d.xz*frame;
 float weight=1.-smoothstep(23.,36.,length(a));
 vec3 radius=vec3(.77*o.w,3.18,4.68);
 vec3 orig=vec3(a.x,eye.y-.92,a.y-plunge(o.w)-.81)/radius;
 vec3 stepV=vec3(b.x,d.y,b.y)/radius;
 float inv=1./dot(stepV,stepV);
 float t=-dot(stepV,orig)*inv;
 vec3 at=orig+stepV*t;
 float rem=1.-dot(at,at);
 if(rem<=0.)return colour;
 float dt=sqrt(rem*inv);
 float first=max(.0,t-dt),last=min(limit,t+dt);
 if(last<=first)return colour;
 vec3 centre=(orig+stepV*(.5*(first+last)))*radius;
 vec2 plume=vec2(centre.x+centre.z*.34,centre.y+.26*centre.z);
 vec2 rise=plume*vec2(1.3,1.45)-tm*vec2(.34,.87);
 vec3 drift=mottling(rise,.0).rgb-.5;
 vec2 f=mottling(plume*2.18+drift.rg*.63-tm*vec2(-.24,1.67),.0).bg-.5;
 vec2 haze=mottling(plume*5.63+f*1.72-tm*vec2(.61,2.67),.0).rb-.5;
 float noise=.51*drift.g+.38*f.x+.24*haze.r+.2*drift.x;
 float profile=max(.0,rem-.19*at.z*at.z+noise*.41);
 float pulse=pressure(centre.x,tm-.35);
 float density=(last-first)*profile*weight*(.073+.055*pulse)*max(.0,1.+noise*1.19);
 // A soft bank, with most of its mass low over the rollers.
 density*=smoothstep(.0,.56,profile)*(.64+.47*smoothstep(-.36,.81,-centre.y));
 return mix(colour,frothLight(.19)*vec3(.57,.68,.71)*(.91+.15*drift.b),1.-exp(-density*torrent.w));
}
// Travel from the closest point along the finite line, never from the
// centre of the opening. Far outside the pool this does no noise reads.
vec4 tailwater(vec2 st,float level){
 if(torrent.z<.5)return vec4(0.);
 mat2 frame;
 vec4 q=plungePool(st,frame);
 float r=q.w;
 if(r>14.||q.y< -2.6)return vec4(0.);
 vec2 outward=vec2(sign(q.x)*max(0.,abs(q.x)-q.z),q.y)/max(.13,r);
 float kick=pressure(clamp(q.x,-q.z,q.z),tm-.49*r);
 vec2 uv0=vec2(q.x+.13*q.y,q.y)-vec2(.14,1.38)*tm;
 vec3 a=mottling(uv0*.91,level).rgb-.5;
 vec3 b=mottling(uv0*2.85+a.rg*1.94+vec2(.35,-.45)*tm,level).rgb-.5;
 vec2 fold=a.rb*1.2+.44*b.rg;
 vec3 c=mottling((uv0+fold*.64)*vec2(6.5,9.1),level+.15).rgb-.5;
 vec3 fine=mottling((uv0+fold*.37+c.gb*.14)*vec2(17.,21.),level+.49).rgb-.5;
 float rr=r+.55*a.r+.34*b.b+.24*kick+.21*sin(q.x*2.1+tm*1.16);
 float envelope=(1.-smoothstep(3.5,13.7,rr))*smoothstep(-2.6,-.54,q.y);
 float wave=rr*3.6-tm*6.3;
 float crossWave=rr*6.2-tm*8.25+fold.x*3.;
 float pitch=.69*sin(wave)+.31*sin(crossWave);
 float top=.67*cos(wave)+.33*cos(crossWave);
 vec2 slope=frame*(outward*(.17*pitch)+.17*b.rg+.21*c.gr+.2*fine.bg)*envelope;
 float cells=abs(.59*a.g+.39*b.r+.32*c.g+.12*fine.g);
 float lobe=1.-smoothstep(.002,.045,cells);
 float pin=abs(.37*fine.g+.48*c.r+.27*b.b);
 float mesh=1.-smoothstep(.005,.07,pin);
 float lace=1.-smoothstep(.004,.061,abs(.63*b.b+.36*c.x+.31*fine.r));
 float plume=1.-smoothstep(1.42,5.28,rr+b.g+.61*a.g);
 float sheet=smoothstep(.12,.58,top*.29+.46*a.r+.43*b.g+.24*c.b+.27*kick+.13-.041*r);
 float threads=(.74*lobe+.5*lace)*smoothstep(-.22,.49,top*.41+b.g+.36*c.r+kick*.43-.055*r);
 float foam=plume*(.17+.27*b.r+.33*c.b+.25*fine.r+.41*lace+.27*mesh)+sheet*(.29+.43*lace+.46*mesh)+threads*(.48+.82*mesh+.59*fine.r);
 float tatters=1.-smoothstep(.008,.053,abs(.69*fine.b+.51*c.r+.62*b.g));
 foam+=tatters*(.45*sheet+.47*plume+.33*threads);
 return vec4(slope*torrent.w,sat(foam*envelope*torrent.w),envelope);
}
vec3 river(vec3 p,vec3 d){
 float r=distance(eye,p);
 vec2 st=p.xz;
 float lod=max(0.,log2(max(1.,r*.032)));
 vec2 shear=mottling(st*vec2(.47,.74)+tm*vec2(.22,-.11),lod).rg-.5;
 vec2 wave=mottling(st*vec2(1.56,3.42)+tm*vec2(-.39,.93)+shear*.75,lod).bg-.5;
 vec2 small=mottling(st*vec2(5.25,10.8)+tm*vec2(.83,1.57)+wave,lod+.46).rg-.5;
 float ribbon=sin(st.y*2.33+st.x*.82+tm*1.43+shear.g*1.16);
 float fade=1.-.73*smoothstep(9.,76.,r);
 vec2 slope=shear*.044+wave*vec2(.049,.097)+small*vec2(.042,.104)+vec2(.004,.018)*ribbon;
 vec4 boil=tailwater(st,lod);
 slope+=boil.xy;
 vec3 n=normalize(vec3(slope.x*fade,1.,slope.y*fade));
 vec3 refl=reflect(d,n);
 float fres=pow(1.-clamp(dot(-d,n),0.,1.),4.);
 float vis=sunExposure(p+vec3(0.,.038,0.),.037);
 float g=max(.0,dot(refl,sun));
 vec3 skyColour=mix(horizon*.25,skyTop*.74,smoothstep(.0,.56,refl.y))+solar*.042*pow(g,15.);
 vec3 mirror=waterImage(p,refl,skyColour);
 vec3 teal=mix(vec3(.012,.073,.077),vec3(.028,.19,.149),.51+shear.r*.59+wave.g*.34);
 vec3 c=teal*(ambient*.67+solar*(.031+.136*vis));
 c=mix(c,mirror*(.54+.24*vis),.22+.665*fres);
 c=mix(c,vec3(.044,.14,.153)*frothLight(vis),.44*boil.w);
 c=mix(c,frothLight(vis)*(.64+.32*wave.g),boil.z);
 c+=solar*vis*(.035*pow(g,31.)+.85*pow(g,342.))*(1.-overcast*.74);
 // A strip of foam and sediment only where the depth buffer contains a
 // shallow submerged surface, never a halo around overhanging geometry.
 float bed=eye.y+ray(uv).y*dist(textureLod(depthTex,uv,0.).r);
 float rim=1.-smoothstep(.005,.215,max(.0,-bed));
 c+=rim*(.37+.63*vis)*vec3(.10,.143,.118)*smoothstep(.19,.49,.33+small.g+wave.g);
 return c;
}
#endif
`;

// Keep the v0.26.4 programs alive for A/B and for a local rollback if the
// optional shader fails. No geometry, lighting grid or target is cloned.
const district={geo:null,light:null,rock:null,ready:false};
function hasDistrict(){
 return district.ready&&opt.finishDetail&&opt.directSun&&!!daylight
}
function surfaceWetness(){
 return [0.04,.05,.32,.98,.81][opt.light]
}
function* prepareDistrict(){
 yield 'コンクリートの表面';
 const data=reliefTile(512,512,false);
 district.rock=tex(512,512,G.RGBA8,G.LINEAR,false,true);
 G.texParameteri(T,G.TEXTURE_WRAP_S,G.REPEAT);G.texParameteri(T,G.TEXTURE_WRAP_T,G.REPEAT);
 G.texSubImage2D(T,0,0,0,512,512,G.RGBA,G.UNSIGNED_BYTE,data);G.generateMipmap(T);
 yield '橋桁と護岸の材質';
 district.geo=createProgram(boxesVert,boxesFrag,'#define WEATHERED');
 yield '水面反射と空';
 district.light=createProgram(screen,simpleFrag,'#define DAYLIGHT\n#define CITY_GI\n#define WEATHERED');
 yield '街の質感の確認';
 district.ready=true;opt.finishDetail=true
}
function releaseDistrict(){
 if(district.geo)G.deleteProgram(district.geo.p);
 if(district.light)G.deleteProgram(district.light.p);
 if(district.rock)G.deleteTexture(district.rock);
 district.geo=district.light=district.rock=null;
 district.ready=opt.finishDetail=false
}

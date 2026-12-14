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
 vec3 alb=textureLod(albedo,st,0.).rgb;
 vec3 normal=textureLod(normTex,st,0.).xyz*2.-1.;
 float along=max(.0,dot(normal,sun));
 vec3 reflectedLight=alb*alb*(ambient*.74+solar*(.025+.38*along));
 reflectedLight=mix(reflectedLight,fogCol*.76,1.-exp(-travel*haze*.72));
 float hit=smoothstep(0.,.038,edge)*(1.-smoothstep(360.,710.,dep))*smoothstep(-.04,.32,dep-base.z);
 return mix(skyColour,reflectedLight,hit*.98);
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

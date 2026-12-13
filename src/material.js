// Surface response is evaluated in linear space. Material IDs are shared
// with the original city. No external maps and no change to the base layout.
const surfaceCode=`
uniform float pbrOn,dampness,inspect,lichen;
`+erosionCode+reliefCode+strandGL+`
float fifth(float a){float x=a*a;return x*x*a;}
vec3 fresnelSchlick(float vh,vec3 f){return f+(1.-f)*fifth(1.-vh);}
// Trowel marks, pits and chipped paint in metre-based planar UVs.
// Band-limit height samples from the world footprint, including grazing angles.
vec3 finish(vec3 p,vec3 geom,vec3 v,vec2 uv0,int m,vec3 paint,float gap,
            float pane,float ao,float sh,float depth,vec3 diffuse,vec3 emit,float sill,bool honey,bool petal,bool slender,float tight,vec3 bleed){
 bool iron=m==1||m==20,coat=m==10||m==11||m==17;
 bool stone=m==0||m==13,plant=m==3||m==9||m==19;
 bool window=m==2||m==4||m==14;
 float glazing=window?sat(pane*1.93):0.;
 bool light=m==5||m==12||m==15||m==18;
 float up=smoothstep(.55,.98,geom.y);
 float footprint=max(.00035,depth*lens.y*2./(res.y*max(.19,abs(dot(geom,v)))));
 float nearMask=1.-smoothstep(.025,.16,footprint);
 // Uneven weathering on exposed edges, slow runoff on vertical panels.
 vec2 st=uv0+vec2(31.6,17.2);
 vec4 broad=textureLod(noiseMap,(st*1.37+24.)/512.,0.);
 vec4 runoff=textureLod(noiseMap,(st*mix(vec2(9.1,.43),vec2(1.62,2.8),up)+broad.gg*1.26)/512.,max(0.,log2(footprint*6.)));
 float line=runoff.g;
 vec2 spot=(st*28.+broad.ra*1.73)/512.;
 float level=max(0.,log2(footprint*28.));
 vec4 texel=textureLod(noiseMap,spot,level);
 float pores=texel.r;
 float micro=textureLod(noiseMap,(st*129.+14.)/512.,level+1.26).b;
 float wear=.32*broad.r+.24*line+.32*pores+.12*micro;
 float worn=smoothstep(.749,.858,wear+gap*.145)*nearMask;
 float rust=(iron||coat)?smoothstep(.685,.882,wear+gap*.112+(m==20?.174:iron?.046:0.)):0.;
 float chip=coat?worn*(1.-smoothstep(.82,.98,wear)):0.;
 float seep=(1.-smoothstep(.05,1.73,p.y-.26*line))*.98;
 float runoffWet=smoothstep(.35,.65,.53*broad.g+.24*runoff.r+.23*pores);
 float film=clamp((.22+rain*.87+dampness)*(.31+.68*up+.37*runoffWet),0.,1.);
 float wet=sat(max(seep,film*(.38+.62*runoffWet))*(light?0.:1.));
 float pool=up*smoothstep(.49,.58,broad.b*.38+.39*runoff.b+.23*broad.g)*sat(.17+rain+dampness);
 wet=max(wet,pool);
 float metal=iron?.79:coat?.04:0.;
 metal=mix(metal,.88,chip)*(1.-rust*.88);
 float rough=stone?.855:iron?.475:coat?.32:plant?.69:m==16?.57:.68;
 rough+=.29*(pores-.5)+.21*(broad.b-.5);
 rough=mix(rough,.16+.12*line,glazing);
 rough=mix(rough,.83,rust);
 rough=clamp(mix(rough,.119,wet*.79+pool*.18)+.073*(1.-nearMask),.121,.98);
 vec3 base=paint;
 if(coat)base=mix(base,vec3(.205,.195,.157),chip*.9);
 if(stone){
  float ash=smoothstep(.43,.85,wear*.58+.42*runoff.g);
  base*=.97+(.5*(pores-.5)+.39*(micro-.45)-.21*ash)*nearMask;
  base=mix(base,vec3(.048,.081,.024),seep*.76*runoffWet);
 }
 // Moisture pools in pores and on upward-facing joints above the waterline.
 if(lichen>.5&&(stone||m==25)&&depth<160.){
  float stain=broad.r*.46+runoff.b*.28+pores*.15+micro*.11;
  float dam=seep*.17+.087*up+.041*gap+.048*runoffWet+(m==25?.082:0.);
  float cushion=smoothstep(.741,.819,stain+dam)*(1.-smoothstep(88.,160.,depth));
  base=mix(base,mix(vec3(.013,.048,.017),vec3(.151,.237,.037),pores*pores)*(.61+micro),cushion);
  rough=mix(rough,.82-.28*wet,cushion);
 }
 base=mix(base,vec3(.169,.046,.013)*(.59+pores),rust*.91);
 base*=1.-wet*(stone?.39:plant?.18:.113);
 if(plant)base*=vec3(.958,1.,1.04);
 if(coat||iron)base*=1.+(line-.52)*.215*nearMask;
 if(coat)base*=mix(vec3(1.),vec3(1.06,.88,.76),sat(paint.r-paint.b));
 vec3 n=geom;
 #ifndef MIRROR
 if(nearMask>0.&&!light){
  vec3 axis=abs(geom.y)>.7?vec3(0.,0.,1.):vec3(0.,1.,0.);
  vec3 a=normalize(cross(axis,geom));vec3 b=cross(geom,a);
  a*=dot(a,vec3(1.,0.,1.))<0.?-1.:1.;
  float rise=stone?.211:plant?.145:iron?.095:coat?.022:.034;
  rise=(rise+.153*rust+.091*chip)*(1.-pool*.86)*(1.-glazing*.88);
  // Forward differences on the same mip as the height.
  vec2 offsets=vec2(exp2(level)/512.,0.);
  vec2 grad=pores-vec2(textureLod(noiseMap,spot+offsets.xy,level).r,textureLod(noiseMap,spot+offsets.yx,level).r);
  grad=grad+(texel.ga-.5)*.61;
  n=normalize(geom+(a*grad.x+b*grad.y)*rise*nearMask);
 }
 #endif
 vec3 damage=vec3(0.);
 if(ageGain>.0){
  float amount=ageGain*(1.-smoothstep(125.,330.,depth));
  if(plant){
   // Dark green undergrowth, olive in transmitted light. Keep flowers distinct.
   if(honey)base*=mix(vec3(1.),vec3(1.05,1.09,.91),amount);
   else if(petal)base*=mix(vec3(1.),vec3(1.37,1.021,.99),amount);
   else{
    amount*=1.-.33*leafLight;
    float value=dot(base,vec3(.26,.66,.08));
    vec3 olive=mix(base,vec3(value),.27)*vec3(1.12,.76,.67);
    olive.r+=.139*base.g;
    base=mix(base,olive*(.79+.38*broad.g),min(1.17,amount));
    emit*=mix(vec3(1.),vec3(1.18,.83,.72),amount);
   }
  }else if(amount>.0){
   damage=ageSurface(p,geom,uv0,m,sill,gap,footprint,amount,slender,up,pores,line,pool,
                     base,n,rough,metal,wet,rust,chip);
   if(stone||iron||coat){
    // Sky and warm ground return on exposed ledges in the open shade.
    float open=smoothstep(.13,.9,ao)*(1.-.68*sh*sat(dot(geom,sun)));
    diffuse+=vec3(.183,.154,.12)*open*amount*(1.-.92*night)*(stone?1.28:.83);
   }
   diffuse=max(vec3(0.),diffuse+solar*sh*(sat(dot(n,sun))-sat(dot(geom,sun)))*(.49*min(1.,amount)));
  }
 }
 if(microOn>.5&&(stone||iron||coat)){
  surfaceRelief(p,geom,v,footprint,depth,stone,coat,gap,rust,chip,wet,pool,sh,wear,line,
                base,n,rough,metal,diffuse);
 }
 // Capillary darkening and a wet clear coat are separate responses:
 // damp concrete absorbs light before the pores fill and a specular film forms.
 float varnish=0.,beading=0.;
 #ifndef MIRROR
 if(drench.x>.5&&drench.w>0.&&depth<93.&&(stone||iron||coat||window)){
  float reach=(1.-smoothstep(48.,93.,depth))*nearMask;
  float height=p.y-.29*(broad.g-.5)-.18*(pores-.5);
  float wick=(1.-smoothstep(.09,1.38,height))*(stone?1.:.37);
  float run=smoothstep(.28,.73,.43*line+.32*broad.g+.25*pores);
  float exposureWet=sat(drench.w*(.45+.57*up+.43*run)+.2*gap+.14*sill);
  float soak=max(wick,smoothstep(.17,.88,exposureWet))*reach;
  float hollow=smoothstep(.42,.59,.52*broad.b+.29*runoff.b+.19*pores);
  float skin=up*smoothstep(.41,.94,exposureWet)*(.16+.84*hollow);
  varnish=reach*sat(skin+mix(.38,.77,(iron||coat?1.:0.))*run*exposureWet*(1.-up))*(1.-.78*rust);
  if(stone)base*=mix(vec3(1.),vec3(.52,.612,.653),soak);
  if(coat||iron)base*=1.-.22*soak;
  wet=max(wet,soak);pool=max(pool,varnish*up);
  rough=mix(rough,stone?.59:.36,.36*soak);
  rough=mix(rough,.084+.077*(1.-micro),varnish);
  n=normalize(mix(n,geom,varnish*up*.73));
  if((coat||iron||window)&&footprint<.014){
   // Pin droplets to the panel. Vary their size with the smoothness of the finish.
   vec2 q=uv0*vec2(34.,29.);
   vec3 id=textureLod(noiseMap,(floor(q)+.5)/512.,0.).rgb;
   vec2 cap=(fract(q)-.18-.64*id.rg)*vec2(1.,.83)/(.06+.117*id.b);
   float a=length(cap);
   float w=clamp(195.*footprint,.1,.94);
   beading=(1.-smoothstep(1.-w,1.+w,a))*smoothstep(.08,.57,exposureWet-.58*id.g)
     *(1.-smoothstep(.005,.014,footprint))*(1.-rust);
   vec3 T=normalize(cross(abs(geom.y)<.91?vec3(0.,1.,0.):vec3(0.,0.,1.),geom));
   n=normalize(n+(T*cap.x+cross(geom,T)*cap.y)*.68*beading);
   rough=mix(rough,.103,beading);varnish=max(varnish,beading);
  }
 }
 #endif
 if((margin.x+margin.y)>.5&&p.y<5.1&&depth<94.&&(stone||iron||m==25)){
  highWater(p,geom,uv0,depth,footprint,stone,m==25,pores,line,micro,base,n,metal,rough,wet,varnish,diffuse);
 }
 if(inspect>.5){
  if(inspect<1.5)return vec3(rough);
  if(inspect<2.5)return vec3(metal);
  if(inspect<3.5)return vec3(wet);
  if(inspect<4.5)return vec3(rust,chip,.11*line);
  if(inspect<5.5)return .5+n*.5;
  if(inspect<6.5)return vec3(damage.x);
  if(inspect<7.5)return vec3(damage.y);
  return vec3(damage.z);
 }
 if(light||m==7||m==8)return paint*diffuse+emit;
 // GGX distribution, height-correlated Smith masking and Schlick Fresnel.
 vec3 h=normalize(v+sun+vec3(.00001));
 float nv=max(.032,dot(n,v)),nl=sat(dot(n,sun)),nh=sat(dot(n,h)),vh=sat(dot(v,h));
 float alpha=max(.031,rough*rough);
 float a2=alpha*alpha,den=nh*nh*(a2-1.)+1.;
 float D=a2/(3.14159265*den*den);
 float gv=nl*sqrt(nv*nv*(1.-a2)+a2);
 float gl=nv*sqrt(nl*nl*(1.-a2)+a2);
 float V=.5/max(.0004,gv+gl);
 vec3 f0=mix(vec3(mix(.042,.024,wet)),min(vec3(.86),base*1.53+.079),metal);
 vec3 F=fresnelSchlick(vh,f0);
 vec3 direct=solar*sh*nl*(D*V)*F;
 // Compress only the upper tail: pinpricks on distant fast moving rivets
 // would otherwise dominate the bloom pass.
 direct=direct/(1.+max(direct.r,max(direct.g,direct.b))*.3);
 vec3 r=reflect(-v,n);
 float skyVis=smoothstep(-.35,.64,r.y);
 float gloss=1.-rough;
 vec3 env=mix(vec3(.033,.069,.069)*(1.-.64*night),ambient*.8+mix(horizon,skyTop,sat(r.y*1.62))*.42,skyVis);
 // Skyline from the occupancy field, with a roughness-dependent cone width.
 if((iron||coat||wet>.19||glazing>.03)&&depth<184.){
  float enclosed=occ(p+geom*1.66+r*5.4,rough*2.)*.69+occ(p+geom*2.+r*19.6,rough*3.4+1.23)*.77;
  env*=1.-.81*sat(enclosed);
  #if !defined(FAST) && !defined(MIRROR)
  if(giGain>.0&&gloss>.45&&depth<65.){
   vec3 coord=(p+geom*.265-vec3(-32.,5.,-66.))/vec3(96.,24.,56.);
   float local=gridEdge(coord);
   if(local>0.){
    vec3 returnLight=cone(railFlux,coord,r,1./vec3(192.,48.,112.));
    env+=min(vec3(2.),returnLight)*(local*min(1.,giGain)*gloss*.81);
   }
  }
  #endif
 }
 float rim=fifth(1.-sat(nv));
 vec3 fg=f0+(max(vec3(gloss),f0)-f0)*rim;
 float skyOcclusion=clamp(ao+.16,0.,1.);
 vec3 indirect=env*fg*(.18+.89*gloss)*skyOcclusion;
 if(proximity.y>0.&&depth<89.&&(iron||stone||coat)){
  // Wide, rough reflection of the bright sky facing the canal, including
  // a warm low-sun lobe along the upper arc of a cable. Fade in crevices.
  float broadSky=pow(sat(.55+.45*r.y),3.);
  float sunset=1.-smoothstep(.39,.66,sun.y);
  float band=pow(sat(dot(r,normalize(sun+vec3(0.,.41,0.)))),4.);
  float spread=smoothstep(-.19,.79,n.y+.2*dot(n,sun));
  float rimLight=pow(1.-nv,2.)*sat(.34+.66*n.y);
  float mask=(1.-smoothstep(29.,89.,depth))*(1.-tight)*smoothstep(.026,.69,ao);
  float sparkle=.54+.78*pores+nearMask*(.58*micro-.21);
  float access=mask*proximity.y*mix(.66,1.,sh)*sparkle;
  vec3 wrap=solar*(spread*.093+band*.122+rimLight*.16)*(.37+.86*sunset);
  vec3 skyReturn=ambient*vec3(1.3,1.08,.87)*(.26+broadSky*.75);
  vec3 weight=iron?vec3(.111,.081,.061):coat?vec3(.038):vec3(.015);
  vec3 glint=(wrap+skyReturn)*weight*access*(.42+.97*gloss)*(slender?.78:1.);
  if(slender){
   float crown=smoothstep(.59,.99,n.y+.15*dot(n,sun));
   float edgeRay=sat(dot(geom,sun)*.45+.55);
   glint+=solar*vec3(.135,.113,.067)*crown*sunset*access*(.34+.66*edgeRay);
  }
  indirect+=glint+bleed*fg*(.26+.59*gloss);
  indirect*=1.-tight*.54;
 }
 // The inert body colour and its coating respond differently at grazing angles.
 vec3 color=base*diffuse*(1.-metal*.69)*(1.-.64*F)+emit;
 color+=direct*(plant?.41:1.)+indirect*(plant?.53:1.);
 if(glazing>.02&&ageGain>.0&&depth<136.){
  // A reflected skyline in the old glass. Anchor parallax to world positions,
  // soften with the pane roughness and break it at dirty streaks.
  vec3 toSky=p+r*39.;
  vec2 plane=vec2(abs(geom.x)>abs(geom.z)?toSky.z:toSky.x,toSky.y);
  float row=floor(plane.x*.093);
  float roof=15.+26.*cells(vec2(row,18.));
  float blur=.66+rough*3.;
  float buildings=smoothstep(roof-blur,roof+blur,plane.y);
  float canopy=patinaAt(plane*vec2(.041,.023),1.8+rough*2.).r;
  float vis=smoothstep(.39,.63,.46*canopy+.49*buildings+.23);
  float smear=damage.g;
  vec3 sky=mix(vec3(.018,.037,.034)*(1.-.85*night),ambient*vec3(1.18,1.31,1.51),vis);
  #ifndef MIRROR
  if(m==4&&microOn>.5&&depth<30.){
   // Project a distant thicket into a virtual plane across the tracks.
   // Scratches and pinholes are locked to the glass, not to its reflection.
   vec3 panePoint=p+r*6.;
   vec2 canopyUV=vec2(dot(panePoint,vec3(.924909,0.,.380188))*.173,(panePoint.y-18.)*.084+.36);
   float level=max(0.,log2(max(.001,footprint*193.))+.38*rough);
   vec4 leaves=textureLod(boltMap,vec3(canopyUV,3.),level);
   vec3 reflectance=leaves.rgb*leaves.rgb*ambient;
   vec3 park=mix(sky*vec3(1.14,1.15,1.06),reflectance*1.38+sky*.082,leaves.a);
   float dust=textureLod(boltMap,vec3(uv0*vec2(2.03,.973),2.),max(0.,level+1.)).a;
   float nearPane=1.-smoothstep(10.,30.,depth);
   sky=mix(sky,park,nearPane*(.96-.31*smear));
   color=mix(color,color*.54+vec3(.032,.024,.015)*dust*(1.-night),nearPane);
  }
  #endif
  env=mix(env,sky,sat(ageGain*(m==4?.83:.51)*(1.-.61*smear)));
  color+=env*(.086+.088*smear)*glazing*ageGain;
 }
 color+=glazing*env*(.19+.67*rim)*skyOcclusion;
 if(coat||iron||wet>.23){
  float band=exp(-abs(r.y-.13)*13.)*(.32+.68*broad.a);
  color+=env*(.14*gloss+.52*pool)*band*skyOcclusion;
 }
 if(varnish>.0001){
  // Broader across abrasion lines than along them. Preserve the oxide underneath.
  float streak=exp(-abs(r.y-.18)*9.)*(.26+.74*line);
  float edgeF=.031+.73*rim;
  vec3 skyFilm=env*(edgeF+.38*streak)*(.38+.62*skyVis);
  float sparkle=pow(sat(dot(r,sun)),136.)*sh;
  float peak=pow(sat(dot(r,normalize(vec3(.26,.46,.88)))),25.);
  color+=varnish*skyOcclusion*(skyFilm+solar*(.24*sparkle+.047*peak));
  color+=beading*(vec3(.059,.044,.025)+.18*env)*(.29+.71*sh);
 }
 return max(color,vec3(0.));
}
`;

// Botanical masks, generated once in memory. RGB stores reflectance and the two
// slopes, alpha stores coverage. The atlas has no dependency on the city RNG.
function botanicalAtlas(){
 const sheet=document.createElement('canvas'),size=384;
 sheet.width=sheet.height=4*size;
 const ctx=sheet.getContext('2d',{willReadFrequently:true});
 let seed=715573;
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const between=(a,b)=>a+(b-a)*random();
 const ink=(v,u=0,t=0)=>'rgb('+[v*255,128+u*119,128+t*119].map(n=>Math.round(clamp(n,0,255))).join(',')+')';
 function stroke(points,width,color){
  ctx.beginPath();ctx.moveTo(points[0],points[1]);
  if(points.length===4)ctx.lineTo(...points.slice(2));else ctx.quadraticCurveTo(...points.slice(2));
  ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke()
 }
 function leaf(x,y,h,a,w,value,kind=0){
  ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.scale(w,h);
  // Basal lobes, taper, irregular margins, central fold.
  const tip=between(-.18,.18),u=cos(a),v=sin(a);
  for(let sign of [-1,1]){
   ctx.save();ctx.scale(sign,1);ctx.beginPath();ctx.moveTo(0,0);
   if(kind===2){
    ctx.bezierCurveTo(1.09,.12,1.24,.76,.56,.91);
    ctx.quadraticCurveTo(.42,1.03,tip*sign,.99)
   }else if(kind===1){
    for(let i=1;i<21;i++){
     let t=i/21;
     ctx.lineTo(Math.pow(sin(t*PI),.78)*(i%2?.84:1)*(1.22-.5*t)+tip*sign*t,t)
    }
   }else{
    ctx.bezierCurveTo(.36,-.21,1.12,-.01,.89,.31);
    if(kind===3)ctx.lineTo(1.12,.47);
    ctx.bezierCurveTo(.83,.53,.44,.58,tip*sign,1)
   }
   ctx.lineTo(tip*sign,1);ctx.lineTo(0,0);ctx.closePath();
   const f=value*(sign>0?1:.86),g=ctx.createLinearGradient(0,.08,.84,.44);
   g.addColorStop(0,ink(f*.84,sign*u*.57,sign*v*.57-.24));
   g.addColorStop(.56,ink(f*1.12,sign*u*.24,sign*v*.24-.15));
   g.addColorStop(1,ink(f*.93,-sign*u*.31,-sign*v*.31+.15));
   ctx.fillStyle=g;ctx.fill();ctx.clip();
   if(kind!==2&&h>35){
    for(let k=0;k<6;k++){
     let t=.029+.121*k;
     stroke([t*tip*sign,t,.48,t+.035,.97,t+.30],.008,ink(f*1.26+.061,.22*u,.22*v))
    }
   }
   ctx.restore()
  }
  if(kind!==2)stroke([0,0,tip*.9,.9],.027,ink(value+.22,0,-.41));
  ctx.restore()
 }
 for(let j=0;j<16;j++){
  ctx.save();ctx.translate(size*(j%4),size*floor(j/4));ctx.scale(size/384,size/384);
  ctx.beginPath();ctx.rect(6,6,372,372);ctx.clip();
  if(j<4){
   leaf(192,72,278,between(-.18,.18),between(132,162),.79,j%2?3:0);
   stroke([192,10,192,80],6,ink(.55))
  }else if(j<12){
   // Larger tufts contain many connected leaves in different growth directions.
   let gold=j>=8;
   for(let k=0;k<(gold?14:10);k++){
    let a=k*2.39996+j,f=between(97,151),dx=cos(a),dy=sin(a);
    stroke([192,176,192+dx*f,181+dy*f*.93],3.8,ink(.36));
    for(let m=0;m<(gold?8:5);m++){
     let t=(m+.79)/(gold?9:6),s=m%2?1:-1;
     let x=192+dx*f*t,y=181+dy*f*.93*t;
     let h=gold?between(31,63):between(54,95);
     leaf(x,y,h,Math.atan2(-dx,dy)+s*between(.59,1.29),h*(gold?.36:.445),between(.49,.93)*(.67+.39*t),gold?1:3)
    }
   }
  }else if(j<15){
   if(j===14)leaf(193,41,310,.03,154,.93,2);
   else for(let i=0;i<18;i++){
    let a=i*2.4+j,s=1-i/20;
    let x=192+s*cos(a)*115,y=137+s*sin(a)*106;
    leaf(x,y,between(78,131),cos(a)*-.54,between(38,63),between(.53,.96),2)
   }
  }else{
   stroke([199,4,145,184,196,380],7,ink(.47));
   for(let i=0;i<7;i++){
    let sign=i%2?1:-1;
    leaf(177+i*1.3,21+i*42,between(97,149),sign*between(.48,1.02),between(44,73),between(.52,.91))
   }
  }
  ctx.restore()
 }
 return sheet
}
function uploadBotany(){
 const atlas=G.createTexture();G.bindTexture(T,atlas);
 G.pixelStorei(G.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
 G.texImage2D(T,0,G.RGBA,G.RGBA,G.UNSIGNED_BYTE,botanicalAtlas());
 G.pixelStorei(G.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
 G.generateMipmap(T);G.texParameteri(T,G.TEXTURE_MIN_FILTER,G.LINEAR_MIPMAP_LINEAR);
 G.texParameteri(T,G.TEXTURE_MAX_LEVEL,5);
 return atlas
}


// Reinterpret the 12 vertices already fetched per leaf voxel. Long blades get
// three connected segments. Broadleaf tufts get three radial planes, fixed to
// world-space branches. No billboarding and no per-frame CPU rebuilding.
// A gust front shared by the tree crowns, the meadows and the train.
// Time delay depends on distance along the branch, not vertex or draw ID.
const gustCode=`
float gustFront(float tau,float phase){
 float wave=1.48*tau-phase;
 float pulse=.5+.5*sin(.69*tau-.47*phase+1.3);
 return (.51+.59*pulse*pulse)*(sin(wave)+.32*sin(2.34*tau-1.32*phase)+.17*sin(3.73*tau-phase*1.78));
}
`;
const plantVertex=gustCode+`
uniform float organic,trained,replaceNear,colonies,windField;
float budHash(vec3 p){
 vec3 q=fract(p*vec3(.7417,.5431,.6139));q+=dot(q,q.yzx+19.19);
 return fract((q.x+q.z)*q.y);
}
void leafProject(vec3 world){
 if(mirror>0.)world.y=max(world.y,-.03);
 vec3 v=(world-eye)*cam;
 gl_Position=vec4(v.xy/lens+jit*v.z,v.z-2.*nearP,v.z);
}
bool plantPart(vec3 a,vec3 b,vec3 c,vec4 ink,int k,vec2 st){
 int m=int(ink.w*255.+.5);
 // Thin the original scatter only where attached shoots replace it.
 // Keep distant coverage, as well as bare / voxel / low density comparisons.
 if(replaceNear>.5&&m==10&&abs(p.y-17.64)<.002&&abs(length(a)-.23)<.003&&abs(length(b)-.22)<.003){
  gl_Position=vec4(2.,2.,2.,1.);return true;
 }
 if(replaceNear>.5&&(m==3||m==9||m==6)&&p.y>15.7&&p.y<22.){
  vec3 rel=p+vec3(0.,0.,48.);
  float x=dot(rel,vec3(.924909,0.,.380188)),z=dot(rel,vec3(-.380188,0.,.924909));
  float y=p.y-16.26-.10235*(x-12.9);
  bool roof=x>3.25&&x<22.54&&z>2.05&&z<2.96&&y>1.26&&y<4.38;
  bool parapet=x>7.73&&x<13.77&&z>2.97&&z<6.42&&p.y>16.45&&m==3;
  // Secondary leaves on the original trailing vines were suspended beside
  // the new petioles, particularly below the lip of the first parapet.
  if(x>9.1&&x<12.42&&z>5.36&&z<6.22&&p.y<17.26&&(m==3||m==6))parapet=true;
  if(roof||parapet){
   gl_Position=vec4(2.,2.,2.,1.);return true;
  }
 }
 if(organic<.5||!(m==3||m==9||m==19||m==22||m==23||m==24))return false;
 vec3 span=vec3(length(a),length(b),length(c));
 if(min(span.x,min(span.y,span.z))<.00025){
  gl_Position=vec4(2.,2.,2.,1.);return true;
 }
 vec3 face=eye-p;
 float s=budHash(p),strand=budHash(p.zyx+7.);
 float id=float(k);
 float phi=6.283*s;
 float gust=0.,flutter=0.;
 if(windTime>=0.&&m!=24&&m!=19){
  float wave=dot(p.xz,vec2(.47,-.31));
  gust=breeze*(sin(windTime*1.48-wave)+.38*sin(windTime*2.37-wave*1.29+p.y*.21));
  flutter=breeze*sin(4.15*windTime+phi+id*2.1+wave);
  if(windField>.5){
   // Lower florets trail the top of their raceme. Nearby crowns catch
   // the same gust, with fine flutter strongest at exposed edges.
   float delay=m==23?.21*reach.y/37.:0.;
   gust=breeze*gustFront(windTime-delay,wave);
   flutter*=.35+.91*abs(gust);
  }
 }
 // Blade knees follow the same arc on both sides of each shared edge.
 if(m==24||m==19){
  bool petal=ink.r>ink.g*1.18||ink.b>.65;
  float u=(id+st.y+.5)/3.;
  vec3 axis=b/span.y;
  vec3 lateral=normalize(a*cos(phi)/span.x+c*sin(phi)/span.z);
  vec3 front=normalize(cross(lateral,axis));
  float w=span.x*(petal?1.54:1.44)*(.12+.88*(petal?sin(u*2.66):1.-u*u));
  if(!petal&&span.x<.022)w=max(w,span.x*.44);
  vec3 q=p+b*(u-.5)+lateral*st.x*w;
  q+=front*(span.y*(.11+.065*s)*u*(1.-u));
  if(trained>.5){
   bool grain=petal&&ink.g>.55&&ink.r>ink.b*1.2&&span.y>span.x*1.1;
   bool upper=!petal&&(m==19?abs(span.x-.022)<.00075:span.x<.023&&abs(axis.y)<.85);
   vec3 drift=vec3(axis.x,0.,axis.z);
   float lean=length(drift);
   vec3 outDir=drift/max(.0001,lean);
   float blade=upper?u*u:0.;
   float width=petal?sin(3.14159*(.04+.92*u))*(grain?.57:1.51):
               (upper?.91*(1.-u*u)+.017:.68+.18*sin(3.14159*u));
   q=p+b*(u-.5)+lateral*st.x*width*span.x;
   q+=front*(span.y*.137*u*(1.-u));
   q+=span.y*(outDir*(.63*blade)-vec3(0.,.78*blade,0.))*smoothstep(.12,.4,lean);
   if(grain)q+=lateral*(u-.5)*span.x*.51;
  }
  float h=m==24?max(0.,q.y-p.y+reach.y/80.):max(0.,q.y-(q.y>15.?16.74:q.y>9.?11.21:q.y>2.9?3.4:.48));
  if(windTime>=0.){
   // Evaluate at the rest position. Adjacent strips and buds share the
   // same field, regardless of which third of the blade owns the vertex.
   float wave=dot(q.xz,vec2(.47,-.31));
   float stream=sin(windTime*1.48-wave)+.38*sin(windTime*2.37-wave*1.29+q.y*.21);
   float ripple=sin(windTime*4.15+wave*5.1+q.y);
   if(windField>.5){
    stream=gustFront(windTime-.12*h,wave);
    ripple*=.39+.78*abs(stream);
   }
   q.xz+=breeze*(vec2(.141,.071)*stream*smoothstep(0.,1.55,h)+vec2(.016,.008)*h*ripple);
  }
  vec3 n=normalize(front+axis*(u-.49)*.33);
  N=dot(face,n)<0.?-n:n;
  tangentX=lateral;tangentY=axis;
  sideUV=vec2(st.x+.5,u);sideSize=vec2(-18.,0.);
  if(trained>.5)ink.rgb*=petal?vec3(.93,.91,.88):mix(vec3(.68,.85,.78),vec3(1.12,1.18,.91),u);
  mat=vec4(ink.rgb*(.78+.21*s+.15*u),float(petal?23:24)/255.);
  leafProject(q);return true;
 }
 bool bloom=m==23&&ink.b>ink.g*1.04;
 bool tassel=m==23;
 bool ivy=m==9;
 bool gold=m==22;
 bool spray=max(span.x,span.z)>(gold?.219:.345);
 bool stem=tassel&&span.x<.032&&span.y>span.x*2.1;
 vec3 sway=vec3(.048,0.,.017)*gust*(tassel?reach.y/37.:min(1.,span.x+.47));
 if(stem){
  // The original narrow connecting stem retains the same movement as the floret.
  vec3 axis=k==0?b:k==1?c:a,back=k==0?c:k==1?a:b,outward=k==0?a:k==1?b:c;
  float f=dot(face,outward)>0.?1.:-1.;
  N=normalize(outward)*f;tangentX=normalize(axis);tangentY=normalize(back);
  mat=vec4(ink.rgb,3./255.);sideUV=st;sideSize=vec2(length(axis),length(back));
  leafProject(p+outward*.5*f+axis*st.x+back*st.y+sway);return true;
 }
 // A broad crown, single heart-shaped leaf, drooping floret or hanging vine.
 // Nearby shoots open into a common fan. Keep the three attachment
 // points fixed while varying the extent and pitch of individual blades.
 float stand=0.;
 if(colonies>.5){
  stand=.5+.25*sin(dot(p,vec3(2.31,1.78,.56)))+.25*cos(dot(p,vec3(-.78,.59,3.12)));
  phi=mix(phi,stand*6.283,.54);
 }
 float angle=phi+id*2.0944;
 vec3 radial=vec3(cos(angle),0.,sin(angle));
 vec3 right=vec3(-radial.z,0.,radial.x);
 float tilt=ivy?.11:bloom?.36:mix(.31,1.23,fract(strand+id*.38));
 vec3 down=vec3(0.,-1.,0.);
 vec3 tip=radial*sin(tilt)+down*cos(tilt);
 float lean=ivy?.01:(strand-.5)*.63;
 vec3 across=right*cos(lean)+tip*sin(lean);
 tip=tip*cos(lean)-right*sin(lean);
 float u=st.x+.5,v=st.y+.5;
 float size=max(span.x,span.z);
 float w=ivy?1.91*size:bloom?1.5*size:spray?1.61*size:1.72*size;
 float h=ivy?span.y*1.04:bloom?1.7*span.y:spray?max(1.64*span.y,1.14*size):1.69*size;
 if(trained>.5&&!bloom){
  float trim=ivy?.79:spray?(gold?.95:.81):.81;
  w*=trim;h*=ivy?1.:trim;
  if(!ivy&&!spray){
   // Offset the root of each fan towards its node instead of intersecting
   // the other two planes at the centre of the lamina.
   w*=.83;
  }
 }
 if(colonies>.5){
  float flush=smoothstep(.17,.84,stand);
  float habit=bloom?.75+.44*flush:ivy?.8+.32*flush:.61+.61*flush;
  w*=habit*(.91+.18*fract(id*.73+s));
  h*=mix(1.,habit,tassel?.47:.63);
  ink.rgb*=mix(vec3(.76,.87,.91),vec3(1.09,1.04,.96),flush);
 }
 vec3 center=p+radial*size*(ivy?.13:spray?.201:.245);
 center.y+=span.y*(fract(strand+id*.41)-.5)*(ivy?.05:.53);
 if(trained>.5&&!ivy&&!bloom){
  center=p+tip*h*(spray?.21:.38)+radial*size*.075;
  center.y+=span.y*(strand-.26)*.37;
 }
 vec3 q=center+across*st.x*w+tip*st.y*h;
 q+=sway;
 float bend=(flutter*.062+gust*.087)*min(.84,size)*v;
 q+=vec3(bend,.46*bend,st.x*bend);
 q.y-=st.x*st.y*size*(bloom?.34:.57)*(s-.25);
 vec3 normal=normalize(cross(tip,across));
 if(dot(normal,face)<0.)normal=-normal;
 N=normal;tangentX=across;tangentY=tip;
 float tile=ivy?15.:bloom?(size>.117?12.+floor(s*2.):14.):(spray?(gold?8.:4.):0.)+floor(fract(s+.344*id)*4.);
 float repeatY=ivy?clamp(floor(span.y/(size*1.83)+.7),1.,15.):1.;
 sideUV=vec2(u,v*repeatY);sideSize=vec2(-1.-tile,repeatY);
 mat=vec4(ink.rgb*(.88+.18*strand+.089*(1.-v)),float(bloom?23:gold?22:3)/255.);
 leafProject(q);
 return true;
}
`;
const plantFragment=`
uniform sampler2D botany;
void plantInk(){
 bool blade=sideSize.x < -17.;
 vec3 n=N;
 float tone=1.,rim=0.;
 if(blade){
  float vein=1.-smoothstep(.0,.105,abs(sideUV.x-.5));
  n=normalize(N+tangentX*(.5-sideUV.x)*.91);
  tone=.94+vein*.24+.17*sideUV.y;
  rim=.47+.43*sideUV.y;
 }else{
  float tile=-sideSize.x-1.;
  vec2 st=sideUV;
  st.y=fract(st.y);
  vec2 at=vec2(mod(tile,4.),floor(tile/4.));
  vec4 shape=textureGrad(botany,(at+st)*.25,dFdx(sideUV)*.25,dFdy(sideUV)*.25);
  if(shape.a<.36)discard;
  vec3 data=shape.rgb/max(shape.a,.001);
  vec2 slope=2.*data.gb-1.;
  n=normalize(N+tangentX*slope.x+tangentY*slope.y+vec3(.0,.18,.0));
  tone=clamp(.49+.86*data.r,.58,1.36);
  rim=clamp(.27+.52*data.r+.42*(1.-shape.a),0.,1.);
 }
 color=vec4(mat.rgb*tone,mat.a+32.*floor(.5+rim*7.)/255.);
 normedge=vec4(.5+.5*n,0.);
}
`;

// Close ivy on the first coach and the fractured deck. All growth is anchored
// in the railway's local frame. The inactive version has no effect on the RNG.
function ivyGeometry(){
 let state=0x348f4a21;
 const r=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
 const along=yaw(.39),toWorld=p=>add([0,0,-48],apply(along,p));
 const plants=[],groups=[];
 function piece(p,b,x,c,h){
  const rgb=[c>>16,c>>8&255,c&255].map(v=>v/255);
  plants.push(...toWorld(p),...apply(along,b),...apply(along,x),...rgb,h)
 }
 const palette=[0x839637,0x77933b,0x809a36,0x9cae42,0x6d8835,0x4b712c,0x98ab49];
 function tendril(anchor,length,radius,offset){
  let phase=r()*TAU,angle=r()*TAU,span=.085+r()*.14;
  let root=anchor,n=Math.ceil(length/(radius*.43)),drift=(r()-.5)*.47;
  for(let j=0;j<n;j++){
   let f=(j+1)/n,h=f*length;
   let p=add(anchor,[span*(sin(2.33*h+phase)-sin(phase))+drift*f,-h,
       offset*(1-Math.exp(-h*5))+.078*(sin(3.8*h+angle)-sin(angle))]);
   piece(root,sub(p,root),[.011,0,.004],0x686432,-1);
   let turn=j*2.4+angle,a=(j%2?1:-1)*(.74+r()*.45),width=.34+.11*r();
   let size=radius*(1.15-f*.53)*(.74+r()*.5);
   let blade=mul(norm([sin(a),-.23-r()*.93,.18+.66*cos(turn)]),size);
   let left=mul(norm(cross(blade,[.47*sin(turn),.38+.27*r(),1])),width*size);
   piece(p,blade,left,tint(palette[floor(r()*palette.length)],.78+.33*r()),.6+r()*.65);
   if(j%3===0){
    let second=mul(norm([.44*cos(turn),-.85,.82]),size*.84);
    piece(p,second,mul(norm(cross(second,[0,1,.11])),width*size*.78),0x6b892b,.74)
   }
   root=p
  }
 }
 function garden(p,n,w,h,sz,offset,cant=0){
  let start=plants.length/13;
  for(let k=0;k<n;k++){
   let u=(k+.5)/n-.5,span=w*u;
   let point=add(p,[span,cant*span+.19*r(),.18*r()]);
   tendril(point,h*(.34+.72*(1.-Math.abs(2*u)))*(.52+.81*r()),sz*(.74+.49*r()),offset)
  }
  groups.push({start,count:plants.length/13-start,center:toWorld(p),radius:w*.5+1+h*1.5})
 }
 for(let x of [-3.34,4.68,7.86]){
  const mouth=add([12.9,16.26,.55],apply(roll(.102),[x,4.02,1.72]));
  garden(mouth,11,1.95,x<0?1.73:2.37,.264,.23,.102)
 }
 for(let x of [10.21,13.4,17.29,21.51,30.7,-14.64,-19.51,-24.4]){
  garden([x,17.01,5.33],13,3.81,1.63+r()*1.51,.296,.39)
 }
 return {plants:new Float32Array(plants),groups}
}

const vineVert=common+`
layout(location=0) in vec3 anchor;
layout(location=1) in vec3 lengthAxis;
layout(location=2) in vec3 widthAxis;
layout(location=3) in vec3 color;
layout(location=4) in float fold;
uniform float windTime,breeze,gain,mirror;
out vec2 lamina;
out vec3 outward;
flat out vec4 pigment;
void main(){
 const float widths[9]=float[9](.034,.83,.997,1.,.81,.62,.46,.221,.008);
 int row=gl_VertexID/3;
 float s=float(gl_VertexID%3-1),t=float(row)*.125;
 bool stem=fold<0.;
 float span=length(lengthAxis);
 vec3 across=normalize(widthAxis),along=normalize(lengthAxis);
 vec3 face=normalize(cross(across,along));
 vec3 offset=stem?widthAxis*s*.63:widthAxis*s*widths[row];
 float bend=stem?0.:fold;
 float gust=windTime<0.?0.:breeze*(.72*sin(1.48*windTime-dot(anchor.xz,vec2(.47,-.31)))+.21*sin(4.84*windTime+anchor.x*5.13+anchor.y*2.2));
 vec3 tip=lengthAxis*t+offset;
 if(!stem){
  tip.y-=span*bend*(.29*t*t+.085*abs(s)*(1.-t));
  tip+=face*span*bend*(.26*t*(1.-t)-.092*abs(s)*widths[row]+.117*gust*t*t);
  // Pull the two outer lobes back toward the petiole.
  tip-=lengthAxis*(.159*abs(s)*widths[row]*(1.-t));
 }
 vec3 p=anchor+tip*gain;
 if(mirror>.5)p.y=max(-.03,p.y);
 vec3 v=(p-eye)*cam;
 gl_Position=vec4(v.xy/lens+jit*v.z,v.z-2.*nearP,v.z);
 outward=face+across*s*.49*bend+along*bend*(t-.43)*.74;
 if(dot(eye-p,face)<0.)outward=-outward;
 lamina=vec2(s,t);
 pigment=vec4(color,fold);
}
`;

const vineFrag=`
in vec2 lamina;
in vec3 outward;
flat in vec4 pigment;
layout(location=0) out vec4 color;
layout(location=1) out vec4 normedge;
void main(){
 float s=abs(lamina.x),t=lamina.y;
 float pixel=fwidth(lamina.x);
 float spine=1.-smoothstep(.01,.024+pixel,s);
 float branches=abs(fract((t-.33*s+.107*s*s)*7.)-.5);
 float network=(1.-smoothstep(.018,.062+pixel,branches))*(1.-s);
 float detail=1.-smoothstep(.019,.18,pixel);
 float ridges=(spine*.46+network*.24)*detail;
 vec3 albedo=pigment.rgb;
 if(pigment.w>0.){
  albedo*=.69+.31*t+.076*s;
  albedo+=vec3(.346,.327,.083)*ridges;
 }
 color=vec4(albedo,(3.+32.*floor(3.5+3.5*t))/255.);
 normedge=vec4(.5+.5*normalize(outward+vec3(0.,.37,.0)),0.);
}
`;

let classicIvy,trainedIvy,groveIvy,archIvy,laceIvy,ivyVisible=0,ivyPasses=0;
function prepareIvy(){
 function upload({plants,groups,joints},shader,cols,rows){
  const vao=G.createVertexArray();G.bindVertexArray(vao);
  const buffer=G.createBuffer();G.bindBuffer(G.ARRAY_BUFFER,buffer);
  G.bufferData(G.ARRAY_BUFFER,plants,G.STATIC_DRAW);
  for(let i=0;i<5;i++){
   G.enableVertexAttribArray(i);G.vertexAttribDivisor(i,1)
  }
  let rig=null;
  if(joints){
   rig=G.createBuffer();
   G.bindBuffer(G.ARRAY_BUFFER,rig);G.bufferData(G.ARRAY_BUFFER,joints,G.STATIC_DRAW);
   G.enableVertexAttribArray(5);G.vertexAttribDivisor(5,1)
  }
  const indices=[];
  for(let row=0;row<rows;row++)for(let col=0;col<cols-1;col++){
   let i=row*cols+col;
   indices.push(i,i+cols,i+1,i+1,i+cols,i+cols+1)
  }
  const full=indices.length;
  if(cols===5){
   // Retain the major notches of the leaf silhouette on small screens.
   const levels=[0,1,3,5,6,8,10,12];
   for(let i=1;i<levels.length;i++)for(let s of [0,2]){
    let a=levels[i-1]*cols+s,b=levels[i]*cols+s;
    indices.push(a,b,a+2,a+2,b,b+2)
   }
  }
  const reduced=indices.length-full;
  if(joints)for(let row=0;row<18;row++)for(let col=0;col<6;col++){
   let i=65+7*row+col;
   indices.push(i,i+7,i+1,i+1,i+7,i+8)
  }
  G.bindBuffer(G.ELEMENT_ARRAY_BUFFER,G.createBuffer());
  G.bufferData(G.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),G.STATIC_DRAW);
  G.bindVertexArray(null);
  return {vao,buffer,groups,shader,full,reduced,rig,fine:indices.length-full-reduced}
 }
 classicIvy=upload(ivyGeometry(),createProgram(vineVert,vineFrag),3,8);
 trainedIvy=upload(runnerGeometry(),createProgram(shootVert,shootFrag),5,12);
 groveIvy=upload(runnerGeometry(true),trainedIvy.shader,5,12);
 laceIvy=upload(runnerGeometry(true,true,true),trainedIvy.shader,5,12);
 archIvy={...laceIvy,groups:laceIvy.groups.map(g=>g.original?{...g,...g.original}:g)}
}
function ivyModel(){
 return !opt.trained?classicIvy:!opt.colonies?trainedIvy:!leafFeature(1)?groveIvy:opt.cabin&2?laceIvy:archIvy
}
function ivyBatch(model,start,count,n,offset=0){
 if(model.rig){
  G.bindBuffer(G.ARRAY_BUFFER,model.rig);
  G.vertexAttribPointer(5,4,G.FLOAT,false,16,start*16);
  G.bindBuffer(G.ARRAY_BUFFER,model.buffer)
 }
 for(let j=0;j<5;j++)G.vertexAttribPointer(j,j===4?1:3,G.FLOAT,false,52,52*start+j*12);
 G.drawElementsInstanced(G.TRIANGLES,n,G.UNSIGNED_SHORT,offset,count);account(n*count/3);
}
function drawIvy(c,mirror,t){
 const model=ivyModel();
 const {vao,buffer,groups,shader,full,reduced,fine}=model;
 function batch(start,count,n,offset=0){
  ivyBatch(model,start,count,n,offset);
  if(!mirror){ivyVisible+=count;ivyPasses++;calls++}
 }
 if(!mirror)ivyVisible=ivyPasses=0;
 if(!(opt.organic&&opt.dense&&opt.grove))return;
 let bound=false;
 const [x,y,z]=c.b,range=[39,65,87][opt.quality]*(mirror?.61:1);
 for(const group of groups){
  const {center,radius,start,count,first,links}=group;
  let v=sub(center,c.eye),d=Math.hypot(...v),depth=dot(v,z);
  if(d>range||depth< -radius||abs(dot(x,v))>depth*c.tan[0]+radius*Math.hypot(1,c.tan[0])||
    abs(dot(y,v))>depth*c.tan[1]+radius*Math.hypot(1,c.tan[1]))continue;
  if(!bound){
   G.bindVertexArray(vao);G.bindBuffer(G.ARRAY_BUFFER,buffer);bound=true;
   use(shader,{...shootOptions(),wetLeaf:opt.light===4?1:opt.light===3?.8:0,tissue:+opt.leafLight,eye:c.eye,cam:c.b.flat(),lens:c.tan,jit:c.jit,mirror:+mirror,
    breeze:opt.breeze*(opt.light===3?1.48:1),windTime:opt.wind?t:-1,gain:1})
  }
  G.uniform1f(shader.uniforms.gain[0],clamp((range-d)/9));
  if(links)batch(first,links,24);
  if(reduced&&(!opt.quality||opt.lod&&!screenLevel(group,c,mirror,d-radius,.2,7,18)))batch(start,count,reduced,full*2);
  else if(leafFeature(1)&&!mirror&&d<5.8)batch(start,count,fine,(full+reduced)*2);
  else batch(start,count,full)
 }
 if(bound)G.bindVertexArray(null)
}

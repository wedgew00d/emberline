// Local metres in a Series 12 coach. One indexed set is shared by the
// three cars. No city RNG, no per-frame extrusion, no photographic textures.
const saloons=[{centre:carCentre,axes:leadAxes},...[32.66,52.5].map(x=>({
 centre:add([0,0,-48],apply(yaw(.39),[x,17.19,.55])),axes:yaw(.39)
}))];
const interiorMesh={groups:[],calls:0,triangles:0};
function interiorMode(){return opt.dense?opt.interior:0}
function fitMasks(c,shadow=false){
 const mode=interiorMode();
 return saloons.map(({centre})=>shadow||Math.hypot(...sub(centre,c.eye))<[26,43,63][opt.quality]?mode:0)
}
function saloonGeometry(){
 const groups=[],stats={cushions:0,tears:0,handles:0,posts:0,panels:0,bytes:0,triangles:0};
 const steel=0x928373,bronze=0xbf864c,black=0x3a2f29;
 // Styles 1/2 cloth, 3/4 torn cloth and foam, 5 metal, 6 ivory,
 // 7 leather, 8 paint, 9 rubber, 10 piping.
 function batch(bit,make){
  let data=new Uint8Array(28*4096),n=0,f=new Float32Array(data.buffer);
  const indices=[];
  function v(p,normal,color,style,u=0,t=0){
   if(n*28===data.length){
    const a=new Uint8Array(data.length*2);a.set(data);data=a;f=new Float32Array(a.buffer)
   }
   const j=n*28;
   for(let k=0;k<3;k++){f[n*7+k]=p[k];data[j+12+k]=Math.round(127*normal[k])}
   data[j+15]=style;data[j+16]=color>>16;data[j+17]=color>>8;data[j+18]=color;
   data[j+19]=style===5?29:style===6?30:style===8?31:style===7||style===9?16:28;
   f[n*7+5]=u;f[n*7+6]=t;
   return n++
  }
  const quad=(a,b,c,d)=>indices.push(a,b,c,c,b,d);
  function block(p,w,h,d,col,style=5){
   const span=[w,h,d];
   for(let a=0;a<3;a++)for(let s of [-1,1]){
    const b=(a+1)%3,c=(a+2)%3,k=n;
    for(let i=0;i<4;i++){
     const q=p.slice(),u=span[b]*((i&1)-.5),t=span[c]*((i>>1)-.5);
     q[a]+=span[a]*s*.5;q[b]+=u;q[c]+=t;
     v(q,mul(I[a],s),col,style,u,t)
    }
    quad(k,k+1,k+2,k+3)
   }
  }
  // Parallel transport keeps the grip cross section stable through bends.
  function tube(path,r,color,style=5,sides=8,loop=false){
   let tangent,axis,arc=0,start=n;
   const len=path.length;
   for(let j=0;j<len;j++){
    const p=path[j],a=loop?path[(j+len-1)%len]:path[Math.max(0,j-1)],b=loop?path[(j+1)%len]:path[Math.min(j+1,len-1)];
    tangent=norm(add(norm(sub(p,a)),norm(sub(b,p))));
    if(!axis)axis=basis(tangent)[0];
    axis=norm(sub(axis,mul(tangent,dot(axis,tangent))));
    const up=cross(tangent,axis);
    if(j)arc+=Math.hypot(...sub(p,a));
    for(let i=0;i<sides;i++){
     const t=TAU*i/sides,o=add(mul(axis,cos(t)),mul(up,sin(t)));
     v(add(p,mul(o,r)),o,color,style,arc,r*t)
    }
    if(j||loop){
     const k=start+j*sides,l=j?k-sides:start+(len-1)*sides;
     for(let i=0;i<sides;i++){
      const h=(i+1)%sides;quad(l+i,l+h,k+i,k+h)
     }
    }
   }
   if(!loop)for(let j of [0,len-1]){
    const dir=norm(sub(path[j],path[j?j-1:1])),k=start+j*sides,c=v(path[j],dir,color,style);
    for(let i=0;i<sides;i++)indices.push(c,k+i,k+(i+1)%sides)
   }
  }
  function pin(x,y,z,s,r=.012,c=bronze){
   tube([[x,y,z],[x,y,z-s*.008]],r,c,5,7)
  }
  // A measured profile from the upper rear to the rolled front and back
  // along the underside. The V coordinate follows arc length through the turn.
  function pad(x,s,back,damage){
   const profile=back?
    [[2.266,1.455],[2.266,1.4],[2.258,1.368],[2.239,1.344],[2.21,1.331],[2.165,1.327],[2.06,1.322],[1.95,1.328],[1.83,1.309],[1.73,1.295],[1.683,1.299],[1.651,1.321],[1.63,1.357],[1.628,1.452],[1.64,1.485],[1.681,1.499],[2.214,1.499],[2.252,1.488]]:
    [[1.635,1.452],[1.644,1.349],[1.648,1.267],[1.643,1.178],[1.651,1.084],[1.663,.986],[1.661,.932],[1.652,.884],[1.632,.847],[1.6,.825],[1.563,.818],[1.491,.819],[1.46,.827],[1.444,.85],[1.438,.89],[1.438,1.441],[1.455,1.481],[1.489,1.494],[1.596,1.494],[1.624,1.48]];
   const count=profile.length,Y=back?1.95:1.55,Z=back?1.401:1.15;
   const dist=[0];
   for(let j=1;j<=count;j++)dist.push(dist[j-1]+Math.hypot(...sub(profile[j%count],profile[j-1])));
   const point=(u,j)=>{
    const [h,d]=profile[j],b=abs(u),e=clamp((b-.392)/.072),fillet=.058*(1-sqrt(Math.max(0,1-e*e)));
    const w=1-clamp((b-.321)/.095),fold=cos(u*TAU/.116),press=.5+.5*sin(x*4.6+s);
    const used=(.016+.019*press)*Math.exp(-((u-.061*sin(3*x))**2)/.047);
    const tuck=.0045*fold-.005*fold**4+.007*sin(u*12+x);
    const sink=used-tuck-.014*Math.exp(-((b-.332)**2)/.003);
    const rise=back?clamp((1.4-d)*13):clamp((h-1.55)*11);
    const sag=rise*w*(sink+sin(j*.86+u*29+x*7)*.003);
    return [x+u,h-(h-Y)*fillet/(back?.32:.116)-(back?0:sag),
            s*(d-(d-Z)*fillet/(back?.104:.34)+(back?sag:0))]
   };
   const cols=[-.464,-.46,-.447,-.425,...Array.from({length:29},(_,i)=>(i-14)*.029),.425,.447,.46,.464];
   const col=tint(back?0x924f35:0x9c5335,1+.09*sin(s*21+x*4));
   for(let i=0;i<cols.length;i++){
    const u=cols[i];
    for(let j=0;j<=count;j++){
     const k=j%count,p=point(u,k),r=point(cols[Math.min(i+1,cols.length-1)],k),l=point(cols[Math.max(i-1,0)],k);
     const A=norm(sub(r,l)),B=add(norm(sub(point(u,(k+1)%count),p)),norm(sub(p,point(u,(k+count-1)%count))));
     let N=mul(norm(cross(A,B)),s);
     if(!i||i===cols.length-1)N=[Math.sign(u),0,0];
     const a=v(p,N,col,back?2:1,u,dist[j]);
     if(i&&j)quad(a-count-2,a-count-1,a-1,a)
    }
   }
   for(let side of [-1,1]){
    const normal=[side,0,0];
    const m=v([x+side*.464,Y,s*Z],normal,tint(col,.73),10);
    for(let j=0;j<count;j++){
     const p=point(side*.464,j);
     v(p,normal,tint(col,.78),10,p[1]-Y,p[2]-s*Z);
     indices.push(m,m+j+1,m+(j+1)%count+1)
    }
    tube(profile.map((_,j)=>point(.42*side,j)),.0072,0x75381f,10,6,true)
   }
   stats.cushions++;
   if(!damage)return;
   // Sample the actual pad triangles, including deformation and the front roll.
   // Lift a ragged lip off the covering, revealing a separate foam insert.
   function cloth(u,t,height){
    let i=0,j=0;
    while(cols[i+1]<u)i++;
    while(dist[j+1]<t)j++;
    const a=(u-cols[i])/(cols[i+1]-cols[i]),b=(t-dist[j])/(dist[j+1]-dist[j]);
    const B=point(cols[i+1],j),C=point(cols[i],j+1),A=a+b<=1?point(cols[i],j):point(cols[i+1],j+1);
    const p=add(A,add(mul(sub(B,A),a+b<=1?a:1-b),mul(sub(C,A),a+b<=1?b:1-a)));
    return add(p,mul(norm(cross(sub(B,A),sub(C,A))),height*s*(a+b<=1?1:-1)))
   }
   const sign=damage>0?1:-1,mid=.29*sign,t0=dist[8]-.045;
   let previousRing;
   const centre=v(cloth(mid,t0,.008),[0,1,0],0xce9145,4);
   for(let k=0;k<=44;k++){
    const a=TAU*k/44,u=cos(a)*.091,t=sin(a)*.039-.42*u;
    const fray=1+.054*sin(13*a)+.069*cos(19*a)+.058*sin(7*a);
    const ring=(r,h)=>cloth(mid+u*r*fray,t0+t*r*fray,h);
    const j=n;
    for(const [r,h,c,kind] of [[.63,.006,0x91522a,4],[.97,.005,0x392315,4],[1,.015+.004*sin(7*a),0xc4865f,3],[1.12,.011,0xb66b41,3],[1.33,.001,0x79432e,3]]){
     const P=ring(r,h);
     v(P,norm(sub(ring(r,h+.001),P)),c,kind,u*r,t*r)
    }
    if(k){
     indices.push(centre,previousRing,j);
     for(let l=0;l<4;l++)quad(previousRing+l,previousRing+l+1,j+l,j+l+1)
    }
    previousRing=j;
    if(k%3===1)tube([ring(1.08,.013),ring(.92,.018),ring(.8,.011)],.0013,0xc59469,3,3)
   }
   stats.tears++
  }
  make({pad,block,tube,pin});
  data=data.slice(0,n*28);
  const list=new Uint32Array(indices);
  stats.bytes+=list.byteLength+data.byteLength;stats.triangles+=indices.length/3;
  groups.push({data,indices:list,bit})
 }

 batch(1,({pad,block,pin,tube})=>{
  for(let s of [-1,1])for(let x of [-4.65,-3,-1.35,1.35,3,4.65,7.44,8.52]){
   pad(x,s,false,s<0&&x===-3||s>0&&x===4.65?1:x===1.35&&s<0?-1:0);
   pad(x,s,true,0);
   block([x,1.408,s*1.164],.897,.072,.62,0x623f2e,7);
   block([x,1.275,s*1.16],.46,.20,.35,0x63594b);
   block([x,1.194,s*1.16],.542,.029,.43,steel);
   tube([[x-.44,1.436,s*.849],[x+.44,1.436,s*.849]],.006,bronze,5,6);
   for(let d of [-1,1]){
    pin(x+.194*d,1.24,s*.984,s,.021,steel);
    block([x+.253*d,1.351,s*1.16],.052,.052,.478,steel)
   }
  }
 });
 batch(2,({tube,block,pin})=>{
  for(let s of [-1,1]){
   let z=s*.79;
   tube([[-7.68,3.167,z],[9.35,3.167,z]],.029,steel,5,12);
   for(let x of [-6.875,-5.185,-.793,.793,5.185,6.875]){
    tube([[x,1.19,z],[x,3.3,z]],.029,0xc89b5c,5,16);
    for(const [h,r,len] of [[1.18,.081,.027],[1.206,.054,.033],[1.237,.039,.049],[3.108,.039,.096],[3.252,.057,.052]])
     tube([[x,h,z],[x,h+len,z]],r,steel,5,12);
    tube([[x-.067,3.167,z],[x+.067,3.167,z]],.041,bronze,5,10);
    stats.posts++
   }
   for(let i=0;i<=26;i++){
    const x=-7.31+i*.584;
    if([.793,5.185,6.875].some(t=>abs(abs(x)-t)<.135)||sin(i*12.73+s*3.1)>.984)continue;
    const y=2.825+.018*sin(1.1*i+s),t=.29*sin(i*3.4+s)+.128;
    const local=([a,b])=>[x+cos(t)*a,y+b,z+sin(t)*a];
    const path=[],corners=[[0,0],[.112,-.186],[-.112,-.186]];
    for(let k=0;k<3;k++){
     const q=corners[k],a=mix3(q,corners[(k+2)%3],.242),b=mix3(q,corners[(k+1)%3],.242);
     for(let j=0;j<=5;j++){
      const f=j/5;path.push(local(mix3(mix3(a,q,f),mix3(q,b,f),f)))
     }
    }
    tube(path,.0186,0xffdfaa,6,10,true);
    tube([[x-.039,3.167,z],[x+.039,3.167,z]],.037,0x766352,5,10);
    block([x,(3.151+y)*.5,z],.043,3.151-y,.022,0x8d5032,7);
    block([x,y+.034,z],.051,.097,.049,0x804327,7);
    for(let side of [-1,1]){
     pin(x,y+.045,z-.024*side,side,.011,0xf1b951);
     tube([local([side*.048,-.186]),local([side*.052,-.186])],.0191,0xad7a4e,6,8)
    }
    stats.handles++
   }
  }
 });
 batch(4,({tube,block,pin})=>{
  // Sill, kick plate, rubber window gasket and inner lining. Keep the
  // window openings and the original fluorescent diffusers unobstructed.
  for(const s of [-1,1]){
   const strip=(x,y,z,w,h,d,c,style)=>block([x,y,s*z],w,h,d,c,style);
   for(const [y,z,h,d,c] of [[1.228,1.477,.096,.04,steel],[1.282,1.468,.014,.028,bronze],
    [2.106,1.478,.061,.05,steel],[2.152,1.489,.031,.061,black],[3.264,1.481,.072,.045,black],
    [3.23,1.464,.02,.038,bronze],[3.277,1.231,.064,.075,steel],[3.281,.62,.043,.043,steel]])
    strip(.81,y,z,16.98,h,d,c);
   for(let i=0;i<20;i++){
    const x=-7.23+i*.844;
    strip(x,1.675,1.5,.84,.804,.032,0xb9361b,8);
    stats.panels++;
    for(let d of [-1,1]){
     pin(x+.38*d,2.031,s*1.483,s,.014);
     pin(x+.38*d,1.317,s*1.483,s,.012,steel)
    }
    pin(x,2.104,s*1.452,s,.013,0xe0b980);
    pin(x-.31,2.104,s*1.452,s,.012,black)
   }
   for(const x of [-6.95,-5.05,-3,-.95,.95,3,5.05,6.95,7.97]){
    strip(x,2.697,1.495,.179,1.067,.036,0x9e2917,8);
    for(let d of [-1,1]){
     strip(x+.09*d,2.702,1.487,.021,1.099,.042,black);
     strip(x+.075*d,2.702,1.468,.009,1.099,.019,steel);
     pin(x,2.704+.469*d,s*1.475,s,.014,steel)
    }
   }
   for(let x of [-6,0,6]){
    strip(x,2.69,1.519,1.74,1.091,.036,0x463934,8);
    strip(x,2.675,1.49,.039,1.1,.028,black);
    strip(x,1.188,1.026,1.703,.016,.813,0x6a6054);
    for(let i=0;i<6;i++)strip(x,1.199,.705+i*.127,1.685,.006,.019,black);
    for(let d of [-1,1]){
     const u=x+.11*d;
     tube([[u,1.856,s*1.498],[u,1.856,s*1.446],[u,2.04,s*1.446],[u,2.04,s*1.498]],.014,steel);
     strip(x+.44*d,2.69,1.49,.706,.866,.031,0x64503b,5);
     strip(x+.44*d,2.69,1.469,.658,.819,.023,0x282d2d,9)
    }
   }
   for(let i=0;i<9;i++)strip(.8,3.268,.861+i*.038,16.972,.041,.014,i%2?steel:bronze);
   for(let j=0;j<11;j++){
    const x=-8.31+1.64*j;
    strip(x,3.212,.548,.343,.079,.036,0x7c6b54);
    strip(x+.157*s,3.204,0,.018,.048,1.081,black);
    strip(x+.72,3.265,1.021,.036,.061,.392,steel)
   }
  }
 });
 return {groups,stats}
}
const saloonVert=common+`
layout(location=0) in vec3 pos;
layout(location=1) in vec4 axis;
layout(location=2) in vec4 tint;
layout(location=3) in vec2 uv;
uniform mat3 carAxes;
uniform vec3 centre;
out vec3 N,P;
out vec4 ink;
out vec2 st;
flat out int kind;
void main(){
 vec3 v=(centre+carAxes*pos-eye)*cam;
 #ifdef SHADOW
 gl_Position=vec4(v.xy/lens,v.z/1160.,1.);
 #else
 gl_Position=vec4(v.xy/lens+jit*v.z,v.z-2.*nearP,v.z);
 N=axis.xyz;P=pos;ink=tint;st=uv;kind=int(axis.w*127.+.5);
 #endif
}
`;
const saloonFrag=`
in vec3 N,P;
in vec4 ink;
in vec2 st;
flat in int kind;
uniform mat3 carAxes;
uniform sampler2D weather;
layout(location=0) out vec4 color;
layout(location=1) out vec4 normedge;
void main(){
 vec3 n=normalize(N),base=ink.rgb;
 vec2 q=P.xy+P.z*vec2(.618,-.874);
 float edge=.18;
 float size=max(length(dFdx(P)),length(dFdy(P)));
 vec3 fleck=texture(weather,q*.32).rgb;
 vec3 mottling=texture(weather,q*.043).rgb;
 vec3 grit=texture(weather,q*1.1).rgb;
 if(kind<=2){
  // Continuous warp and weft, with filtered stitches around both welts.
  vec2 uv=st+vec2(.0018*sin(st.y*56.+P.x*7.),.0016*cos(st.x*41.));
  vec2 phase=uv*vec2(108.,147.);
  vec2 keep=1.-smoothstep(vec2(.25),vec2(.73),fwidth(phase));
  vec2 yarn=cos(6.283185*phase)*keep;
  float turn=sin(uv.x*257.+uv.y*34.)*sin(uv.y*39.+P.x*7.);
  float crimp=cos(uv.x*54.165);
  float channel=pow(max(0.,-crimp),9.);
  float line=abs(abs(uv.x)-.399);
  float thread=(1.-smoothstep(.0006,.0024+size*.56,abs(line-.004)))*
    smoothstep(-.43,.43,sin(uv.y*467.))*(1.-smoothstep(.004,.011,size));
  float welt=1.-smoothstep(.002,.012,abs(abs(st.x)-.42));
  float wear=.86+.24*mottling.r+.15*(grit.b-.5)+.19*(fleck.r-.5);
  base*=wear*(.94+.076*crimp-.18*channel+.041*turn+.099*dot(yarn,vec2(1.)));
  base*=1.-.32*welt-.15*smoothstep(.4,.465,abs(st.x));
  base+=vec3(.31,.25,.18)*thread;
  n=normalize(n+.174*(grit-.5)+vec3(.077*yarn.x,.058*yarn.y,.043*turn));
  edge=.16+.43*thread+.26*welt;
 }else if(kind==3||kind==4){
  base*=.81+.4*grit.g;n=normalize(n+.49*(grit-.5));edge=.51;
 }else if(kind==8){
  // Flaked topcoat, lighter primer, dark oxide and narrow runoff.
  // The bead follows the actual panel dimensions, with a mitred return.
  vec2 a=abs(st)-vec2(.36,.34);
  float rim=length(max(a,0.))+min(max(a.x,a.y),0.)-.039;
  float seam=1.-smoothstep(.001,.005+size,abs(rim));
  float lip=1.-smoothstep(.001,.004+size,abs(rim+.006));
  base*=1.-.6*seam+.27*lip;
  float scar=mottling.r*.24+fleck.b*.39+grit.g*.37;
  float breach=smoothstep(.696,.79,scar);
  float runoff=texture(weather,q*vec2(.193,.012)).b;
  base*=.56+.22*mottling.g+.26*runoff+.24*grit.r;
  base=mix(base,vec3(.36,.22,.125),smoothstep(.644,.728,scar));
  base=mix(base,vec3(.684,.617,.477),breach);
  n=normalize(n+(grit-.5)*.156+(fleck-.5)*breach*.51);
  edge=.14+.63*breach+.19*lip;
 }else{
  float oxide=smoothstep(.48,.817,.5*mottling.r+.33*fleck.r+.17*grit.g);
  base*=.86+.22*grit.g+.12*mottling.g;
  if(kind==5){
   base=mix(base,vec3(.37,.17,.064),oxide*.79);
   edge=.79-.7*oxide;
  }else if(kind==6)edge=.61;
  else if(kind==7){
   float piping=smoothstep(.016,.019,abs(st.y));
   base*=1.+.29*piping*sin(P.y*396.)*(1.-smoothstep(.004,.012,size));
  }
  n=normalize(n+(grit-.5)*(.061+.17*oxide));
 }
 color=vec4(base,ink.a);normedge=vec4(.5+.5*(carAxes*n),edge);
}
`;
function prepareInterior(){
 const {groups,stats}=saloonGeometry();
 interiorMesh.stats=stats;
 interiorMesh.main=createProgram(saloonVert,saloonFrag);
 interiorMesh.shadow=createProgram(saloonVert,'void main(){}','#define SHADOW');
 interiorMesh.groups=groups.map(({bit,data,indices})=>({bit,...meshVAO(data,indices),n:indices.length}));
 G.bindVertexArray(null)
}
function drawInterior(c,shadow,mirror=false){
 const mesh=interiorMesh,screen=!shadow&&!mirror;
 if(screen)mesh.calls=mesh.triangles=0;
 if(!interiorMode())return;
 const masks=fitMasks(c,shadow);
 for(let i=0;i<3;i++){
  if(!masks[i]||c.deck&&c.deck!==saloons[i])continue;
  const {centre,axes}=saloons[i],v=sub(centre,c.eye);
  if(!shadow){
   const d=dot(v,c.b[2]);
   if(d<-10.4||[0,1].some(k=>abs(dot(v,c.b[k]))>d*c.tan[k]+10.4*Math.hypot(1,c.tan[k])))continue
  }
  use(shadow?mesh.shadow:mesh.main,{eye:c.eye,cam:c.b.flat(),lens:c.tan,jit:c.jit,carAxes:axes.flat(),centre,weather:noiseTex});
  for(let {bit,vao,type,n} of mesh.groups)if(bit&masks[i]){
   G.bindVertexArray(vao);G.drawElements(G.TRIANGLES,n,type,0);account(n/3);
   if(screen){calls++;mesh.calls++;mesh.triangles+=n/3}
  }
 }
 G.bindVertexArray(null)
}

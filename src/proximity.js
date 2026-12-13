// A second spatial scale in the G channel of the existing occupancy texture.
// Positions use world metres. Only the meshed train and fractured span use
// this pocket. The R channel still covers the whole city, at 2 m per cell.
const pocket={min:[0,12.5,-51.5],step:.05,size:[256,128,256]};
let pocketStats={};
function tracePocket(groups){
 const {min,step,size}=pocket,[w,h,d]=size,stride=[1,w,w*h],inv=1/step;
 const field=new Uint8Array(w*h*d);
 const high=min.map((x,i)=>x+size[i]*step);
 let count=0,solids=0;
 // Skip the former proxies. Their box springs and slab fronts would leave
 // opaque bands in the air between a pair of turns or under a cut edge.
 function stamp(a,o,m){
  if(m!==0&&m!==1&&m!==10&&m!==11&&m!==16&&m!==17&&m!==20)return;
  const x=a[o],y=a[o+1],z=a[o+2];
  let ex=.5*(abs(a[o+3])+abs(a[o+6])+abs(a[o+9]));
  let ey=.5*(abs(a[o+4])+abs(a[o+7])+abs(a[o+10]));
  let ez=.5*(abs(a[o+5])+abs(a[o+8])+abs(a[o+11]));
  if(x+ex<min[0]||x-ex>high[0]||y+ey<min[1]||y-ey>high[1]||z+ez<min[2]||z-ez>high[2])return;
  const axis=[],limit=[];
  for(let t=o+3;t<o+12;t+=3){
   const A=a[t],B=a[t+1],C=a[t+2],len=Math.sqrt(A*A+B*B+C*C);
   if(len<.019)return;
   axis.push([A,B,C]);limit.push(len*(len*.5+.008))
  }
  solids++;
  const x0=Math.max(0,floor((x-ex-min[0])*inv)),x1=Math.min(w,Math.ceil((x+ex-min[0])*inv));
  const y0=Math.max(0,floor((y-ey-min[1])*inv)),y1=Math.min(h,Math.ceil((y+ey-min[1])*inv));
  const z0=Math.max(0,floor((z-ez-min[2])*inv)),z1=Math.min(d,Math.ceil((z+ez-min[2])*inv));
  for(let k=z0;k<z1;k++)for(let j=y0;j<y1;j++){
   const v=min[1]+(j+.5)*step-y,u=min[2]+(k+.5)*step-z;
   const a0=axis[0][1]*v+axis[0][2]*u,a1=axis[1][1]*v+axis[1][2]*u,a2=axis[2][1]*v+axis[2][2]*u;
   for(let i=x0;i<x1;i++){
    const t=min[0]+(i+.5)*step-x;
    if(abs(t*axis[0][0]+a0)<=limit[0]&&abs(t*axis[1][0]+a1)<=limit[1]&&abs(t*axis[2][0]+a2)<=limit[2])
     field[(k*h+j)*w+i]=255
   }
  }
 }
 const touches=b=>!b.max.some((v,i)=>v<min[i]||b.min[i]>high[i]);
 for(const b of bins.values()){
  if(b.edition===1||b.proxy||!touches(b))continue;
  for(let i=0;i<b.items.length;i+=14)if(!b.mesh?.has(i))stamp(b.items,i,b.items[i+13])
 }
 const box=new Float64Array(12);
 for(const b of craft.values()){
  if(b.edition===1||b.growth||!touches(b))continue;
  for(const page of b.parts){
   let marker=0;
   for(let i=0;i<page.used;i+=9){
    if(page.mesh?.[marker]===i*4+33){marker++;continue}
    for(let j=0;j<3;j++)box[j]=page.f[i+j];
    for(let j=0;j<9;j++)box[3+j]=page.s[i*2+6+j]/1024;
    stamp(box,0,page.u[i*4+33]-128)
   }
  }
 }
 // Project each triangle along its dominant normal axis and interpolate
 // the omitted coordinate. Vertex splats retain thin wires below one cell.
 for(const {center,radius,data,indices} of groups){
  if(center.some((v,i)=>v+radius<min[i]||v-radius>high[i]))continue;
  const input=new Float32Array(data.buffer,data.byteOffset,data.byteLength/4);
  const points=new Float32Array(data.byteLength/28*3);
  for(let j=0,t=0;j<input.length;j+=7,t+=3){
   const x=points[t]=(input[j]-min[0])*inv,y=points[t+1]=(input[j+1]-min[1])*inv,z=points[t+2]=(input[j+2]-min[2])*inv;
   if(x>=0&&x<w&&y>=0&&y<h&&z>=0&&z<d){
    const k=floor(x)+w*(floor(y)+h*floor(z));
    if(!field[k])field[k]=142
   }
  }
  for(let k=0;k<indices.length;k+=3){
   const a=3*indices[k],b=3*indices[k+1],c=3*indices[k+2];
   let outside=false;
   for(let j=0;j<3;j++)if(Math.min(points[a+j],points[b+j],points[c+j])>=size[j]||
    Math.max(points[a+j],points[b+j],points[c+j])<0){outside=true;break}
   if(outside)continue;
   const x=points[b]-points[a],y=points[b+1]-points[a+1],z=points[b+2]-points[a+2];
   const X=points[c]-points[a],Y=points[c+1]-points[a+1],Z=points[c+2]-points[a+2];
   const dx=abs(y*Z-z*Y),dy=abs(z*X-x*Z),dz=abs(x*Y-y*X);
   const r=dx>dy&&dx>dz?0:dy>dz?1:2,u=(r+1)%3,v=(r+2)%3;
   const au=points[a+u],av=points[a+v],ar=points[a+r];
   const bu=points[b+u],bv=points[b+v],br=points[b+r],cu=points[c+u],cv=points[c+v],cr=points[c+r];
   const det=(bu-au)*(cv-av)-(cu-au)*(bv-av);
   if(abs(det)<1e-6)continue;
   count++;
   const lo=Math.max(0,floor(Math.min(au,bu,cu))),hi=Math.min(size[u],Math.ceil(Math.max(au,bu,cu)));
   const bottom=Math.max(0,floor(Math.min(av,bv,cv))),top=Math.min(size[v],Math.ceil(Math.max(av,bv,cv)));
   for(let j=bottom;j<top;j++)for(let i=lo;i<hi;i++){
    const s=((i+.5-au)*(cv-av)-(j+.5-av)*(cu-au))/det;
    const t=((j+.5-av)*(bu-au)-(i+.5-au)*(bv-av))/det;
    if(s<0||t<0||s+t>1)continue;
    const l=floor(ar+s*(br-ar)+t*(cr-ar));
    if(l>=0&&l<size[r])field[i*stride[u]+j*stride[v]+l*stride[r]]=255
   }
  }
 }
 pocketStats={triangles:count,solids,bytes:field.byteLength};
 return field
}
function twoScales(city,near){
 const packed=new Uint8Array(2*city.length);
 for(let i=0;i<city.length;i++){packed[i*2]=city[i];packed[i*2+1]=near[i]}
 return packed
}


// Horizon obscurance and a one-bounce estimate from the current G-buffer.
// Never sample the previous frame's lighting, so a moving silhouette cannot
// drag a warm trail across the background. The existing TAA resolves the taps.
const localCode=`
uniform vec4 proximity; // cavity gain, bounce gain, pocket present, debug mode
uniform float causticOn;
uniform vec3 cellMin,cellExtent;
float coverAt(vec3 uvw,vec3 stepDir,float level){
 return textureLod(voxel,uvw+stepDir/cellExtent,level).g;
}
float pocketCover(vec3 p,vec3 n,float z){
 vec3 f=(p-cellMin)/cellExtent;
 float weight=gridEdge(f)*proximity.z*(1.-smoothstep(26.,58.,z));
 if(weight<.001)return 0.;
 // Receiver bias starts outside the 5 cm cell. Widen the sample footprint
 // with distance so the surrounding steel is visible even behind the camera.
 vec3 across=normalize(cross(n,abs(n.y)>.91?vec3(0,0,1):vec3(0,1,0)));
 vec3 up=cross(n,across);
 float o=coverAt(f,n*.085,.26)*.51+coverAt(f,n*.203,1.56)*.34;
 #ifndef MIRROR
 o+=coverAt(f,n*.109+across*.141,1.23)*.24;
 o+=coverAt(f,n*.109-across*.141,1.23)*.24;
 o+=coverAt(f,n*.109+up*.141,1.23)*.24;
 o+=coverAt(f,n*.109-up*.141,1.23)*.24;
 #endif
 return weight*sat(o);
}
#ifndef MIRROR
vec4 nearby(vec3 p,vec3 n,float z){
 #ifdef FAST
 const int rays=4;
 const int taps=2;
 const mat2 turn=mat2(0.,1.,-1.,0.);
 #else
 const int rays=6;
 const int taps=3;
 const mat2 turn=mat2(.5,.8660254,-.8660254,.5);
 #endif
 float pixel=max(.0005,z*2.*lens.y/res.y);
 vec3 relative=p-eye;
 vec3 tint=vec3(0.);
 float horizon=0.;
 // Rotate the whole spoke pattern by at most one sector, with stable pixel
 // centres and a subpixel dead zone for coplanar depth quantization.
 float seed=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.005838)))+phase*.382);
 float phi=seed*(6.283185/float(rays));
 vec2 dir=vec2(cos(phi),sin(phi));
 float radius=min(76.,.74/pixel);
 for(int i=0;i<rays;i++){
  float obscured=0.,peak=0.;
  vec2 coord=uv;
  vec3 incident=vec3(0.);float pickedDepth=0.;
  for(int j=0;j<taps;j++){
   float t=j==0?.049:j==1?.284:.92;
   #ifdef FAST
    t=j==0?.083:.57;
   #endif
   float span=1.42+radius*t*(.89+.24*fract(seed+float(i)*.47));
   vec2 at=(floor(gl_FragCoord.xy+dir*span)+.5)/res;
   if(any(lessThan(at,vec2(0.)))||any(greaterThanEqual(at,vec2(1.))))break;
   float other=dist(textureLod(depthTex,at,0.).r);
   vec3 delta=ray(at)*other-relative;
   float sq=dot(delta,delta);
   float inv=inversesqrt(sq+.000002);
   float cosR=sat((dot(n,delta)-.22*pixel)*inv-.078);
   float range=1.-smoothstep(.014,1.14,sq);
   float atten=1./(1.+sq*11.);
   float value=cosR*range*(.31+.69*atten);
   obscured=max(obscured,value);
   float weight=cosR*range*(.77+.23*atten);
   if(weight>peak){peak=weight;coord=at;incident=delta*inv;pickedDepth=other;}
  }
  horizon+=obscured;
  if(peak>.004&&proximity.y>0.){
   vec4 ink=textureLod(albedo,coord,0.);
   int m=int(ink.a*255.+.5)&31;
   vec3 sender=normalize(textureLod(normTex,coord,0.).xyz*2.-1.);
   float facing=sat(dot(sender,-incident));
   // A contact isn't a light source. Weight the two surface cosines by
   // irradiance at the sender, and limit the peak from lit train windows.
   float lum=(m==5||m==12||m==15||m==18)?1.:0.;
   float sunlit=sat(dot(sender,sun));
   if(sunlit>.03)sunlit*=shadowAt(eye+ray(coord)*pickedDepth+sender*.13);
   vec3 source=ambient*(.83+.34*sender.y)+solar*(.58*sunlit);
   vec3 outflow=ink.rgb*ink.rgb*(source+lum*vec3(1.71,.85,.27));
   tint+=min(outflow,vec3(1.15))*peak*(.22+.78*facing);
  }
  dir=turn*dir;
 }
 return vec4(tint,horizon)/float(rays);
}
#endif
`;


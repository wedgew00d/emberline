'use strict';
const bootProfile={lite:false,compat:false,direct:false};
const PI=Math.PI, TAU=PI*2, sin=Math.sin,cos=Math.cos,sqrt=Math.sqrt,abs=Math.abs,floor=Math.floor,
mix=(x,y,t)=>x+(y-x)*t,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),add=(a,b)=>a.map((x,i)=>x+b[i]),
sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,k)=>a.map(x=>x*k),mix3=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t)),norm=a=>mul(a,1/(Math.hypot(...a)||1)),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],I=[[1,0,0],[0,1,0],[0,0,1]],
apply=(m,a)=>[0,1,2].map(j=>m[0][j]*a[0]+m[1][j]*a[1]+m[2][j]*a[2]),
compose=(a,b)=>b.map(x=>apply(a,x)),yaw=t=>[[cos(t),0,sin(t)],I[1],[-sin(t),0,cos(t)]],roll=t=>[[cos(t),sin(t),0],[-sin(t),cos(t),0],I[2]],
basis=(f)=>{const r=norm(cross(f,abs(f[1])>.999?[0,0,1]:I[1]));return [r,cross(r,f),f]};
let seed=747459;
function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
const range=(a,b)=>mix(a,b,rand()),int=(a,b)=>floor(range(a,b+1)),pick=a=>a[floor(rand()*a.length)],chance=p=>rand()<p,
tint=(c,k)=>{let r=clamp((c>>16)*k,0,255)|0,g=clamp(((c>>8)&255)*k,0,255)|0,b=clamp((c&255)*k,0,255)|0;return r*65536+g*256+b};

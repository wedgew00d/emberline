// Series 12 commuter sets. In local space the cab faces -X, wheel axes run along Z.
const scarlet=0xcb3016,lacquer=0xeb431b,milk=0xffdf9d,carbon=0x252627,brass=0xd48a47,alum=0xbdad8f;
// Eight transoms per coach. Preserve the original random stream.
const transoms=[0,0,0];
function coach(id){
 transoms[id]=0;
 layer(0,()=>{
  box(0,.79,0,18.88,.54,3.2,0x393839,STEEL);
  box(0,1.08,0,19.15,.2,3.35,0x645347,CABIN);
  box(0,3.48,0,19.17,.35,3.37,lacquer,ENAMEL);
  box(0,3.73,0,19.24,.16,3.49,0xd2b589,STEEL);
  box(0,3.9,0,19.07,.23,3.25,0x837663,STEEL);
  box(0,4.04,0,18.93,.13,2.92,0x655f55,STEEL);
  for(let s of [-1,1]){
   place([0,0,0],yaw(s<0?PI:0),()=>coachSide(id,s));
   place([s*9.49,0,0],yaw(-s*PI/2),()=>cab(s===-1&&id===0));
   truck(s*6.64)
  }
  for(let x of [-3,-.7,1.4,3.24]){
   box(x,.436,0,1.66,.64,2.29,0x403f38,STEEL);
   for(let k=0;k<8;k++)box(x-.67+k*.193,.44,1.17,.08,.53,.1,0x61554b,STEEL)
  }
  box(-7.76,2.17,0,.13,2.28,3.12,0x6c5544,CABIN);
  box(-7.84,2.18,0,.095,2.25,.76,0x997658,CABIN);
  box(-7.92,2.56,0,.12,.79,.59,0x221d1a,CABIN);
  box(-8.93,1.75,0,.67,1.06,2.87,0x554e43,CABIN);
  box(-8.3,1.5,.8,.41,.58,.52,0x352b22,CABIN);
  box(-8.09,1.98,.8,.12,.79,.58,0x352b22,CABIN);
  furnishing=id*2;
  for(let d of [-1,1])for(let x of [-4.65,-3,-1.35,1.35,3,4.65,7.44,8.52]){
   box(x,1.51,d*1.16,.93,.29,.64,0x996041,CABIN);
   box(x,1.87,d*1.451,.93,.77,.14,0x80503a,CABIN);
   box(x,1.31,d*1.14,.56,.27,.4,iron,CABIN);
  }
 });
 layer(2,()=>{
  furnishing=id*2+1;
  for(let s of [-1,1]){
   box(0,3.167,s*.79,18.75,.06,.06,brass,CABIN);
   for(let j=-7;j<=8;j+=.58){
    if(chance(.13))continue;
    let z=s*.79;
    box(j,2.999,z,.038,.346,.032,0xedc57d,CABIN);
    for(let x of [-.078,.078])box(j+x,2.755,z,.032,.146,.035,milk,CABIN);
    for(let y of [2.679,2.821])box(j,y,z,.19,.036,.036,milk,CABIN)
   }
   for(let x of [-7,-5,-1,1,5,7])box(x,2.19,s*.91,.055,2.17,.053,brass,CABIN);
  }
  furnishing=-1;
  for(let i=-8.31;i<9;i+=1.64){
   box(i,3.29,0,.68,.06,1.22,0xc6a477,CABIN);
   box(i,3.22,0,.31,.063,1.08,0xffbf6d,BULB);
  }
  for(let j=-9;j<=9;j+=.39)box(j,4.113,0,.036,.048,2.85,0x9d8974,STEEL);
  for(let x of [-6.7,-2.82,3.2,6.81]){
   box(x,4.29,0,2.68,.41,1.98,0x968678,STEEL);
   box(x,4.5,0,2.47,.07,1.8,dark,STEEL);
   for(let j=0;j<21;j++)box(x-1.17+j*.116,4.55,0,.052,.066,1.72,0xa6a192,STEEL);
   for(let j=0;j<11;j++)box(x-1.13+j*.217,4.31,1,.114,.18,.04,dark,STEEL)
  }
  if(!id){
   for(let s of [-1,1]){
    let z=.72*s;
    for(let dx of [-1.06,1.1])for(let j=0;j<5;j++)box(dx,4.13+.094*j,z,.22,.057,.22,0xa69571,STEEL);
    beam([-1.14,4.53,z],[1.18,4.53,z],.119,.128,carbon);
    beam([-1.02,4.54,z],[.59,5.37,z],.094,.095,rust);
    beam([.59,5.37,z],[-.81,5.91,z],.073,.07,iron)
   }
   box(-.8,5.93,0,.27,.08,2.84,iron,STEEL)
  }
 })
}
function coachSide(id,side){
 box(0,1.53,1.595,19.19,1.21,.17,scarlet,ENAMEL);
 box(0,1.01,1.651,19.17,.122,.153,0x802514,ENAMEL);
 box(0,2.052,1.682,19.15,.183,.05,milk,PAINT);
 box(0,1.831,1.693,19.15,.056,.039,milk,PAINT);
 box(0,2.16,1.641,19.17,.063,.109,alum,STEEL);
 box(0,3.328,1.644,19.19,.09,.127,0xe5b577,STEEL);
 box(0,3.621,1.69,19.19,.06,.091,0x5e2012,ENAMEL);
 for(let x of [-9.4,-7.97,-6.95,-5.05,-3,-.95,.95,3,5.05,6.95,7.97,9.4]){
  box(x,2.731,1.586,.19,1.17,.179,lacquer,ENAMEL);
  for(let dx of [-.117,.117])box(x+dx,2.73,1.621,.043,1.11,.067,alum,STEEL)
 }
 for(let x of [-6,0,6]){
  box(x,2.21,1.59,1.78,2.51,.116,dark,STEEL);
  for(let k of [-1,1]){
   let u=x+k*.422;
   box(u,2.21,1.69,.802,2.42,.112,0xb72912,ENAMEL);
   box(u,2.052,1.755,.8,.18,.04,milk,PAINT);
   box(u,2.729,1.765,.608,1.056,.084,carbon,STEEL);
   box(u,2.737,1.811,.524,.978,.046,0x2a3935,GLASS);
   box(u,1.48,1.762,.56,.431,.047,0x9c2311,ENAMEL);
   box(x+k*.11,1.88,1.784,.044,.249,.064,alum,STEEL);
  }
  box(x,.934,1.74,1.91,.125,.37,alum,STEEL);
  box(x,3.51,1.733,1.911,.094,.14,alum,STEEL)
 }
 for(let x of [-4.01,-1.99,1.99,4.01]){
  box(x,2.74,1.628,.055,1.14,.065,alum,STEEL);
  box(x,3.04,1.624,1.88,.041,.061,alum,STEEL);
  if(chance(.69)){
   const slot=(side<0?4:0)+(x*side<0?0:2)+(abs(x)>3?1:0);
   transoms[id]|=1<<slot;
   box(x,3.168,1.58,1.796,.243,.037,0x354041,GLASS)
  }
 }
 digits(-4.38,1.423,1.698,.067,'12',milk);
 layer(3,()=>{
  for(let i=-9.11;i<9.36;i+=.23)for(let y of [1.13,3.541])box(i,y,1.694,.028,.034,.046,alum,STEEL);
  for(let i=0;i<290;i++){
   let x=range(-9.42,9.42),y=pick([1.17,1.79,1.96,3.57])+range(-.11,.06),d=abs(x-Math.round(x/6)*6);
   if(d<.886)continue;
   box(x,y,1.718,range(.019,.12),range(.012,.068),.02,pick([rust,0x842f1f,0x683623,0xab6337,alum]),OXIDE)
  }
  for(let x of [-8,-4.97,-3,-.97,1,3,4.97,7.97])box(x,1.546,1.687,.019,.908,.023,0x721b10,STEEL)
 })
}
// Pixel destination board reads 回送.
const deadhead=[[511,257,381,325,325,325,381,257,511],[146,76,63,4,479,74,81,64,191]];
function cab(front){
 box(0,1.55,.063,3.28,1.28,.186,lacquer,ENAMEL);
 box(0,1.993,.171,3.32,.274,.065,milk,PAINT);
 box(0,1.797,.168,3.33,.057,.059,milk,PAINT);
 box(0,2.167,.123,3.32,.118,.132,alum,STEEL);
 box(0,3.523,.133,3.29,.41,.186,scarlet,ENAMEL);
 for(let k of [-1,1]){
  box(k*1.529,2.734,.083,.227,1.27,.168,lacquer,ENAMEL);
  box(k*.472,2.747,.087,.101,1.21,.207,alum,STEEL);
  box(k*.546,2.74,.072,.043,1.2,.144,carbon,STEEL);
  box(k*.39,1.724,.211,.067,1.432,.082,0x922411,ENAMEL);
  box(k*1.16,1.597,.188,.53,.48,.187,0x842415,ENAMEL);
  box(k*1.16,1.597,.307,.433,.4,.093,alum,STEEL);
  box(k*1.16,1.597,.356,.36,.338,.08,carbon,STEEL);
  box(k*1.16,1.597,.406,.289,.278,.051,front?0xffc57c:0x491907,front?LAMP:GLASS);
  box(k*.679,1.58,.194,.198,.18,.136,dark,STEEL);
  box(k*.679,1.58,.274,.13,.12,.039,0xc23217,front?ENAMEL:LAMP);
  beam([k*.73,2.186,.27],[k*1.198,2.81,.25],.038,.026,dark);
  beam([k*.797,2.691,.248],[k*1.318,2.83,.25],.038,.04,carbon);
  for(let i=0;i<6;i++)box(k*1.194,.527+.087*i,.226,.681,.039,.216,0x554f43,STEEL);
  cable([k*.89,1.06,.343],[k*.44,.75,.423],.513,.064,carbon,10)
 }
 box(0,2.747,.14,.764,1.052,.061,0x283638,GLASS);
 box(0,3.502,.244,1.47,.356,.072,alum,STEEL);
 box(0,3.502,.289,1.39,.321,.057,carbon,STEEL);
 if(front)layer(2,()=>{
  for(let n=0;n<2;n++)deadhead[n].forEach((row,j)=>{
   for(let i=0;i<9;i++)if((row>>(8-i))&1)box((n-.5)*.382+(i-4)*.029,3.5+(4-j)*.029,.33,.026,.025,.02,0xffac42,BULB)
  })
 });
 box(0,1.417,.223,.625,.402,.039,0x70291e,ENAMEL);
 digits(0,1.425,.252,.044,'12',milk);
 box(0,1.027,.21,3.456,.208,.328,alum,STEEL);
 box(0,.777,.138,3.209,.27,.16,dark,STEEL);
 box(0,.586,.4,.274,.237,.838,carbon,STEEL);
 box(0,.593,.805,.511,.379,.28,0x664637,STEEL);
 box(-.11,.571,.974,.215,.224,.18,dark,STEEL);
 for(let i=-6;i<=6;i++)box(i*.239,1.027,.387,.04,.04,.048,iron,STEEL)
}
function truck(x){
 worksPlan.bogies.push([sitePoint([x,0,0]),basisM]);
 proxyBlocks(()=>{
 box(x,.264,0,3.37,.421,1.92,0x2f302f,STEEL);
 for(let d of [-1,1]){
  let u=x+d*1.049;
  box(u,.288,0,.188,.207,2.67,0x734b37,STEEL);
  for(let s of [-1,1]){
   for(let j=-4;j<=4;j++){
    let l=.94*sqrt(1-j*j/23);
    box(u,.297+j*.101,s*1.103,l,.105,.275,0x232421,STEEL);
    box(u,.297+j*.101,s*1.245,l*.821,.106,.064,0x66523f,STEEL);
   }
   box(u,.297,1.391*s,.289,.29,.316,0x393d37,STEEL);
   box(u,.297,1.561*s,.189,.196,.069,rust,STEEL);
   box(x,.43,s*1.337,3.015,.21,.128,iron,STEEL);
   for(let j=0;j<6;j++)box(x+d*.556,.143+.076*j,s*1.393,.284,.043,.28,0x8f7258,STEEL)
  }
 }
 });
}

// Girder webs, expansion joints, conduits, insulated supports and shear faces.
function trestle(){
 if(typeof planDeck==="function")cutSet=planDeck();
 for(let side of [-1,1]){
  let end=side<0?13:9;
  for(let i=end;i<102;i++){
   let x=(i+.5)*side;
   for(let z of [-2.21,-.82,1.1,2.56]){
    box(x,17.11,z,1,.054,.24,0xb39878,STEEL);
    for(let a of [-.169,.169])box(x-.5,16.987,z+a,.133,.112,.136,0x5d4732,STEEL)
   }
   for(let j=0;j<54;j++){
    let w=range(.064,.238);
    box(x+range(-.5,.5),16.712,range(-4.76,4.79),w,w*.88,w*1.044,tint(pick(stone),range(.53,.87)))
   }
   for(let k of [-1,1]){
    let z=5.37*k;
    layer(1,()=>{
     for(let j=0;j<3;j++)box(x,15.06+j*.187,z,1,.117,.118,[iron,0xac562b,0x846545][j],STEEL);
     box(x,16.61,z,1,.066,.147,0x494131,STEEL);
     if(i%3===0){
      box(x,15.568,z,.37,1.607,.256,0x663626,STEEL);
      box(x,15.568,z+k*.126,.119,1.67,.194,0xbb592b,STEEL);
      box(x,15.609,z,.76,.686,.13,0x813e22,STEEL)
     }
    });
    layer(2,()=>{
     if(i%3===0){
      for(let u of [-.142,.142])for(let j=0;j<8;j++)box(x+u,14.934+j*.179,z+k*.148,.059,.058,.071,0xc19266,STEEL);
      for(let u of [-.28,.28])for(let j=0;j<3;j++)box(x+u,15.415+j*.196,z+k*.086,.061,.059,.051,alum,STEEL)
     }
     for(let j=0;j<5;j++)box(x-.4+j*.2,16.354,k*5.414,.054,.054,.046,alum,STEEL);
     if(i%2===0)box(x,15.238,z,.114,.683,.175,0x49423a,STEEL)
    });
    if(chance(.23))vine(x,17.047,k*5.51,range(.76,2.7),.166,pick(leaf))
   }
   if(i%2===0)for(let j=0;j<8;j++)tuft(x+range(-.74,.77),16.74,range(2.81,4.65),range(.34,1.43),pick([0,0,1,1,3]));
  }
  place([side*end,14.97,0],yaw(side*PI*.5),()=>{
   // The old deck has an uneven end and a nest of broken tendons.
   let profile=Array.from({length:23},()=>int(1,5));
   layer(1,()=>relief(92,15,.111,(i,j)=>j>12&&chance(.35)?0:profile[i>>2]+(chance(.26)?1:0),
    (x,y,w,h,n)=>box(x,y,.336,w,h,n*.33,tint(stone[n],.78))));
   for(let i=0;i<63;i++){
    let x=range(-4.9,4.9),y=pick([.05,.21,1.31,1.56]),z=range(1.42,2.75),a=[x,y,.46],b=[x+range(-.19,.23),y+range(-.31,.19),z];
    beam(a,b,.053,.045,0x80412a);
    beam(b,[b[0]+range(-.6,.6),b[1]-range(.23,1.54),z+range(.21,1.14)],.047,.044,iron);
   }
   for(let i=0;i<16;i++){
    let x=range(-5,5);
    cable([x,1.48,.681],[x+.97,.25,1],range(.96,3),.034,rust,16)
   }
  })
 }
 cutSet=null;
 for(let p of [-86,-54,-22,19,51,83]){
  for(let sign of [-1,1])place([p,0,0],yaw(sign<0?PI:0),()=>{
   let pal=[0x626153,0x716858,0x918571,0x7d7465,0x927961];
   for(let k of [-1,1]){
    layer(2,()=>relief(12,165,.08,(i,j)=>{
     let weather=Math.sin(j*.14+i*.29)+cos(j*.038-i*.73)+range(-.43,.54);
     return weather>.65?2:weather>0?1:weather<-.92?3:0
    },(u,y,w,h,n)=>box(k*2.133+u,y+1.628,5.35+n*.009,w,h,.035+n*.016,pal[n])));
    for(let y=3.66;y<14;y+=1.076)box(k*2.112,y,5.39,.93,.053,.042,0x665847);
    for(let v of [0,.29]){
     box(k*(1.47-v),9.21,4.83,.164,10.23,.159,rust,STEEL);
     for(let j=0;j<7;j++)box(k*(1.47-v),4.57+j*1.49,4.84,.222,.166,.213,iron,STEEL)
    }
    // Retire plates along with their old supports. Their replacements
    // are positioned by matching brace endpoints in pierPlates().
    const oldOnly=sign<0||p===-22&&k===1||p===19&&k===-1;
    if(oldOnly)edition=1;
    for(let j=0;j<5;j++){
     let x=k*(3.44+j*1.87),y=8.72+j*1.377;
     box(x,y,4.64,.69,.721,.091,0x784026,STEEL);
     for(let dx of [-.23,.23])for(let dy of [-.212,.212])box(x+dx,y+dy,4.706,.079,.084,.072,alum,STEEL)
    }
    if(oldOnly)edition=0
   }
   layer(1,()=>{
    for(let j=0;j<16;j++){
     let x=j*.781-5.89;
     box(x,14.529,5.19,.749,.924,.19,tint(pick(stone),.92));
     if(chance(.67))vine(x,14.82,5.29,range(.79,3),.16,pick(leaf))
    }
    for(let i=0;i<3;i++)box(0,1.67+i*.18,6.252,7.53,.11,.172,0xb05a27,STEEL)
   });
   for(let i=0;i<69;i++)tuft(range(-3.54,3.54),3.4,range(5.39,6.16),range(.4,1.48),pick([0,0,1,1,2]))
  })
 }
 for(let x of [-70,-41,-19,26,52,79]){
  for(let z of [-2.1,1.9]){
   for(let j=0;j<8;j++)box(x,23.653+j*.117,z,.377,.066,.364,0xb2bea0,STEEL);
   beam([x,24.59,z+1.29],[x,23.49,z],.059,.059,rust)
  }
  for(let k=0;k<17;k++){
   let z=-4.8+k*.587;
   beam([x,24.91,z],[x,25.55,z+.297],.07,.07,iron);
   beam([x,25.55,z+.297],[x,24.91,z+.588],.07,.07,iron)
  }
  box(x,25.56,0,.168,.121,10.13,iron,STEEL)
 }
}

// Smaller contact details stay in the same frame as the large prop they cling to.
function finishingTouches(){
 place([0,0,-48],yaw(.39),()=>{
  for(let [x,y,z,a] of [[12.9,16.26,.55,.102],[32.66,17.19,.55,0],[52.5,17.19,.55,0]]){
   place([x,y,z],roll(a),()=>{
    layer(2,()=>{
     for(let s of [-1,1]){
      for(let u of [-7.31,-4.71,4.67,7.31]){
       box(u,3.47,1.704*s,.338,.17,.047,0x7e2013,ENAMEL);
       for(let j=-2;j<=2;j++)box(u+.059*j,3.47,1.734*s,.029,.134,.028,brass,STEEL)
      }
      for(let i=0;i<5;i++)box(0,.63+.064*i,1.62*s,18.52,.031,.054,0x5c5144,STEEL);
      for(let u of [-8.45,-4.69,-1.1,1.1,4.69,8.45]){
       box(u,.773,1.66*s,.101,.421,.068,iron,STEEL);
       box(u,.866,1.708*s,.053,.053,.044,brass,STEEL)
      }
     }
     for(let x of [-9.283,9.283])for(let z of [-1.21,1.21]){
      box(x,4.126,z,.338,.176,.23,carbon,STEEL);
      box(x,4.237,z,.25,.067,.159,rust,STEEL)
     }
    });
    // Trailing strands cross the sill but leave the cab's sight-line open.
    for(let center of [-3.3,4.7,7.8]){
     for(let i=0;i<10;i++){
      let u=center+range(-.7,.72),v=range(1.67,1.85);
      let tintLeaf=pick([0x80963d,0x657d36,0x4f7723,0xa6b331,0x718d32]);
      vine(u,4.07,v,range(.24,1.56),range(.03,.17),tintLeaf);
      tuft(u,3.82,v-.37,range(.16,.7),pick([0,0,1,3]))
     }
    }
    for(let i=0;i<430;i++){
     let u=range(-9.23,9.3),h=pick([1.073,1.807,1.957,3.542])+range(-.07,.08),door=abs(u-Math.round(u/6)*6)<.82;
     if(door&&h>1.1)continue;
     let d=door?1.78:1.715;
     for(let k=0;k<3;k++)box(u+range(-.056,.056),h+range(-.015,.021),d,.023,.019,.018,pick([0xba4f1e,0x85210d,0x963416,0x912c0a,0xd19266]),OXIDE)
    }
   })
  }
  // Rusted ribs and end plates on the exposed steelwork.
  for(let s of [-1,1]){
   let x=s<0?-13:9;
   for(let i=0;i<27;i++){
    let u=x+s*range(-1.15,2.3),z=range(3.18,5.24);
    tuft(u,16.84,z,range(.63,1.24),pick([1,2,3]))
   }
   for(let j=0;j<12;j++)vine(x+s*range(.22,2.18),17.235,5.58,range(.72,4.27),.21,pick(leaf));
  }
 })
}

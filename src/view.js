const icons={
 sky:'<circle cx="12" cy="11" r="5"/><path d="M2 18h20M5 21h14M12 1v2M2 11h2M20 11h2M5 4l1.5 1.5M19 4l-1.5 1.5"/>',
 sun:'<circle cx="12" cy="12" r="5"/><path d="M12 1v3M12 20v3M1 12h3M20 12h3M4 4l2 2M18 18l2 2M4 20l2-2M18 6l2-2"/>',
 moon:'<path d="M20 15A9 9 0 0 1 9 3a9.1 9.1 0 1 0 11 12Z"/><path d="M17 3v6M14 6h6"/>',
 shower:'<path d="M2 18a10 10 0 0 1 20 0M5 18a7 7 0 0 1 14 0M8 18a4 4 0 0 1 8 0"/><path d="M18 3v4m-2-2h4"/>',
 rain:'<path d="M7 15a5 5 0 0 1-1-10 7 7 0 0 1 12 2 4 4 0 0 1 0 8M10 13l-2 5M15 13l-3 8M18 17l-1 3"/>',
 settings:'<path d="M3 7h3M11 7h10M3 17h10M18 17h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/>',
 full:'<path d="M3 9V4h6M15 4h6v5M21 15v5h-6M9 20H3v-5"/>',
 play:'<path d="M7 4 20 12 7 20Z" stroke-width=".7" fill="currentColor"/>',
 pause:'<path d="M8.5 5.2v13.6M15.5 5.2v13.6" stroke-width="3.3"/>',
 next:'<path d="m8 5 7 7-7 7"/>',prev:'<path d="m16 5-7 7 7 7"/>',
 photo:'<path d="M2 7h5l2-3h6l2 3h5v13H2Z"/><circle cx="12" cy="13" r="4"/>',
 sound:'<path d="M3 9h4l5-4v14l-5-4H3Z"/><path d="M15 8a6 6 0 0 1 0 8M18 5a10 10 0 0 1 0 14"/>',
 mute:'<path d="M3 9h4l5-4v14l-5-4H3Z"/><path d="m16 10 5 5m-5 0 5-5"/>',
 free:'<path d="m21 3-7.4 18-3.1-7.4L3 10.4Z"/>',close:'<path d="M5 5l14 14m0-14L5 19"/>',
 rise:'<path d="m5 15 7-7 7 7"/>',sink:'<path d="m5 9 7 7 7-7"/>'
};
const svg=id=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[id]+'</svg>';
const skies=[0,1,3,2,4,4,0,1,1,0,0,2,1,1,4,0,1,0,1,0,1,1,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,0,4,4,4,4,4];
skies.push(4,4,4,4,4);
let autoLight=!params.has('light');
const names=['夕照','晴天','月夜','雨天','雨上がり'],qualityNames=['軽量','標準','最高'];
const keys=new Set(),touches=new Map(),body=document.body,help=$('help');
let index=0,progress=0,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,free=false;
let eye=[0,0,0],direction=0,elev=0,fov=60,velocity=[0,0,0],joy=[0,0],joyID=null;
let fps=0,ms=0,samples=0,low=0,high=0,lastT=0,scale=1,ready=false,saving=false,hideTimer,msgTimer,stick=$('stick');
const duration=15,buttons={},gardenOptions={grove:'追加の植生',fall:'落葉・花びら・蛍',lichen:'湿った苔の質感',wind:'草木の揺れ'},airOptions={cast:'雲が落とす影',thunder:'遠雷と稲光　雨天'},waterOptions={tide:'水路のシミュレーション',refraction:'水中の屈折',caustics:'水底の集光模様',foam:'泡と飛沫'},options={...gardenOptions,...airOptions,...waterOptions,dense:'超高密度ボクセル',compare:'配色と最終描画を比較',freeze:'時間を止める',adaptive:'自動解像度',contact:'接触影',amb:'遮蔽陰影　AO',volume:'霧の中の光芒',reflections:'水面の鏡像',bloom:'ブルーム',taa:'時間方向のアンチエイリアス',stats:'描画情報'};
opt.stats=false;opt.compare=false;opt.wipe=.5;opt.freeze=false;opt.wind=true;opt.contact=!mobile;
function notify(s,time=2400){
 clearTimeout(msgTimer);$('msg').textContent=s;$('msg').hidden=false;
 msgTimer=setTimeout(()=>$('msg').hidden=true,time)
}
function awake(){
 body.classList.remove('sleep');clearTimeout(hideTimer);
 hideTimer=setTimeout(()=>{
  // Leave the A/B control reachable while a locked view is under study.
  if(!$('swapFinish').hidden)return;
  if(!body.classList.contains('panel')&&!touches.size&&!matchesControl())body.classList.add('sleep')
 },4400)
}
function matchesControl(){return !mobile&&!!document.querySelector("button:hover")}
function resetKeys(){willJump=false;focusHeld=false;if(walker)walker.queue=0;keys.clear();touches.clear();joy=[0,0];joyID=null;stick.hidden=true;velocity=[0,0,0]}
function panel(on){
 if(on)unlockView();
 body.classList.toggle('panel',on);$('panel').hidden=!on;resetKeys();awake();
 if(!on)canvas.focus({preventScroll:true})
}
function toggleHidden(){
 panel(false);body.classList.toggle('hidden');
 if(body.classList.contains('hidden'))notify(mobile?'タップで操作を表示':'H で操作を表示',1500)
}
function press(node,v){node.setAttribute('aria-pressed',String(!!v))}
function setGrove(on,feedback=false){
 if(on)opt.dense=true;
 opt.grove=on;history=0;sync();
 if(feedback)notify(on?'追加の植生　ON':'追加の植生　OFF',1050)
}
let study=params.has('v0190')?'falls':params.has('v0200')?'shore':params.has('v0210')?'tree':params.has('v0220')?'fans':params.has('v0230')?'floor':'meadow',lastMeadow=7,lastFloor=7,lastFan=7,lastTree=7,lastShore=7,lastFlow=7,lastAir=7,lastWet=7,lastFit=7,lastClose=3,lastCanopy=3,lastWind=7,lastCabin=7;
const cabinPresets=[0,1,2,4,7];
const cabinLabels=['v0.15 の描画','室内の陰影のみ','窓の透過光のみ','局所照明のみ','すべて'];
const cabinShots=[
 [38,.5,4,'雨上がりの客室'],[39,.5,4,'窓辺の座席'],
 [36,.55,4,'蔦越しの車内'],[38,.78,2,'月夜の車内'],
 [12,.82,1,'午後の車窓'],[38,.3,3,'雨音と灯り']
];
const meadowModes=[0,1,2,4,7];
const meadowLabels=['v0.24 の描画','花弁のみ','葉身と穂のみ','群生のみ','すべて'];
const meadowShots=meadowViews.map(([name],i)=>[67+i,.5,4,name]);
meadowShots.push([68,.5,0,'夕映えの駅'],[70,.5,0,'薄暮の浅瀬'],[71,.5,3,'雨の白菊']);
function setMeadow(mode,flash=false){
 study='meadow';if(mode)lastMeadow=mode;
 Object.assign(opt,{meadow:mode,litter:7,crown:7,arbor:7,organic:true,grove:true,ruins:true,tide:true,dense:true,pbr:true,lightDebug:0,indirect:false,compare:false,inspect:0});
 $('mask').selectedIndex=0;history=0;sync();
 if(flash)notify(meadowLabels[meadowModes.indexOf(mode)],1000)
}
function toggleMeadow(){setMeadow(meadowMode()?0:lastMeadow,true)}
const floorModes=[0,1,2,4,7];
const floorLabels=['v0.23 の描画','落葉のみ','倒木のみ','林床のみ','すべて'];
const floorShots=[
 [62,.5,4,'流れに残る幹'],[63,.5,4,'黄金の吹きだまり'],[64,.5,4,'根を縫う軌道'],[65,.5,4,'苔の小径'],
 [66,.5,4,'水際の朽木'],[63,.5,3,'雨に濡れた葉'],[51,.5,4,'朽木の裏側'],[64,.5,0,'夕暮れの根元']
];
function setFloor(mode,flash=false){
 if(study!=='meadow'&&study!=='floor')Object.assign(opt,{fringe:7,falls:7,moisture:7,aerial:7,interior:7,cabin:7});
 study='floor';if(mode)lastFloor=mode;
 Object.assign(opt,{meadow:0,litter:mode,crown:7,arbor:7,organic:true,grove:true,ruins:true,tide:true,dense:true,pbr:true,lightDebug:0,indirect:false,compare:false,inspect:0});
 $('mask').selectedIndex=0;history=0;sync();
 if(flash)notify(floorLabels[floorModes.indexOf(mode)],1000)
}
function toggleFloor(){setFloor(floorMode()?0:lastFloor,true)}
const fanModes=[0,1,3,5,7];
const fanLabels=['v0.22 の描画','枝先と扇葉','扇葉＋密度','扇葉＋透過光','すべて'];
const fanShots=[
 [57,.5,4,'光をすくう枝'],[58,.5,4,'滝辺の扇葉'],[59,.5,4,'空にほどける梢'],[53,.5,4,'梢の分かれ道'],
 [60,.5,4,'黄金の天蓋'],[25,.5,4,'黄金の梢'],[61,.5,0,'夕映えの樹冠'],[22,.5,4,'高架の大樹']
];
function setFans(mode,flash=false){
 if(study!=='fans')Object.assign(opt,{fringe:7,falls:7,moisture:7,aerial:7,interior:7,cabin:7});
 study='fans';if(mode)lastFan=mode;
 Object.assign(opt,{litter:0,crown:mode,arbor:7,organic:true,grove:true,ruins:true,tide:true,dense:true,pbr:true,lightDebug:0,indirect:false,compare:false,inspect:0});
 $('mask').selectedIndex=0;history=0;sync();
 if(flash)notify(fanLabels[fanModes.indexOf(mode)],1000)
}
function toggleFans(){setFans(fanMode()?0:lastFan,true)}
const treeModes=[0,1,3,5,7];
const treeLabels=['v0.21 の描画','幹と根','形状と樹皮','形状と着生植物','すべて'];
const treeShots=[
 [52,.5,4,'大樹の洞'],[53,.5,4,'梢の分かれ道'],[47,.5,4,'根を洗う水'],[54,.5,4,'樹皮越しの回送線'],
 [55,.5,4,'橋脚を抱く根'],[56,.5,4,'苔むす根張り'],[52,.5,3,'雨に濡れる幹'],[53,.5,0,'夕暮れの枝']
];
function setTree(mode,flash=false){
 if(study!=='tree')Object.assign(opt,{fringe:7,falls:7,moisture:7,aerial:7,interior:7,cabin:7});
 study='tree';opt.crown=0;if(mode)lastTree=mode;
 Object.assign(opt,{arbor:mode,organic:true,grove:true,ruins:true,tide:true,dense:true,pbr:true,lightDebug:0,indirect:false,compare:false,inspect:0});
 if(mode&4)opt.lichen=true;
 $('mask').selectedIndex=0;history=0;sync();
 if(flash)notify(treeLabels[treeModes.indexOf(mode)],1000)
}
function toggleTree(){setTree(arborMode()?0:lastTree,true)}
const shoreLabels=['v0.20 の描画','侵食のみ','濡れと泡のみ','漂流物のみ','すべて'];
const shoreShots=[
 [47,.5,4,'根を洗う水'],[48,.5,4,'水煙と護岸'],[49,.5,4,'満水の痕跡'],[50,.5,4,'落ち葉の淀み'],
 [51,.5,4,'漂着した枝'],[47,.5,0,'夕日の橋脚'],[49,.5,3,'雨の運河'],[48,.5,2,'月下の水際']
];
function setShore(mode,flash=false){
 if(study!=='shore')Object.assign(opt,{falls:7,moisture:7,aerial:7,interior:7,cabin:7});
 study='shore';opt.arbor=0;if(mode)lastShore=mode;
 Object.assign(opt,{fringe:mode,tide:true,dense:true,pbr:true,lightDebug:0,indirect:false,compare:false,inspect:0});
 $('mask').selectedIndex=0;history=0;sync();
 if(flash)notify(shoreLabels[cabinPresets.indexOf(mode)],1000)
}
function toggleShore(){setShore(fringeMode()?0:lastShore,true)}
const fallModes=[0,1,3,5,7];
const fallLabels=['v0.19 の描画','落水のみ','落水と飛沫','落水と波紋','すべて'];
const fallShots=[
 [44,.5,4,'白波の河岸'],[43,.5,4,'滝壺の飛沫'],[45,.5,4,'北の放水口'],[46,.5,4,'水面の渦'],
 [42,.5,4,'霧の放水路'],[44,.5,0,'夕照の白波'],[46,.5,1,'晴天の渦'],[44,.5,2,'月下の放水']
];
function setFalls(mode,flash=false){
 if(study!=='falls')Object.assign(opt,{aerial:7,moisture:7,interior:7,cabin:7});
 study='falls';opt.arbor=0;opt.fringe=0;if(mode)lastFlow=mode;
 Object.assign(opt,{falls:mode,tide:true,dense:true,lightDebug:0,indirect:false,compare:false,inspect:0});
 $('mask').selectedIndex=0;history=0;sync();
 if(flash)notify(fallLabels[fallModes.indexOf(mode)],1000)
}
function toggleFalls(){setFalls(fallsMode()?0:lastFlow,true)}
const airShots=[
 [38,.5,4,'斜光の客室'],[42,.5,4,'霧の放水路'],[43,.5,4,'滝壺の飛沫'],[40,.5,4,'低い光の帯'],
 [22,.065,0,'夕照の高架'],[41,.5,4,'雨粒越しの街'],[7,.45,1,'遠い街並み'],[42,.5,2,'月下の霧']
];
const airLabels=['v0.18 の描画','空気遠近・水煙','光芒のみ','浮遊粒子のみ','すべて'];
function setAerial(mode,flash=false){
 study='aerial';if(mode)lastAir=mode;
 Object.assign(opt,{arbor:0,fringe:0,falls:0,aerial:mode,moisture:7,interior:7,cabin:7,volume:true,sky:true,dense:true,pbr:true,lightDebug:0,indirect:false,compare:false,inspect:0});
 $('mask').selectedIndex=0;history=0;sync();
 if(flash)notify(airLabels[cabinPresets.indexOf(mode)],1000)
}
function toggleAerial(){setAerial(airMode()?0:lastAir,true)}
const wetShots=[
 [40,.5,4,'雨の残る通路'],[41,.5,4,'車窓を伝う雫'],[38,.5,4,'雨上がりの客室'],[40,.46,2,'月夜の水たまり'],
 [34,.7,4,'濡れたコンクリート'],[36,.55,3,'雨の車体'],[39,.5,4,'窓辺の座席'],[41,.5,3,'降り続く雨']
];
const wetLabels=['v0.17 の描画','湿潤材質のみ','反射のみ','水滴・波紋','すべて'];
function setWet(mode,flash=false){
 study='wet';if(mode)lastWet=mode;
 Object.assign(opt,{arbor:0,fringe:0,falls:0,aerial:0,moisture:mode,interior:7,cabin:7,dense:true,pbr:true,lightDebug:0,indirect:false,compare:false,inspect:0});
 $('mask').selectedIndex=0;history=0;sync();
 if(flash)notify(wetLabels[cabinPresets.indexOf(mode)],1000)
}
function toggleWet(){setWet(wetMode()?0:lastWet,true)}
const fitShots=[cabinShots[1],cabinShots[0],[39,.1,4,'吊り革と窓枠'],cabinShots[3],cabinShots[2],cabinShots[5]];
const fitLabels=['v0.16 の描画','座席のみ','吊り革・手すり','内張り・金具','内装すべて'];
function setFit(mode,flash=false){
 study='fit';if(mode)lastFit=mode;
 Object.assign(opt,{arbor:0,fringe:0,falls:0,aerial:0,moisture:0,interior:mode,cabin:7,dense:true,pbr:true,lightDebug:0,indirect:false,compare:false,inspect:0});
 $('mask').selectedIndex=0;history=0;sync();
 if(flash)notify(fitLabels[cabinPresets.indexOf(mode)],1000)
}
function toggleFit(){setFit(interiorMode()?0:lastFit,true)}
function cabinMode(){return opt.dense&&opt.pbr?opt.cabin:0}
function setCabin(mode,flash=false){
 study='cabin';if(mode)lastCabin=mode;
 Object.assign(opt,{arbor:0,fringe:0,falls:0,aerial:0,moisture:0,interior:0,cabin:mode,dense:true,pbr:true,lightDebug:0,indirect:false,compare:false,inspect:0});
 $('mask').selectedIndex=0;history=0;sync();
 if(flash)notify(cabinLabels[cabinPresets.indexOf(mode)],1000)
}
function toggleCabin(){setCabin(cabinMode()?0:lastCabin,true)}
function cabinTime(){
 if(study!=='fit'&&study!=='wet'&&study!=='falls'&&study!=='meadow'&&study!=='floor'&&study!=='fans'&&study!=='tree'&&study!=='shore'&&study!=='aerial')study='cabin';
 playing=false;opt.freeze=!opt.freeze;
 resumeAfterFreeze=false;history=0;sync();panel(false);
 notify(opt.freeze?'時間停止　F4':study==='shore'?'カメラ固定　水際を再生中':study==='falls'?'カメラ固定　水流を再生中':'カメラ固定　光と風を再生中',1000)
}
const windPresets=[0,1,2,4,7];
const windLabels=['v0.14 の描画','微細形状のみ','木漏れ日のみ','風のみ','すべて'];
const windViews=[
 [36,.55,4,'雨上がりの蔦'],[36,.55,1,'晴天の若葉'],
 [12,.82,1,'車窓の木漏れ日'],[24,.66,1,'藤の房'],
 [26,.54,0,'風の花野'],[28,.16,1,'高架の緑']
];
function windMode(){return canopyMode()===3?opt.foliage:0}
function setWind(mode,flash=false){
 study='wind';opt.arbor=0;opt.fringe=0;opt.falls=0;opt.aerial=0;opt.moisture=0;opt.interior=0;opt.cabin=0;if(mode)lastWind=mode;
 Object.assign(opt,{foliage:mode,leafLight:true,colonies:true,trained:true,organic:true,grove:true,dense:true,
  lightDebug:0,indirect:false,compare:false,inspect:0});
 $('mask').selectedIndex=0;history=0;sync();
 if(flash)notify(windLabels[windPresets.indexOf(mode)],1050)
}
function toggleWind(){setWind(windMode()?0:lastWind,true)}
function holdWind(){
 if(free||walker)select(36,.55,false);
 study='wind';playing=false;opt.freeze=!opt.freeze;
 resumeAfterFreeze=false;history=0;sync();panel(false);
 notify(opt.freeze?'時間停止　F4':'カメラ固定　風を再生中',1050)
}
const crownLabels=['v0.13 の描画','群生のみ','光のみ','光＋群生'];
const crownViews=[
 [36,.55,1,'雨樋の若葉'],[12,.82,1,'車窓の蔦'],[28,.16,1,'高架の緑'],[24,.66,1,'藤の房'],
 [26,.54,0,'風の花野'],[22,.065,0,'黄葉の大樹'],[36,.55,4,'雨上がり'],[12,.82,2,'夜の車窓']
];
function canopyMode(){
 return nearFoliage()?(+opt.colonies+2*opt.leafLight):0
}
function setCanopy(mode,flash=false){
 study='canopy';
 if(mode)lastCanopy=mode;
 Object.assign(opt,{colonies:!!(mode&1),leafLight:!!(mode&2),trained:true,organic:true,grove:true,dense:true,
  lightDebug:0,indirect:false,compare:false,inspect:0});
 $('mask').selectedIndex=0;history=0;sync();
 if(flash)notify(crownLabels[mode],1050)
}
function toggleCanopy(){setCanopy(canopyMode()?0:lastCanopy,true)}
const closeViews=[
 [12,.82,1,'車窓の蔦'],[36,.55,1,'雨樋の若葉'],[34,.7,1,'床版の裂け目'],[37,.46,1,'砕石と鉄筋'],
 [26,.54,0,'風の花野'],[28,.16,1,'高架の緑'],[24,.66,1,'藤の房'],[22,.065,0,'黄葉の大樹']
];
const closeLabels=['v0.12 の描画','表面のみ','枝葉のみ','表面＋枝葉'];
function closeMode(){
 return (opt.micro&&opt.pbr?1:0)+(opt.trained&&opt.organic?2:0)
}
function setClose(mode,flash=false){
 study='close';opt.lightDebug=0;opt.indirect=false;opt.compare=false;
 opt.micro=!!(mode&1);opt.trained=!!(mode&2);
 if(mode)lastClose=mode;
 opt.pbr=true;opt.organic=true;opt.dense=true;opt.grove=true;
 if(opt.inspect){opt.inspect=0;$('mask').selectedIndex=0}
 history=0;sync();
 if(flash)notify(closeLabels[mode],1050)
}
function toggleClose(){setClose(closeMode()?0:lastClose,true)}
function localMode(){
 return opt.local?(opt.crevice&&opt.amb?1:0)+(opt.spill&&opt.gi?2:0):0
}
function setLocal(mode,flash=false){
 study='local';opt.lightDebug=0;opt.indirect=false;opt.compare=false;
 if(opt.inspect){opt.inspect=0;$('mask').selectedIndex=0}
 opt.local=mode!==0;
 if(mode){
  opt.crevice=!!(mode&1);opt.spill=!!(mode&2);
  if(opt.crevice)opt.amb=true;
  if(opt.spill)opt.gi=true
 }
 history=0;sync();
 if(flash)notify(['従来の光','接触陰影','局所間接光','陰影＋間接光'][localMode()],1100)
}
function toggleLocal(){
 if(opt.lightDebug){opt.lightDebug=0;history=0;sync();return}
 setLocal(localMode()?0:(opt.crevice?1:0)+(opt.spill?2:0),true)
}
function inspectLocal(i){
 if(i)setLocal(localMode()|(i===1?1:2));
 opt.lightDebug=i;history=0;sync();panel(false);
 if(i)notify((i===1?'接触マスク':'反射光')+'　設定から完成画に戻れます',1600)
}
const workViews=[
 [34,.7,1,'床版の裂け目'],[35,.37,0,'宙を渡る線'],[28,.16,1,'崩れた高架'],
 [32,.54,1,'橋桁の真下'],[29,.68,1,'西棟の断面'],[22,.065,0,'夕景の全景']
];
function setWorks(on,feedback=false){
 study='works';opt.lightDebug=0;opt.formed=!!on;opt.dense=true;opt.ruins=true;
 opt.indirect=false;opt.compare=false;
 if(opt.inspect){opt.inspect=0;$('mask').selectedIndex=0}
 history=0;sync();
 if(feedback)notify(on?'構造物　メッシュ併用':'構造物　ボクセル',1150)
}
const botanicViews=[
 [28,.16,1,'高架の緑'],[12,.82,1,'車窓の蔦'],[24,.66,1,'藤の房'],
 [10,.68,1,'橋脚の下'],[26,.54,0,'風の花野'],[22,.065,0,'黄葉の大樹']
];
function setOrganic(on,feedback=false){
 opt.organic=!!on;study='plants';opt.lightDebug=0;opt.indirect=false;opt.compare=false;
 if(opt.inspect){opt.inspect=0;$('mask').selectedIndex=0}
 history=0;sync();
 if(feedback)notify(on?'植生　ハイブリッド':'植生　ボクセル',1100)
}
const finishViews=[
 [28,.16,1,'崩れた高架'],[12,.82,1,'朱の塗膜'],[30,.5,4,'外壁の雨染み'],
 [10,.68,1,'橋脚と藤'],[13,.7,4,'雨上がり'],[22,.065,0,'夕景の全体感']
];
function setAging(on,feedback=false){
 study='materials';opt.lightDebug=0;opt.pbr=true;opt.aging=!!on;opt.indirect=false;opt.compare=false;
 if(!on&&opt.inspect>=6){opt.inspect=0;$('mask').selectedIndex=0}
 history=0;sync();
 if(feedback)notify(on?'v0.9.0　経年変化':'v0.8.0　元の材質',1050)
}
function setRuins(on,feedback=false){
 opt.dense=true;opt.ruins=!!on;history=0;sync();
 if(feedback)notify(on?'v0.8.0　崩落後':'v0.7.0　旧構造',1050)
}
function switchDensity(){
 if(opt.dense&&index>=38&&index<42&&!walker&&!free){
  notify('車内の視点では細密表示を使います');return
 }
 opt.dense=!opt.dense;history=0;sync();
 notify((opt.dense?'超高密度':'元の密度')+'　'+worldCount().toLocaleString()+' ブロック')
}
const lodLabels=['従来の精度','自動 LOD','軽快 LOD'];
const lodShots=[68,22,57,7,37,70];
function setLod(i){
 opt.lod=i;resetBudget();history=0;sync();notify(lodLabels[i],1100)
}
function passLabel(pass){
 return pass.calls?(pass.triangles/10000).toFixed(1)+'万△ / '+pass.calls+'回':'—'
}
function refreshBudget(){
 const a=residency,mib=x=>(x/1048576).toFixed(1);
 const mode=lodLabels[opt.lod]+(opt.lod===1&&opt.adaptive?'  '+(1+budget.pressure)+'/3':'');
 $('lodStats').textContent=mode+'　'+mib(a.bytes)+' / '+mib(pageTarget())+' MiB 目安'+
  '\n常駐 '+a.live.size+' / '+a.pages.length+' 区画　累計転送 '+mib(a.uploaded)+' MiB'+
  '\n主画面 '+passLabel(geometry.main)+'　水面 '+passLabel(geometry.water)+
  '\n草花　近 '+budget.levels[2]+'　中 '+budget.levels[1]+'　遠 '+budget.levels[0];
 return mode+'  ·  '+mib(a.bytes)+' MiB  ·  '+a.live.size+' pages'
}
// Direct modes keep density, weather, camera and lighting in place when
// comparing the old encoded colours with either corrected variant.
const flowCuts=[[3,'列車'],[45,'白波'],[44,'滝壺'],[43,'放水路'],[46,'放水口'],[47,'波紋']];
const flowLabels=['v0.26.5','色の修正','水流を復元'];
let previousFlow=2;
function syncFlow(){
 if(!bootProfile.direct)return;
 const enhanced=hasDistrict();
 const mode=enhanced?opt.flowLook:Math.min(1,opt.flowLook);
 const on=!!(fallsMode()&1);
 const modes=$('flowModes').children;
 for(let i=0;i<modes.length;i++){
  modes[i].disabled=!on||(i===2&&!enhanced);
  press(modes[i],on&&i===mode)
 }
 for(const [i,b] of [...$('flowShots').children].entries()){
  press(b,!walker&&!free&&index===flowCuts[i][0]-1&&progress===.5)
 }
 $('flowHint').textContent=!on?'視点を選ぶと細密表示で滝を描きます。':
  enhanced?'F10 で修正前と比較。T でカメラを固定したまま再生・停止。':
  '色の修正は軽量・互換でも使えます。水煙と波紋には標準の「質感・水面・空」が必要です。';
 $('flowPlay').textContent=opt.freeze?'固定して再生':'固定して停止'
}
function setFlowLook(mode){
 if(warming)return;
 if(!(fallsMode()&1)){notify('滝の視点を選んでください');return}
 if(mode)previousFlow=mode;
 opt.flowLook=mode;
 syncFlow();
 notify(mode?(mode===2&&hasDistrict()?'滝　水流を復元':'滝　色の修正'):'滝　v0.26.5 の描画',1050)
}
function sync(){
 syncFlow();
 $('lodHint').textContent=['従来の距離基準で草花と枝葉を描きます。区画の管理は有効です。',
  opt.adaptive?(bootProfile.direct?'画面で小さく見える形状から、描画負荷に合わせて簡略化します。':'画面上の大きさで形状を選び、負荷が続くと反射と遠景から軽くします。'):'画面上の大きさで形状を選びます。フレームレートに応じた調整は停止中です。',
  bootProfile.direct?'近くの花を残して遠景の葉や枝を早めに簡略化します。':'近くの花を残して細部の切替を早め、水面の反射解像度を下げます。'][opt.lod];
 refreshBudget();
 $('holdStudy').textContent=opt.freeze?'時間を進める':'時間を止める';
 press($('holdStudy'),opt.freeze);
 $('density').textContent=opt.dense?'細密':'標準';press($('density'),opt.dense);
 press($('gi'),opt.gi);press($('bounceToggle'),opt.gi);press($('walk'),!!walker);body.classList.toggle('walk',!!walker);
 $('gi').textContent=opt.indirect?'GIのみ':'GI';
 $('num').textContent=String((walker?walker.id:index)+1).padStart(2,'0');
 $('place').textContent=walker?starts[walker.id][0]:free?'自由飛行':paths[index][0];
 $('mode').textContent=walker?'FIRST PERSON':opt.freeze?'TIME LOCK':free?'FREE CAMERA':playing?'AUTO TOUR':'CAMERA HOLD';
 $('play').innerHTML=svg(playing?'pause':'play');$('play').setAttribute('aria-label',playing?'自動巡回を止める':'自動巡回を再開');
 $('lightBtn').innerHTML=svg(['sky','sun','moon','rain','shower'][opt.light])+'<span>'+names[opt.light]+'</span>';
 $('lightBtn').setAttribute('aria-label',names[opt.light]+'　光と天候を切り替え');
 $('sound').innerHTML=svg(audible?'sound':'mute');press($('sound'),audible);
 press($('free'),free);body.classList.toggle('free',free);
 $('stats').hidden=!opt.stats;$('wipe').hidden=!opt.compare;
 for(let k in buttons)press(buttons[k],k==='grove'?opt.dense&&opt.grove:opt[k]);
 for(const k of ['fall','lichen'])buttons[k].disabled=!opt.dense||!opt.grove||k==='lichen'&&!opt.pbr;
 $('breeze').disabled=!opt.wind;
 $('gustLevel').disabled=!opt.wind;
 for(let [slider,label] of [['gustLevel','gustVal'],['breeze','breezeVal']]){
  $(slider).value=Math.round(opt.breeze*100);$(label).textContent=$(slider).value+'%';
 }
 $('carpet').value=Math.round(opt.carpet*100);
 $('bloomFill').disabled=!(meadowMode()&4);
 $('bloomVal').textContent=(meadowMode()&4)?Math.round(opt.bloomFill*100)+'%':'—';
 $('carpet').disabled=!(floorMode()&1);
 $('carpetVal').textContent=(floorMode()&1)?Math.round(opt.carpet*100)+'%':'—';
 $('leafFill').value=Math.round((fanMode()?fanLevel():opt.leafFill)*100);
 $('leafFill').disabled=!(fanMode()&2);
 $('fanLevel').textContent=fanMode()?Math.round(fanLevel()*100)+'%':'—';
 $('epiphytes').value=Math.round(opt.epiphytes*100);
 $('epiphytes').disabled=!(arborMode()&4&&opt.lichen);$('epiphyteLevel').textContent=$('epiphytes').value+'%';
 $('wrack').value=Math.round(opt.wrack*100);
 $('wrack').disabled=!(fringeMode()&4);$('wrackLevel').textContent=$('wrack').value+'%';
 $('discharge').value=Math.round(opt.discharge*100);
 $('discharge').disabled=!fallsMode();$('flowLevel').textContent=$('discharge').value+'%';
 $('airGain').value=Math.round(opt.airGain*100);
 $('airGain').disabled=!airMode();$('airLevel').textContent=$('airGain').value+'%';
 $('wetGain').value=Math.round(opt.wetGain*100);
 $('wetGain').disabled=!wetMode();$('wetLevel').textContent=$('wetGain').value+'%';
 $('meadowTime').textContent=$('floorTime').textContent=$('fanTime').textContent=$('treeTime').textContent=$('shoreTime').textContent=$('flowTime').textContent=$('airTime').textContent=$('wetTime').textContent=$('fitTime').textContent=$('cabinTime').textContent=opt.freeze?'固定して再生':'固定して停止';
 $('windowGain').disabled=!(cabinMode()&2);
 $('windowGain').value=Math.round(opt.windowGain*100);
 $('windowVal').textContent=$('windowGain').value+'%';
 $('windTime').textContent=opt.freeze?'固定して再生':'固定して停止';
 $('ageAmount').disabled=!opt.aging||!opt.pbr;
 $('ageAmount').value=Math.round(opt.patinaGain*100);
 $('ageVal').textContent=$('ageAmount').value+'%';
 $('swapFinish').hidden=(!opt.freeze&&(playing||(study!=='wind'&&study!=='cabin'&&study!=='fit'&&study!=='wet'&&study!=='falls'&&study!=='meadow'&&study!=='floor'&&study!=='fans'&&study!=='tree'&&study!=='shore'&&study!=='aerial')))||opt.compare||opt.indirect||!!walker||free||!!opt.inspect;
 const fieldStudy=study==='meadow',floorStudy=study==='floor',golden=study==='fans',woody=study==='tree',littoral=study==='shore',rivers=study==='falls',skyStudy=study==='aerial',damp=study==='wet',fits=study==='fit',interior=study==='cabin',wind=study==='wind',canopy=study==='canopy',closeup=study==='close',lighting=study==='local',structures=study==='works',plants=study==='plants';
 $('localPower').value=Math.round(opt.power*100);$('localVal').textContent=$('localPower').value+'%';
 $('swapFinish').setAttribute('aria-label',fieldStudy?'草花を比較':floorStudy?'落葉・倒木・林床を比較':golden?'樹冠を比較':woody?'幹と根を比較':littoral?'水際を比較':rivers?'滝と水面を比較':skyStudy?'空気遠近と光芒を比較':damp?'濡れ・反射・水滴を比較':fits?'座席と内装を比較':interior?'車内の光と影を比較':wind?'葉の細部・木漏れ日・風を比較':canopy?'葉の光と群生を比較':closeup?'表面と枝葉を比較':lighting?(opt.lightDebug?'完成画に戻る':'局所照明を切り替える'):structures?'構造物の形状を切り替える':plants?'植生の形状を切り替える':'経年変化を切り替える');
 $('swapFinish').title=fieldStudy?'草花　Insert':floorStudy?'林床　PageDown':golden?'樹冠　PageUp':woody?'幹と根　End':littoral?'水際　Home':rivers?'滝と水面　F10':skyStudy?'空気遠近と光芒　F9':damp?'濡れと反射　F8':fits?'内装　F7':interior?'車内の光と影　C':wind?'植生　F3':canopy?'葉の光と群生　F2':closeup?'表面と枝葉　Backspace':lighting?'局所照明　Enter':structures?'構造物　−':plants?'植生　[ / ]':'経年変化　/';
 $('materialName').textContent=fieldStudy?meadowLabels[meadowModes.indexOf(meadowMode())]:floorStudy?floorLabels[floorModes.indexOf(floorMode())]:golden?fanLabels[fanModes.indexOf(fanMode())]:woody?treeLabels[treeModes.indexOf(arborMode())]:littoral?shoreLabels[cabinPresets.indexOf(fringeMode())]:rivers?fallLabels[fallModes.indexOf(fallsMode())]:skyStudy?airLabels[cabinPresets.indexOf(airMode())]:damp?wetLabels[cabinPresets.indexOf(wetMode())]:fits?fitLabels[cabinPresets.indexOf(interiorMode())]:interior?cabinLabels[cabinPresets.indexOf(cabinMode())]:wind?windLabels[windPresets.indexOf(windMode())]:canopy?crownLabels[canopyMode()]:closeup?closeLabels[closeMode()]:lighting?(opt.lightDebug?'完成画に戻る':['従来の光','接触陰影','局所間接光','陰影＋間接光'][localMode()]):structures?(useWorks()?'メッシュ併用':'ボクセル'):plants?(opt.organic?'ハイブリッド':'ボクセル'):opt.pbr?(opt.aging?'経年変化':'元の材質'):'簡易材質';
 press($('swapFinish'),fieldStudy?!!meadowMode():floorStudy?!!floorMode():golden?!!fanMode():woody?!!arborMode():littoral?!!fringeMode():rivers?!!fallsMode():skyStudy?!!airMode():damp?!!wetMode():fits?!!interiorMode():interior?!!cabinMode():wind?!!windMode():canopy?!!canopyMode():closeup?!!closeMode():lighting?!!localMode():structures?useWorks():plants?opt.organic:opt.aging&&opt.pbr);
 const viewId=(type,views)=>study!==type||free||walker||(!opt.freeze&&(playing||(type!=='wind'&&type!=='cabin'&&type!=='fit'&&type!=='wet'&&type!=='falls'&&type!=='meadow'&&type!=='floor'&&type!=='fans'&&type!=='tree'&&type!=='shore'&&type!=='aerial')))?-1:views.findIndex(([i,u,l])=>index===i&&progress===u&&opt.light===l);
 const plantId=viewId('plants',botanicViews),sampleId=viewId('materials',finishViews),workId=viewId('works',workViews);
 const stage=opt.tide?(opt.pbr?2:-1):+opt.pbr;
 for(let [id,n] of [['lodModes',opt.lod],['lodShots',!free&&!walker&&opt.freeze&&progress===.5?lodShots.indexOf(index):-1],['meadowMode',meadowModes.indexOf(meadowMode())],['meadowShots',viewId('meadow',meadowShots)],['floorMode',floorModes.indexOf(floorMode())],['floorShots',viewId('floor',floorShots)],['fanMode',fanModes.indexOf(fanMode())],['fanShots',viewId('fans',fanShots)],['treeMode',treeModes.indexOf(arborMode())],['treeShots',viewId('tree',treeShots)],['shoreMode',cabinPresets.indexOf(fringeMode())],['shoreShots',viewId('shore',shoreShots)],['fallMode',fallModes.indexOf(fallsMode())],['fallShots',viewId('falls',fallShots)],['airMode',cabinPresets.indexOf(airMode())],['airShots',viewId('aerial',airShots)],['wetMode',cabinPresets.indexOf(wetMode())],['wetShots',viewId('wet',wetShots)],['fitMode',cabinPresets.indexOf(interiorMode())],['fitShots',viewId('fit',fitShots)],['cabinMode',cabinPresets.indexOf(cabinMode())],['cabinShots',viewId('cabin',cabinShots)],['windMode',windPresets.indexOf(windMode())],['windShots',viewId('wind',windViews)],['crownMode',canopyMode()],['crownShots',viewId('canopy',crownViews)],['closeMode',closeMode()],['closeShots',viewId('close',closeViews)],['localMode',localMode()],['localShots',viewId('local',workViews)],['lightLayers',opt.lightDebug],['workMode',+useWorks()],['workShots',workId],['plantMode',+opt.organic],['plantShots',plantId],['aging',opt.pbr?+opt.aging:-1],['samples',sampleId],['edition',opt.dense?+opt.ruins:-1],['breaks',free||walker||!opt.ruins||!opt.dense||skies[index-16]!==opt.light?-1:index-28],['forest',free||walker||!opt.grove||!opt.dense||skies[index-16]!==opt.light?-1:index-22],['skyMode',+opt.sky],['skyscapes',free||walker||skies[index-16]!==opt.light?-1:index-16],['picks',free||walker?-1:index-12],['stages',opt.inspect?-1:stage],['finishes',+opt.pbr],['lights',opt.light],['qualities',opt.quality],['jump',free||walker?-1:index],['passes',opt.indirect?2:+opt.gi],['spawns',walker?walker.id:-1]]){
 Array.from($(id).children).forEach((e,i)=>press(e,i==n))
 }
 Array.from($('segments').children).forEach((e,i)=>{e.classList.toggle('chosen',i===index);e.lastChild.style.transform='scaleX(0)'})
}
function select(i,u=0,play=playing){
 leaveWalk();index=(i+paths.length)%paths.length;if(index>=38&&index<42)opt.dense=true;free=false;progress=u;history=0;playing=play;resetKeys();sync()
}
function toggleRun(){if(opt.freeze){opt.freeze=false;select(index,progress,true);return}if(free||walker)select(index,progress,true);else{playing=!playing;sync()}}
let resumeAfterFreeze=false;
function freeze(){
 if(opt.freeze){opt.freeze=false;if(resumeAfterFreeze&&!free&&!walker)playing=true}
 else{resumeAfterFreeze=playing;opt.freeze=true;playing=false}
 history=0;sync()
}
function compare(){
 opt.lightDebug=0;
 if(opt.inspect)debugSurface(0);
 opt.compare=!opt.compare;
 if(opt.compare){unlockView();$('wipe').style.left='50%';opt.wipe=.5;panel(false)}
 sync()
}
function enterFree(hint=false){
 if(free)return;
 const [p,q,F]=view(),v=norm(sub(q,p));leaveWalk();
 eye=p;fov=F;direction=Math.atan2(v[0],-v[2]);elev=Math.asin(v[1]);playing=false;free=true;sync();
 if(hint)notify(mobile?'左をドラッグで移動　右で視点操作':'ドラッグで視点操作　WASD で移動　Q / E で昇降',3400)
}
function aim(){return [sin(direction)*cos(elev),sin(elev),-cos(direction)*cos(elev)]}
function fly(dt){
 let fw=aim(),rt=[cos(direction),0,sin(direction)];
 const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
 let speed=keys.has('ShiftLeft')||keys.has('ShiftRight')?52:keys.has('KeyZ')?2.5:12;
 const dir=add(mul(fw,axis('KeyW','KeyS')-joy[1]),mul(rt,axis('KeyD','KeyA')+joy[0]));
 dir[1]+=axis('KeyE','KeyQ');
 velocity=mix3(velocity,mul(dir,speed/Math.max(1,Math.hypot(...dir))),1-Math.exp(-dt*11));
 eye=add(eye,mul(velocity,dt));eye[1]=clamp(eye[1],.62,535);eye[0]=clamp(eye[0],-810,810);eye[2]=clamp(eye[2],-938,705)
}
function view(){return walker?groundView(walker,walkPrefs.angle,walkPrefs.motion*.01,W/H):free?[eye,add(eye,aim()),fov]:pose(index,progress)}
function setLight(i,follow=false){
 autoLight=follow;
 opt.light=(i+names.length)%names.length;
 if(opt.light===3)opt.stormStart=globalTime;
 history=0;sync()
}
function setSky(on){
 opt.sky=!!on;
 if(on&&opt.inspect)debugSurface(0);
 if(on&&opt.indirect)opt.indirect=false;
 history=0;sync()
}
function resetSky(){
 Object.assign(opt,{cast:true,cover:0,veil:1,drift:1,anchor:0,shift:0,thunder:false});
 for(let id of ['clouds','banks','speed','shift']){
  const r=$(id);r.value=r.defaultValue;$(id+'Val').textContent=r.value+(id==='shift'?'秒':'%')
 }
 setSky(true)
}
// Start with smaller render targets. Do not reallocate a target while
// a split frame still has work queued against its framebuffer.
let launchScale=true,resizeQueued=false;
let launchFrames=0,launchSeconds=0;
function fit(){
 if(warming){resizeQueued=true;return}
 let r=Math.min(devicePixelRatio,[1,1.5,2][opt.quality]),cap=bootProfile.lite?480000:[930000,2230000,5250000][opt.quality];
 if(bootProfile.compat)cap=320000;
 if(launchScale&&!manual)cap=Math.min(cap,bootProfile.direct?180000:405000);
 let f=Math.min(sqrt(cap/Math.max(1,innerWidth*innerHeight)),r,(bootProfile.lite?960:4096)/Math.max(innerWidth,innerHeight))*scale;
 let w=Math.max(2,Math.floor(innerWidth*f)),h=Math.max(2,Math.floor(innerHeight*f));
 if(w!=W||h!=H||target.level!==opt.quality){resize(w,h);target.level=opt.quality}
 low=high=0
}
function quality(i){
 if(bootProfile.lite&&i)return;
 resetBudget();opt.contact=i>0;opt.quality=i;scale=1;opt.adaptive=i!==2;fit();sync()
}
function report(dt){
 if(document.hidden||saving){ms=samples=0;return}
 ms+=dt;samples++;
 if(ms<.8)return;
 fps=samples/ms;ms=0;samples=0;
 $('stats').textContent=fps.toFixed(1)+' fps   '+W+' × '+H+'   '+(fp?'HDR':'RGB8')+'\n'+submitted.toLocaleString()+' / '+worldCount().toLocaleString()+' blocks\n'+calls+' draws · '+works.triangles.toLocaleString()+' tris (mesh) · '+qualityNames[opt.quality]+' '+Math.round(scale*100)+'%\n'+(free?eye:previous.eye).map(x=>x.toFixed(1)).join('   ')+' m'+(walker?'    '+Math.hypot(walker.vx,walker.vz).toFixed(1)+' m/s':'');
 const detail=refreshBudget();
 if(opt.stats)$('stats').textContent+='\n'+detail+'\n主画面 '+passLabel(geometry.main)+'\n水面 '+passLabel(geometry.water)+
  (geometry.coach.calls?'\n車内 '+passLabel(geometry.coach):'');
 if(opt.adaptive&&frameNo>22){
 if(adjustBudget(fps)){low=high=0;return}
 low=fps<32?low+1:0;high=fps>54?high+1:0;
 if(low>=3&&scale>.61){scale=Math.max(.61,scale-.10);fit()}
 else if(high>=11&&scale<1){scale=Math.min(1,scale+.06);fit()}
 }
}
async function photograph(large=false){
 if(saving||warming||!ready)return;saving=true;
 let prev=[W,H],v=view(),f=Math.min((large&&!mobile?3840:mobile?1700:2304)/Math.max(W,H),sqrt((large&&!mobile?8400000:mobile?2100000:3200000)/(W*H)));
 if(bootProfile.lite)f=1;
 try{
 notify('写真を現像中…',60000);resize(W*f,H*f);
 for(let i=0;i<(mobile?4:8);i++){await new Promise(requestAnimationFrame);render(...v,globalTime)}
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw Error();
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);
 a.download='Emberline-'+(index+1)+'-'+names[opt.light]+'-'+Date.now()+'.png';
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),45000);
 notify('PNG　'+W+' × '+H,2200)
 }catch(e){notify('保存できませんでした。画質を下げてお試しください。')}
 finally{resize(...prev);target.level=opt.quality;saving=false;lastT=0;fit();requestAnimationFrame(loop)}
}
async function fullscreen(){
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen({navigationUI:'hide'})}catch(e){notify('このブラウザでは全画面表示を利用できません')}
}
function pressSound(){setAudio(!audible).catch(()=>notify('このブラウザで音声を開始できませんでした'))}
function control(node,action){
 node.onclick=()=>{if(saving)return;awake();action();node.blur()}
}
function makeControls(){
 for(let id of ['settings','full','prev','next','photo','free','close','rise','sink'])$(id).innerHTML=svg(id);
 let events={gi:toggleGI,walk:toggleWalk,density:switchDensity,prev:()=>select(index-1),next:()=>select(index+1),play:toggleRun,lightBtn:()=>setLight(opt.light+1),settings:()=>panel(true),close:()=>panel(false),photo:()=>photograph(),full:fullscreen,sound:pressSound,free:()=>free?select(index,progress,false):enterFree(true),reset:()=>{debugSurface(0);opt.freeze=false;opt.compare=false;study='cabin';Object.assign(opt,{cabin:7,windowGain:1,foliage:7,colonies:true,leafLight:true,trained:true,micro:true,lightDebug:0,local:true,crevice:true,spill:true,power:1,amb:true,gi:true,indirect:false,formed:true,organic:true,aging:true,patinaGain:1,pbr:true,dense:true,ruins:true,grove:true,fall:true,lichen:true,wind:true,breeze:1});$('breeze').value='100';$('breezeVal').textContent='100%';resetSky();setLight(0,true);select(22,0,true);panel(false)}};
 for(let k in events)control($(k),events[k]);
 function button(parent,label,action){let e=document.createElement('button');e.innerHTML=label;control(e,action);$(parent).append(e);return e}
 paths.forEach((p,i)=>{
 button('jump','<small>'+String(i+1).padStart(2,'0')+'</small>'+p[0],()=>{select(i);panel(false)});
 let b=button('segments','<span></span><b></b>',()=>select(i));
 b.title=(i+1)+'　'+p[0];b.setAttribute('aria-label',p[0])
 });
 initPilot(button);
 if(bootProfile.direct){
  $('flowPanel').hidden=false;
  for(const [n,name] of flowCuts)button('flowShots',String(n).padStart(2,'0')+'　'+name,()=>{
   if(warming)return;
   Object.assign(opt,{freeze:true,tide:true,dense:true,foam:true,falls:7});
   resumeAfterFreeze=false;setLight(4,true);select(n-1,.5,false);panel(false)
  });
  flowLabels.forEach((label,i)=>button('flowModes',label,()=>setFlowLook(i)));
  control($('flowPlay'),()=>{
   playing=false;resumeAfterFreeze=false;opt.freeze=!opt.freeze;
   history=0;sync();panel(false)
  })
 }
 if(bootProfile.direct&&!bootProfile.lite){
  for(const [label,shotId,pos,light] of [['01　高架',0,.12,4],['33　橋桁',32,.5,1],['FPS　ホーム',-1,0,4]]){
   button('districtShots',label,()=>{
    if(warming)return;
    opt.freeze=true;resumeAfterFreeze=true;setLight(light,true);
    if(shotId<0)startWalk(0,false,false);else select(shotId,pos,false);
    panel(false)
   })
  }
 }
 for(let i=16;i<paths.length;i++){
  const light=skies[i-16];
  button(i<22?'skyscapes':i<28?'forest':'breaks','<small>'+(i+1)+'</small><div>'+paths[i][0]+'<span>'+names[light]+'</span></div>',()=>{
   if(i>=28)opt.ruins=true;if(i>=22)setGrove(true);setSky(true);setLight(light,i>=22);select(i);panel(false)
  })
 }
 ['v0.7.0　旧構造','v0.8.0　崩落後'].forEach((label,i)=>button('edition',label,()=>setRuins(i)));
 ['v0.8.0　元の材質','v0.9.0　経年変化'].forEach((label,i)=>button('aging',label,()=>setAging(i)));
 $('ageAmount').oninput=e=>{opt.patinaGain=+e.target.value*.01;history=0;$('ageVal').textContent=e.target.value+'%'};
 ['ボクセル','ハイブリッド'].forEach((label,i)=>button('plantMode',label,()=>setOrganic(i)));
 ['ボクセル','メッシュ併用'].forEach((label,i)=>button('workMode',label,()=>setWorks(i)));
 lodLabels.forEach((s,i)=>button('lodModes',s,()=>setLod(i)));
 for(const i of lodShots)button('lodShots','<small>'+(i+1)+'</small>'+paths[i][0],()=>{
  opt.freeze=true;resumeAfterFreeze=true;setLight(4,true);select(i,.5,false);panel(false)
 });
 meadowModes.forEach((m,i)=>button('meadowMode',meadowLabels[i],()=>setMeadow(m)));
 button('meadowMode','固定して再生',()=>{study='meadow';cabinTime()}).id='meadowTime';
 $('bloomFill').oninput=e=>{opt.bloomFill=+e.target.value*.01;history=0;sync()};
 for(const [i,u,l,name] of meadowShots)button('meadowShots','<small>'+(i+1)+'</small>'+name,()=>{
  const mode=study==='meadow'&&arborMode()?opt.meadow:lastMeadow;
  Object.assign(opt,{fringe:7,falls:7,aerial:7,moisture:7,interior:7,cabin:7,volume:true,foam:true,refraction:true,
   foliage:7,colonies:true,leafLight:true,trained:true,organic:true,grove:true,ruins:true,wind:true,pbr:true});
  setMeadow(mode);setSky(true);setLight(l,true);opt.freeze=true;resumeAfterFreeze=true;
  select(i,u,false);panel(false)
 });
 floorModes.forEach((m,i)=>button('floorMode',floorLabels[i],()=>setFloor(m)));
 button('floorMode','固定して再生',()=>{study='floor';cabinTime()}).id='floorTime';
 $('carpet').oninput=e=>{opt.carpet=+e.target.value*.01;history=0;sync()};
 for(const [i,u,l,name] of floorShots)button('floorShots','<small>'+(i+1)+'</small>'+name,()=>{
  const mode=study==='floor'&&arborMode()?opt.litter:lastFloor;
  Object.assign(opt,{fringe:7,falls:7,aerial:7,moisture:7,interior:7,cabin:7,volume:true,foam:true,refraction:true,
   foliage:7,colonies:true,leafLight:true,trained:true,organic:true,grove:true,ruins:true,wind:true,pbr:true});
  setFloor(mode);setSky(true);setLight(l,true);opt.freeze=true;resumeAfterFreeze=true;
  select(i,u,false);panel(false)
 });
 fanModes.forEach((m,i)=>button('fanMode',fanLabels[i],()=>setFans(m)));
 button('fanMode','固定して再生',()=>{study='fans';cabinTime()}).id='fanTime';
 $('leafFill').oninput=e=>{opt.leafFill=+e.target.value*.01;history=0;sync()};
 for(const [i,u,l,name] of fanShots)button('fanShots','<small>'+(i+1)+'</small>'+name,()=>{
  const mode=study==='fans'&&arborMode()?opt.crown:lastFan;
  Object.assign(opt,{fringe:7,falls:7,aerial:7,moisture:7,interior:7,cabin:7,volume:true,foam:true,refraction:true,
   foliage:7,colonies:true,leafLight:true,trained:true,organic:true,grove:true,ruins:true,wind:true,pbr:true});
  setFans(mode);setSky(true);setLight(l,true);opt.freeze=true;resumeAfterFreeze=true;
  select(i,u,false);panel(false)
 });
 treeModes.forEach((m,i)=>button('treeMode',treeLabels[i],()=>setTree(m)));
 button('treeMode','固定して再生',()=>{study='tree';cabinTime()}).id='treeTime';
 $('epiphytes').oninput=e=>{opt.epiphytes=+e.target.value*.01;history=0;sync()};
 for(const [i,u,l,name] of treeShots)button('treeShots','<small>'+(i+1)+'</small>'+name,()=>{
  const mode=study==='tree'&&opt.grove?opt.arbor:lastTree;
  Object.assign(opt,{fringe:7,falls:7,aerial:7,moisture:7,interior:7,cabin:7,volume:true,foam:true,refraction:true,
   foliage:7,colonies:true,leafLight:true,trained:true,organic:true,grove:true,ruins:true,wind:true,pbr:true});
  setTree(mode);setSky(true);setLight(l,true);opt.freeze=true;resumeAfterFreeze=true;
  select(i,u,false);panel(false)
 });
 cabinPresets.forEach((m,i)=>button('shoreMode',shoreLabels[i],()=>setShore(m)));
 button('shoreMode','固定して再生',()=>{study='shore';cabinTime()}).id='shoreTime';
 $('wrack').oninput=e=>{opt.wrack=+e.target.value*.01;history=0;sync()};
 for(const [i,u,l,name] of shoreShots)button('shoreShots','<small>'+(i+1)+'</small>'+name,()=>{
  const mode=study==='shore'&&opt.tide?opt.fringe:lastShore;
  Object.assign(opt,{falls:7,aerial:7,moisture:7,interior:7,cabin:7,volume:true,foam:true,refraction:true,
   foliage:7,colonies:true,leafLight:true,trained:true,organic:true,grove:true,ruins:true,wind:true,pbr:true});
  setShore(mode);setSky(true);setLight(l,true);opt.freeze=true;resumeAfterFreeze=true;
  select(i,u,false);panel(false)
 });
 fallModes.forEach((m,i)=>button('fallMode',fallLabels[i],()=>setFalls(m)));
 button('fallMode','固定して再生',()=>{study='falls';cabinTime()}).id='flowTime';
 $('discharge').oninput=e=>{opt.discharge=+e.target.value*.01;history=0;sync()};
 for(const [i,u,l,name] of fallShots)button('fallShots','<small>'+(i+1)+'</small>'+name,()=>{
  const mode=study==='falls'&&opt.tide?opt.falls:lastFlow;
  Object.assign(opt,{aerial:7,moisture:7,interior:7,cabin:7,volume:true,foam:true,refraction:true,
   foliage:7,colonies:true,leafLight:true,trained:true,organic:true,grove:true,ruins:true,wind:true,pbr:true});
  setFalls(mode);setSky(true);setLight(l,true);opt.freeze=true;resumeAfterFreeze=true;
  select(i,u,false);panel(false)
 });
 cabinPresets.forEach((m,i)=>button('airMode',airLabels[i],()=>setAerial(m)));
 button('airMode','固定して再生',()=>{study='aerial';cabinTime()}).id='airTime';
 $('airGain').oninput=e=>{opt.airGain=+e.target.value*.01;history=0;sync()};
 for(const [i,u,l,name] of airShots)button('airShots','<small>'+(i+1)+'</small>'+name,()=>{
  const mode=study==='aerial'?opt.aerial:lastAir;
  Object.assign(opt,{foliage:7,colonies:true,leafLight:true,trained:true,organic:true,grove:true,ruins:true,wind:true});
  setAerial(mode);setSky(true);setLight(l,true);opt.freeze=true;resumeAfterFreeze=true;
  select(i,u,false);panel(false)
 });
 cabinPresets.forEach((m,i)=>button('wetMode',wetLabels[i],()=>setWet(m)));
 button('wetMode','固定して再生',()=>{study='wet';cabinTime()}).id='wetTime';
 $('wetGain').oninput=e=>{opt.wetGain=+e.target.value*.01;history=0;sync()};
 for(const [i,u,l,name] of wetShots)button('wetShots','<small>'+(i+1)+'</small>'+name,()=>{
  const mode=study==='wet'?opt.moisture:lastWet;
  Object.assign(opt,{foliage:7,colonies:true,leafLight:true,trained:true,organic:true,grove:true,ruins:true,wind:true});
  setWet(mode);setSky(true);setLight(l,true);opt.freeze=true;resumeAfterFreeze=true;
  select(i,u,false);panel(false)
 });
 cabinPresets.forEach((m,i)=>button('fitMode',fitLabels[i],()=>setFit(m)));
 button('fitMode','固定して再生',()=>{study='fit';cabinTime()}).id='fitTime';
 for(const [i,u,l,name] of fitShots)button('fitShots','<small>'+(i+1)+'</small>'+name,()=>{
  const mode=study==='fit'?opt.interior:lastFit;
  Object.assign(opt,{foliage:7,colonies:true,leafLight:true,trained:true,organic:true,grove:true,ruins:true,wind:true});
  setFit(mode);setSky(true);setLight(l,true);opt.freeze=true;resumeAfterFreeze=true;
  select(i,u,false);panel(false)
 });
 cabinPresets.forEach((m,i)=>button('cabinMode',cabinLabels[i],()=>setCabin(m)));
 button('cabinMode','固定して再生',()=>{study='cabin';cabinTime()}).id='cabinTime';
 for(const [i,u,l,name] of cabinShots)button('cabinShots','<small>'+(i+1)+'</small>'+name,()=>{
  const mode=study==='cabin'?opt.cabin:lastCabin;
  Object.assign(opt,{foliage:7,colonies:true,leafLight:true,trained:true,organic:true,grove:true,ruins:true,wind:true});
  setCabin(mode);setSky(true);setLight(l,true);opt.freeze=true;resumeAfterFreeze=true;
  select(i,u,false);panel(false)
 });
 $('windowGain').oninput=e=>{opt.windowGain=+e.target.value*.01;history=0;sync()};
 windPresets.forEach((m,i)=>button('windMode',windLabels[i],()=>setWind(m)));
 button('windMode','固定して再生',holdWind).id='windTime';
 for(const [i,u,l,name] of windViews)button('windShots','<small>'+(i+1)+'</small>'+name,()=>{
  setWind(canopyMode()===3?opt.foliage:lastWind);setSky(true);setLight(l,true);
  opt.ruins=true;opt.freeze=false;opt.wind=true;resumeAfterFreeze=false;
  select(i,u,false);panel(false)
 });
 crownLabels.forEach((label,i)=>button('crownMode',label,()=>setCanopy(i)));
 closeLabels.forEach((label,i)=>button('closeMode',label,()=>setClose(i)));
 ['従来の光','接触陰影のみ','局所間接光のみ','陰影＋間接光'].forEach((name,i)=>button('localMode',name,()=>setLocal(i)));
 ['完成画','接触マスク','反射光'].forEach((name,i)=>button('lightLayers',name,()=>inspectLocal(i)));
 $('localPower').oninput=e=>{opt.power=+e.target.value*.01;if(!localMode())setLocal(3);else{history=0;sync()}};
 for(const [container,views,activate] of [['crownShots',crownViews,()=>setCanopy(nearFoliage()?canopyMode():lastCanopy)],['closeShots',closeViews,()=>setClose(closeMode())],['localShots',workViews,()=>{opt.formed=true;opt.dense=true;setLocal(localMode()||3)}],['workShots',workViews,()=>setWorks(opt.formed)],['plantShots',botanicViews,()=>setOrganic(opt.organic)],['samples',finishViews,()=>setAging(opt.aging)]]){
  for(const [i,u,l,name] of views)button(container,'<small>'+(i+1)+'</small>'+name,()=>{
   activate();setGrove(true);setSky(true);setLight(l,true);opt.ruins=true;
   if(!opt.freeze)freeze();
   select(i,u,false);resumeAfterFreeze=true;panel(false)
  })
 }
 control($('swapFinish'),()=>study==='meadow'?toggleMeadow():study==='floor'?toggleFloor():study==='fans'?toggleFans():study==='tree'?toggleTree():study==='shore'?toggleShore():study==='falls'?toggleFalls():study==='aerial'?toggleAerial():study==='wet'?toggleWet():study==='fit'?toggleFit():study==='cabin'?toggleCabin():study==='wind'?toggleWind():study==='canopy'?toggleCanopy():study==='close'?toggleClose():study==='local'?toggleLocal():study==='works'?setWorks(!useWorks()):study==='plants'?setOrganic(!opt.organic):setAging(!(opt.aging&&opt.pbr)));
 control($('holdStudy'),freeze);
 control($('frame23'),()=>{
  setGrove(true);setSky(true);setLight(0,true);
  if(!opt.freeze)freeze();
  select(22,.065,false);resumeAfterFreeze=true;panel(false)
 });
 ['従来の空','立体雲と霧'].forEach((label,i)=>button('skyMode',label,()=>setSky(i)));
 control($('restoreSky'),resetSky);
 $('gustLevel').oninput=$('breeze').oninput=e=>{opt.breeze=+e.target.value*.01;history=0;sync()};
 for(let [id,prop] of [['clouds','cover'],['banks','veil'],['speed','drift'],['shift','shift']]){
  $(id).oninput=e=>{
   const v=Number(e.target.value);
   $(id+'Val').textContent=(id==='clouds'&&v>0?'+':'')+v+(id==='shift'?'秒':'%');
   if(prop==='drift')opt.anchor+=(opt.drift-v*.01)*globalTime;
   opt[prop]=id==='shift'?v:v*.01;setSky(true)
  }
 }
 for(let i=12;i<16;i++)button('picks','<small>'+(i+1)+'</small>'+paths[i][0],()=>{select(i);panel(false)});
 ['従来','材質のみ','材質＋水'].forEach((s,i)=>button('stages',s,()=>stageMode(i)));
 $('crestGain').oninput=e=>{
  const v=+e.target.value;opt.waveGain=v*.01;$('waveVal').textContent=v+'%';setTide(true)
 };
 ['従来','PBR'].forEach((s,i)=>button('finishes',s,()=>setSurface(i)));
 $('mask').onchange=e=>debugSurface(e.target.selectedIndex);
 $('waterproof').oninput=e=>{
  let v=Number(e.target.value);opt.dampness=v*.01;history=0;
  $('wetVal').textContent=(v>0?'+':'')+v+'%';
  if(!opt.pbr)setSurface(1)
 };
 names.forEach((s,i)=>button('lights',s,()=>setLight(i)));
 qualityNames.forEach((s,i)=>{
  const b=button('qualities',s,()=>quality(i));
  if(bootProfile.lite&&i){b.disabled=true;b.title='標準起動で選択できます'}
 });
 for(let k in options){
 let e=document.createElement('div');e.className='line';
 e.textContent=options[k];let b=document.createElement('button');b.className='toggle';b.setAttribute('aria-label',options[k]);
 control(b,()=>{if(k==='grove'){setGrove(!(opt.dense&&opt.grove));return}if(k in airOptions){
  opt[k]=!opt[k];if(k==='thunder'&&opt.thunder)setLight(3);
  setSky(true);return
 }if(k==='tide'){setTide(!opt.tide);return}if(k in waterOptions&&!opt.tide)setTide(true);if(k==='dense'){switchDensity();return}if(k==='freeze'){freeze();return}if(k==='compare'){compare();return}opt[k]=!opt[k];if(k==='adaptive'){resetBudget();if(!opt.adaptive){scale=1;fit()}}history=0;sync()});
 e.append(b);$(k==='grove'?'masterGrowth':k in gardenOptions?'gardenFX':k in airOptions?'airFX':k in waterOptions?'waterFX':'switches').append(e);buttons[k]=b
 }
 $('exposure').oninput=e=>{let v=+e.target.value;opt.exposure=2**v;$('ev').textContent=(v>0?'+':'')+v.toFixed(1)};
 help.innerHTML=mobile?'右側をドラッグで視点、左側で移動。矢印で昇降。カメラで写真を保存。FPS で一人称に切り替え。GI で間接光を比較。':'ドラッグで視点、ホイールで画角を変更。<br>WASD 移動　Q / E 昇降　Shift 加速　Z 微速<br>1–9・0 視点　← / → 前後　Space 巡回<br>Y 大気　N 材質　O 水　U 材質の内訳<br>X 一人称　J 間接光　K 間接光のみ<br>V 密度　, 植生　L 天候　H 表示<br>− 構造物の形状　[ ] 植生の形状<br>T 時間停止<br>/ 経年変化　. 構造<br>B 比較　I 描画情報<br>P 写真　Shift + P 高解像度　F 全画面　G 設定';
 if(bootProfile.direct)help.innerHTML=mobile?
  '左側をドラッグして移動、右側で視点を変更。FPS で一人称に切り替え。歯車で描画を調整。':
  'WASD 移動　Q / E 昇降　Shift 加速<br>X 一人称　← / → 前後の視点　Space 巡回<br>G 設定　T 時間停止　L 天候　H 表示<br>V 密度　F6 描画負荷　I 描画情報<br>P 写真　F 全画面';
 sync()
}
function setTide(on){
 opt.tide=!!on;history=0;sync()
}
function stageMode(i){
 opt.tide=i===2;opt.indirect=false;opt.compare=false;setSurface(i>0)
}
function setSurface(i){
 opt.pbr=!!i;opt.lightDebug=0;opt.inspect=0;$('mask').selectedIndex=0;history=0;sync()
}
function debugSurface(i){
 opt.lightDebug=0;
 opt.inspect=i;$('mask').selectedIndex=i;
 if(i>=6)opt.aging=true;
 if(i){opt.pbr=true;opt.indirect=false;opt.compare=false}
 history=0;sync()
}
function bindInput(){
 const wipe=$('wipe');
 wipe.onpointerdown=e=>{wipe.setPointerCapture(e.pointerId);awake()};
 wipe.onpointermove=e=>{if(wipe.hasPointerCapture(e.pointerId)){opt.wipe=clamp(e.clientX/innerWidth,.047,.953);wipe.style.left=(opt.wipe*100)+'%';awake()}};
 wipe.ondblclick=compare;
 wipe.onkeydown=e=>{if(e.key==='Enter'){compare();e.stopPropagation()}};
 const coords=(evt)=>[evt.clientX,evt.clientY];
 addEventListener('keydown',e=>{
 if(failed||warming||!ready||saving||e.ctrlKey||e.metaKey||e.altKey)return;
 if(e.code==='Escape'){if(opt.lightDebug&&$('panel').hidden)toggleLocal();unlockView();if($('panel').hidden&&opt.compare)compare();panel(false);body.classList.remove('hidden');return}
 if(!$('panel').hidden&&['INPUT','SELECT'].includes(e.target.tagName)&&e.code!=='KeyG')return;
 if((e.code==='Space'||e.code==='Enter')&&e.target.tagName==='BUTTON')return;
 if(!$('panel').hidden&&['KeyW','KeyS','KeyA','KeyD','Space','KeyC'].includes(e.code))return;
 if(walker&&walkKey(e))return;
 if(bootProfile.direct&&e.code==='F10'){
  e.preventDefault();if(!e.repeat)setFlowLook(opt.flowLook?0:previousFlow);return
 }
 if(bootProfile.direct&&e.code==='KeyB'&&district.ready){
  e.preventDefault();if(!e.repeat)toggleDistrict();return
 }
 if(bootProfile.direct&&e.code==='KeyJ'&&directGrid&&opt.directSun&&daylight){
  if(!e.repeat)toggleGI();e.preventDefault();return
 }
 if(bootProfile.direct&&['F9','F8','KeyC','F3','F2','Backspace','Enter','Slash','KeyY','KeyO','KeyN','KeyU','KeyJ','KeyK','KeyB','Home'].includes(e.code)){
  e.preventDefault();notify('この機能は精細照明で使用できます');return
 }
 awake();
 if(['KeyW','KeyS','KeyA','KeyD','KeyQ','KeyE','KeyZ','ShiftLeft','ShiftRight'].includes(e.code)){
 if(!e.repeat&&e.code!='ShiftLeft'&&e.code!='ShiftRight'&&e.code!=='KeyZ')enterFree();
 keys.add(e.code);return
 }
 if(e.repeat)return;
 if(e.code.startsWith('Digit')&&/^[0-9]$/.test(e.key)){select((Number(e.key)||10)-1);panel(false);return}
 if(e.key==='['||e.key===']'||e.code==='BracketLeft'||e.code==='BracketRight'){
  setOrganic(e.key==='['||e.key===']'?e.key===']':e.code==='BracketRight',true);e.preventDefault();return
 }
 const fn={F6:()=>setLod((opt.lod+1)%3),Insert:toggleMeadow,PageDown:toggleFloor,PageUp:toggleFans,End:toggleTree,Home:toggleShore,F10:toggleFalls,F9:toggleAerial,F8:toggleWet,F7:toggleFit,KeyC:toggleCabin,F3:toggleWind,F4:(study==='meadow'||study==='floor'||study==='fans'||study==='tree'||study==='shore'||study==='falls'||study==='aerial'||study==='wet'||study==='fit'||study==='cabin')&&!walker&&!free?cabinTime:holdWind,F2:toggleCanopy,Backspace:toggleClose,Enter:toggleLocal,Minus:()=>setWorks(!useWorks(),true),Slash:()=>setAging(!(opt.aging&&opt.pbr),true),Period:()=>setRuins(!(opt.ruins&&opt.dense),true),Comma:()=>setGrove(!(opt.dense&&opt.grove),true),KeyY:()=>{setSky(!opt.sky);notify(opt.sky?'立体雲と霧':'従来の空',1100)},KeyO:()=>{setTide(!opt.tide);notify(opt.tide?'水路　ON':'水路　OFF',1000)},KeyN:()=>{setSurface(!opt.pbr);notify(opt.pbr?'PBR　ON':'PBR　OFF',1000)},KeyU:()=>{debugSurface((opt.inspect+1)%$('mask').options.length);notify($('mask').selectedOptions[0].textContent,1100)},KeyX:toggleWalk,KeyJ:toggleGI,KeyK:()=>choosePass(opt.indirect?1:2,true),KeyV:switchDensity,KeyB:compare,KeyT:freeze,KeyH:toggleHidden,KeyG:()=>panel($('panel').hidden),KeyL:()=>setLight(opt.light+1),KeyF:fullscreen,KeyM:pressSound,Space:toggleRun,KeyP:()=>photograph(e.shiftKey),ArrowLeft:()=>select(index-1),ArrowRight:()=>select(index+1),KeyR:()=>select(index,0),KeyI:()=>{opt.stats=!opt.stats;sync()}}[e.code];
 if(fn){e.preventDefault();fn()}
 });
 addEventListener('keyup',e=>keys.delete(e.code));
 addEventListener('blur',resetKeys);
 addEventListener('pagehide',()=>{if(ready&&!failed)trimPages(true)});
 document.addEventListener('visibilitychange',()=>{
 lastT=ms=samples=0;resetKeys();
 if(document.hidden&&ready&&!failed)trimPages(true);
 if(audio&&audible){if(document.hidden)audio.ac.suspend();else audio.ac.resume().catch(()=>{})}
 });
 for(let [id,key] of [['rise','KeyE'],['sink','KeyQ']]){
 let el=$(id);
 el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);keys.add(key);awake()};
 el.onlostpointercapture=()=>{keys.delete(key);awake()}
 }
 canvas.onpointerdown=e=>{
 if(saving)return;
 if(!$('panel').hidden){panel(false);return}
 if(walker&&e.pointerType==='mouse'&&e.button===2){focusHeld=true;return}
 if(locked())return;
 body.classList.remove('hidden');awake();canvas.focus({preventScroll:true});
 if(walker&&e.pointerType==='mouse'&&!opt.compare)lockView();
 canvas.setPointerCapture(e.pointerId);
 const p=coords(e);
 touches.set(e.pointerId,{last:p,start:p,active:false,move:e.pointerType==='touch'&&p[0]<innerWidth*.43&&joyID===null})
 };
 canvas.onpointermove=e=>{
 if(locked())return;
 const r=touches.get(e.pointerId);
 if(!r){if(e.pointerType==='mouse')awake();return}
 let p=coords(e),d=sub(p,r.start),l=Math.hypot(...d);
 if(!r.active&&l<3)return;
 r.active=true;if(!walker)enterFree();
 if(r.move){
 joyID=e.pointerId;stick.hidden=false;
 stick.style.left=r.start[0]+'px';stick.style.top=r.start[1]+'px';joy=mul(d,1/Math.max(42,l));
 stick.firstElementChild.style.transform='translate('+joy[0]*33+'px,'+joy[1]*33+'px)';
 }else if(walker){
 lookBy(p[0]-r.last[0],p[1]-r.last[1],e.pointerType==='touch')
 }else{
 let k=2*Math.tan(fov*PI/360)/innerHeight;direction+=(p[0]-r.last[0])*k;elev=clamp(elev-(p[1]-r.last[1])*k,-1.52,1.52)
 }
 r.last=p
 };
 canvas.onlostpointercapture=e=>{touches.delete(e.pointerId);if(e.pointerId===joyID){joyID=null;joy=[0,0];stick.hidden=true}awake()};
 canvas.onwheel=e=>{e.preventDefault();if(saving||walker)return;enterFree();fov=clamp(fov+Math.sign(e.deltaY)*3,24,96);history=0;awake()};
 canvas.oncontextmenu=e=>e.preventDefault();
 let rt;addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(()=>{if(!failed&&!saving)fit()},120)})
}
// Never build up a queue of full frames if the GPU is still behind.
// No sync objects in manual capture mode or while waiting for user input.
const flight=[];
function gpuSlot(){
 if(!flight.length)return true;
 while(flight.length){
  const fence=flight[0],status=G.clientWaitSync(fence,0,0);
  if(status===G.TIMEOUT_EXPIRED){
   if(flight.length<2)return true;
   requestAnimationFrame(loop);return false
  }
  G.deleteSync(flight.shift());
  if(status===G.WAIT_FAILED){recover('GPU の完了確認に失敗しました。');return false}
 }
 return true
}
// Do not allocate a larger G-buffer while smaller frames are in flight.
async function finishLaunch(){
 stageName='描画サイズの拡大';
 try{
  await drainGPU();
  if(failed)return;
  launchScale=false;
  if(opt.adaptive&&launchSeconds>.32)scale=.61;
  // Do not yield between resizing the canvas and presenting its first
  // image. The detail pages and lighting are already resident.
  fit();warming=true;
  render(...view(),globalTime);
  await drainGPU()
 }catch(e){recover(e.message);return}
 finally{warming=false}
 if(failed)return;
 if(resizeQueued){resizeQueued=false;fit()}
 stageName='描画中';lastT=0;
 requestAnimationFrame(loop)
}
function loop(now){
 if(failed||saving)return;
 if(G.isContextLost()){recover('GPU との接続が切れました。');return}
 if(document.hidden){lastT=0;requestAnimationFrame(loop);return}
 // Keep the first image small while the driver warms up. On a slow
 // device start the existing resolution controller at its lowest scale.
 if(!gpuSlot())return;
 if(goodFrames===3&&opt.directSun&&!sunAttempted){warmSun();return}
 if(launchScale&&goodFrames>=3&&lastT){
  launchSeconds+=Math.min(1,(now-lastT)/1000);
  if(++launchFrames>=10){
   if(bootProfile.direct&&!bootProfile.lite){finishLaunch();return}
   launchScale=false;
   if(opt.adaptive&&launchSeconds>.32)scale=.61;
   fit()
  }
 }
 let real=lastT?(now-lastT)/1000:0,dt=clamp(real,0,.085);lastT=now;
 if(!opt.freeze)globalTime+=dt;
 if(playing){
 progress+=dt/duration;
 if(progress>=1){
  select(index+1,progress-1,true);
  if(autoLight&&(index>=22||index===0))setLight(index?skies[index-16]:0,true)
 }
 }else if(walker)walkTick(real);else if(free)fly(dt);
 if(launchScale){
  try{render(...view(),globalTime)}catch(e){recover(e.message);return}
 }else render(...view(),globalTime);
 const fence=G.fenceSync(G.SYNC_GPU_COMMANDS_COMPLETE,0);
 if(fence)flight.push(fence);
 if(goodFrames<3){
  try{checkStartup()}catch(e){recover(e.message);return}
  if(failed)return;
  if(++goodFrames===3){
   pending(false);stageName='描画中';
   try{sessionStorage.removeItem(startupKey+'-last')}catch(_){}
  }
 }

 if(!body.classList.contains('sleep'))$('segments').children[index].lastChild.style.transform='scaleX('+progress+')';
 if(audible)audio.refresh(previous.eye,globalTime);
 if(real>0)report(real);
 requestAnimationFrame(loop)
}
// Fixed-clock interface for comparisons, testing and frame export.
function show(i=0,t=0,n=1,light=0,u=0){
 opt.light=light;history=0;
 for(let j=0;j<n;j++)shot(i,u,t);
 return {count:worldCount(),submitted,drawnFine,calls,towers,trees,rendered,W,H,err:G.getError()}
}
function attachScene(){
 window.demo={show,render,resize,opt,shots,pose,shot,stats:()=>({district:hasDistrict(),skippedFX:skippedFX.slice(),direct:bootProfile.direct,daylight:!!daylight&&opt.directSun,memory:memoryStats(),compat:bootProfile.compat,lite:bootProfile.lite,meadow:{...meadow.stats,mode:meadowMode(),visible:meadow.visible,calls:meadow.calls},floor:{...understory.stats,mode:floorMode(),visible:understory.visible,calls:understory.calls},fans:{...fans.stats,mode:fanMode(),visible:fans.visible,calls:fans.calls,projections:fans.projections},tree:{...timber.stats,mode:arborMode(),draws:timber.draws,visible:timber.visible},shore:{mode:fringeMode(),triangles:shoreScene.visible,objects:shoreScene.floats,stamps:shoreScene.stamps},falls:{mode:fallsMode(),draws:spillway.draws,triangles:spillway.triangles,drops:spillway.drops},aerial:{mode:aerial.mode,car:aerial.car,motes:aerial.motes,falls:aerial.falls,spray:aerial.spray},moisture:{mode:wetMode(),resolve:wetGlass.active,reflection:wetGlass.mirrored,car:wetGlass.car},interior:{...interiorMesh.stats,mode:interiorMode(),draws:interiorMesh.calls,visible:interiorMesh.triangles},cabin:cabinMode(),canopy:{...canopyStats,mode:canopyMode(),features:windMode()},pocket:{...pocketStats,mode:localMode(),debug:opt.lightDebug},works:{...works.stats,active:useWorks(),draws:works.calls,drawn:works.triangles},ivyVisible,ivyPasses,closeMode:closeMode(),organic:opt.organic,aging:opt.pbr&&opt.aging,patinaGain:opt.patinaGain,ruins:opt.dense&&opt.ruins,structure:{...stats80},grove:opt.dense&&opt.grove,growthCount,count:worldCount(),submitted,drawnFine,calls,towers,trees,rendered,ready,index,frameNo,playing,free,progress,W,H,fp,gi:opt.gi,indirect:opt.indirect,tide:opt.tide,pbr:opt.pbr,waterClock,openPixels,sky:opt.sky,cast:opt.cast,veil:opt.veil,thunder:opt.thunder,cloudKey,runner:walker&&{id:walker.id,pos:[walker.x,walker.y,walker.z],grounded:walker.grounded,speed:Math.hypot(walker.vx,walker.vz)},eye:previous?.eye,glError:G.getError()})};
 if(manual){resize(innerWidth,innerHeight);return}
 index=(clamp(entry|0,1,paths.length)-1);
 opt.light=params.has('light')?clamp(Number(params.get('light'))|0,0,4):skies[index-16]||0;
 if(params.has('still'))playing=false;if(params.has('compare'))opt.compare=true;
 if(params.has('clean'))body.classList.add('hidden');
 body.classList.toggle('compat',bootProfile.direct);
 $('compatInfo').hidden=!bootProfile.compat;
 $('dayControls').hidden=!bootProfile.direct||bootProfile.compat;
 $('postNote').hidden=bootProfile.direct;
 $('profile').textContent=profileName();
 if(bootProfile.direct&&!bootProfile.lite){
  $('dayNote').textContent=$('finishCheck').checked?'日射と影のあとに質感を追加します。':'v0.26.4 相当の標準描画です。'
 }
 $('bounceRow').hidden=!directGrid;
 $('bounceToggle').disabled=!daylight;
 if(bootProfile.compat&&params.has('recovered')){
  $('fxNote').hidden=false;
  $('fxNote').textContent='起動中に GPU 接続が切れたため、互換モードで復帰しました。'+
   (contextTries>1?'（WebGL 2 の取得 '+contextTries+' 回目）':'')+(firstFailure?'\n'+firstFailure:'')
 }
 $('qualityNote').hidden=!bootProfile.lite||bootProfile.compat;
 press($('sunToggle'),opt.directSun);
 if(index>=38&&index<42)opt.dense=true;
 if(!bootProfile.direct&&params.has('indirect')){opt.gi=true;opt.indirect=true}
 fit();makeControls();bindInput();
 if(params.has('fps'))startWalk(clamp(Number(params.get('fps'))|0,1,4)-1,false,false);
}
// Keep the menu usable even when WebGL or persistent storage is blocked.
// Never rebuild in a context that has already lost its resources.
const launch=$('launch'),startupKey='emberline-0265-starting';
let warming=false,stageName='起動設定',lastError='',contextTries=0,contextStatus='',rescueTimer=0;
// Read the original failure once, before the new document can overwrite it.
// The short URL fallback contains only the app's stage and frame counters.
const firstFailure=(()=>{
 if(!params.has('recovered'))return '';
 try{
  const saved=sessionStorage.getItem(startupKey+'-origin');
  if(saved&&saved===params.get('from'))return sessionStorage.getItem(startupKey+'-last')||saved
 }catch(_){}
 return (params.get('from')||'').slice(0,140)
})();
async function acquireDevice(){
 // A GPU process reset can outlast the navigation. Retry only null
 // contexts and do not generate any city resources until one succeeds.
 const waits=params.has('recovered')?[0,600,1400,2600,4000]:[0,500,1300];
 for(const wait of waits){
  const label=wait?'GPU の復帰待ち　'+(contextTries+1)+' / '+waits.length:'描画デバイス';
  markStage(label,1);
  if(wait)await new Promise(resolve=>setTimeout(resolve,wait));
  if(failed)return;
  contextTries++;
  G=requestContext();
  if(G)return
 }
 stageName='描画デバイス';
 throw Error('WebGL 2 を開始できません。'+contextTries+' 回試行しました。')
}
function profileName(){
 return bootProfile.compat?'互換':(bootProfile.lite?'軽量':'標準')+(bootProfile.direct?'':'・精細照明')
}
function markStage(label,percent){
 stageName=label;
 $('status').textContent=profileName()+'　'+label+'　'+percent+'%';
 $('loadbar').firstChild.style.width=percent+'%'
}
function describeFailure(message){
 const profile=profileName();
 return ['EMBERLINE 0.26.6　'+profile+'　'+stageName,
  '描画 '+W+' × '+H+'　完了 '+goodFrames+' フレーム',message].join('\n')
}
function showReason(text){
 $('diagnosis').hidden=false;$('reason').textContent=text
}
let launched=false,failed=false,goodFrames=0,entry=23;
function pending(value){
 try{
  if(value===undefined)return localStorage.getItem(startupKey)==='1';
  if(value)localStorage.setItem(startupKey,'1');else localStorage.removeItem(startupKey)
 }catch(_){return false}
}
function recover(message){
 if(failed)return;
 const rescue=!manual&&!bootProfile.compat&&(launchScale||warming)&&
  !!G&&(G.isContextLost()||message==='GPU との接続が切れました。');
 failed=true;pending(true);ready=false;playing=false;warming=false;
 const diagnostic=describeFailure(message)+(!G&&contextStatus?'\n'+contextStatus:'');
 lastError=firstFailure?'最初の停止\n'+firstFailure+'\n互換での再試行\n'+diagnostic:diagnostic;
 showReason(lastError);$('diagnosis').open=true;
 try{sessionStorage.setItem(startupKey+'-last',lastError)}catch(_){}
 body.classList.remove('panel','hidden','sleep');
 if(document.pointerLockElement)document.exitPointerLock();
 $('panel').hidden=true;body.classList.add('loading');launch.hidden=false;
 const text=message.length>105?'起動中にエラーが発生しました。':message;
 $('notice').textContent=!G?'WebGL 2 を取得できませんでした。少し待ってから軽量で再起動してください。':
  text+'　'+stageName+' で停止。'+(bootProfile.compat?'少し待ってから再起動してください。':'互換では影と間接光を省きます。');
 $('compat').textContent=bootProfile.compat?'起動画面へ':'互換で再起動';
 $('finishStart').hidden=true;
 $('lite').hidden=false;$('lite').textContent='軽量で再起動';$('standard').hidden=true;
 // A lost context invalidates every object. Start a fresh document once,
 // never loop if compatibility itself fails. Leave the menu usable meanwhile.
 if(rescue){
  $('notice').textContent=stageName+' で GPU 接続が切れました。互換で開き直します。';
  rescueTimer=setTimeout(()=>restart(true,true,true),850)
 }
}
function restart(lite,compat=false,recovered=false){
 clearTimeout(rescueTimer);
 const url=new URL(location.href);
 url.search='';
 if(lite){
  if(recovered){
   const origin=describeFailure('GPU との接続が切れました。').slice(0,140);
   url.searchParams.set('recovered','1');url.searchParams.set('from',origin);
   try{sessionStorage.setItem(startupKey+'-origin',origin)}catch(_){}
  }
  if(previous||params.has('light'))url.searchParams.set('light',String(opt.light));
  url.searchParams.set(compat?'compat':'safe','1');url.searchParams.set('view',String(entry));
  // Force a new document even when the failing URL was itself a safe retry.
  url.searchParams.set('retry',String(Date.now()));pending(false)
 }
 location.replace(url.href)
}
function checkStartup(){
 if(failed)return;
 if(G){
  const err=G.getError();
  if(err===G.OUT_OF_MEMORY)throw Object.assign(Error('GPU メモリが不足しました。'),{glCode:err});
  if(G.isContextLost()||err===G.CONTEXT_LOST_WEBGL)throw Error('GPU との接続が切れました。');
  if(err!==G.NO_ERROR)throw Object.assign(Error('描画エラー　WebGL 0x'+err.toString(16)),{glCode:err})
 }
}
function choose(node){
 for(const b of launch.querySelectorAll('[data-view]'))press(b,b===node);
 entry=Number(node.dataset.view);$('plate').src=node.querySelector('img').src
}
function chooseProfile(lite,compat=params.has('compat')){
 bootProfile.compat=compat;lite=lite||compat;bootProfile.lite=lite;
 // Fixed-clock exports keep their historical renderer. Normal launches
 // share a small render graph; the city's density is independent of it.
 bootProfile.direct=compat||(!params.has('studio')&&(!manual||lite||params.has('direct')));
 opt.directSun=bootProfile.direct&&!compat;
 // Compact lighting consumes packed water, independently of the city finish.
 opt.flowLook=bootProfile.direct?(params.has('base265')?0:lite?1:2):0;
 // Preserve the fixed-clock review interface; interactive modes only opt
 // into history and bloom through their settings after startup.
 opt.bloom=opt.taa=manual&&!bootProfile.direct;
 if(bootProfile.direct)Object.assign(opt,{gi:!lite&&!params.has('nogi'),reflections:false,volume:false,fringe:0});
 if(compat)opt.lod=2;
 opt.quality=lite?0:params.has('q')?clamp(Number(params.get('q'))|0,0,2):1;
 opt.adaptive=!params.has('q');opt.contact=opt.quality>0
}
// WebGL commands are asynchronous. Yield to the browser between groups
// and wait for the previous GPU work without a blocking finish/readback.
const nextPaint=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve()));
async function drainGPU(){
 if(failed)return;
 checkStartup();
 const fence=G.fenceSync(G.SYNC_GPU_COMMANDS_COMPLETE,0);
 if(!fence)throw Error('GPU の完了通知を作成できませんでした。');
 G.flush();
 try{
  let waits=0;
  do{
   await nextPaint();
   if(failed)return;
   const result=G.clientWaitSync(fence,0,0);
   if(result===G.WAIT_FAILED){checkStartup();throw Error('GPU の完了確認に失敗しました。')}
   if(result===G.CONDITION_SATISFIED||result===G.ALREADY_SIGNALED)break;
   if(!document.hidden&&++waits>3600)throw Error('GPU が応答しません。')
  }while(!failed)
 }finally{if(!G.isContextLost())G.deleteSync(fence)}
 checkStartup()
}
async function runStages(work,showProgress){
 let step=0;
 // Throw the fence's error back into the generating pass. Only
 // effectResult can recover it. All other passes propagate to loadCity.
 let job=work.next();
 while(!job.done){
  if(showProgress)markStage(job.value,Math.min(98,81+ ++step));
  else stageName=job.value;
  try{await drainGPU()}catch(e){job=work.throw(e);continue}
  if(failed)return;
  job=work.next()
 }
}
function toggleDistrict(){
 if(!district.ready||warming)return;
 if(!opt.directSun){notify('日射と影をオンにしてください');return}
 opt.finishDetail=!opt.finishDetail;
 press($('finishToggle'),opt.finishDetail);syncFlow();
 notify(opt.finishDetail?'質感・水面・空　オン':'質感・水面・空　オフ',1200)
}
// Complete and display the known-good daylight frame first. This optional
// step has its own error path, separate from GI / directional shadows.
async function warmDistrict(){
 if(!directGrid||!$('finishCheck').checked)return;
 try{
  await runStages(prepareDistrict(),false);
  if(failed)return;
  await runStages(frameSteps(...view(),globalTime,true),false);
  if(failed)return;
  stageName='質感と水面の合成';await drainGPU();
  if(failed)return;
  $('districtTools').hidden=false;press($('finishToggle'),true);syncFlow();
  $('dayNote').textContent='カットを選ぶと時間が止まります。B で v0.26.4 と比較、T で時間を再開します。'
 }catch(e){
  if(failed)return;
  if(G.isContextLost()){recover('GPU との接続が切れました。');return}
  releaseDistrict();
  $('dayNote').textContent='v0.26.4 相当の標準描画を続けます。';
  $('fxNote').hidden=false;
  $('fxNote').textContent='追加描画を省略しました。'+e.message;
  notify('質感の追加を省き、標準で続けます。',4200)
 }
}
let sunAttempted=false;
async function warmSun(){
 sunAttempted=warming=true;
 try{
  await runStages(prepareDaylight(),false);
  if(failed)return;
  if(bootProfile.lite){
   stageName='日射の合成';
   render(...view(),globalTime);
   await drainGPU()
  }else{
   // The first standard-distance frame streams in more city pages.
   await runStages(frameSteps(...view(),globalTime,true),false);
   if(failed)return;
   await drainGPU()
  }
  if(failed)return;
  $('bounceToggle').disabled=!directGrid;
  await warmDistrict()
 }catch(e){
  if(failed)return;
  if(G.isContextLost()){recover('GPU との接続が切れました。');return}
  if(daylight)G.deleteProgram(daylight.p);
  if(directGrid?.tex)G.deleteTexture(directGrid.tex);
  directGrid=null;opt.gi=false;$('bounceRow').hidden=true;
  daylight=null;opt.directSun=false;
  for(const map of cascades)destroy(map);
  cascades.length=0;
  $('sunToggle').disabled=true;press($('sunToggle'),false);
  $('fxNote').hidden=false;
  $('fxNote').textContent='日射の追加を停止しました。'+e.message;
  notify('簡易照明で続けます。設定に詳細を表示しました。',4500)
 }finally{
  warming=false;
  if(!failed){
   stageName='描画中';lastT=0;
   if(resizeQueued){resizeQueued=false;fit()}
   requestAnimationFrame(loop)
  }
 }
}
async function firstFrame(){
 warming=true;
 await runStages(frameSteps(...view(),globalTime,true),true);
 if(failed)return;
 markStage('画面出力',99);
 await drainGPU();if(failed)return;
 goodFrames=1;warming=false;ready=true;lastT=0;stageName='描画開始';
 if(resizeQueued){resizeQueued=false;fit()}
 markStage('描画開始',100);
 body.classList.remove('loading');awake();
 if(bootProfile.compat&&params.has('recovered'))notify('GPU 接続が切れたため、同じ地点を互換モードで開きました。',6500);
 if(skippedFX.length)notify(skippedFX.join('、')+' を省いて起動しました。詳細は設定画面へ。',6000);
 setTimeout(()=>{$('boot').hidden=true},1000);
 requestAnimationFrame(loop)
}
async function loadCity(lite,compat=false){
 if(failed){restart(true,compat);return}
 if(launched)return;
 launched=true;pending(true);chooseProfile(lite,compat);launch.hidden=true;
 let step=0;
 try{
  await acquireDevice();
  if(failed)return;
  for(const name of bootSteps()){
   if(failed)return;
   checkStartup();
   markStage(name,Math.min(78,++step*(bootProfile.direct?6:3)));
   // Drain heavy uploads before the next large allocation.
   if(G&&['樹冠と光の伝播','樹皮と林床','幹と林床','草花と群生','草花'].includes(name)){
    await drainGPU();if(failed)return
   }
   await nextPaint();if(failed)return
  }
  checkStartup();markStage('描画サイズ',79);attachScene();
  await drainGPU();if(failed)return;
  markStage('最初の光と影',81);
  await firstFrame()
 }catch(err){recover(err.message||String(err))}
}
function init(){
 if(manual){
  chooseProfile(params.has('safe'));launch.hidden=true;
  for(const stage of bootSteps())checkStartup();
  if(opt.directSun){
   opt.light=clamp(+params.get('light')|0,0,4);
   consume(prepareDaylight());
   if(directGrid&&!params.has('base264'))consume(prepareDistrict())
  }
  attachScene();return
 }
 for(const b of launch.querySelectorAll('[data-view]'))b.onclick=()=>choose(b);
 choose(launch.querySelector('[data-view]'));
 $('finishCheck').checked=!params.has('base264');
 $('finishStart').hidden=params.has('studio');
 $('finishToggle').onclick=toggleDistrict;
 $('compat').onclick=()=>failed&&bootProfile.compat?restart(false):loadCity(true,true);
 $('lite').onclick=()=>loadCity(true);$('standard').onclick=()=>loadCity(false);
 $('toStart').onclick=()=>restart(false);
 $('sunToggle').onclick=()=>{
  if(warming)return;
  opt.directSun=!opt.directSun;history=0;press($('sunToggle'),opt.directSun);
  $('bounceToggle').disabled=!opt.directSun||!daylight;
  $('finishToggle').disabled=!opt.directSun;syncFlow()
 };
 $('bounceToggle').onclick=toggleGI;
 $('studio').onclick=()=>{
  const url=new URL(location.href);
  url.search='?'+(bootProfile.lite?'safe=1':'start=full')+'&studio=1&view='+(index+1)+'&light='+opt.light;
  pending(false);
  location.replace(url.href)
 };
 canvas.addEventListener('webglcontextcreationerror',e=>{contextStatus=(e.statusMessage||'').slice(0,180)});
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();recover('GPU との接続が切れました。')});
 window.addEventListener('error',e=>{if(launched&&(launchScale||warming))recover(e.message||'起動が中断されました。')});
 if(pending()){
  // An interrupted full renderer must not be selected by the normal
  // launch buttons if the failed URL still contains its opt-in flag.
  params.delete('studio');$('finishCheck').checked=false;$('finishStart').hidden=false;
  $('notice').textContent='前回は起動が完了しませんでした。「互換で始める」をお試しください。';
  try{const msg=sessionStorage.getItem(startupKey+'-last');if(msg)showReason(msg)}catch(_){}
  return
 }
 if(['compat','safe','q','view','fps','start'].some(key=>params.has(key))){
  entry=Number(params.get('view'))||23;
  loadCity(params.has('safe')||params.get('start')==='light'||(!params.has('q')&&mobile&&params.get('start')!=='full'),params.has('compat'))
 }
}
if(manual)init();else requestAnimationFrame(()=>requestAnimationFrame(init));

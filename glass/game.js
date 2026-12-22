'use strict';
const $=q=>document.querySelector(q), stage=$('#stage'), layer=$('#layer'), scene=$('#scene');
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const edition='0.5.2',key='summer.back.glass.',temp={};
let storageOK=true;
function read(k,fallback=null){
 if(Object.hasOwn(temp,k)&&!storageOK)return structuredClone(temp[k]);
 let raw;try{raw=localStorage.getItem(key+k)}catch{storageOK=false}
 try{return JSON.parse(raw??'null')??(Object.hasOwn(temp,k)?structuredClone(temp[k]):fallback)}
 catch{return fallback}
}
function write(k,data){
 const value=JSON.stringify(data);
 temp[k]=JSON.parse(value);
 try{localStorage.setItem(key+k,value)}catch{storageOK=false}
}
const pref={bg:42,fx:52,air:50,speed:28,pace:50,amount:78,marks:true,cinema:true,motion:true,mode:'tape',glass:'tide',mute:false};
const rawPref=read('settings')||{},rawGallery=read('gallery')||{};
if(['tide','frost','solid'].includes(rawPref.glass))pref.glass=rawPref.glass;
for(const [k,v] of Object.entries(pref)){
 const current=rawPref[k];
 if(typeof v==='boolean'&&typeof current==='boolean'||k==='mode'&&['tape','ccd','clean'].includes(current))pref[k]=current;
 if(typeof v==='number'&&Number.isFinite(current))pref[k]=Math.min(k==='speed'?80:100,Math.max(0,Math.round(current)))
}
const known=(keys,dict)=>Array.isArray(keys)?[...new Set(keys.filter(k=>typeof k==='string'&&Object.hasOwn(dict,k)))]:[];
const collection={art:['cover',...known(rawGallery.art,artList).filter(k=>k!=='cover')],end:known(rawGallery.end,endings)};
const blank=(lap=1,carry=false)=>({v:3,revision:5,memory:memoryOf({carry}),id:'start',i:0,lap,carry,f:carry?{plane:true}:{},history:[],time:Date.now()});
let s=blank(), page='home', tip=false, auto=false, mute=!!pref.mute, popup=null, modal='', hidden=false;
let advanceTimer, typer=null, complete=null, splashTimer, toastTimer, preview=null, soundReady=false;
// 剧本只读取这一轮的选择与上轮留下的信。逐字显示和普通翻页可以复用同一份场景。
let liveFrame,liveKey;
function liveBook(){
 const key=JSON.stringify([s.f,s.memory,s.carry,s.lap,s.echo,s.legacyEnding,s.id==='morning'?s.i:null]);
 if(key!==liveKey||!liveFrame){liveFrame=story(s);liveKey=key}
 return liveFrame
}
const now=()=>liveBook()[s.id];
const sound={}, soundPaths=['click','chime','rewind','tape','sea','sms','fan','bell','keys','knock','paper','shutter','cycle','pencil','horn'];
const timbre={click:.19,chime:.44,rewind:.52,tape:.54,sea:.64,sms:.58,fan:.52,bell:.45,keys:.28,knock:.42,paper:.44,shutter:.41,cycle:.38,pencil:.46,horn:.27};
let playing='',fadeId,previousPreview=false,mixStamp='',musicScene='',tuning=null;
const beds={summer:['cicadas',.235],school:['schoolyard',.23],winter:['air',.17],dream:['air',.118],airplay:['air',.138],after:['jetty',.10]};
const radioSounds=frequencies.map(station=>station.sound);
const bedIds=['cicadas','schoolyard','air','jetty','static','inband'];
const retryCount=new Map();
let audioGoals={},mixVersion=0;
const wanted=a=>a.isClip?EchoDeck.current===a.song||a===WinterDesk.current:a.loop&&audioGoals[a.song]>0;
const audible=a=>!!a&&!a.paused&&a.readyState>=2&&a.started;
const demoKey=k=>k==='summer'?'_start':'_start_'+k;
const playableLead=k=>k==='summer'?openingAudio:leadIns[k];
const hasLead=k=>audible(sound[demoKey(k)])&&sound[demoKey(k)].volume>.002;
function audioSource(name){
 if(name==='_start')return openingAudio;
 if(name.startsWith('_start_'))return leadIns[name.slice(7)];
 if(soundPaths.includes(name)&&leadIns[name])return leadIns[name];
 return soundSrc(name)
}
function beginLoad(a){
 clearTimeout(a.retry);a.retry=0;a.started=false;
 a.src=audioSource(a.song);
}
function manualRetry(a){
 if(document.hidden||!wanted(a))return;
 retryCount.delete(a.song);a.blocked=false;
 if(a.error||(!a.paused&&a.readyState<2))beginLoad(a);
 if(a.loop)music(playing,true);else playAudio(a)
}
function requestAudio(a){
 if(!wanted(a)||document.hidden||a.song.startsWith('_start')||a.blocked)return;
 a.blocked=true;
 // 某一层环境声还在下载，不能让它遮住正在演奏的主曲。
 if(a.isBed&&!radioSounds.includes(a.song))return;
 Bank.audioAlert(a.song,()=>manualRetry(a),hasLead(a.song));setMini()
}
function broken(a){
 const k=a.song;
 if(a.retry||!wanted(a)||document.hidden)return;
 const count=retryCount.get(k)||0;
 if(count>=2)return requestAudio(a);
 retryCount.set(k,count+1);
 a.retry=setTimeout(()=>{
  a.retry=0;if(!wanted(a)||document.hidden)return;
  beginLoad(a);playAudio(a)
 },400+count*920)
}
function aud(name,warm=false){
 if(!sound[name]){
  const a=new Audio();
  a.song=name;a.started=false;a.isBed=bedIds.includes(name);
  if(!Bank.local&&!name.startsWith('_start')&&!(soundPaths.includes(name)&&leadIns[name]))a.crossOrigin='anonymous';
  a.loop=Object.hasOwn(tracks,name)||a.isBed||radioSounds.includes(name)||name.startsWith('_start');
  a.preload=warm?'auto':'none';a.volume=0;
  a.addEventListener('playing',()=>{
   a.started=true;a.lastTick=performance.now();a.lastTime=a.currentTime;
   a.blocked=false;retryCount.delete(name);Bank.clearAudio(name);if(name===playing||name===demoKey(playing))setMini();
   if(document.hidden||a.loop&&!wanted(a)&&!a.volume)a.pause()
  });
  a.addEventListener('pause',()=>{if(a.paused)a.started=false});
  a.addEventListener('waiting',()=>{a.started=false});
  a.addEventListener('error',()=>broken(a));
  sound[name]=a;beginLoad(a)
 }
 const a=sound[name];
 if(warm&&a.preload!=='auto')a.preload='auto';
 return a
}
function playAudio(a){
 if(document.hidden)return;
 if(a.error)return broken(a);
 if(a.paused){a.started=false;a.lastTick=performance.now();a.lastTime=a.currentTime}
 const token=a.tries=(a.tries||0)+1;
 const failed=e=>{
  if(a.tries!==token||document.hidden||!wanted(a))return;
  if(e.name==='NotAllowedError')requestAudio(a);
  else if(e.name!=='AbortError'||a.paused)broken(a)
 };
 try{a.play()?.catch(failed)}catch(e){failed(e)}
}
function primeSong(name){
 if(!name||mute||!pref.bg||document.hidden||!Object.hasOwn(tracks,name))return;
 if(playableLead(name))aud(demoKey(name),true);
 aud(name,true)
}
function primeHome(){
 if(Bank.small()&&openingAudio){if(!mute&&pref.bg)aud('_start',true);return}
 primeSong('summer');
 const resume=autoSlot();
 if(resume&&!Bank.small())primeSong(story(resume)[resume.id]?.music)
}

function fx(name='click',rate=1,level=1){
 if(mute||!soundReady||!pref.fx||!soundPaths.includes(name)||document.hidden)return;
 const a=aud(name);a.volume=Math.min(1,(pref.fx/52)*timbre[name]*level);
 a.playbackRate=rate;a.preservesPitch=false;a.currentTime=0;playAudio(a);
 clearTimeout(a.late);if(a.readyState<2)a.late=setTimeout(()=>{if(!a.started){a.pause();a.preload='auto'}},520)
}
function handover(target,key,duration){
 const serial=++mixVersion,leadKey=demoKey(key);
 cancelAnimationFrame(fadeId);
 const next=sound[key],intro=target[key]&&playableLead(key)?aud(leadKey,true):null;
 const old=Object.values(sound).filter(a=>a.loop&&!a.isBed&&a!==next&&audible(a)&&a.volume>.002);
 const hold=old.length&&!!target[key];
 const early=!!(intro&&!intro.error&&!audible(next)&&(next.readyState<3||!intro.paused));
 if(early){
  if(intro.paused&&intro.ended)intro.currentTime=0;
  target[leadKey]=target[key]
 }
 audioGoals=target;
 for(const [k,a] of Object.entries(sound)){
  if(!wanted(a)){
   if(a.blocked){Bank.clearAudio(k);a.blocked=false}
   continue
  }
  if(a.loop&&(a.paused||a.error)){
   if(a.paused)a.volume=0;
   playAudio(a)
  }
 }
 if(!target[key])duration=Math.min(110,duration);
 const layers=Object.values(sound).filter(a=>a.loop&&(!a.paused||wanted(a)));
 const incoming=!!target[key]&&(hold||early);
 let began=0,matched=false,levels=null,previewBegan=0,previewLevels;
 const apply=(a,v)=>{a.volume=Math.min(1,Math.max(0,v))};
 function ramp(since,t,ms,from,waiting){
  const w=Math.max(0,Math.min(1,(t-since)/ms)),s=w*w*(3-2*w);
  layers.forEach((a,i)=>{
   const end=waiting&&a===next?0:target[a.song]||0;
   apply(a,from[i]+(end-from[i])*s);
   if(w>=1&&!end&&!wanted(a)&&!a.paused)a.pause()
  });
  return w<1
 }
 function tick(t){
  if(mixVersion!==serial||document.hidden)return;
  if(!began){
   // 等到媒体有可寻址的声音，再把整曲对准当前乐句。缓冲期间只播一种前奏。
   let waitingForBeat=false;
   if(early&&audible(intro)&&!matched){
    // 只修正对 32 kHz CBR 正片的跳转。起点同步或播放本地 WAV 时不移动游标。
    const at=intro.currentTime+1152/32000;
    if(Math.abs(next.currentTime-intro.currentTime)<.016&&audible(next))matched=true;
    else{
     waitingForBeat=true;
     const parts=next.buffered;
     for(let i=0;i<parts.length;i++)if(parts.start(i)<=at&&parts.end(i)>at+.22&&next.readyState>=2){
      matched=true;
      try{next.currentTime=at}catch{}
      break
     }
    }
   }
   if(incoming&&(waitingForBeat||!audible(next)||next.seeking||!next.currentTime)){
    if(early&&audible(intro)){
     if(!previewBegan){previewBegan=t;previewLevels=layers.map(a=>a.volume)}
     ramp(previewBegan,t,hold?240:65,previewLevels,true);
    }else{
     for(const a of layers){
      if(a===next||a===intro&&early||old.includes(a))continue;
      if(a.isBed&&wanted(a))apply(a,target[a.song]);
      else if(!wanted(a)){apply(a,0);a.pause()}
     }
    }
    fadeId=requestAnimationFrame(tick);return
   }
   if(early){delete audioGoals[leadKey];duration=matched?118:290}
   if(!hold&&!early)duration=Math.min(duration,180);
   began=t;levels=layers.map(a=>a.volume)
  }
  if(ramp(began,t,duration,levels,false))fadeId=requestAnimationFrame(tick)
 }
 fadeId=requestAnimationFrame(tick)
}
function music(name,force=false){
 if(!soundReady||!name)return;
 const inGame=page==='play'&&!preview,loc=inGame?s.id:'',n=inGame?now():null;
 const nearBay=['retouch','bay','restore','draft','lowtide','last','answer'].includes(loc);
 const hushed=['shoes','spill','break','answer'].includes(loc);
 const roomNight=['dorm','signal','read','qq','print','printagain'].includes(loc);
 const [kind,gain]=nearBay?['jetty',.225]:roomNight?['air',.16]:beds[name]||beds.winter;
 const dial=tuning!==null&&inGame;
 const selected=inGame&&(dial?stationAt(s.progress||915).sound:n.station);
 const level=preview?1:hushed?.19:loc==='office'||loc==='meeting'?.50:1;
 const hiss=dial?(.018+.19*(1-tuning)):0;
 const bg=(mute||homePause||albumMuted?0:pref.bg/100)*(dial?tuning:level)*EchoDeck.duck*(WinterDesk.current?.105:1);
 const amb=(mute||preview?0:gain*(pref.air/50))*(dial?.2:1)*EchoDeck.duck*(WinterDesk.current?.105:1);
 const target={[name]:selected?0:bg,[kind]:amb,static:mute?0:hiss*(pref.fx/52)};
 if(selected)target[selected]=mute||albumMuted?0:dial?Math.min(.68,(pref.bg/100)*(.06+tuning*.86)):Math.min(.72,bg*.96);
 const sync=!selected&&!dial&&name==='airplay'&&sound.inband&&!sound.inband.paused&&playing==='airplay';
 if(sync){try{aud('airplay').currentTime=sound.inband.currentTime}catch{}}
 if(dial&&playing!=='airplay'){aud('airplay').preload='auto';aud('inband').currentTime=0}
 const same=playing===name,ident=JSON.stringify(target);
 if(!force&&same&&ident===mixStamp)return;
 mixStamp=ident;previousPreview=!!preview;musicScene=loc;playing=name;
 for(const [k,v] of Object.entries(target))if(v>0)aud(k,true);
 handover(target,selected||name,dial?145:force?115:sync?670:selected?510:hushed?570:1150)
}
function theme(){music(preview||(page==='home'?Object.keys(tracks)[trackID]:tuning!==null?'airplay':now().music))}
function enableSound(){
 if(!soundReady){soundReady=true;theme();setMini();return}
 if(mute||document.hidden)return;
 for(const a of Object.values(sound)){
  if(wanted(a)&&a.paused&&!a.error&&!a.retry){playAudio(a)}
 }
}
setInterval(()=>{
 if(!soundReady||document.hidden||mute)return;
 const stamp=performance.now();
 for(const a of Object.values(sound)){
  if(!wanted(a)||a.blocked||a.retry)continue;
  if(a.error){broken(a);continue}
  if(a.paused){playAudio(a);continue}
  if(a.currentTime!==a.lastTime){a.lastTime=a.currentTime;a.lastTick=stamp}
  else if(stamp-a.lastTick>(hasLead(a.song)?25000:8500)){a.lastTick=stamp;requestAudio(a)}
 }
},1300);
function allMute(){mute=!mute;pref.mute=mute;write('settings',pref);if(mute)for(const o of Object.values(sound))if(!o.loop&&!o.isClip)o.pause();EchoDeck.volume();WinterDesk.volume();music(playing,true)}

function notify(t){
 const el=$('#toast');el.textContent=t;el.classList.add('on');clearTimeout(toastTimer);
 toastTimer=setTimeout(()=>el.classList.remove('on'),2300);
}
function remember(type,id){
 if(!collection[type].includes(id)){collection[type].push(id);write('gallery',collection)}
}
let currentArt='',currentShot='',currentLine='',lastUI='',coming='',resumeFrom='',choiceTimer=0;
function backdrop(name,why=''){
 if(currentArt===name&&scene.lastElementChild?.dataset.name===name)return false;
 const frame=Bank.get(name);if(!frame)throw Error('画面没有就绪 '+name);
 const priorName=currentArt;
 currentArt=name;frame.className='bg';frame.dataset.name=name;frame.alt='';frame.style.cssText='';
 const cut=Motion.still()?10:[priorName,name].includes('redsea')?1950:name==='glass'?780:name==='bluehour'?2150:pref.cinema?1230:640;
 frame.style.animationDuration=cut+'ms';
 while(scene.children.length>1)scene.firstChild.remove();
 scene.append(frame);
 const prior=scene.firstElementChild;
 if(prior!==frame)setTimeout(()=>{if(scene.lastElementChild===frame&&prior!==frame)prior.remove()},cut+220);
 return true
}
const btn=(label,doIt,css='',extra='')=>'<button class="'+css+'" data-do="'+doIt+'" '+extra+'>'+label+'</button>';
const flat=(label,action)=>btn(label,action,'flat');
function log(who,text){s.history.push([who,text]);if(s.history.length>1500){s.history.shift();s.paths=s.paths?.filter(p=>--p.index>=0)||[]}}
function save(slot='auto'){
 s.time=Date.now();write(slot,s);
}
function stopType(){
 stopWinding();Motion.pause();
 cancelReveal(true);clearTimeout(advanceTimer);clearTimeout(splashTimer);if(currentCut){currentCut.cancel();currentCut=null}if(inDreamCut){window.Signal?.calm();inDreamCut=false}
}
const ic=i=>'<i aria-hidden="true" class="ico i'+i+'"></i>';

const faces={rest:'endRest',art:'endArt',exam:'endExam',together:'endFriends',meta:'endMeta',honors:'poster',edition:'portrait',daybreak:'room',address:'corridor',fifth:'endFriends',waiting:'dorm',commute:'bus',lamp:'window',change:'shop',letters:'classroom',frequency:'booth',distance:'towers'};
const followEnd=k=>!['rest','meta'].includes(k);

window.Signal?.mount($('#signal'));
function effect(){
 const dream=page==='play'&&now().ch===4;document.documentElement.classList.toggle('still',!pref.motion);
 window.Signal?.set({mode:pref.mode,amount:dream?Math.min(100,Math.round(pref.amount*1.22)):pref.amount,motion:pref.motion,dream,scene:page==='play'?s.id:''});
 window.FilmGlass?.set(currentArt,pref,dream)
}
const seenRaw=read('seen',[]),seenLines=new Set(Array.isArray(seenRaw)?seenRaw.filter(x=>typeof x==='string'&&x.length<500).slice(-2500):[]);
function markSeen(){
 if(page!=='play'||popup)return;
 let line=now().lines[s.i];
 if(line&&!seenLines.has(line)){seenLines.add(line);write('seen',[...seenLines])}
}
let skipTimer;
function stopFast(){clearTimeout(skipTimer);skipTimer=0}
function fastRead(){
 stopFast();
 if(Bank.busy||modal||hidden||page!=='play')return;
 // 一次按下只做一件事。显字中按住不连发，直到松键再按。
 if(complete||popup||$('.splash'))return action('next');
 if(lastWord()||!$('.textbox'))return;
 const canRun=seenLines.has(now().lines[s.i]);
 action('next');
 if(!canRun)return;
 const repeat=()=>{
  if(modal||hidden||Bank.busy||page!=='play'||lastWord()||popup||$('.splash')||!seenLines.has(now().lines[s.i]))return;
  if(complete)complete();else forward();
  skipTimer=setTimeout(repeat,235)
 };
 skipTimer=setTimeout(repeat,560)
}
let albumMuted=false,homePause=false,albumTab='photos',albumPage=0,viewId='',settingsTab='display',trackID=0;
const tapeSide=()=>s.carry||s.lap>1?'B':'A';
const aqua=(t,action,selected=false)=>btn(t,action,'keycap'+(selected?' selected':''),'aria-pressed="'+selected+'"');
function home(){
 if(!Bank.get('cover')||!Bank.get('title')||!Bank.get('icons'))return Bank.gate(['cover','title','icons'],home);
 const warm=page==='home'&&currentArt==='cover'&&!!stage.querySelector('.intro');
 stopType();pausedLine=null;hidePanel(false);page='home';tip=auto=hidden=false;popup=null;
 tuning=null;currentShot='';currentLine='';lastUI='';
 if(!warm||Motion.still())Motion.clear();
 backdrop('cover');theme();effect();
 if(!warm||!$('#lens').getAnimations?.().length)Motion.reveal('cover',true);
 const old=autoSlot(), action=old?'continue':'new', playLabel=old?'继续游戏':'新的夏天';
 let record='2006 年夏天　南油',side='A';
 if(old){try{const n=story(old)[old.id];record=chapters[n.ch].split('　')[1]+' · '+n.place;side=old.lap>1?'B':'A'}catch{}}
 const sub=(i,t,id)=>btn(ic(i)+t,id,'launcher');
 const lower=(old?sub(0,'新游戏','new'):'')+sub(2,'读档','slots')+sub(3,'相册','gallery')+sub(4,'设置','settings');
 const hero='<div class="brand"><img src="'+Bank.pic('title')+'" alt="夏天的背面"><div class="era">2006 — 2007</div></div>';
 const player='<div class="player chrome"><div class="machine">'+btn('<span class="tapeWell">'+ic(0)+'</span><span class="heroWords"><strong>'+playLabel+'</strong><small><b>'+side+'</b>'+record+'</small></span><span class="playOrb">▶</span>',action,'mainPlay','aria-label="'+(old?'继续游戏':'新的夏天，开始游戏')+'"')+
 '<div class="keygroup">'+lower+'</div></div></div>';
 
 const musicDesk='<div class="deckmini">'+btn(ic(7),'playHome','listenKey','aria-label="播放或暂停音乐"')+
 '<span class="trackTitle">'+miniTitle()+'</span>'+btn('◀◀','prevTrack','','title="上一首" aria-label="上一首"')+btn(!soundReady||mute||homePause||sound[playing]?.blocked?'▶':'Ⅱ','playHome','miniPlay','aria-label="播放或静音"')+btn('▶▶','nextTrack','','aria-label="下一首" title="下一首"')+'</div>';
 stage.innerHTML='<div class="intro'+(warm?' returning':'')+'">'+hero+player+
 '<div class="base">'+musicDesk+editionBadge()+'<div class="baseTools">'+btn('游玩说明','help')+btn('制作信息','credits')+btn(document.fullscreenElement?'退出全屏':'全屏','full')+'</div></div></div>';
}
function changeTrack(offset){
 const seq=Object.keys(tracks);
 trackID=(seq.indexOf(playing)+offset+seq.length)%seq.length;
 mute=homePause=false;pref.mute=false;write('settings',pref);
 music(seq[trackID],true);setMini()
}
function miniTitle(){
 const loading=soundReady&&!mute&&!homePause&&pref.bg>0&&playing&&!sound[playing]?.blocked&&!sound[playing]?.started&&!audible(sound[demoKey(playing)]);
 return (loading?'正在载入 · ':'')+tracks[playing||'summer']
}
function setMini(){
 if(!$('.miniPlay'))return;
 $('.miniPlay').textContent=mute||homePause||!soundReady||sound[playing]?.blocked?'▶':'Ⅱ';$('.trackTitle').textContent=miniTitle()
}
function hud(n){
 
 const where='<div class="transport chrome">'+ic(0)+'<div class="lcdStrip"><span class="side">'+tapeSide()+'</span><i>'+n.date+'</i><span>'+n.place+'</span></div></div>';
 const key=(i,t,id,gold=false)=>btn(ic(i)+t,id,gold?'attn':'');
 return '<header class="hud">'+where+'<div class="tools chrome">'+key(6,'拾物','items')+key(5,'回看','history',mayReply())+key(2,'存读','slots')+key(4,'菜单','pause')+'</div></header>'
}
// 小游戏和场景都从左上角读目标；展开提示只更新这一个控件。
function hintWords(a){
 if(a.kind==='scan')return [a.task,a.hint];
 const photo=a.side==='before';
 return ({
  record:['更正谈话记录','点写错的那一行，从拾物中选一件来说明。改好后递给妈妈，也可以把其他几行都改掉。'],
  spool:['选一段录音留下','点地名试听，或拖动录音条。到要留的地方按暂停，再按“留下”。'],
  album:['拼好给妈妈看的两页','先点左页，再点右页。再点一次可以取下来。排好后按“照这样装订”。'],
  reel:['卷左边听旧歌，卷右边听带尾','按住左边铅笔，或按住右边带芯。也可分次轻点。空格卷左，按住 Shift 加空格卷右。'],
  wipe:photo?['要不要找回原来的六栋？','向右拖开折页可以留下原稿。也能留着折痕，或不再揭开。']:['把海拖过来，或留下这排楼','滑到中间可以留下一半房子。铺满后能交海景图，随时可以选原图。'],
  camera:['拍下合照','按快门留下这张照片，或点“换位置”回到小卖部另选。'],
  dial:['听听窗外的电台','拖动刻度或点台名，按“收听”听完整一段。调到《夜航》就能接着往下读。'],
  knock:['敲三下回应，敲两下可以停下来听','点门上的光圈或按空格。敲到第二下，能等门外的人先开口。'],
  code:['打开邱圆的收件箱','用合照那天的月和日。按数字键，星号删除，井号确认。']
 })[a.kind]
}
function hintBar(a){
 const [task,help]=hintWords(a);
 return '<div class="aim chrome" data-short="'+esc(task)+'" data-long="'+esc(help)+'"><span aria-live="polite">'+esc(tip?help:task)+'</span>'+btn(ic(8)+'<b>'+(tip?'收起':'提示')+'</b>','hint','','aria-keyshortcuts="H" aria-expanded="'+tip+'"')+'</div>'
}
function toggleHint(){
 const card=$(modal==='code'?'.phoneFace .aim':'#stage .aim');
 if(!card)return;
 tip=!tip;
 card.querySelector('span').textContent=tip?card.dataset.long:card.dataset.short;
 card.querySelector('button').setAttribute('aria-expanded',String(tip));
 card.querySelector('b').textContent=tip?'收起':'提示';
 if(modal==='code'){$('.num')?.focus();return}
 $('.scan')?.classList.toggle('hints',tip)
}
function leftCaptionKey(){
 return popup?(popup.more?.length?'继续看':popup.to?'继续':'返回场景'):(auto?'Ⅱ　暂停':'▷　自动')
}
function dialogUI(n,who){
 return '<div class="dialogue" data-do="next"><section class="textbox chrome">'+
 '<div class="caption"><strong>'+esc(who)+'</strong><div class="readtools">'+
 btn(leftCaptionKey(),popup?'next':'auto',!popup&&auto?'active':'')+btn('隐藏','hide')+'</div></div><div class="paper"><div class="duration"><div class="sample" aria-live="polite" aria-atomic="true"></div><div class="prose" aria-hidden="true"></div></div>'+
 '<button class="advance" data-do="next" aria-label="下一句"><span class="next">▶</span></button></div></section></div>'
}
function tabs(group,labels,cur){
 return '<div class="tabs">'+Object.entries(labels).map(([k,t])=>aqua(t,group+':'+k,k===cur)).join('')+'</div>'
}
function panel(title,inside,small=false,id='main',icon=0){
 const same=modal===id,previousTab=same&&layer.querySelector('.tabs .selected')?.dataset.do;
 const focus=same&&layer.contains(document.activeElement)&&document.activeElement.matches(':focus-visible')&&document.activeElement.dataset.do;
 stopFast();stopType();EchoDeck.stop();modal=id;if(tuning!==null)theme();
 layer.innerHTML='<div class="modal m-'+id+'"><section class="sheet chrome '+(small?'narrow':'')+'" aria-label="'+title+'" role="dialog" aria-modal="true"><h1>'+ic(icon)+title+btn('×','close','closeX','aria-label="关闭" title="关闭  Esc"')+'</h1><div class="scroll">'+inside+'</div></section></div>';
 stage.inert=true;
 if(same){
  const sheet=layer.querySelector('.sheet');sheet.classList.add('steady');
  if(previousTab&&sheet.querySelector('.tabs .selected')?.dataset.do!==previousTab)sheet.classList.add('switched')
 }
 const back=focus&&Array.from(layer.querySelectorAll('button:not(:disabled)')).find(el=>el.dataset.do===focus);
 if(back)back.focus({preventScroll:true});else Motion.focusPanel();
}
function pause(){
 panel('播放菜单','<div class="nowplaying"><img alt="" src="'+img(artFor(now()))+'"><div><strong>'+chapters[now().ch]+'</strong><p>'+now().place+'　·　第 '+s.lap+' 次夏天</p></div></div><div class="quick">'+[[1,'继续阅读','close'],[2,'存档与读档','slots'],[4,'游戏设置','settings'],[3,'回忆相册','gallery'],[8,'游玩说明','help'],[0,'返回标题','home']].map(([i,t,a])=>btn(ic(i)+t,a)).join('')+'</div>',true,'pause',0)
}
function gallery(){
 const pages=Object.entries(artList),total=Math.ceil(pages.length/12);
 const grid=pages.slice(albumPage*12,(albumPage+1)*12).map(([name,t],j)=>collection.art.includes(name)?btn('<img src="'+img(name)+'" alt="">'+t,'view:'+name):'<div><span class="locked">'+ic(3)+'</span>未显影</div>').join('');
 const ends=Object.entries(endings).map(([k,t],j)=>'<div class="record endRecord"><b>'+String(j+1).padStart(2,'0')+'</b>'+(collection.end.includes(k)?btn('<img src="'+img(faces[k])+'" alt="">'+t,'view:'+faces[k]):'还没有醒来')+'</div>').join('');
 const header=tabs('album',{photos:'照片　'+collection.art.length+' / '+pages.length,audio:'录音',ends:'结局　'+collection.end.length+' / '+Object.keys(endings).length},albumTab);
 const audio=Object.entries(tracks).map(([k,t],j)=>btn(ic(7)+'<span>0'+(j+1)+'</span><strong>'+t+'</strong><em>'+['01:20','01:10','01:31','01:20','01:30','01:10'][j]+'</em><b>▶</b>','listen:'+k,'audioitem '+(preview===k&&!albumMuted?'active':''))).join('');
 const photos='<div class="album">'+grid+'</div><div class="pager">'+btn('‹　上一页','page:-1','flat',albumPage?'':'disabled')+'<span>'+(albumPage+1)+'　/　'+total+'</span>'+btn('下一页　›','page:1','flat',albumPage<total-1?'':'disabled')+'</div>';
 panel('回忆相册',header+(albumTab==='photos'?photos:albumTab==='ends'?ends:audio+'<p>点击曲名播放或暂停。离开相册后恢复场景配乐。</p>'),false,'gallery',3);
}
function viewer(id){
 if(!Bank.get(id))return Bank.gate([id],()=>viewer(id),gallery);
 modal='viewer';viewId=id;
 layer.innerHTML='<div class="viewer" data-do="gallery"><img src="'+Bank.pic(id)+'" alt="'+artList[id]+'"><div class="base"><div class="viewName">'+artList[id]+'</div><div class="baseTools">'+btn('上一张','viewPrev')+btn('下一张','viewNext')+btn('回到相册','gallery')+'</div></div></div>'
}
function switchPhoto(delta){
 let names=Object.keys(artList).filter(k=>collection.art.includes(k)),i=(names.indexOf(viewId)+names.length+delta)%names.length;
 let id=names[i];albumPage=Math.floor(Object.keys(artList).indexOf(id)/12);viewer(id)
}
function settings(){
 const slider=(t,k,max)=>'<label class="set"><span>'+t+'</span><input style="--filled:'+(100*pref[k]/max)+'%" type="range" aria-label="'+t+'" min="0" max="'+max+'" value="'+pref[k]+'" data-setting="'+k+'"><output id="val-'+k+'">'+pref[k]+(max===100?' %':' 毫秒')+'</output></label>';
 const head=tabs('setup',{display:'画面',sound:'声音',read:'阅读'},settingsTab);
 const surfaces='<div class="set materialRow"><span>界面质感</span><div class="finishes">'+Object.entries({tide:'流光',frost:'柔雾',solid:'实色'}).map(([k,t])=>aqua(t,'glass:'+k,pref.glass===k)).join('')+'</div></div>';
 const screen='<div class="profiles">'+Object.entries({clean:'原画',ccd:'数码相机',tape:'录像带'}).map(([k,t])=>aqua(t,'profile:'+k,pref.mode===k)).join('')+'</div>'+
 slider('滤镜强度','amount',100)+surfaces+'<div class="set">动态画面与转场'+aqua(pref.motion?'已开启':'已关闭','motion',pref.motion)+'</div><p>'+({tape:'高光泛白，焦点漂移。梦境里的信号会更弱。',ccd:'偏暖的数码过曝，浅色散与颗粒。',clean:'保留原始画面，关闭所有后期效果。'})[pref.mode]+'</p>';
 const audio=slider('音乐','bg',100)+slider('音效','fx',100)+slider('环境','air',100)+'<div class="set">全部声音'+aqua(mute?'已静音':'已开启','mute',!mute)+'</div>';
 const reading=slider('文字间隔','speed',80)+slider('自动翻页速度','pace',100)+'<div class="set">时间与章节过场'+aqua(pref.cinema?'显示':'跳过','cinema',pref.cinema)+'</div>'+'<div class="set">场景光点'+aqua(pref.marks?'显示':'隐藏','marks',pref.marks)+'</div><p>文字间隔调至 0 即整句显示。H 展开场景和装置提示。按 Ctrl 先补全本句，句末长按可快进已读对白。</p>';
 panel('游戏设置',head+(settingsTab==='display'?screen:settingsTab==='sound'?audio:reading)+'<div class="bar">'+flat(document.fullscreenElement?'退出全屏':'全屏','full')+flat('完成','close')+'</div>',true,'settings',4)
}
function slotRows(){
 return ['auto','slot1','slot2','slot3','slot4'].map((id,j)=>{
  let data=read(id);try{validate(data)}catch{data=null}
  const n=data?story(data)[data.id]:null;
  const info=data?'<img alt="" src="'+img(artFor(n,data.i))+'"><div><strong>'+chapters[n.ch]+'　·　'+n.place+'</strong><div class="small">第 '+data.lap+' 次夏天　　'+new Date(data.time).toLocaleString('zh-CN',{hour12:false})+'</div></div>':'<div class="emptySlot">'+ic(2)+'</div><span class="small">空白存档</span>';
  return '<div class="slot" id="'+id+'"><span class="slotNo">'+(j?'0'+j:'自动')+'</span>'+info+
   (page==='play'&&j?flat('存入','save:'+id):'<span></span>')+(data?flat('读取','load:'+id):'<span></span>')+'</div>'
 }).join('')
}
function listen(k,el){
 if(preview===k&&!albumMuted){albumMuted=true;music(k,true);el.classList.remove('active');return}
 mute=albumMuted=homePause=pref.mute=false;write('settings',pref);preview=k;music(k,true);
 for(let b of document.querySelectorAll('[data-do^="listen:"]'))b.classList.toggle('active',b===el)
}
function homeSound(){if(sound[playing]?.blocked&&!mute){manualRetry(sound[playing]);return}if(mute){mute=homePause=false;pref.mute=false;write('settings',pref)}else homePause=!homePause;music(playing,true);setMini()}
function updateMode(v){
 pref.mode=v;
 if(v!=='clean'&&!pref.amount)pref.amount=78;
 write('settings',pref);effect();settings();
}
window.addEventListener('keyup',e=>{if(e.key==='Control')stopFast()});
window.addEventListener('blur',stopFast);

function mayReply(){return !!(s.carry&&!s.f.reply&&!['answer','doorReply','postmark','visitors','visitorsMore','longDistance','send','empty','mirror','wake','morning'].includes(s.id))}
function begin(carry=false,lap=1){
 const old=s.f,memory=carry?nextMemory(s):memoryOf({});
 s=blank(lap,carry);s.memory=memory;tapReply=0;s.paths=[];s.progress=0;
 if(carry){
  if(memory.knows.draw)s.f.windowHome=true;
  if(memory.knows.song)s.f.echoTape=true;
  if(old.laugh)s.f.broughtLaugh=true;
  if(memory.knows.band)s.f.memoryBand=true
 }
 tip=auto=hidden=false;hidePanel(false);page='play';popup=null;
 currentShot='';currentLine='';lastUI='';Motion.clear();
 if(homePause){homePause=false;music('summer',true)}go('start');
 if(!storageOK)notify('本次进度仅临时保留，请在退出前导出');
}
function go(id){
 if(id[0]==='@'){fx('rewind');window.Signal?.pulse();return begin(true,s.lap+1)}
 stopFast();delete s.inspect;delete s.spread;delete s.take;delete s.windRight;delete s.legacyEnding;popup=null;tip=false;s.id=id;s.i=0;s.progress=0;coming=id;
 const channel=frequencies.find(station=>station.id===id);
 if(channel){
  s.frequency=channel.hz;if(channel.flag)s.f[channel.flag]=true
 }
 if(id==='dialBack')s.progress=s.frequency||915;
 if(id==='visit'||id==='earlyClinic')s.f.report=true;
 if(id==='signal')s.f.proof=true;
 const n=now();log('•',chapters[n.ch]+'　/　'+n.place+'　'+n.date);
 step();
}
function step(){
 const n=now();
 if(n.id==='morning'&&s.i===faceAt[n.action.to]&&followEnd(n.action.to))log('•',n.place+'　'+n.date);
 if(s.i<n.lines.length)log(...split(n.lines[s.i]));
 else if(typeof n.action==='string')return go(n.action);
 else if(n.action.kind==='end')remember('end',n.action.to);
 save();paint()
}
function split(str){return str.includes('|')?str.split('|'):['我',str]}
function updateFlags(flags=[]){
 for(let k of flags){if(!k)continue;if(k[0]==='-')delete s.f[k.slice(1)];else s.f[k]=true}
}
const branchNames={backs:'先递哪张背影给罗老师？',reel:'磁带卷回哪一头？',camera:'合照在哪里拍？',retouch:'楼书交哪张稿？',restore:'折页还要不要翻开？',answer:'隔着门，敲给谁听？',shop:'相机放在哪儿？',placeAgain:'相机放在哪儿？',stallPhoto:'相机放在哪儿？',bus:'在哪一站下车？',last:'落潮了。往哪边走？',radio:'从哪一台开始听？',dialBack:'接下来换哪一台？',sep:'要不要试那把钥匙？'};
function branchMark(){
 s.paths??=[];s.paths.push({id:s.id,f:{...s.f},i:s.i,index:s.history.length});if(s.paths.length>80)s.paths.shift()
}
function commitDevice(flag,title){
 branchMark();updateFlags([flag]);log('选择',title)
}
function choosePath(j){
 const a=now().action;if(s.i<now().lines.length||a.kind!=='choice'||!a.rows[j]||choiceTimer)return;
 const [label,flag,to]=a.rows[j];
 branchMark();
 updateFlags([flag]);log(label.startsWith('“')?'许遥':'选择',label);fx('paper');
 const el=document.querySelector('[data-do="pick:'+j+'"]');
 if(Motion.still()||!el)return go(to);
 el.classList.add('decided');el.closest('.choicePanel,.sendBox,.recorder')?.classList.add('deciding');
 choiceTimer=setTimeout(()=>{choiceTimer=0;go(to)},365)
}
// 物件和对白共用排好行的同一个阅读框。只持久化页码，读档时从剧本取回原文。
function observation(target,r,index,pageNo=0){
 const parts=[r.text,...(r.more||[])];
 return {...r,index,pageNo,text:parts[pageNo],more:parts.slice(pageNo+1),who:target.label,x:target.x??50,y:target.y??50}
}
function handleSpot(j){
 const a=now().action;
 if(!['scan','record'].includes(a.kind)||popup||s.i<now().lines.length||!a.list[j])return;
 const target=a.list[j],r=target.fn();
 if(a.kind==='record'&&s.f[target.flag]){fx('paper');notify(target.amend);return}
 if(r.code){fx('keys');return unlock()}
 if(r.use){fx('click');return items('',j)}
 observe(target,r,j)
}
function observe(target,r,j,tool){
 fx(r.sound);if(r.sound==='rewind')window.Signal?.pulse();
 popup=observation(target,r,j);
 // 公交站名随拉环与后视镜实时更新，保留连续操作。
 if(['advance','reverse'].includes(r.mark))return finishSpot();
 s.inspect={index:j,page:0,tool};save();paint();Motion.effect(r.mark)
}
function finishSpot(){
 const r=popup;
 log(r.who,r.text);
 if(r.more.length){
  r.text=r.more.shift();s.inspect={...s.inspect,index:r.index,page:++r.pageNo};save();paint();return
 }
 popup=null;delete s.inspect;
 if(now().action.kind==='record'&&!now().action.list.some(p=>s.f[p.flag]))branchMark();
 if(r.to&&now().action.kind==='scan'&&Object.hasOwn(branchNames,s.id)){
  const name=s.id==='bus'?(busStopName(s.f)+'下车'):r.who;
  commitDevice('',name)
 }
 const fresh=r.flags.find(k=>keeps[k]&&!s.f[k])||(r.flags.includes('wing')&&!s.f.wing?'plane':'');
 updateFlags(r.flags);
 if(r.to){if(fresh)Motion.take(fresh,r);return go(r.to)}
 save();paint(true);
 if(['advance','reverse'].includes(r.mark))Motion.reply(r);
 if(fresh)Motion.take(fresh,r)
}
function forward(){
 if(Bank.busy||choiceTimer||modal||page==='home')return;
 if(hidden){showScene();return}
 if($('.splash'))return paint();
 if(complete){complete();return}
 if(lastWord())return;
 if(popup)return finishSpot();
 const n=now();if(s.i>=n.lines.length)return;
 markSeen();s.i++;step()
}
// 一次性排完整行，显字只改可见性。抽屉小笺也走这一个时钟。
// 句尾的小分句可以一起换行。完整显示和逐字显示共用这一步，不在打字过程中测宽。
function setSentence(el,text,runs){
 if(!el.classList.contains('prose')||text.length<38||text.length>58){
  el.classList.remove('balance');
  if(runs)el.replaceChildren(...runs);else el.textContent=text;
  return
 }
 const chars=Array.from(text);
 let split=0;
 for(let i=chars.length-8;i>=Math.max(1,chars.length-19);i--){
  if(i<=37&&'，。！？、；：'.includes(chars[i-1])&&!'”’》）'.includes(chars[i])){split=i;break}
 }
 el.classList.toggle('balance',!split&&chars.length<=51);
 if(split){
  const tail=document.createElement('span');tail.className='phrase';
  if(runs){tail.append(...runs.slice(split));el.replaceChildren(...runs.slice(0,split),tail)}
  else{tail.textContent=chars.slice(split).join('');el.replaceChildren(chars.slice(0,split).join(''),tail)}
 }else if(runs)el.replaceChildren(...runs);else el.textContent=text
}
// 显字只改字面的透明度。窗口、换行和末尾的翻页键在第一帧就已排好。
let pausedLine=null;
function cancelReveal(remember=false){
 if(!typer)return;
 if(remember&&typer.line){
  pausedLine={...typer.line,position:Math.max(0,typer.elapsed/typer.speed)}
 }
 cancelAnimationFrame(typer.frame);
 typer=null;complete=null
}
function readingBeat(chars,j){
 const ch=chars[j],next=chars[j+1];
 // 句读和收引号靠在一起，停顿留给后面的词。
 if('”’》）】'.includes(next)||ch==='…'&&next==='…')return .72;
 const mark='”’》）】'.includes(ch)?chars[j-1]:ch;
 return '。？！…'.includes(mark)?3.5:'，、：；'.includes(mark)?2.05:/\s/.test(ch)?.62:1
}
function revealText(box,el,text,{immediate=false,lead=0,resume,done}={}){
 cancelReveal();
 box.classList.remove('ready');
 el.classList.remove('revealing');
 const speed=pref.speed;
 if(immediate||!speed||!text){
  setSentence(el,text);box.classList.add('ready');done?.();return
 }
 const chars=Array.from(text),starts=[];
 let when=0;
 const runs=chars.map((ch,j)=>{
  const part=document.createElement('span');
  part.className='letter';part.textContent=ch;
  starts.push(when);when+=speed*readingBeat(chars,j);
  return part
 });
 el.classList.add('revealing');
 setSentence(el,text,runs);
 // 相邻字交叠渐显。每帧只更新正在由淡转实的几个字，不给每个字启动一个计时器。
 const fade=Math.min(196,Math.max(75,speed*3.5+42));
 const flow=typer={speed,frame:0,last:null,
  line:el.classList.contains('prose')?{owner:s,key:currentLine,text}:null,
  elapsed:resume?resume.position*speed:Motion.still()?0:-lead
 };
 let first=0;
 const finish=complete=()=>{
  if(flow!==typer)return;
  cancelReveal();
  // 提前补全时清掉仍处于半透明的几个字，尚未显示的字随父级一并显出。
  for(let i=first;i<runs.length&&starts[i]<=flow.elapsed;i++)runs[i].style.removeProperty('opacity');
  el.classList.remove('revealing');box.classList.add('ready');done?.()
 };
 function draw(){
  for(let i=first;i<runs.length&&starts[i]<=flow.elapsed;i++){
   const x=(flow.elapsed-starts[i])/fade;
   if(x>=1){runs[i].style.opacity='1';first=i+1}
   else runs[i].style.opacity=String(x*x*(3-2*x))
  }
  if(first===runs.length)return finish();
  flow.frame=requestAnimationFrame(tick)
 }
 function tick(now){
  if(typer!==flow)return;
  if(!el.isConnected)return cancelReveal();
  if(flow.last!=null)flow.elapsed+=Math.min(100,Math.max(0,now-flow.last));
  flow.last=now;
  draw()
 }
 // 恢复阅读时同步绘回已经显示的部分，避免先闪空一帧。
 if(resume)draw();else flow.frame=requestAnimationFrame(tick)
}
function readLine(who,text,immediate,lead=0){
 const resume=immediate&&pausedLine?.owner===s&&pausedLine.key===currentLine&&pausedLine.text===text?pausedLine:null;
 pausedLine=null;
 $('.sample').textContent=text;
 const next=$('.advance');next.setAttribute('aria-label','显示完整句子');
 revealText($('.textbox'),$('.prose'),text,{immediate:immediate&&!resume,lead,resume,done(){
  next.setAttribute('aria-label',popup&&!popup.more.length&&!popup.to?'返回场景':'下一句');
  if(lastWord())return silence();
  if(auto&&!modal&&!popup&&!hidden)advanceTimer=setTimeout(forward,(1020+text.length*70)*(1.6-pref.pace*.012))
 }})
}
const chapterStarts={start:1,sep:2,press:3,appointment:3,apptRoll:4,lake:4,bus:4,above:4,lowtide:4,oneNight:4,wake:5};
const cuts={
 shop:['第二天午后','东滨路口'],qq:['当天夜里','回到南油'],days:['又过了几天','暑假快结束了'],
 home:['周末傍晚','南油 · 饭厅'],print:['吃过晚饭','陪妈妈上夜班'],sat:['开学前的周末','南油'],
 atTheTurn:['九月底　晚自习后','回四〇六的路上'],studio:['周五放学后','西楼美术室'],poster:['周一午休','美术室'],read:['几天后','女生宿舍'],dorm:['下个星期','熄灯以后'],
 attendance:['几天后','女生宿舍楼梯间'],weekend:['周末回家','南油'],park:['周日傍晚','返校的路上'],sketch:['返校后的那一周','西楼美术室'],ivory:['那天放学后','楼下 · 旧琴房'],octoberEnd:['十月底','教室'],october:['十月假期','南油图文店'],
 shoes:['十二月初','约好听试音的那天'],alleyside:['星期天','后海 · 路口'],outside:['第二天清早','女生宿舍'],dec:['期末前','早读之前'],paper:['课间铃响过','教室'],office:['那天下午','年级办公室'],
 water:['那天夜里','家里'],letters:['那天夜里','家里'],visit:['十二月底','门诊走廊'],landingWindow:['天井','对面那户人家'],
 clubCounter:['又一个周日','南油 · 琴行'],lastTitle:['周日夜里','女生宿舍'],aTicketHome:['星期六晚饭后','南油 · 家'],borrowedExam:['十二月初　星期天','高三楼'],theReturnTrain:['冬至以前','南油 · 家'],apptAsk:['星期五放学','校门外'],apptMonth:['十二月底','月考结束'],newProof:['周五放学后','高二教室'],newAir:['周五放学后','校广播室'],return:['元旦过后','回学校取书'],jan:['几天后','家里的饭桌'],printagain:['夜班','南油图文店'],fall:['期末考试那天','清晨']
};
function intertitle(n,art,isNew,immediate,was){
 if(immediate||popup||!pref.cinema||was==='pause'||was==='title')return false;
 const jump=n.id==='morning'&&s.i===faceAt[n.action.to]&&!isNew&&followEnd(n.action.to)&&was==='line';
 if(!jump&&(!isNew||s.i!==0))return false;
 const chapter=!jump&&!(n.id==='press'&&s.f.earlyHelp)&&chapterStarts[n.id],dream=n.ch===4;
 const rift=dream&&chapter?'enter':['sat','bell','poster','firstMorning','atTheTurn','sketch','afterProof','wake','mirror'].includes(n.id)?'exit':dream&&['tide','reverse','busStop','last'].includes(n.id)?'inside':'';
 const small=jump?[n.date.replace(/　/g,' '),n.place]:n.id==='sketch'&&(s.f.studyShift||s.f.quietShift)?['返校后的那一周',n.place]:n.cut||cuts[n.id];
 const silent=!chapter&&!small&&(!!rift||['red','bay','move','spill'].includes(n.id));
 if(!chapter&&!small&&!silent)return false;
 const artEl=scene.lastElementChild;
 const still=Motion.still();
 if(still&&silent)return false;
 const duration=still?(chapter?1900:1220):rift==='enter'?4920:rift==='exit'?(chapter?4320:3250):rift==='inside'?2530:chapter?3890:small?2330:({red:2220,bay:1860,spill:1680,move:1390})[n.id];
 if(rift&&!still){
  window.Signal?.fracture(duration,rift);inDreamCut=true
 }
 let inside='',mode=silent?'quiet':chapter?(dream?'section sleep':'section'):'passage';
 if(chapter){
  const [number,name]=chapters[n.ch].split('　');
  const label=dream?n.date.split('　')[0]:number;
  const place=dream?n.place:name;
  const when=dream?name+'　·　'+(n.date.split('　')[1]||'梦里'):n.id==='start'?'二〇〇六年夏　·　深圳湾':n.id==='sep'?'九月　·　开学':n.id==='press'?'十一月　·　期中考后':'一月　·　住院部';
  inside='<p>'+esc(label)+'</p><h1>'+esc(place)+'</h1><span class="fine">'+esc(when)+'</span>'
 }else if(small){
  inside='<p>'+esc(small[0])+'</p><h1>'+esc(small[1])+'</h1>'
 }
 stage.innerHTML='<div class="splash '+mode+(rift?' rift '+rift:'')+'" style="--pass:'+duration+'ms" data-do="skip-title" role="button" aria-label="跳过转场">'+inside+'</div>';
 const heading=$('.splash.sleep h1');if(heading)heading.dataset.exposure=heading.textContent;
 lastUI=silent?'pause':'title';
 if(!silent&&!still&&artEl?.animate){
  const focus=chapter?(dream?'blur(.73cqw) brightness(1.55)':'blur(.56cqw) brightness(.62)'):'blur(.3cqw) brightness(1.23)';
  const move=artEl.animate([{filter:focus,transform:'scale(1.028)'},{filter:'blur(0) brightness(1)',transform:'none'}],{duration:duration*.91,easing:'cubic-bezier(.33,0,.28,1)'});
  currentCut=move
 }
 const card=$('.splash');
 splashTimer=setTimeout(()=>{if(!modal&&page==='play'&&card.isConnected&&s.id===n.id)paint()},duration);
 return true
}
let currentCut=null,inDreamCut=false;
const faceAt={meta:Infinity,together:7,art:6,rest:5,exam:5,honors:5,edition:4,daybreak:5,address:5,fifth:5,waiting:6,commute:7,lamp:6,change:6,letters:5,frequency:5,distance:5};
function artFor(n,i=s.i){
 if(n.id==='reel')return 'fixed';
 if(n.action.kind==='end'&&n.action.to==='art'&&i>=9)return 'faceproof';
 if(n.action.kind==='end'&&n.action.to==='honors'&&i>=5&&i<17)return 'classroom';
 const a=n.action;
 return a.kind==='end'&&i>=faceAt[a.to]?faces[a.to]:n.art
}
function paint(immediate=false){
 stopType();
 const n=now(),a=n.action,atAction=!popup&&s.i>=n.lines.length,art=artFor(n);
 const pair=atAction&&a.kind==='album'?a.sheets.map(p=>p.art):atAction?[a.kind==='reel'?'tape':a.other]:[];
 const next=()=>compose(n,a,atAction,art,immediate);
 if(Bank.get(art)&&pair.every(k=>!k||Bank.get(k)))next();
 else Bank.gate([art,...pair],next)
}
function preload(n,a){
 if(document.hidden)return;
 const one=typeof a==='string'?a:a.to;
 const book=liveBook();
 const future=[one,...(a.kind==='choice'?a.rows:[]).map(r=>r[2])].filter(k=>book[k]);
 const ids=future.map(id=>book[id].art);
 if(!Bank.small()&&n.music===playing){
  const change=future.find(id=>book[id].music!==n.music);
  if(change)primeSong(book[change].music)
 }
 if(a.kind==='spool'&&!mute)aud('alley',true);
 if(a.kind==='album')ids.push(...a.sheets.map(p=>p.art));
 if(a.kind==='scan'){
  for(const p of a.list){const r=p.fn();if(r.code)ids.push('phone');if(book[r.to])ids.push(book[r.to].art)}
 }
 const likely={start:'tape',reel:'fixed',retouch:'redsea',shop:'photo',home:'grand',lake:'corridor',sep:'studio',bus:'stop',dorm:'phone',tide:'corridor',reverse:'night',paper:'winter',last:'ward'};
 if(likely[n.id])ids.unshift(likely[n.id]);
 if(a.other)ids.unshift(a.other);if(a.kind==='end'){ids.push(faces[a.to]);if(a.to==='art'&&s.i>=6)ids.unshift('faceproof')}
 Bank.warm(...[...new Set(ids)].filter(k=>k!==n.art).slice(0,Bank.small()?1:3))
}
function compose(n,a,atAction,art,immediate){
 const isNew=n.id!==currentShot,newImage=backdrop(art);
 const lineID=[s.lap,n.id,s.i,popup?.text||''].join('-'),newLine=currentLine!==lineID;
 const ui=hidden?'hidden':popup?'observe':atAction?a.kind:'line',was=lastUI;
 const first=!(n.id==='press'&&s.f.earlyHelp)&&!!chapterStarts[n.id]&&s.i===0&&pref.cinema;
 EchoDeck.match(n,ui);tuning=ui==='dial'?Motion.clarity():null;
 theme();effect();
 remember('art',art);if(n.id==='reel')remember('art','tape');
 if(isNew||newImage||atAction||s.i===n.lines.length-1)preload(n,a);
 Motion.setMode(ui,n,isNew||newImage,was);
 if(newImage)Motion.reveal(art,false);
 if(isNew&&coming===n.id){Motion.enter(n);coming=''}
 currentShot=n.id;lastUI=ui;
 if(hidden){stage.innerHTML='';return}
 if(intertitle(n,art,isNew,immediate,was))return;
 if(ui!=='line'&&ui!=='observe')pausedLine=null;
 currentLine=lineID;
 if(ui==='line'||ui==='observe'){
  const [who,text]=popup?[popup.who,popup.text]:split(n.lines[s.i]);
  // 同一镜头只换台词。窗口、玻璃、键盘焦点和手边的高光都保留下来。
  const sameLine=was===ui&&!newImage&&!isNew;
  let box=sameLine&&n.id!=='inbox'?stage.querySelector('.textbox'):null;
  if(!box){
   stage.innerHTML=hud(n)+(n.id==='inbox'?Motion.smsPreview(n):'')+dialogUI(n,who);
   box=stage.querySelector('.textbox');
   if(!sameLine)box.classList.add('arrive')
  }else{
   const caption=box.querySelector('.caption strong');
   if(caption.textContent!==who){
    caption.textContent=who;
    if(!Motion.still()&&newLine)caption.animate?.([{opacity:.28,translate:'0 .14cqw'},{opacity:1,translate:'none'}],{duration:240,easing:'ease-out'})
   }
   const left=box.querySelector('.readtools button'),label=leftCaptionKey();
   if(left.textContent!==label)left.textContent=label;
   left.classList.toggle('active',!popup&&auto);
   box.classList.remove('listening');
   const glyph=box.querySelector('.next');if(glyph.textContent!=='▶')glyph.textContent='▶';
   stage.querySelector('[data-do="history"]')?.classList.toggle('attn',!!mayReply())
  }
  if(!popup&&newLine){Motion.line(n,who);EchoDeck.recall(n)}
  box.classList.toggle('sms',/短信|消息|验证/.test(who));
  box.classList.toggle('air',/播|听力|· 录音|夜航/.test(who));
   const lead=popup?(sameLine?0:155):popLead(n,isNew&&!first);
   return readLine(who,text,immediate,lead)
 }
 if(ui==='choice'){
  if(n.id==='inbox')return Motion.smsSelect(n);
  if(n.id==='fold')return EchoDeck.player(n);
  stage.innerHTML=hud(n)+'<div class="ask"><div class="choicePanel chrome"><h2>'+ic(0)+a.prompt+'</h2>'+a.rows.map(([txt],j)=>btn(txt,'pick:'+j,'option','aria-keyshortcuts="'+(j+1)+'" style="--i:'+j+'"')).join('')+'</div></div>';return
 }
 if(ui==='scan'){
  stage.innerHTML=hud(n)+'<div class="scan '+(tip?'hints':pref.marks?'':'noMarks')+'">'+hintBar(a)+
   a.list.map(({label,x,y,w,h},j)=>{
    const off=y<20?' style="bottom:auto;top:calc(50% + 1.5cqw)"':x>87?' style="right:12%"':x<12?' style="left:12%"':'';
    const acquired={start:['wind',null,null,'filename','cup','pencil'],shop:[null,null,null,'rain'],home:['quiet',null,'melon','fare'],lake:[null,'d2','d1'],sep:['notice'],bus:['busTicket'],dorm:[null,'receipt','listen','lamp','guard'],above:[null,'neighbour','onDuty'],backs:['bun','type','ruler','roll',null,'shelf'],tide:['wing'],paper:[null,'sun','band'],lowtide:[null,'egret','heel']};
    const done=!!s.f[acquired[n.id==='stallPhoto'?'shop':n.id]?.[j]];
    return btn('<b></b><em'+off+'>'+label+'</em>','spot:'+j,'spot'+(done?' done':''),'aria-label="'+label+'" style="--i:'+j+';left:'+x+'%;top:'+y+'%;width:'+w+'%;height:'+h+'%"')
   }).join('')+Motion.scanExtra(n)+'</div>';if(n.id==='backs')Motion.loupe();return
 }
 if(['spool','record','album'].includes(ui))return WinterDesk[ui](n,a);
 if(ui!=='end')return Motion.play(n,a);
 auto=false;
 stage.innerHTML='<div class="end"><div class="fine gold">醒来　/　'+String(Object.keys(endings).indexOf(a.to)+1).padStart(2,'0')+'　</div><h1>'+endings[a.to]+'</h1><p>夏天的背面　·　第 '+s.lap+' 次夏天　·　'+collection.end.length+' / '+Object.keys(endings).length+'</p><div class="bar">'+flat('再过一个夏天','replay')+flat('回到分歧','history')+flat('相册','gallery')+flat('标题','home')+'</div></div>'
}
function popLead(n,enter){
 if(!enter||!pref.cinema)return 0;
 return ['poster','shoes','move','spill','lowtide','wake'].includes(n.id)?630:165
}
function showScene(){hidden=!hidden;paint(true)}

function hidePanel(redraw=true){
 if(modal==='code'){tip=false;Motion.disarmPhone()}
 if(modal==='items'){itemTarget=-1;cancelReveal()}
 layer.innerHTML='';modal='';stage.inert=false;albumMuted=false;preview=null;
 if(redraw){if(page==='play')paint(true);else home()}
}
function ask(title,text,yes,label='确定'){
 panel(title,'<p>'+text+'</p><div class="bar">'+flat('返回','close')+flat(label,yes)+'</div>',true)
}

let logTab='lines',tapReply=0;
function history(focus=''){
 const avail=mayReply(),paths=s.paths||[];
 if(focus)logTab=focus;
 const paper=s.carry&&Object.keys(underprint).some(k=>s.memory?.knows[k]);
 if(!paths.length&&logTab==='paths'||!paper&&logTab==='paper')logTab='lines';
 const blank=avail?'<button class="record missing" data-do="reply"><b>一月的清晨</b><span>'+(tapReply?'笃。　……':'　　＿＿＿＿＿＿＿＿＿＿＿＿　　')+'</span><i>'+(tapReply?'再敲一下':'敲一敲')+'</i></button>':'';
 const rows=s.history.map(([w,t])=>'<div class="record'+(w==='•'?' logHead':['留下','选择'].includes(w)?' logPick':'')+'"><b>'+esc(w)+'</b><span>'+esc(t)+'</span></div>').join('');
 const branches=paths.map((m,j)=>{
  const n=story({...s,id:m.id,f:m.f})[m.id];
  return '<button class="pathEntry" data-do="jump:'+j+'"><img alt="" src="'+img(n.art)+'"><span><small>'+n.date+'　·　'+n.place+'</small><strong>'+esc(branchNames[n.id]||n.action.prompt||n.action.task||n.place)+'</strong><em>'+esc(s.history[m.index]?.[1]||'')+'</em></span><i>回到此处　›</i></button>'
 }).reverse().join('');
 const legends={lines:'对白'};
 if(paths.length)legends.paths='回到分歧';
 if(paper)legends.paper='纸背';
 const head=paths.length||paper?tabs('logs',legends,logTab):'';
 const traces=paper?Object.entries(underprint).filter(([k])=>s.memory.knows[k]).map(([k,[t,v]])=>'<div class="record logPick"><b>'+esc(t)+'</b><span>'+esc(v)+'</span></div>').join(''):'';
 panel('回看','<div class="logtabs">'+head+'</div><div class="logs">'+(logTab==='paths'?branches:logTab==='paper'?traces:rows+blank)+'</div>',false,'history',5);
 const body=$('.logs');if(logTab==='lines')body.scrollTop=body.scrollHeight
}
function jump(j){
 const m=s.paths?.[j];if(!m)return;
 const f={...m.f},n=story({...s,id:m.id,f})[m.id];
 const fresh={...s,id:m.id,f,i:n.lines.length,paths:s.paths.slice(0,j),history:s.history.slice(0,m.index),progress:0};
 delete fresh.inspect;delete fresh.spread;delete fresh.take;delete fresh.windRight;delete fresh.legacyEnding;if(!f.reply)delete fresh.echo;
 fx('rewind');window.Signal?.pulse();resume(fresh)
}
function reply(){
 if(!mayReply())return;
 fx('knock');
 if(!tapReply){tapReply=1;history('lines');$('.missing')?.focus({preventScroll:true});return}
 tapReply=0;s.f.reply=true;
 const d=new Date();s.echo=String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
 log('一月的清晨','笃。笃。她把耳朵也贴上来了。');
 log('许遥','你那边 '+s.echo+'？我这边天刚亮。');
 save();window.Signal?.cue('tune');
 panel('一月的清晨　·　左声道','<div class="anachronism"><div>'+s.echo+'</div><p>玻璃里浮出一行小字。她读的时候，把冒号也念出来了。</p><p>“你那边是这个点啊。我这边天刚亮。”</p><p>“你往左边坐坐。对，我这只耳朵一直不好使。”</p></div><div class="bar">'+flat('把耳机戴好','close')+'</div>',true)
}
function editionBadge(){
 const number='<span class="version">v'+edition+'</span>';
 if(Bank.local)return '<span class="disk local">'+number+'离线版</span>';
 return btn(number+'<span data-cache>'+Bank.diskLabel()+'</span>','disk','disk','title="版本与离线保存"')
}
function disk(){
 panel('版本与离线保存','<div class="editionRow"><strong>夏天的背面　v'+edition+'</strong>'+flat('检查更新','checkUpdate')+'</div><p class="versionReport" role="status"></p><div class="cacheBlock"><p class="cacheReport" role="status"></p><p class="cacheText"></p></div><div class="bar">'+flat('补全离线资源','redownload')+flat('返回','close')+'</div>',true,'disk',2);
 Bank.showDisk();diskStatus()
}
function diskStatus(){
 if(modal!=='disk')return;
 const c=Bank.cache,state=window.SummerUpdate?.status?.state||'';
 const update=c.state==='update'||state==='ready';
 const ready=c.state==='ready',unavailable=c.state==='unsupported';
 const report=$('.versionReport'),check=$('[data-do=checkUpdate]'),load=$('[data-do=redownload]');
 check.disabled=state==='checking'||update||!window.SummerUpdate;
 check.hidden=update||state==='unsupported'||!window.SummerUpdate;
 const detail={checking:'正在检查版本…',current:'已是最新版本。',offline:'设备离线，联网后再试。',failed:'暂时无法核对版本，稍后可以重试。',unsupported:'请联网重新打开网页以获取更新。'};
 report.textContent=update?'新版已就绪。正在阅读的其他页面会保留进度。':detail[state]||'';
 $('.cacheText').textContent=update?'重新打开即可切换到新版。':ready?'图像和录音已保存在本机。下次用这个浏览器打开同一网址即可。':unavailable?'当前浏览器仅支持在线游玩。':c.state==='working'?'正在保存图像和录音。关掉这个窗口可以继续游戏。':'可以只在游玩时按需载入，也可以现在保存全部图像和录音。';
 load.hidden=!update&&(ready||unavailable||c.state==='working');
 load.disabled=update&&c.reason==='switching';
 load.textContent=update?c.reason==='retry'?'重新尝试':'重新打开':'补全离线资源'
}
for(const eventName of ['summerupdate','cacheprogress','cachemode'])document.addEventListener(eventName,diskStatus);
const mementos={
 pencil:['暑假　·　蓝漆','齿孔把笔尾的漆啃秃了。我借邱圆的指甲油补过一次。指甲油里有亮片。'],
 tape:['暑假　·　A 面','第七题。我妈骑车从左边经过。她骑得快，骑到右边的时候，已经换成了一个讲英语的男人。'],
 date:['八月十七日　·　东滨路口','08 / 17。老板娘在背面盖了个小小的“赠”。那天多洗了第四张。'],
 slip:['八月底　·　手写的地址','正面一栏，镜架照旧，镜片照旧。翻过来，姥爷替我圈出了周六的素描课。'],
 key:['放学以后','美术室。钥匙上沾着一粒没化掉的蓝色粉笔灰。'],
 leaf:['开学那周　·　美术室','本周速写，画家里一个最忙的人。我妈倒是好画，只要画好后脑勺。'],
 busTicket:['有去有回','校门 → 南油大道 → 眼镜店 → 画室 → 海上世界。照镜退两站，拉环进一站。按铃在当前站下车。'],
 proof:['九月下旬　·　转发','赵航说要堵我的那条短信，圆圆手机里也留了一份。'],
 reply:['一月的清晨　·　左声道','敲两下。我还听得见。'],
 report:['十二月底　·　预约','病历夹里有一张换班条。签名的地方，妈习惯性地写了我的名字。'],
 plane:['从一月飞回来的纸','折痕里有一条空着的记录。到“回看”里，敲一敲那条空白。'],
 band:['期末前　·　406','唐梨挑的蓝，邱圆缝的数字。四写得太像九，我们短暂住过一天九〇六。']
};
const spriteAt=[[2.03,2.76],[33.15,2.14],[66.62,2.35],[98.43,2.21],[1.29,48.83],[33.06,48.34],[66.85,48.9],[99.13,49.1],[1.24,95.72],[32.87,94.06],[65.88,96.34],[99.22,95.99]];
function charm(k){const [x,y]=spriteAt[Object.keys(keeps).indexOf(k)];return '<span class="memento" style="--x:'+x+'%;--y:'+y+'%"></span>'}

let itemTarget=-1;
function hasItem(k,state=s){
 return k==='plane'&&state.f.wing&&['tide','reverse'].includes(state.id)||!!state.f[k]
}
function itemInfo(k){
 if(k==='date')return ['相片背面','八月十七日　·　东滨路口',s.f.doorShot?'08 / 17。妈骑车从后头过去。车把上还挂着纸。她要骑慢一点，我就该在镜头里回头了。':s.f.iceShot?'08 / 17。左边一只猫，右边邱叔叔，风把他的衣服吹出好大的一个口袋。':mementos.date[1]];
 if(k==='tape'&&s.f.quietShift)return ['随身听与磁带','九月　·　广播室','值班卡在盒里。周五，许遥。红灯灭了才能离开。'];
 if(k==='pencil'&&s.f.studyShift)return ['蓝铅笔','文印室　·　九月','笔杆的胶布上，老师签过字。我拿它领稿，一捆一捆带回教室。'];
 if(k==='key')return ['美术室钥匙',s.f.doorSeen?'九月初　·　西楼':'八月　·　水底的课桌',s.f.doorSeen?'试过了。轻轻一带就能打开西楼那扇绿门。钥匙孔边上有我手上的铅笔灰。':s.f.studyShift||s.f.quietShift?'开学后，我次次经过西楼都听见它碰铅笔。我没开过那扇门。':'黄铜的。上面刻着美术室。搁在铅笔盒里，绒布底子潮了好几天。'];
 if(k==='tape'&&s.f.looseEnd)return ['英语听力 · 带尾','暑假　·　这一头',s.f.tapeOver?'广播，那天深南大道上掉了张床垫。转到底，有人说我还要再听一遍。':s.f.sewingVoice?'姥姥踩缝纫机的时候，我妈坐在一边练普通话。妈说比我还认真。':'拣起带尾往回卷。很久以前，妈妈在录音机跟前练过普通话。'];
 if(k==='slip'&&s.f.noTrial)return ['验光单','八月底　·　周六',s.f.wear?'有了自己的眼镜。姥爷牵着我过马路，等第二趟绿灯。':s.f.readForHim?'正面是给姥爷调的眼镜。给我订的那副，过几天再来拿。':s.memory?.world==='art'?'续班的那行我划了，什么时候想去，得再问一回。':'姥爷写了个上课的时间。我告诉他，周六我另有安排。'];
 if(k==='report'&&s.f.apptNow)return ['复诊预约','十二月中旬　·　周六','下一回，医生还叫我来。候诊的长椅上有个女孩，叫她的名字，我也答到。'];
 if(k==='slip'&&s.memory?.world==='art')return ['验光单','开学以前　·　秋季续费单','验光单上的试听日期早过了。姥爷把秋季班的单子叠好，给我夹在里面。'];
 if(k==='plane'&&s.id==='tide'&&s.f.wing)return ['纸飞机','夜校　·　广播站外','左边翅膀上，半个小小的圆孔。像从什么地方硬扯下来的一样。'];
 const [when,description]=mementos[k];
 if(k==='proof'){
  if(s.f.albumQuiet)return ['水店的原短信','六月　·　梁小双','四〇六那只桶押金三十，退给宿管兰姨。我欠她回家的车钱。'];
  if(s.f.noErase)return s.f.onlyUs?['征稿原文','九月底　·　许遥的手机','校刊要求取得本人同意。'+(s.f.hisOwnName?'邱叔叔以前在校友家门口讨过一次工钱，怕那家小孩天天在走廊看见自己。':'他问，能不能换件白衬衫。')+'邱圆的短信一条都没删。']:s.f.guardNote?['来访记录','九月底　·　值班室','同一列好几个许遥。每个名字底下都有两个字，未见。兰姨替我加上去的。']:['值班簿副页','九月底　·　我的话','我不愿意见他。下楼我愿意。最末那个楼字，唐梨跟圆圆念了两遍。'];
  const filed=s.f.onlyUs?'校刊　“凡照片中认得出本人的，送展前请先取得本人同意。”':description;
  const saved=s.f.carbon?'过期的送水地址删掉了。我和邱叔叔发的两条都还在。':s.f.keptDad?'往下翻，是爸爸的第一条。“秋园我是爸爸”':'再下一条，八月十七日，许遥。“'+photoConsent(s.f)+'”';
  return [keeps[k],s.f.onlyUs?'九月下旬　·　校刊征稿':when,filed+saved]
 }
 return [keeps[k],when,description]
}
function itemSpot(j){
 if(s.i!==now().lines.length||popup||!['scan','record'].includes(now().action.kind)||page!=='play')return;
 const target=now().action.list[j],r=target?.fn();
 if(r?.use)return {target,r,j}
}
function itemCaption(item,prompt=false){
 const [name,when,back]=item?itemInfo(item):[prompt?'挑一件旧物':'空抽屉','',prompt?'选好后按“使用”。':'有一小层晒热的铅笔屑。'];
 const body='<div class="itemPage"><strong>'+esc(name)+'</strong>'+(when?'<small>'+esc(when)+'</small>':'')+'<p data-do="readnote" aria-live="polite" aria-label="'+esc(back)+'"></p></div>';
 return {body,back}
}
function turnItem(k){
 if(modal!=='items'||!Object.hasOwn(mementos,k)||!hasItem(k))return;
 const icon=$('.boxes [data-do="remember:'+k+'"]');if(!icon)return;
 if(icon.classList.contains('picked')){if(complete)complete();return}
 for(const b of document.querySelectorAll('.boxes button')){
  b.setAttribute('aria-pressed',String(b===icon));b.classList.toggle('picked',b===icon)
 }
 const page=$('.itemNote'),{body,back}=itemCaption(k);
 page.innerHTML=body;
 const use=$('.itemBar .primary');
 if(use){
  use.disabled=false;use.dataset.do='use:'+k;
  const note=$('.itemResult');note.replaceChildren();note.classList.remove('revealing');delete note.dataset.do
 }
 revealText(page,page.querySelector('p'),back,{lead:108});
 icon.focus({preventScroll:true})
}
function items(selected='',index=-1){
 if(!Bank.get('trinkets'))return Bank.gate(['trinkets'],()=>items(selected,index),()=>hidePanel());
 document.documentElement.style.setProperty('--trinkets','url("'+Bank.pic('trinkets')+'")');
 const inv=Object.keys(mementos),found=inv.filter(k=>hasItem(k));
 const ctx=itemSpot(index),use=ctx?.r.use;
 itemTarget=ctx?index:-1;
 const item=found.includes(selected)?selected:use?'':found.at(-1);
 const list=inv.map(k=>hasItem(k)?btn(charm(k),'remember:'+k,k===item?'picked':'','aria-label="'+itemInfo(k)[0]+'" title="'+itemInfo(k)[0]+'" aria-pressed="'+(k===item)+'"'):'<span class="emptyCell"></span>').join('');
 const {body:note,back}=itemCaption(item,!!use);
 const prompt=use?'<div class="usePrompt">'+esc(use.prompt)+'</div>':'';
 const foot=use?'<div class="itemBar"><span class="itemResult" role="status"></span>'+flat('放回去','close')+btn('使用','use:'+item,'flat primary',item?'':'disabled')+'</div>':'<div class="storage"><span>'+found.length+' / '+inv.length+'</span>　选中旧物，翻到背面。'+(s.carry&&Object.keys(underprint).some(k=>s.memory?.knows[k])?flat('读上一回的纸背','logs:paper'):'')+'</div>';
 panel('拾物　·　'+(use?ctx.target.label:'第 '+s.lap+' 次夏天'),prompt+'<div class="drawer"><div class="boxes">'+list+'</div><div class="itemNote">'+note+'</div></div>'+foot,false,'items',6);
 revealText($('.itemNote'),$('.itemNote p'),back,{immediate:!!use&&!item,lead:165});
 const current=$('.boxes .picked')||$('.boxes button');
 if(current)current.focus({preventScroll:true})
}
function usedPage(r,k){return k===undefined||r?.use?.key===k?r:r?.use?.alternates?.[k]}
function useItem(k){
 const ctx=itemSpot(itemTarget);
 if(modal!=='items'||!ctx||!Object.hasOwn(mementos,k)||!hasItem(k)||$('.boxes .picked')?.dataset.do!=='remember:'+k)return;
 const {r,target,j}=ctx;
 const resultUsed=usedPage(r,k);
 if(!resultUsed){
  if(complete)complete();
  const result=$('.itemResult');result.dataset.do='readnote';
  const notice=r.use.misses?.[k]||({key:'锁眼太窄了。铅笔盒里还有一件东西，拿出来时凉凉的。',busTicket:'售票员把打孔钳一合。“你再找找，刚才座位上那张黄的呢？”',plane:'玻璃上还有半个圆。得找件带着另半个圆的东西。',pencil:'齿轮转不动。得找支有棱有角的笔。'})[r.use.key]||'再把带来的东西摊开看一看。';
  revealText(result,result,notice,{lead:90});
  Motion.wrong('.itemNote');return
 }
 hidePanel(false);observe(target,resultUsed,j,k===r.use.key?undefined:k)
}
function onItemKey(e,k){
 const keys=[...document.querySelectorAll('.boxes button')];
 const i=keys.indexOf(document.activeElement);
 if(['arrowleft','arrowright','arrowup','arrowdown'].includes(k)&&keys.length){
  e.preventDefault();
  const delta=k==='arrowleft'||k==='arrowup'?-1:1;
  keys[i<0?0:(i+delta+keys.length)%keys.length].focus();return true
 }
 const reading=i<0?!e.target.closest('button'):keys[i].classList.contains('picked');
 if((k===' '||k==='enter')&&complete&&reading){
  e.preventDefault();action('readnote');return true
 }
 if(k==='enter'&&itemTarget>=0&&((i>=0&&keys[i].classList.contains('picked'))||(e.target=== $('.m-items .sheet')&&$('.boxes .picked')))){
  e.preventDefault();action($('.itemBar .primary').dataset.do);return true
 }
 return false
}
function stopWinding(){Motion.stopHold()}
function unlock(){
 if(!Bank.get('phone'))return Bank.gate(['phone'],unlock);
 tip=false;stopType();remember('art','phone');modal='code';stage.inert=true;backdrop('phone');Motion.setMode('phone',now(),true,lastUI);Motion.reveal('phone',false);
 const keys=[1,2,3,4,5,6,7,8,9,'退格',0,'确定'].map((v,j)=>{
  const x=[23.4,29,34.6][j%3],y=61+Math.floor(j/3)*5.99;
  return btn('','num:'+v,'phoneKey','aria-label="'+v+'" style="left:'+x+'%;top:'+y+'%"')
 }).join('');
 layer.innerHTML='<div class="phoneFace fill" role="dialog" aria-modal="true" aria-label="收件箱">'+hintBar({kind:'code'})+'<div class="lcd">收件箱<input class="num" maxlength="4" type="text" inputmode="numeric" autocomplete="off" placeholder="····" aria-label="四位密码"><div>删除　　确定</div></div>'+
 keys+btn('','num:确定','phoneKey','aria-label="确认" style="left:29%;top:51%"')+btn('','num:退格','phoneKey','aria-label="删除" style="left:23%;top:48%"')+btn('','num:确定','phoneKey','aria-label="确定备份" style="left:35%;top:48%"')+
 '<div class="phoneNote"><p id="code-msg" role="status"></p><div class="bar">'+flat('返回书桌','close')+flat('确定','num:确定')+'</div></div></div>';
 $('.num').focus();$('.num').oninput=e=>{$('#code-msg').textContent='';e.target.value=e.target.value.replace(/\D/g,'');Motion.keyTone(e.target.value.at(-1)||'退格')};
}
function lastWord(){
 return s.f.reply&&((s.id==='mirror'&&s.i===4)||(s.id==='wake'&&s.i===now().lines.length-1)||(s.id==='morning'&&s.i===0))
}
function silence(){
 if(!lastWord()||modal||hidden||complete||page!=='play')return;
 clearTimeout(advanceTimer);
 $('.next').textContent='…';$('.textbox')?.classList.add('listening');
 advanceTimer=setTimeout(()=>{
  if(lastWord()&&!modal&&!hidden&&page==='play'){if(s.id==='mirror')window.Signal?.cue('dawn');markSeen();s.i++;auto=false;step()}
 },s.id==='mirror'?3340:s.id==='wake'?1600:2900)
}
function num(v){
 const input=$('.num');if(!input)return;
 if(v!=='确定')$('#code-msg').textContent='';
 if(v==='确定'){
  if(input.value==='0817'){
   Motion.phoneOK(()=>{hidePanel(false);log('手机','新消息　等待接收');go('inbox')});
  }else{$('#code-msg').textContent='日期不对。回书桌看看相片背面？';input.value='';input.focus();Motion.wrong('.lcd')}
 }else{input.value=v==='退格'?input.value.slice(0,-1):(input.value+v).slice(0,4);input.focus();Motion.keyTone(v)}
}

function help(){
 panel('游玩说明','<p>南油，二〇〇六年夏。许遥在右耳里听歌，左边归你。</p>'+
 '<div class="record"><b>阅读</b>点击画面、空格或回车。显字时先补全这一句，再按一次往下读。数字键可选分歧。</div>'+
 '<div class="record"><b>调查</b>点画面上的微光。H 展开提示，I 翻看拾物。需要用东西时，选中一件再按“使用”。</div>'+
 '<div class="record"><b>回看</b>L 键或滚轮向上。回看里可以回到本轮的选择，显字时按 Ctrl 补全本句。句末长按可快进已读对白。</div>'+
 '<div class="record"><b>其他</b>S 存读，M 静音，F 全屏。右键或 V 隐藏界面。Esc 返回或暂停。</div>'+
 '<p>进度自动保存在本机。换设备前，可在存读窗口导出。</p><p class="gold">故事涉及校园排挤、骚扰和抑郁经历。</p>',false,'help',8)
}
function credits(){
 panel('制作信息','<p>夏天的背面　／　'+edition+'</p><p>一部发生在深圳湾畔的互动小说。故事里的人物、学校与电台节目均为虚构。</p>'+
 '<p>画面与手写片名由 GPT 生图创作。配乐与音效为本作原创。演出排期来自 2006 年 11 月 24 日《南方都市报》。</p>',true,'credits',0)
}
// 旧版按行号记录阅读进度。保留已到达的操作界面，改写过的对白从本场重读。
function legacyCount(t,result){
 const {f,id,carry:c}=t;
 const w=Boolean(c||f.listen||f.pause||f.easel||f.laugh||f.name),song=f.song&&f.humming&&f.listen;
 const lastExtra=!c&&f.laugh||!c&&!f.laugh&&!song&&!f.easel&&!f.pause&&f.name||!w;
 return ({
  start:10+ +c+!!f.memoryBand,reel:0,wound:6+ +c,retouch:5,red:1,bay:4,cat:7,shop:7,camera:0,photo:6,qq:7,home:9+!!f.wallet,family:6,print:8+!!f.windowHome,lake:6,
  sep:9,studio:6,lesson:9,bus:6,busStop:9,poster:7,read:9,radio:3,ontheair:10+!!f.echoTape,dorm:9,inbox:c?12:10,signal:11,contact:f.call?5:4,stairs:3,weekend:f.call?2:3,park:4,
  above:f.neighbour||f.onDuty?0:4,younger:8,tomorrow:6,tide:4,reverse:0,fold:4,sketch:1,backs:3,shoulder:12,
  press:11,shoes:10,dec:7,move:f.keptDad?14:15,paper:4,break:14,office:9,meeting:f.file?6:7,water:4,letters:3,visit:10+!!f.band,return:7,landing:1,jan:9,printagain:15,
  restore:f.draw?4:3,draft:4,fall:4,spill:8,lowtide:4,last:lastExtra?4:3,answer:0,send:2,empty:1,mirror:5,wake:3+!!f.reply+!!f.band,
  morning:({rest:6,art:10,exam:10,together:12+!!f.onDuty,meta:1})[result]
 })[id]
}

// 0.4 存档定位只取旧变量，不依赖新版的结局条件和分歧数。
function endingFourth(t){
 const f=t.f;
 return f.reply?'meta':f.easel?'art':f.pause?((f.friend||f.signal||f.laugh)&&f.name?'together':'rest'):'exam'
}
function countFourth(t){
 const {id,f,carry:c}=t;
 const wake=c||f.listen||f.pause||f.easel||f.laugh||f.name;
 const answer=!c&&!f.laugh&&!(f.song&&f.humming&&f.listen)&&!f.easel&&!f.pause&&f.name;
 const n={
  start:14+ +c+!!f.memoryBand,reel:0,wound:6+ +c,retouch:4+!!f.filename,red:1,bay:5,cat:9,promise:2,shop:13,camera:0,photo:7,extra:5,qq:9,days:7,
  home:12+!!f.wallet,family:8,table:f.talk?4:3,print:8+!!f.windowHome+!!f.song,lake:6,sat:8,
  sep:10,studio:7,lesson:11,doze:4,bus:6,busStop:11+!!f.fare,bell:2,poster:9+!!f.teeth,read:10,radio:3,ontheair:10+!!f.echoTape,dorm:11,
  inbox:c?14:12,signal:12,contact:f.call?6:5,stairs:6,weekend:5+!!f.lamp,park:4,above:f.neighbour||f.onDuty?0:4,younger:9,tomorrow:7,tide:4,reverse:0,fold:5,recorded:3,sketch:3,backs:3,shoulder:13,october:6,
  press:14,shoes:13,outside:6,dec:8,move:f.keptDad?18:19,paper:6,break:15,office:11,meeting:f.file?6:8,leave:7,water:5,letters:4,visit:10+!!f.band,return:11,landing:f.name?7:4,jan:12,printagain:16,
  plan:3,restore:f.draw?4:3,draft:14,fall:10,spill:8,lowtide:5,last:4+!f.reply+!!answer+!wake,answer:0,send:2,empty:1,mirror:5,wake:6+(f.name&&f.seat?3:0)+!!f.reply+!!f.band,
  morning:({rest:6,art:10,exam:11,together:13+!!f.onDuty,meta:1})[endingFourth(t)]
 };
 return Object.hasOwn(n,id)?n[id]:undefined
}
// '' 代表读完自动过场，原作没有可停留的局末操作。未知 ID 由 countFourth 拦截。
function actionFourth(t){
 if(t.id==='restore')return t.f.draw?'wipe':'dial';
 if(['start','shop','home','lake','sep','bus','dorm','above','tide','reverse','backs','paper','lowtide','last'].includes(t.id))return 'scan';
 if(['cat','photo','family','lesson','busStop','inbox','signal','fold','office','return','printagain','send','empty'].includes(t.id))return 'choice';
 return ({reel:'reel',retouch:'wipe',camera:'camera',radio:'dial',answer:'knock',morning:'end'})[t.id]||''
}
// validate 已检查 v、lap、carry、f、time、id、history、echo。先按原版边界验旧档，再查新版位置。
function adaptLegacy(t,flagsOK){
 if(t.revision===5)return t;
 if(t.revision!==undefined&&t.revision!==3&&t.revision!==4)throw Error();
 const oldCount=q=>t.revision===4?countFourth(q):legacyCount(q,endingFourth(q));
 const count=oldCount(t),kind=actionFourth(t),at=t.i===count;
 if(!Number.isInteger(count)||!Number.isInteger(t.i)||t.i<0||t.i>count||at&&!kind)throw Error();
 if(t.progress!==undefined){
  const x=t.progress;
  if(!Number.isFinite(x)||x<0||x>(kind==='dial'?1080:kind==='knock'?3:100))throw Error();
  if(kind==='dial'&&x&&(x<880||!Number.isInteger(x))||kind==='knock'&&!Number.isInteger(x))throw Error()
 }
 const paths=t.paths===undefined?[]:t.paths;
 if(!Array.isArray(paths)||paths.length>24)throw Error();
 for(const m of paths){
  if(!m||typeof m.id!=='string'||!Number.isInteger(m.index)||m.index<0||m.index>t.history.length||!flagsOK(m.f))throw Error();
  if(actionFourth(m)!=='choice'||!Number.isInteger(oldCount({...m,carry:t.carry})))throw Error()
 }

 // 老档只能带入当时已经知道的事。回溯时也必须拿得到那架纸飞机。
 const repeat=t.carry||t.lap>1,oldFlags=f=>repeat?{...f,plane:true}:{...f};
 const memory=memoryOf({carry:repeat});
 if(repeat){
  memory.visits.echo=true;
  if(t.f.windowHome)memory.knows.draw=true;
  if(t.f.echoTape)memory.knows.song=true;
  if(t.f.memoryBand)memory.knows.band=true;
  if(t.f.broughtLaugh)memory.knows.laugh=true
 }
 const s={...t,revision:5,carry:repeat,f:oldFlags(t.f),memory};
 const added=['inspect','frequency','legacyEnding','take','spread'];
 for(const key of added)delete s[key];
 if(t.id==='morning')s.legacyEnding=endingFourth(t);
 const obsolete=id=>id==='send'||id==='empty';
 const branch=id=>id==='office'?'statement':id;
 s.paths=paths.filter(m=>!obsolete(m.id)).map(m=>{
  const id=branch(m.id),f=oldFlags(m.f),p=story({...s,id,f})[id];
  if(p?.action.kind!=='choice')throw Error();
  return {id,f,i:p.lines.length,index:m.index}
 });
 if(obsolete(t.id))s.id='last';
 else if(at)s.id=branch(t.id);
 const n=story(s)[s.id];
 if(!n)throw Error();
 if(kind!==(n.action.kind||''))s.progress=0;
 if(at&&typeof n.action!=='string')s.i=n.lines.length;
 else if(at||obsolete(t.id))s.i=0;
 else{
  // 原句优先。改写时只跳过本场开头逐行核实过的旧对白，绝不跨过新内容。
  const same=(line,row)=>{const [who,value]=split(line);return who===row?.[0]&&value===row[1]};
  const current=line=>same(line,t.history.at(-1));
  const pos=n.lines[t.i]&&current(n.lines[t.i])?t.i:n.lines.findIndex(current);
  if(pos>=0)s.i=pos;
  else{
   const start=t.history.length-1-t.i;
   s.i=0;
   while(start>=0&&s.i<t.i&&s.i+1<n.lines.length&&same(n.lines[s.i],t.history[start+s.i]))s.i++
  }
 }
 for(const key of added)delete t[key];
 return Object.assign(t,s)
}
function validate(t){
 const flagsOK=o=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length<=384&&Object.entries(o).every(([k,v])=>/^[a-zA-Z][a-zA-Z0-9]{0,24}$/.test(k)&&!Object.hasOwn(Object.prototype,k)&&v===true);
 const timeOK=x=>typeof x==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(x);
 if(!t||t.v!==3||!Number.isSafeInteger(t.lap)||t.lap<1||typeof t.carry!=='boolean'||!flagsOK(t.f))throw Error();
 if(!Number.isFinite(t.time)||typeof t.id!=='string'||!Array.isArray(t.history)||t.history.length>1500||t.history.some(r=>!Array.isArray(r)||r.length!==2||r.some(x=>typeof x!=='string'||x.length>500)))throw Error();
 if(t.echo!==undefined&&!timeOK(t.echo))throw Error();
 if(t.f.reply&&(!t.carry||!timeOK(t.echo)))throw Error();
 adaptLegacy(t,flagsOK);
 const m=t.memory;
 if(!m||!worlds.includes(m.world)||t.carry!==(m.world!=='first')||![m.rank,m.depth,m.winters].every(x=>Number.isInteger(x)&&x>=0&&x<=3)||!flagsOK(m.knows)||!flagsOK(m.visits))throw Error();
 if(t.legacyEnding!==undefined&&(t.id!=='morning'||!['art','exam','rest','meta','together'].includes(t.legacyEnding)))throw Error();
 const book=story(t),n=book[t.id];
 if(!Object.hasOwn(book,t.id)||!Number.isInteger(t.i)||t.i<0)throw Error();

 if(t.i>n.lines.length||(t.i===n.lines.length&&typeof n.action==='string'))throw Error();
 if(t.inspect!==undefined){
  const {index,page,tool}=t.inspect||{},target=n.action.list?.[index],base=target?.fn?.(),r=usedPage(base,tool);
  if(t.i!==n.lines.length||!Number.isInteger(index)||!Number.isInteger(page)||page<0||!r?.text||page>r.more.length||['advance','reverse'].includes(r.mark))throw Error();
  if(tool!==undefined&&(typeof tool!=='string'||!Object.hasOwn(keeps,tool)||!base.use?.alternates?.[tool]))throw Error();
  if(base.use&&!hasItem(tool||base.use.key,t))throw Error();
  t.inspect={index,page,tool}
 }
 if(t.take!==undefined&&(n.action.kind!=='spool'||!Number.isInteger(t.take)||t.take<0||t.take>=n.action.rows.length))throw Error();
 if(t.spread!==undefined&&(n.action.kind!=='album'||!Array.isArray(t.spread)||t.spread.length>2||new Set(t.spread).size!==t.spread.length||t.spread.some(j=>!Number.isInteger(j)||!n.action.sheets[j])))throw Error();
 if(t.windRight!==undefined&&(t.id!=='reel'||typeof t.windRight!=='boolean'))throw Error();
 if(t.frequency!==undefined&&!frequencies.some(sta=>sta.hz===t.frequency))throw Error();
 if(t.progress!==undefined){
  const value=t.progress,type=n.action.kind;
  if(!Number.isFinite(value)||value<0||value>(type==='dial'?1080:type==='spool'?32:type==='knock'?3:100))throw Error();
  if(type==='dial'&&value&&(value<880||!Number.isInteger(value))||type==='knock'&&!Number.isInteger(value))throw Error()
 }
 if(t.paths!==undefined){
  if(!Array.isArray(t.paths)||t.paths.length>80)throw Error();
  const isBranch=n=>n&&(Object.hasOwn(branchNames,n.id)||['choice','spool','album','record'].includes(n.action.kind));
  for(const m of t.paths){
   if(!m||!Number.isInteger(m.index)||m.index<0||m.index>t.history.length||typeof m.id!=='string'||!Object.hasOwn(book,m.id)||!flagsOK(m.f))throw Error();
   if(!isBranch(book[m.id])&&!isBranch(story({...t,id:m.id,f:m.f})[m.id]))throw Error()
  }
 }
 return t
}
function autoSlot(){try{return validate(read('auto'))}catch{return null}}
function resume(data){
 try{validate(data)}catch{notify('这份记录无法读取');return}
 hidePanel(false);page='play';auto=tip=hidden=false;popup=null;currentLine='';currentShot='';coming='';Motion.clear();s=data;if(homePause){homePause=false;music(now().music,true)}
 if(s.inspect){const {index,page,tool}=s.inspect,spot=now().action.list[index];popup=observation(spot,usedPage(spot.fn(),tool),index,page)}
 remember('art',now().art);save();paint(!popup)
}
function slots(){
 const rows=slotRows();
 panel('存档与读档',rows+'<div class="bar">'+(page==='play'||autoSlot()?flat('导出当前进度','export'):'')+flat('导入进度','import')+'<input type="file" accept=".json" id="upload" hidden></div><p class="small">'+
 (storageOK?'存档保存在此浏览器。导出包含当前进度和已解锁的相册。':'浏览器存储不可用，请在离开前导出。')+'</p>',false,'slots',2);
 $('#upload').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  try{
   if(file.size>1000000)throw Error();
   const obj=JSON.parse(await file.text());const data=validate(obj.progress);
   if(!Array.isArray(obj.art)||!Array.isArray(obj.end))throw Error();
   ask('读取备份','这会替换当前自动进度，手动存档仍会保留。','approve','读取');
   $('[data-do=approve]').onclick=()=>{
    for(const k of obj.art)if(typeof k==='string'&&Object.hasOwn(artList,k))remember('art',k);
    for(const k of obj.end)if(typeof k==='string'&&Object.hasOwn(endings,k))remember('end',k);
    resume(data)
   }
  }catch{notify('请选用本游戏导出的进度文件')}
 }
}
function download(){
 const payload={progress:page==='play'?s:autoSlot(),...collection};
 const url=URL.createObjectURL(new Blob([JSON.stringify(payload)],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download='夏天的背面-第'+payload.progress.lap+'次夏天.json';a.click();
 setTimeout(()=>URL.revokeObjectURL(url),2000)
}
async function full(){
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
 catch{notify('此处无法全屏，可按 F11')}
}
function action(command,el){
 const [k,v]=command.split(':');
 if(k==='next'){
  if($('.textbox')||$('.splash'))fx('click',complete?1.26:.95,complete?.78:.90);
  return forward()
 }
 if(k==='audition'){fx('click',1.06,.71);return EchoDeck.listen(+v,el)}
 if(WinterDesk.command(k,v)||Motion.command(k,v,el))return;
 const quiet=['num','pick','spot','use','reply','jumpNow','approve'];
 if(!quiet.includes(k)){
  const close=k==='close'||k==='home'||k==='hide',confirm=['new','begin','continue','save','load','playHome','skip-title'].includes(k);
  if(confirm)fx('keys',1.06,.74);
  else if(k==='remember')fx('paper',1.16,.48);
  else fx('click',close?.83:1.12,close?.87:1.06)
 }
 if(k==='settings')settingsTab='display';
 if(k==='pick')return choosePath(+v);
 if(k==='spot')return handleSpot(+v);
 if(k==='num')return num(v);
 if(k==='skip-title')return forward();
 const commands={
 new:()=>autoSlot()?ask('新的夏天','开始新的故事会替换自动进度。手动存档和回忆相册仍会保留。','begin','从头开始'):begin(),
 begin:()=>begin(),replay:()=>begin(true,s.lap+1),continue:()=>resume(autoSlot()),home,settings,help,credits,slots,pause,history:()=>history($('.end')?'paths':'lines'),items,reply,gallery,remember:()=>turnItem(v),use:()=>useItem(v),readnote:()=>{complete?.();$('.boxes .picked')?.focus({preventScroll:true})},
 disk,checkUpdate:async()=>{await window.SummerUpdate?.check();diskStatus()},redownload:()=>{Bank.cacheAgain();diskStatus()},logs:()=>history(v),
 jump:()=>ask('回到这一次选择','从这里重新往下读。相册和手动存档会保留。','jumpNow:'+v,'回到这里'),jumpNow:()=>jump(+v),
 cinema:()=>{pref.cinema=!pref.cinema;write('settings',pref);settings()},
 view:()=>viewer(v),listen:()=>listen(v,el),viewNext:()=>switchPhoto(1),viewPrev:()=>switchPhoto(-1),
 album:()=>{albumTab=v;gallery()},page:()=>{albumPage+=Number(v);gallery()},
 setup:()=>{settingsTab=v;settings()},profile:()=>updateMode(v),
 glass:()=>{if(!['tide','frost','solid'].includes(v))return;pref.glass=v;write('settings',pref);effect();
  for(const el of document.querySelectorAll('.finishes button')){const sel=el.dataset.do==='glass:'+v;el.classList.toggle('selected',sel);el.setAttribute('aria-pressed',String(sel))}
 },
 motion:()=>{pref.motion=!pref.motion;write('settings',pref);effect();settings()},
 playHome:homeSound,prevTrack:()=>changeTrack(-1),nextTrack:()=>changeTrack(1),
 close:()=>modal==='viewer'?gallery():Motion.closeWindow(layer.firstElementChild,()=>hidePanel()),
 hint:toggleHint,hide:()=>{hidePanel(false);showScene()},
 auto:()=>{auto=!auto;paint(true)},
 mute:()=>{allMute();if(!mute)fx('click',1.15);if(modal==='settings')settings();else if(page==='home'&&!modal)home();else notify(mute?'已静音':'声音已开启')},
 marks:()=>{pref.marks=!pref.marks;write('settings',pref);settings()},
 full,save:()=>read(v)?ask('覆盖存档','替换这个位置的原有存档吗？','saveNow:'+v,'替换'):action('saveNow:'+v),
 saveNow:()=>{save(v);slots();$('#'+v).classList.add('justSaved');$('#'+v+' .small').insertAdjacentHTML('beforeend','　✓ 已存');if(!storageOK)notify('仅本次打开期间有效')},
 load:()=>page==='play'?ask('读取存档','读档后当前的自动进度会被替换。','loadNow:'+v,'读取'):resume(read(v)),loadNow:()=>resume(read(v)),
 export:download,import:()=>$('#upload').click()
 };
 if(commands[k])commands[k]()
}
document.addEventListener('click',e=>{
 stopFast();const silent=!soundReady;const isPlayer=e.target.closest('[data-do=playHome]');
 if(!isPlayer||silent)enableSound();setMini();
 if(choiceTimer||Motion.locked||e.target.closest('#soundHint,#waiting'))return;
 if(silent&&!mute&&e.target.closest('[data-do=playHome]'))return fx('keys',1.06,.74);
 if(hidden){showScene();return}
 const el=e.target.closest('[data-do]');
 if(el)return action(el.dataset.do,el);
 if(e.target.matches('.modal'))action('close')
});
document.addEventListener('input',e=>{
 const k=e.target.dataset.setting;if(!k)return;
 pref[k]=Number(e.target.value);e.target.style.setProperty('--filled',(100*pref[k]/Number(e.target.max))+'%');write('settings',pref);$('#val-'+k).textContent=pref[k]+(k==='speed'?' 毫秒':' %');
 if(k==='bg'||k==='air'||k==='fx')music(playing,true);
 if(k==='amount'){if(pref.mode==='clean'){pref.mode='tape';$('.profiles .selected')?.setAttribute('aria-pressed','false');$('.profiles .selected')?.classList.remove('selected');$('[data-do="profile:tape"]').classList.add('selected');$('[data-do="profile:tape"]').setAttribute('aria-pressed','true');$('.m-settings .scroll p').textContent='高光泛白，焦点漂移。梦境里的信号会更弱。';write('settings',pref)}effect()}
});
document.addEventListener('change',e=>{if(e.target.dataset.setting==='fx')fx('chime')});
document.addEventListener('fullscreenchange',()=>{if(modal==='settings')settings();else if(page==='home'&&!modal)home()});
document.addEventListener('contextmenu',e=>{
 if(page!=='play'||modal||choiceTimer||Motion.locked)return;
 e.preventDefault();showScene()
});
document.addEventListener('wheel',e=>{
 if(e.deltaY<-3&&!modal&&page==='play'&&!hidden&&!Bank.busy&&!choiceTimer&&$('.textbox'))history('lines')
},{passive:true});
document.addEventListener('keydown',e=>{
 if(choiceTimer||Motion.locked)return e.preventDefault();
 if(e.key==='Control'&&!e.repeat&&page==='play'){
  if(modal==='items'&&complete)return action('readnote');
  if(!modal){enableSound();return fastRead()}
 }
 if(e.repeat&&['Enter',' '].includes(e.key)&&!e.target.matches('input'))return e.preventDefault();
 if(e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
 const k=e.key.toLowerCase();
 enableSound();
 if(k==='escape'){
  if(modal)return action('close');
  if(hidden)return showScene();
  if(page==='play')action('pause');
  return;
 }
 if(modal){
  if(modal==='items'&&onItemKey(e,k))return;
  if(modal==='code'&&k==='h'){e.preventDefault();return action('hint')}
  if(modal==='viewer'&&['arrowleft','arrowright'].includes(k))return switchPhoto(k==='arrowleft'?-1:1);
  if(modal==='code'&&k==='enter'&&e.target.tagName!=='BUTTON'){e.preventDefault();num('确定')}else if(modal==='code'&&e.target!==$('.num')&&/^[0-9]$/.test(k)){num(k)}
  return
 }
 if(k==='f')return action('full');
 if(k==='m')return action('mute');
 if(page!=='play')return;
 if(hidden){e.preventDefault();return showScene()}
 if(k==='v')return action('hide');
 if(k==='s')return action('slots');
 if(k==='l')return action('logs:lines');
 if(k==='i')return action('items');
 if((k==='enter'||k===' ')&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible')&&!e.target.matches('.spindle'))return;
 if(Motion.key(e,k))return;
 if(k==='h'&&!popup&&$('#stage .aim'))return action('hint');
 if(k==='enter'||k===' '){
  e.preventDefault();action('next');
 }
});
document.addEventListener('visibilitychange',()=>{
 if(typer)typer.last=null;
 if(document.hidden)suspendSound();
 else resumeSound();
});
function suspendSound(){
 stopFast();EchoDeck.stop(false);WinterDesk.halt(true);stopWinding();
 if(auto&&page==='play'){auto=false;if(!modal)paint(true)}
 ++mixVersion;cancelAnimationFrame(fadeId);
 for(const a of Object.values(sound))a.pause()
}
function resumeSound(){
 if(document.hidden)return;
 if(soundReady)music(playing,true);else primeHome()
}
window.addEventListener('pagehide',suspendSound);
window.addEventListener('pageshow',e=>{if(e.persisted)resumeSound()});
window.addEventListener('online',()=>{
 for(const a of Object.values(sound))if(wanted(a)&&(a.error||a.blocked))manualRetry(a)
});
window.runSummer=async()=>{primeHome();await Bank.init();home()};

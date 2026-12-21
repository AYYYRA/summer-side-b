'use strict';
const $=q=>document.querySelector(q), stage=$('#stage'), layer=$('#layer'), scene=$('#scene');
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const key='summer.back.3.', temp={};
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
const pref={bg:42,fx:52,air:50,speed:28,pace:50,amount:78,marks:true,cinema:true,motion:true,mode:'tape',mute:false};
const rawPref=read('settings')||{},rawGallery=read('gallery')||{};
for(const [k,v] of Object.entries(pref)){
 const current=rawPref[k];
 if(typeof v==='boolean'&&typeof current==='boolean'||k==='mode'&&['tape','ccd','clean'].includes(current))pref[k]=current;
 if(typeof v==='number'&&Number.isFinite(current))pref[k]=Math.min(k==='speed'?80:100,Math.max(0,Math.round(current)))
}
const known=(keys,dict)=>Array.isArray(keys)?[...new Set(keys.filter(k=>typeof k==='string'&&Object.hasOwn(dict,k)))]:[];
const collection={art:['cover',...known(rawGallery.art,artList).filter(k=>k!=='cover')],end:known(rawGallery.end,endings)};
const blank=(lap=1,carry=false)=>({v:3,revision:4,id:'start',i:0,lap,carry,f:carry?{plane:true}:{},history:[],time:Date.now()});
let s=blank(), page='home', tip=false, auto=false, mute=!!pref.mute, popup=null, modal='', hidden=false;
let advanceTimer, typer, complete, splashTimer, toastTimer, preview=null, soundReady=false;
const now=()=>story(s)[s.id];
const sound={}, soundPaths=['click','chime','rewind','tape','sea','sms','fan','bell','keys','knock','paper','shutter','cycle','pencil','horn'];
const timbre={click:.19,chime:.44,rewind:.52,tape:.54,sea:.64,sms:.58,fan:.52,bell:.45,keys:.28,knock:.42,paper:.44,shutter:.41,cycle:.38,pencil:.46,horn:.27};
let playing='',fadeId,previousPreview=false,mixStamp='',musicScene='',tuning=null;
const beds={summer:['cicadas',.235],school:['schoolyard',.23],winter:['air',.17],dream:['air',.118],airplay:['air',.138],after:['jetty',.10]};
const bedIds=['cicadas','schoolyard','air','jetty','static','inband'];
const retryCount=new Map();
let audioGoals={},mixVersion=0;
const wanted=a=>a.isClip?EchoDeck.current===a.song:a.loop&&audioGoals[a.song]>0;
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
 if(a.isBed&&a.song!=='inband')return;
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
  a.loop=Object.hasOwn(tracks,name)||a.isBed||name.startsWith('_start');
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
 const level=preview?1:hushed?.19:loc==='office'||loc==='meeting'?.50:1;
 const hiss=dial?(.018+.19*(1-tuning)):0;
 const bg=(mute||homePause||albumMuted?0:pref.bg/100)*(dial?tuning:level)*EchoDeck.duck;
 const amb=(mute||preview?0:gain*(pref.air/50))*(dial?.2:1)*EchoDeck.duck;
 const target={[name]:dial?0:bg,[kind]:amb,static:mute?0:hiss*(pref.fx/52),inband:dial&&!mute?Math.min(.66,(pref.bg/100)*(.19+tuning*.56)):0};
 const sync=!dial&&name==='airplay'&&sound.inband&&!sound.inband.paused&&playing==='airplay';
 if(sync){try{aud('airplay').currentTime=sound.inband.currentTime}catch{}}
 if(dial&&playing!=='airplay'){aud('airplay').preload='auto';aud('inband').currentTime=0}
 const same=playing===name,ident=JSON.stringify(target);
 if(!force&&same&&ident===mixStamp)return;
 mixStamp=ident;previousPreview=!!preview;musicScene=loc;playing=name;
 for(const [k,v] of Object.entries(target))if(v>0)aud(k,true);
 handover(target,dial?'inband':name,force||dial?115:sync?670:hushed?570:1150)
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
function allMute(){mute=!mute;pref.mute=mute;write('settings',pref);if(mute)for(const o of Object.values(sound))if(!o.loop&&!o.isClip)o.pause();EchoDeck.volume();music(playing,true)}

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
 currentArt=name;frame.className='bg';frame.dataset.name=name;frame.alt='';frame.style.cssText='';
 frame.style.animationDuration=Motion.still()?'.01s':name==='glass'?'.22s':name==='bluehour'?'1.16s':'.64s';
 while(scene.children.length>1)scene.firstChild.remove();
 scene.append(frame);
 const prior=scene.firstElementChild;
 if(prior!==frame)setTimeout(()=>{if(scene.lastElementChild===frame&&prior!==frame)prior.remove()},1350);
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
 clearTimeout(typer);clearTimeout(advanceTimer);clearTimeout(splashTimer);currentCut?.cancel();currentCut=null;complete=null
}
const ic=i=>'<i aria-hidden="true" class="ico i'+i+'"></i>';

const faces={rest:'endRest',art:'endArt',exam:'endExam',together:'endFriends',meta:'endMeta'};

window.Signal?.mount($('#signal'));
function effect(){
 const dream=page==='play'&&now().ch===4;document.documentElement.classList.toggle('still',!pref.motion);
 window.Signal?.set({mode:pref.mode,amount:dream?Math.min(100,Math.round(pref.amount*1.22)):pref.amount,motion:pref.motion,dream})
}
const seenRaw=read('seen',[]),seenLines=new Set(Array.isArray(seenRaw)?seenRaw.filter(x=>typeof x==='string'&&x.length<500).slice(-2500):[]);
function markSeen(){
 if(page!=='play'||popup)return;
 let line=now().lines[s.i];
 if(line&&!seenLines.has(line)){seenLines.add(line);write('seen',[...seenLines])}
}
let skipTimer;
function fastRead(){
 if(Bank.busy||modal||hidden||popup||page!=='play'||lastWord()||!seenLines.has(now().lines[s.i]))return;
 if($('.splash'))paint(true);else forward()
}
let albumMuted=false,homePause=false,albumTab='photos',albumPage=0,viewId='',settingsTab='display',trackID=0;
const tapeSide=()=>s.carry||s.lap>1?'B':'A';
const aqua=(t,action,selected=false)=>btn(t,action,'keycap'+(selected?' selected':''),'aria-pressed="'+selected+'"');
function home(){
 if(!Bank.get('cover')||!Bank.get('title')||!Bank.get('icons'))return Bank.gate(['cover','title','icons'],home);
 stopType();hidePanel(false);page='home';tip=auto=hidden=false;popup=null;
 tuning=null;currentShot='';currentLine='';lastUI='';Motion.clear();backdrop('cover');theme();effect();Motion.reveal('cover',true);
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
 stage.innerHTML='<div class="intro">'+hero+player+
 '<div class="base">'+musicDesk+(Bank.local?'':btn(Bank.diskLabel(),'disk','disk','data-cache'))+'<div class="baseTools">'+btn('游玩说明','help')+btn('制作信息','credits')+btn(document.fullscreenElement?'退出全屏':'全屏','full')+'</div></div></div>';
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
function dialogUI(n,who){
 
 return '<div class="dialogue" data-do="next"><section class="textbox chrome">'+
 '<div class="caption"><strong>'+esc(who)+'</strong><div class="readtools">'+
 (popup?btn(popup.more?.length?'继续看':popup.to?'继续':'返回场景','next'):btn(auto?'Ⅱ　暂停':'▷　自动','auto',auto?'active':''))+btn('隐藏','hide')+'</div></div><div class="paper"><div class="duration"><div class="sample" aria-live="polite" aria-atomic="true"></div><div class="prose" aria-hidden="true"></div></div>'+
 '<button class="advance" data-do="next" aria-label="下一句"><span class="next">▶</span></button></div></section></div>'
}
function tabs(group,labels,cur){
 return '<div class="tabs">'+Object.entries(labels).map(([k,t])=>aqua(t,group+':'+k,k===cur)).join('')+'</div>'
}
function panel(title,inside,small=false,id='main',icon=0){
 const same=modal===id;
 stopType();EchoDeck.stop();modal=id;if(tuning!==null)theme();
 layer.innerHTML='<div class="modal m-'+id+'"><section class="sheet chrome '+(small?'narrow':'')+'" aria-label="'+title+'" role="dialog" aria-modal="true"><h1>'+ic(icon)+title+btn('×','close','closeX','aria-label="关闭" title="关闭  Esc"')+'</h1><div class="scroll">'+inside+'</div></section></div>';
 stage.inert=true;if(same)$(".sheet")?.classList.add("steady");
 Motion.focusPanel();
}
function pause(){
 panel('播放菜单','<div class="nowplaying"><img alt="" src="'+img(artFor(now()))+'"><div><strong>'+chapters[now().ch]+'</strong><p>'+now().place+'　·　第 '+s.lap+' 次夏天</p></div></div><div class="quick">'+[[1,'继续阅读','close'],[2,'存档与读档','slots'],[4,'游戏设置','settings'],[3,'回忆相册','gallery'],[8,'游玩说明','help'],[0,'返回标题','home']].map(([i,t,a])=>btn(ic(i)+t,a)).join('')+'</div>',true,'pause',0)
}
function gallery(){
 const pages=Object.entries(artList),total=Math.ceil(pages.length/12);
 const grid=pages.slice(albumPage*12,(albumPage+1)*12).map(([name,t],j)=>collection.art.includes(name)?btn('<img src="'+img(name)+'" alt="">'+t,'view:'+name):'<div><span class="locked">'+ic(3)+'</span>未显影</div>').join('');
 const ends=Object.entries(endings).map(([k,t],j)=>'<div class="record endRecord"><b>0'+(j+1)+'</b>'+(collection.end.includes(k)?btn('<img src="'+img(faces[k])+'" alt="">'+t,'view:'+faces[k]):'还没有醒来')+'</div>').join('');
 const header=tabs('album',{photos:'照片　'+collection.art.length+' / '+pages.length,audio:'录音',ends:'结局　'+collection.end.length+' / 5'},albumTab);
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
 const slider=(t,k,max)=>'<label class="set"><span>'+t+'</span><input type="range" aria-label="'+t+'" min="0" max="'+max+'" value="'+pref[k]+'" data-setting="'+k+'"><output id="val-'+k+'">'+pref[k]+(max===100?' %':' 毫秒')+'</output></label>';
 const head=tabs('setup',{display:'画面',sound:'声音',read:'阅读'},settingsTab);
 const screen='<div class="profiles">'+Object.entries({clean:'原画',ccd:'数码相机',tape:'录像带'}).map(([k,t])=>aqua(t,'profile:'+k,pref.mode===k)).join('')+'</div>'+
 slider('滤镜强度','amount',100)+'<div class="set">动态画面与转场'+aqua(pref.motion?'已开启':'已关闭','motion',pref.motion)+'</div><p>'+({tape:'高光泛白，焦点漂移。梦境里的信号会更弱。',ccd:'偏暖的数码过曝，浅色散与颗粒。',clean:'保留原始画面，关闭所有后期效果。'})[pref.mode]+'</p>';
 const audio=slider('音乐','bg',100)+slider('音效','fx',100)+slider('环境','air',100)+'<div class="set">全部声音'+aqua(mute?'已静音':'已开启','mute',!mute)+'</div>';
 const reading=slider('文字间隔','speed',80)+slider('自动翻页速度','pace',100)+'<div class="set">时间与章节过场'+aqua(pref.cinema?'显示':'跳过','cinema',pref.cinema)+'</div>'+'<div class="set">场景光点'+aqua(pref.marks?'显示':'隐藏','marks',pref.marks)+'</div><p>文字间隔调至 0 即整句显示。按 H 可临时查看物件。长按 Ctrl 跳过读过的对白。</p>';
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
window.addEventListener('keyup',e=>{if(e.key==='Control')clearInterval(skipTimer)});
window.addEventListener('blur',()=>clearInterval(skipTimer));

function mayReply(){return !!(s.carry&&!s.f.reply&&!['answer','mirror','wake','morning'].includes(s.id))}
function begin(carry=false,lap=1){
 const old=s.f;
 s=blank(lap,carry);tapReply=0;s.paths=[];s.progress=0;
 if(carry){s.f[old.draw?'windowHome':'echoTape']=true;if(old.laugh)s.f.broughtLaugh=true;if(old.band)s.f.memoryBand=true}
 tip=auto=hidden=false;hidePanel(false);page='play';popup=null;
 currentShot='';currentLine='';lastUI='';Motion.clear();
 if(homePause){homePause=false;music('summer',true)}go('start');
 if(!storageOK)notify('本次进度仅临时保留，请在退出前导出');
}
function go(id){
 if(id[0]==='@'){fx('rewind');window.Signal?.pulse();return begin(id==='@carry',s.lap+1)}
 popup=null;tip=false;s.id=id;s.i=0;s.progress=0;coming=id;
 if(id==='visit')s.f.report=true;
 if(id==='signal')s.f.proof=true;
 const n=now();log('•',chapters[n.ch]+'　/　'+n.place+'　'+n.date);
 step();
}
function step(){
 const n=now();
 if(n.id==='morning'&&s.i===faceAt[n.action.to]&&['exam','art','together'].includes(n.action.to))log('•',n.place+'　'+n.date);
 if(s.i<n.lines.length)log(...split(n.lines[s.i]));
 else if(typeof n.action==='string')return go(n.action);
 else if(n.action.kind==='end')remember('end',n.action.to);
 save();paint()
}
function split(str){return str.includes('|')?str.split('|'):['我',str]}
function updateFlags(flags=[]){
 for(let k of flags){if(!k)continue;if(k[0]==='-')delete s.f[k.slice(1)];else s.f[k]=true}
}
function choosePath(j){
 const a=now().action;if(s.i<now().lines.length||a.kind!=='choice'||!a.rows[j]||choiceTimer)return;
 const [label,flag,to]=a.rows[j];
 s.paths??=[];s.paths.push({id:s.id,f:{...s.f},i:s.i,index:s.history.length});if(s.paths.length>24)s.paths.shift();
 updateFlags([flag]);log(label.startsWith('“')?'许遥':'选择',label);fx('paper');
 const el=document.querySelector('[data-do="pick:'+j+'"]');
 if(Motion.still()||!el)return go(to);
 el.classList.add('decided');el.closest('.choicePanel,.sendBox,.recorder')?.classList.add('deciding');
 choiceTimer=setTimeout(()=>{choiceTimer=0;go(to)},170)
}
function handleSpot(j){
 const a=now().action;
 if(a.kind!=='scan'||popup||s.i<now().lines.length||!a.list[j])return;
 const target=a.list[j],r=target.fn();
 if(r.code)return unlock(r);
 fx(r.sound);if(r.sound==='rewind')window.Signal?.pulse();
 popup={...r,who:target.label,x:target.x,y:target.y};
 if(r.short)return finishSpot();
 paint()
}
function finishSpot(){
 const r=popup;
 log(r.who,r.text);
 if(r.more?.length){r.text=r.more.shift();paint(true);return}
 popup=null;
 const fresh=r.flags.find(k=>keeps[k]&&!s.f[k]);updateFlags(r.flags);
 if(r.to){if(fresh)Motion.take(fresh,r);return go(r.to)}
 save();paint(true);
 if(r.short)Motion.reply(r);
 if(fresh)Motion.take(fresh,r)
}
function forward(){
 if(Bank.busy||choiceTimer||modal||page==='home')return;
 if(hidden){showScene();return}
 if($('.splash'))return paint(true);
 if(complete){complete();return}
 if(lastWord())return;
 if(popup)return finishSpot();
 const n=now();if(s.i>=n.lines.length)return;
 markSeen();s.i++;fx('click',1,.6);step()
}
function readLine(who,text,immediate,lead=0){
 const el=$('.prose'),box=$('.textbox');$('.sample').textContent=text;
 const done=()=>{
  box.classList.add('ready');
  if(lastWord())return silence();
  if(auto&&!modal&&!popup&&!hidden)advanceTimer=setTimeout(forward,(1020+text.length*70)*(1.6-pref.pace*.012));
 };
 let j=0;
 complete=()=>{clearTimeout(typer);complete=null;done()};
 if(immediate||pref.speed===0||!text){el.textContent=text;return complete()}
 // The full line stays in the same inline formatting context throughout the reveal.
 const chars=Array.from(text),runs=chars.map(c=>{
  const part=document.createElement('span');part.textContent=c;return part
 });
 el.replaceChildren(...runs);
 const next=()=>{
  if(!el.isConnected)return;
  runs[j++].className='lit';
  if(j>=chars.length)return complete();
  const c=chars[j-1],w='。？！'.includes(c)?5:'……'.includes(c)?4.5:'，、：'.includes(c)?2.6:' ”’.'.includes(c)?.55:1;
  typer=setTimeout(next,pref.speed*w)
 };
 if(lead&&!Motion.still())typer=setTimeout(next,lead);else next()
}
const chapterStarts={start:1,sep:2,press:3,lake:4,bus:4,above:4,lowtide:4,wake:5};
const cuts={
 shop:['第二天午后','东滨路口'],qq:['当天夜里','回到南油'],days:['又过了几天','暑假快结束了'],
 home:['周末傍晚','去姥姥家吃饭'],print:['吃过晚饭','陪妈妈上夜班'],sat:['开学前的周末','南油'],
 studio:['周五放学后','西楼的旧琴房'],poster:['周一午休','美术室'],read:['几天后','女生宿舍'],dorm:['下个星期','熄灯以后'],
 weekend:['周末回家','南油'],park:['周日傍晚','返校的路上'],sketch:['返校后的那一周','旧琴房'],october:['十月假期','南油图文店'],
 shoes:['十二月初','约好听试音的那天'],outside:['第二天清早','女生宿舍'],dec:['期末前','早读之前'],paper:['课间铃响过','教室'],office:['那天下午','年级办公室'],
 water:['第二天晚上','家里'],letters:['第二天晚上','家里'],visit:['十二月底','门诊走廊'],
 return:['元旦过后','回学校取书'],jan:['几天后','姥姥家'],printagain:['夜班','南油图文店'],fall:['期末考试那天','清晨']
};
function intertitle(n,art,isNew,immediate,was){
 if(immediate||popup||!pref.cinema||!n.lines.length||was==='pause'||was==='title')return false;
 const jump=n.id==='morning'&&s.i===faceAt[n.action.to]&&!isNew&&['art','together','exam'].includes(n.action.to)&&was==='line';
 if(!jump&&(!isNew||s.i!==0))return false;
 const chapter=!jump&&chapterStarts[n.id],dream=n.ch===4;
 const small=jump?[n.date.replace(/　/g,' '),n.place]:cuts[n.id];
 const silent=!chapter&&!small&&['red','move','spill'].includes(n.id);
 if(!chapter&&!small&&!silent)return false;
 const artEl=scene.lastElementChild;
 const still=Motion.still();
 if(still&&silent)return false;
 const duration=still?(chapter?1500:900):chapter?(dream?2150:2540):small?1480:(n.id==='red'?1120:n.id==='spill'?880:610);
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
 stage.innerHTML='<div class="splash '+mode+'" style="--pass:'+duration+'ms" data-do="skip-title" role="button" aria-label="跳过转场">'+inside+'</div>';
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
let currentCut=null;
const faceAt={meta:Infinity,together:7,art:6,rest:5,exam:5};
function artFor(n,i=s.i){
 if(n.id==='reel')return 'fixed';
 if(n.action.kind==='end'&&n.action.to==='art'&&i>=9)return 'faceproof';
 const a=n.action;
 return a.kind==='end'&&i>=faceAt[a.to]?faces[a.to]:n.art
}
function paint(immediate=false){
 stopType();
 const n=now(),a=n.action,atAction=!popup&&s.i>=n.lines.length,art=artFor(n);
 const pair=atAction?[a.kind==='reel'?'tape':a.other]:[];
 const next=()=>compose(n,a,atAction,art,immediate);
 if(Bank.get(art)&&pair.every(k=>!k||Bank.get(k)))next();
 else Bank.gate([art,...pair],next)
}
function preload(n,a){
 if(document.hidden)return;
 const one=typeof a==='string'?a:a.to;
 const book=story(s);
 const future=[one,...(a.rows||[]).map(r=>r[2])].filter(k=>book[k]);
 const ids=future.map(id=>book[id].art);
 if(!Bank.small()&&n.music===playing){
  const change=future.find(id=>book[id].music!==n.music);
  if(change)primeSong(book[change].music)
 }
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
 const first=!!chapterStarts[n.id]&&s.i===0&&pref.cinema;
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
 currentLine=lineID;
 if(ui==='line'||ui==='observe'){
  const [who,text]=popup?[popup.who,popup.text]:split(n.lines[s.i]);
  const sameLine=was===ui&&!newImage&&!isNew;
  const sameSpeaker=sameLine&&$('.caption strong')?.textContent===who;
  stage.innerHTML=hud(n)+(n.id==='inbox'?Motion.smsPreview(n):'')+dialogUI(n,who);
  const box=$('.textbox');
  if(!sameLine)box.classList.add('arrive');else if(!sameSpeaker)$('.caption strong').classList.add('newVoice');
  if(!popup&&newLine){Motion.line(n,who);EchoDeck.recall(n)}
  if(/短信|消息|验证/.test(who))box.classList.add('sms');
  if(/播|听力|· 录音|夜航/.test(who))box.classList.add('air');
  const lead=popLead(n,isNew&&!first);
  return readLine(who,text,immediate||!!popup,lead)
 }
 if(ui==='choice'){
  if(n.id==='inbox')return Motion.smsSelect(n);
  if(n.id==='fold')return EchoDeck.player(n);
  stage.innerHTML=hud(n)+'<div class="ask"><div class="choicePanel chrome"><h2>'+ic(0)+a.prompt+'</h2>'+a.rows.map(([txt],j)=>btn(txt,'pick:'+j,'option','aria-keyshortcuts="'+(j+1)+'" style="--i:'+j+'"')).join('')+'</div></div>';return
 }
 if(ui==='scan'){
  stage.innerHTML=hud(n)+'<div class="scan '+(tip?'hints':pref.marks?'':'noMarks')+'"><div class="aim chrome"><span>'+(tip?a.hint:a.task)+'</span>'+btn(ic(8)+(tip?'收起':'提示'),'hint','','aria-keyshortcuts="H"')+'</div>'+
   a.list.map(({label,x,y,w,h},j)=>{
    const off=y<20?' style="bottom:auto;top:calc(50% + 1.5cqw)"':x>87?' style="right:12%"':x<12?' style="left:12%"':'';
    const acquired={start:['wind',null,null,'filename','cup','pencil'],shop:[null,null,null,'rain'],home:['quiet',null,'melon','fare'],lake:[null,'d2','d1'],sep:['notice'],bus:['busTicket'],dorm:[null,'receipt','listen','lamp','guard'],above:[null,'neighbour','onDuty'],backs:['bun','type','ruler','roll',null,'shelf'],tide:['wing'],paper:[null,'sun','band'],lowtide:[null,'egret','heel']};
    const done=!!s.f[acquired[n.id]?.[j]];
    return btn('<b></b><em'+off+'>'+label+'</em>','spot:'+j,'spot'+(done?' done':''),'aria-label="'+label+'" style="--i:'+j+';left:'+x+'%;top:'+y+'%;width:'+w+'%;height:'+h+'%"')
   }).join('')+Motion.scanExtra(n)+'</div>';if(n.id==='backs')Motion.loupe();return
 }
 if(ui!=='end')return Motion.play(n,a);
 auto=false;
 stage.innerHTML='<div class="end"><div class="fine gold">醒来　/　'+String(Object.keys(endings).indexOf(a.to)+1).padStart(2,'0')+'　</div><h1>'+endings[a.to]+'</h1><p>夏天的背面　·　第 '+s.lap+' 次夏天　·　'+collection.end.length+' / 5</p><div class="bar">'+flat('带着记忆重来','replay')+flat('回到分歧','history')+flat('相册','gallery')+flat('标题','home')+'</div></div>'
}
function popLead(n,enter){
 if(!enter||!pref.cinema)return 0;
 return ['poster','shoes','move','spill','lowtide','wake'].includes(n.id)?460:100
}
function showScene(){hidden=!hidden;paint(true)}

function hidePanel(redraw=true){
 if(modal==='code')Motion.disarmPhone();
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
 if(!paths.length)logTab='lines';
 const blank=avail?'<button class="record missing" data-do="reply"><b>一月的清晨</b><span>'+(tapReply?'笃。　……':'　　＿＿＿＿＿＿＿＿＿＿＿＿　　')+'</span><i>'+(tapReply?'再敲一下':'敲一敲')+'</i></button>':'';
 const rows=s.history.map(([w,t])=>'<div class="record'+(w==='•'?' logHead':['留下','选择'].includes(w)?' logPick':'')+'"><b>'+esc(w)+'</b><span>'+esc(t)+'</span></div>').join('');
 const branches=paths.map((m,j)=>{
  const n=story({...s,id:m.id,f:m.f})[m.id];
  return '<button class="pathEntry" data-do="jump:'+j+'"><img alt="" src="'+img(n.art)+'"><span><small>'+n.date+'　·　'+n.place+'</small><strong>'+n.action.prompt+'</strong><em>'+esc(s.history[m.index]?.[1]||'')+'</em></span><i>回到此处　›</i></button>'
 }).reverse().join('');
 const head=paths.length?tabs('logs',{lines:'对白',paths:'回到分歧'},logTab):'';
 panel('回看','<div class="logtabs">'+head+'</div><div class="logs">'+(logTab==='paths'?branches:rows+blank)+'</div>',false,'history',5);
 const body=$('.logs');if(logTab==='lines')body.scrollTop=body.scrollHeight
}
function jump(j){
 const m=s.paths?.[j];if(!m)return;
 const f={...m.f},n=story({...s,f})[m.id];
 const fresh={...s,id:m.id,f,i:n.lines.length,paths:s.paths.slice(0,j),history:s.history.slice(0,m.index),progress:0};
 if(!f.reply)delete fresh.echo;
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
function disk(){
 const c=Bank.cache,ready=c.state==='ready',unavailable=c.state==='unsupported',update=c.state==='update';
 panel('离线保存','<p class="cacheReport" role="status"></p><p>'+(ready?'图像和录音已保存在本机。下次用这个浏览器打开同一网址即可。':unavailable?'当前浏览器仅支持在线游玩。':update?'新版将重新打开这个页面。其他游戏页可以继续游玩。':'首次游玩会按场景读取素材。也可以把全部图像和录音保存在此浏览器中。')+'</p><div class="bar">'+(unavailable||ready||c.state==='working'?'':flat(update?'重新打开':'补全离线资源','redownload'))+flat(c.state==='working'?'后台继续':'返回','close')+'</div>',true,'disk',2);Bank.showDisk()
}
const mementos={
 pencil:['暑假　·　蓝漆','齿孔把笔尾的漆啃秃了。我借邱圆的指甲油补过一次。指甲油里有亮片。'],
 tape:['暑假　·　A 面','第七题。我妈骑车从左边经过。她骑得快，骑到右边的时候，已经换成了一个讲英语的男人。'],
 date:['八月十七日　·　东滨路口','08 / 17。老板娘在背面盖了个小小的“赠”。那天多洗了第四张。'],
 slip:['八月底　·　手写的地址','“周六，素描，免费试听。”前面一行小字，姥爷的新眼镜，镜框照旧，镜片照旧。'],
 key:['放学以后','美术室。钥匙上沾着一粒没化掉的蓝色粉笔灰。'],
 leaf:['开学那周　·　旧琴房','本周速写，画家里一个最忙的人。我妈倒是好画，只要画好后脑勺。'],
 busTicket:['有去有回','校门 → 南油大道 → 眼镜店 → 画室 → 海上世界。照镜退两站，拉环进一站，提前一站按铃。'],
 proof:['九月下旬　·　转发','赵航说要堵我的那条短信，圆圆手机里也留了一份。'],
 reply:['一月的清晨　·　左声道','敲两下。我还听得见。'],
 report:['十二月底　·　预约','病历夹里有一张换班条。签名的地方，妈习惯性地写了我的名字。'],
 plane:['从一月飞回来的纸','折痕里有一条空着的记录。到“回看”里，敲一敲那条空白。'],
 band:['期末前　·　406','唐梨挑的蓝，邱圆缝的数字。四写得太像九，我们短暂住过一天九〇六。']
};
const spriteAt=[[2.03,2.76],[33.15,2.14],[66.62,2.35],[98.43,2.21],[1.29,48.83],[33.06,48.34],[66.85,48.9],[99.13,49.1],[1.24,95.72],[32.87,94.06],[65.88,96.34],[99.22,95.99]];
function charm(k){const [x,y]=spriteAt[Object.keys(keeps).indexOf(k)];return '<span class="memento" style="--x:'+x+'%;--y:'+y+'%"></span>'}

function items(selected=''){
 if(!Bank.get('trinkets'))return Bank.gate(['trinkets'],()=>items(selected),()=>hidePanel());
 document.documentElement.style.setProperty('--trinkets','url("'+Bank.pic('trinkets')+'")');
 const found=Object.keys(mementos).filter(k=>s.f[k]);
 const item=found.includes(selected)?selected:found.at(-1);
 let list=Object.keys(mementos).map((k,i)=>{
  const icon=charm(k);
  return s.f[k]?btn(icon,'remember:'+k,k===item?'picked':'','aria-label="'+keeps[k]+'" title="'+keeps[k]+'"'):'<span class="emptyCell"></span>'
 }).join('');
 const back=item==='proof'&&s.f.carbon?'六栋三〇二。空桶放在门口。爸爸打错的字、许遥发来的话都在。':item==='proof'?(s.f.keptDad?'爸爸的第一条短信。“秋园我是爸爸”':'八月十七日，许遥。“'+photoConsent(s.f)+'”'):
mementos[item]?.[1];
 const note=item?'<strong>'+keeps[item]+'</strong><small>'+mementos[item][0]+'</small><p>'+back+'</p>':'<strong>空抽屉</strong><p>有一小层晒热的铅笔屑。</p>';
 panel('拾物　·　第 '+s.lap+' 次夏天','<div class="drawer"><div class="boxes">'+list+'</div><div class="itemNote">'+note+'</div></div><div class="storage"><span>'+found.length+' / 12</span>　选中旧物，翻到背面。</div>',false,'items',6);
}

function stopWinding(){Motion.stopHold()}
function unlock(){
 if(!Bank.get('phone'))return Bank.gate(['phone'],unlock);
 stopType();remember('art','phone');modal='code';stage.inert=true;backdrop('phone');Motion.setMode('phone',now(),true,lastUI);Motion.reveal('phone',false);
 const keys=[1,2,3,4,5,6,7,8,9,'退格',0,'确定'].map((v,j)=>{
  const x=[23.4,29,34.6][j%3],y=61+Math.floor(j/3)*5.99;
  return btn('','num:'+v,'phoneKey','aria-label="'+v+'" style="left:'+x+'%;top:'+y+'%"')
 }).join('');
 layer.innerHTML='<div class="phoneFace fill" role="dialog" aria-modal="true" aria-label="收件箱"><div class="lcd">收件箱<input class="num" maxlength="4" type="text" inputmode="numeric" autocomplete="off" placeholder="····" aria-label="四位密码"><div>删除　　确定</div></div>'+
 keys+btn('','num:确定','phoneKey','aria-label="确认" style="left:29%;top:51%"')+btn('','num:退格','phoneKey','aria-label="删除" style="left:23%;top:48%"')+btn('','num:确定','phoneKey','aria-label="确定备份" style="left:35%;top:48%"')+
 '<div class="phoneNote"><span class="fine gold">2006.09.21　22:06</span><h2>收件箱</h2><p id="code-msg">邱圆的手机　·　合照那天的月和日。</p><p class="small">点击手机按键，或使用键盘输入。<br>星号删除，井号确认。</p><div class="bar">'+flat('返回书桌','close')+flat('确定','num:确定')+'</div></div></div>';
 $('.num').focus();$('.num').oninput=e=>{$('#code-msg').textContent='邱圆的手机　·　合照那天的月和日。';e.target.value=e.target.value.replace(/\D/g,'');Motion.keyTone(e.target.value.at(-1)||'退格')};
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
 if(v!=='确定')$('#code-msg').textContent='邱圆的手机　·　合照那天的月和日。';
 if(v==='确定'){
  if(input.value==='0817'){
   Motion.phoneOK(()=>{hidePanel(false);log('手机','新消息　等待接收');go('inbox')});
  }else{$('#code-msg').textContent='日期不对。去拾物里找找合照，或翻翻桌上的杂志。';input.value='';input.focus();Motion.wrong('.lcd')}
 }else{input.value=v==='退格'?input.value.slice(0,-1):(input.value+v).slice(0,4);input.focus();Motion.keyTone(v)}
}

function help(){
 panel('游玩说明','<p>南油，二〇〇六年夏。许遥在右耳里听歌，左边归你。</p>'+
 '<div class="record"><b>阅读</b>点击画面、空格或回车。再按一次，读完整句。数字键可以选取分歧。</div>'+
 '<div class="record"><b>调查</b>点画面上的微光。H 键显示提示。拖动的地方也可以点按，或用方向键和回车。</div>'+
 '<div class="record"><b>回看</b>L 键或滚轮向上。回看里可以回到本轮的选择，长按 Ctrl 跳过读完的文字。</div>'+
 '<div class="record"><b>其他</b>S 存读，M 静音，F 全屏。右键或 V 隐藏界面。Esc 返回或暂停。</div>'+
 '<p>进度自动保存在本机。换设备前，可在存读窗口导出。</p><p class="gold">故事涉及校园排挤、骚扰和抑郁经历。</p>',false,'help',8)
}
function credits(){
 panel('制作信息','<p>夏天的背面　／　0.4.1</p><p>一部发生在深圳湾畔的互动小说。故事里的人物、学校与电台节目均为虚构。</p>'+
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

function alignEdition(t,n){
 if(t.revision===4)return;
 const old=legacyCount(t,n.action.to);
 if((t.revision!==undefined&&t.revision!==3)||old===undefined||t.i>old||(t.i===old&&typeof n.action==='string'))throw Error();
 if(t.i===old)t.i=n.lines.length;
 else{
  const [name,text]=t.history.at(-1)||[];
  const offset=n.lines.findIndex(line=>{const [who,content]=split(line);return name===who&&text===content});
  t.i=offset<0?0:offset;
 }
 t.revision=4
}
function validate(t){
 const flagsOK=o=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length<=165&&Object.entries(o).every(([k,v])=>/^[a-zA-Z][a-zA-Z0-9]{0,24}$/.test(k)&&!Object.hasOwn(Object.prototype,k)&&v===true);
 const timeOK=x=>typeof x==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(x);
 if(!t||t.v!==3||!Number.isSafeInteger(t.lap)||t.lap<1||typeof t.carry!=='boolean'||!flagsOK(t.f))throw Error();
 if(!Number.isFinite(t.time)||typeof t.id!=='string'||!Array.isArray(t.history)||t.history.length>1500||t.history.some(r=>!Array.isArray(r)||r.length!==2||r.some(x=>typeof x!=='string'||x.length>500)))throw Error();
 if(t.echo!==undefined&&!timeOK(t.echo))throw Error();
 if(t.f.reply&&(!t.carry||!timeOK(t.echo)))throw Error();
 const book=story(t),n=book[t.id];
 if(!Object.hasOwn(book,t.id)||!Number.isInteger(t.i)||t.i<0)throw Error();
 alignEdition(t,n);
 if(t.i>n.lines.length||(t.i===n.lines.length&&typeof n.action==='string'))throw Error();
 if(t.progress!==undefined){
  const value=t.progress,type=n.action.kind;
  if(!Number.isFinite(value)||value<0||value>(type==='dial'?1080:type==='knock'?3:100))throw Error();
  if(type==='dial'&&value&&(value<880||!Number.isInteger(value))||type==='knock'&&!Number.isInteger(value))throw Error()
 }
 if(t.paths!==undefined){
  if(!Array.isArray(t.paths)||t.paths.length>24)throw Error();
  for(const m of t.paths)if(!m||!Number.isInteger(m.index)||m.index<0||m.index>t.history.length||typeof m.id!=='string'||!Object.hasOwn(book,m.id)||book[m.id].action.kind!=='choice'||!flagsOK(m.f))throw Error()
 }
 return t
}
function autoSlot(){try{return validate(read('auto'))}catch{return null}}
function resume(data){
 try{validate(data)}catch{notify('这份记录无法读取');return}
 hidePanel(false);page='play';auto=tip=hidden=false;popup=null;currentLine='';currentShot='';coming='';Motion.clear();s=data;if(homePause){homePause=false;music(now().music,true)}
 remember('art',now().art);save();paint(true)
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
 if(k==='next')return forward();
 if(k==='audition')return EchoDeck.listen(+v,el);
 if(Motion.command(k,v,el))return;
 if(!['num','pick','spot','skip-title','playHome','mute'].includes(k))fx('click',1.03,.85);
 if(k==='settings')settingsTab='display';
 if(k==='pick')return choosePath(+v);
 if(k==='spot')return handleSpot(+v);
 if(k==='num')return num(v);
 if(k==='skip-title')return paint(true);
 const commands={
 new:()=>autoSlot()?ask('新的夏天','开始新的故事会替换自动进度。手动存档和回忆相册仍会保留。','begin','从头开始'):begin(),
 begin:()=>begin(),replay:()=>begin(true,s.lap+1),continue:()=>resume(autoSlot()),home,settings,help,credits,slots,pause,history:()=>history($('.end')?'paths':'lines'),items,reply,gallery,remember:()=>items(v),
 disk,redownload:()=>{Bank.cacheAgain();hidePanel()},logs:()=>history(v),
 jump:()=>ask('回到这一次选择','从这里重新往下读。相册和手动存档会保留。','jumpNow:'+v,'回到这里'),jumpNow:()=>jump(+v),
 cinema:()=>{pref.cinema=!pref.cinema;write('settings',pref);settings()},
 view:()=>viewer(v),listen:()=>listen(v,el),viewNext:()=>switchPhoto(1),viewPrev:()=>switchPhoto(-1),
 album:()=>{albumTab=v;gallery()},page:()=>{albumPage+=Number(v);gallery()},
 setup:()=>{settingsTab=v;settings()},profile:()=>updateMode(v),
 motion:()=>{pref.motion=!pref.motion;write('settings',pref);effect();settings()},
 playHome:homeSound,prevTrack:()=>changeTrack(-1),nextTrack:()=>changeTrack(1),
 close:()=>modal==='viewer'?gallery():hidePanel(),
 hint:()=>{tip=!tip;paint(true)},hide:()=>{hidePanel(false);showScene()},
 auto:()=>{auto=!auto;paint(true)},
 mute:()=>{allMute();if(modal==='settings')settings();else if(page==='home'&&!modal)home();else notify(mute?'已静音':'声音已开启')},
 marks:()=>{pref.marks=!pref.marks;write('settings',pref);settings()},
 full,save:()=>read(v)?ask('覆盖存档','替换这个位置的原有存档吗？','saveNow:'+v,'替换'):action('saveNow:'+v),
 saveNow:()=>{save(v);slots();$('#'+v).classList.add('justSaved');$('#'+v+' .small').insertAdjacentHTML('beforeend','　✓ 已存');if(!storageOK)notify('仅本次打开期间有效')},
 load:()=>page==='play'?ask('读取存档','读档后当前的自动进度会被替换。','loadNow:'+v,'读取'):resume(read(v)),loadNow:()=>resume(read(v)),
 export:download,import:()=>$('#upload').click()
 };
 if(commands[k])commands[k]()
}
document.addEventListener('click',e=>{
 const silent=!soundReady;const isPlayer=e.target.closest('[data-do=playHome]');
 if(!isPlayer||silent)enableSound();setMini();
 if(choiceTimer||Motion.locked||e.target.closest('#soundHint,#waiting'))return;
 if(silent&&!mute&&e.target.closest('[data-do=playHome]'))return;
 if(hidden){showScene();return}
 const el=e.target.closest('[data-do]');
 if(el)return action(el.dataset.do,el);
 if(e.target.matches('.modal'))hidePanel()
});
document.addEventListener('input',e=>{
 const k=e.target.dataset.setting;if(!k)return;
 pref[k]=Number(e.target.value);write('settings',pref);$('#val-'+k).textContent=pref[k]+(k==='speed'?' 毫秒':' %');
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
 if(e.key==='Control'&&!e.repeat&&page==='play'&&!modal){clearInterval(skipTimer);skipTimer=setInterval(fastRead,100);return}
 if(e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
 const k=e.key.toLowerCase();
 enableSound();
 if(k==='escape'){
  if(modal)return action('close');
  if(hidden)return showScene();
  if(page==='play')pause();
  return;
 }
 if(modal){
  if(modal==='viewer'&&['arrowleft','arrowright'].includes(k))return switchPhoto(k==='arrowleft'?-1:1);
  if(modal==='code'&&k==='enter'&&e.target.tagName!=='BUTTON'){e.preventDefault();num('确定')}else if(modal==='code'&&e.target!==$('.num')&&/^[0-9]$/.test(k)){num(k)}
  return
 }
 if(k==='f')return full();
 if(k==='m')return action('mute');
 if(page!=='play')return;
 if(hidden){e.preventDefault();return showScene()}
 if(k==='v')return showScene();
 if(k==='s')return slots();
 if(k==='l')return history('lines');
 if(k==='i')return items();
 if((k==='enter'||k===' ')&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible')&&!e.target.matches('.spindle'))return;
 if(Motion.key(e,k))return;
 if(k==='h'&&!popup&&now().action.kind==='scan'&&s.i>=now().lines.length)return action('hint');
 if(k==='enter'||k===' '){
  e.preventDefault();if($('.splash'))paint(true);else forward();
 }
});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)suspendSound();
 else resumeSound();
});
function suspendSound(){
 EchoDeck.stop(false);stopWinding();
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


/* 镜头、装置和手势。所有场景都来自平面原画。 */
'use strict';
const Motion=(()=>{
 const lens=document.querySelector('#lens'),props=document.querySelector('#props'),game=document.querySelector('#game');
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const still=()=>!pref.motion||reduce.matches;
 let timers=[],progressTimer=0,phoneTimer=0,hold=0,holding=false,windTo=0,windTime=0,seekingStation=0,lastTuned=0,lockAction=false,hand=0;
 const later=(cb,ms)=>{const t=setTimeout(()=>{timers=timers.filter(i=>i!==t);cb()},ms);timers.push(t);return t};
 const layer=(css,content='')=>{const el=document.createElement('div');el.className=css;el.innerHTML=content;return el};
 const imageTag=(name,style='')=>'<img alt="" draggable="false" src="'+Bank.pic(name)+'" style="'+style+'">';
 const reduced=()=>{if(still()){clear();lens.style.transform='none'}};
 reduce.addEventListener?.('change',reduced);
 function playFrames(el,frames,ms,easing='cubic-bezier(.18,.75,.25,1)',opt={}){
  if(!el||!el.animate||still())return;
  return el.animate(frames,{duration:ms,easing,...opt})
 }
 function clear(){
  lens.querySelector('.wetPrint')?.remove();
  EchoDeck.stop(false);pause();stopHold();props.replaceChildren();lens.getAnimations().forEach(a=>a.cancel());lens.style.transform='';lastTuned=0
 }
 function pause(){
  WinterDesk.halt(false);
  timers.forEach(clearTimeout);timers=[];lockAction=false;
  clearTimeout(progressTimer);stopHold()
 }
 // 只给主动关闭的窗口留退场时间；载入、跳转和切换页签不等待它。
 function closeWindow(panel,done){
  if(!panel||!panel.classList.contains('modal')||still()||!panel.animate)return done();
  const sheet=panel.querySelector('.sheet');
  if(!sheet)return done();
  lockAction=true;
  playFrames(panel,[{opacity:1},{opacity:0}],162,'ease-in',{fill:'forwards'});
  playFrames(sheet,[{translate:'0 0',scale:'1'},{translate:'0 .48cqw',scale:'.984'}],162,'cubic-bezier(.4,0,.6,1)',{fill:'forwards'});
  setTimeout(()=>{if(panel.isConnected){lockAction=false;done()}},168)
 }
 function focusPanel(){
  const el=document.querySelector('.sheet');if(!el)return;
  el.tabIndex=-1;el.focus({preventScroll:true})
 }
 function setMode(ui,n,fresh,was){
  game.dataset.mode=ui;game.dataset.story=n.id;game.dataset.season=n.ch;
  if(fresh||ui!==was)props.replaceChildren();
  if(fresh||!['line','observe','hidden'].includes(ui)){
   for(const a of lens.getAnimations())a.cancel();
   lens.style.transform='';
  }
 }
 const anchor={
  redsea:'43% 42%',cover:'71% 33%',room:'45% 58%',portrait:'54% 52%',grand:'55% 54%',studio:'68% 53%',
  poster:'57% 63%',shoes:'44% 63%',friends:'50% 42%',window:'25% 36%',park:'70% 32%',above:'47% 29%',night:'50% 49%',office:'39% 51%',
  desk:'42% 68%',mother:'53% 46%',awake:'54% 36%',endMeta:'53% 40%',endArt:'65% 52%',proof:'40% 54%',glass:'68% 55%'
 };
 const cues={cover:'dawn',photo:'shutter',wound:'cut',retouch:'tune',lake:'drift',sep:'dawn',bus:'drift',above:'drift',tide:'cut',reverse:'tune',press:'cut',break:'cut',spill:'cut',lowtide:'drift',wake:'dawn',mirror:'tune'};
 function reveal(art,title=false){
  const print=lens.querySelector('.wetPrint');
  if(print){
   if(still()||print.dataset.art!==art)print.remove();
   else{
    const dissolve=playFrames(print,[{opacity:1,offset:0},{opacity:1,offset:.14},{opacity:0,offset:1}],2080,'ease-in-out',{fill:'both'});
    if(dissolve)dissolve.onfinish=()=>print.remove();else print.remove()
   }
  }
  if(still())return;
  lens.style.transformOrigin=anchor[art]||'50% 50%';
  if(title||game.dataset.mode==='line'&&pref.cinema){
   const from=art==='shoes'||art==='window'?1.04:1,to=title?1.025:from===1?1.031:1;
   playFrames(lens,[{transform:'scale('+from+')'},{transform:'scale('+to+')'}],title?22000:17400,'ease-in-out',{iterations:title?Infinity:1,direction:'alternate',fill:'forwards'})
  }
 }
 function enter(n){
  const action=cues[n.id];if(action)requestAnimationFrame(()=>requestAnimationFrame(()=>{if(page==='play'&&s.id===n.id)window.Signal?.cue(action)}));
  const entry={red:'sea',reel:'tape',retouch:'keys',shop:'cycle',studio:'pencil',poster:'paper',bus:'chime',lake:'sea',tide:'sea',reverse:'paper',sep:'bell',press:'paper',shoes:'knock',move:'paper',paper:'bell',visit:'paper',fall:'keys',lowtide:'horn',draft:'paper',spill:'knock'};
  if(entry[n.id])fx(entry[n.id],n.id==='shoes'?.66:1,n.id==='shoes'?.35:.85);
  if(n.id==='ontheair'||(n.id==='restore'&&s.f.song))lastTuned=0
 }
 function line(n,who){
  const t=n.lines[s.i]||'';
  if(t.includes('叮。叮铃。'))fx('cycle');
  if(n.id==='signal'&&s.i===2){fx('sms');window.Signal?.cue('tune')}
  if(n.id==='inbox'&&/^(暑假　许遥|开学那天　爸爸|送水)\|/.test(t))fx('keys',t.startsWith('暑假')?.98:1.12);
  if(t.includes('两下床架')||t.includes('铁床响了两下')||t.includes('绿门那边敲了两下')){
   fx('knock',.9);later(()=>fx('knock',1.04),260);
   if(t.includes('我敲了三下'))[1090,1300,1510].forEach((ms,j)=>later(()=>fx('knock',.77+.06*j),ms))
  }
  if(t.includes('木凳在水泥地')||t.includes('画了三个洞')||t.includes('铅笔在纸上走'))fx('pencil');
  if(/短信|消息|验证/.test(who)){fx('sms',who==='赵航 · 短信'?.9:1,.72)}
  if(t.includes('空饮料瓶')||t.includes('咔哒'))fx('keys',.55);
  if(t.includes('两只手把耳朵'))window.Signal?.cue('cut');
  if(n.id==='mirror'&&s.i===4)fx('fan');
  if(n.id==='morning'&&n.action.to==='exam'&&s.i===5)fx('bell');
  if(n.id==='morning'&&n.action.to==='art'&&s.i===9)fx('paper');
  if(n.id==='shoulder'&&t.startsWith('妈妈'))window.Signal?.cue('tune');
  if(t.includes('临时挨着')||t.includes('拿起那张纸'))fx('paper');
 }
 function effect(mark){
  if(!mark)return;
  if(['tune','light','gate'].includes(mark))window.Signal?.cue(mark==='light'?'dawn':mark==='gate'?'drift':'tune');
  if(still())return;
  const frame=Bank.get(currentArt);if(!frame)return;
  function copy(css){const el=layer(css,imageTag(currentArt));props.appendChild(el);return el}
  let e,act;
  if(mark==='wind'&&currentArt==='room'){
   e=copy('fanBlur');act=playFrames(e,[{opacity:0,filter:'blur(0)'},{opacity:.8,filter:'blur(2px)',offset:.28},{opacity:0,filter:'blur(4px)'}],1400);
   const paper=copy('windPage');playFrames(paper,[{transform:'none'},{transform:'translate(-.32cqw,-.59cqw) rotate(-.7deg)'},{transform:'none'}],660);setTimeout(()=>paper.remove(),680)
  }else if(mark==='bubble'){
   e=copy('water');act=playFrames(e,[{transform:'scale(1)',opacity:.85},{transform:'scale(1.13)',opacity:0,filter:'blur(3px)'}],940)
  }else if(mark==='plane'){
   e=copy('fly');act=playFrames(e,[{transform:'translate(0,0)',opacity:.88},{transform:'translate(4cqw,-1.3cqw)',opacity:0}],960)
  }else if(mark==='advance'||mark==='reverse'){
   playFrames(lens,[{transform:'scale(1.009) translateY(.16cqw)'},{transform:'scale(1.035) translateY(-.48cqw)'},{transform:'none'}],640);
   if(mark==='advance'){e=copy('swing');act=playFrames(e,[{transform:'rotate(0)'},{transform:'rotate(13deg)',offset:.28},{transform:'rotate(-6deg)',offset:.68},{transform:'rotate(0)',opacity:0}],750)}
  }else if(mark==='lamp'){
   e=layer('lampLow');props.appendChild(e);act=playFrames(e,[{opacity:.05},{opacity:.66},{opacity:0}],1900)
  }
  if(e)setTimeout(()=>e.remove(),(act?.effect.getTiming().duration||800)+35)
 }
 function reply(r){
  effect(r.mark);
  const note=layer('feedback chrome',esc(r.text));note.setAttribute('role','status');stage.appendChild(note);
  setTimeout(()=>note.remove(),3600)
 }
 function take(key,r){
  if(still())return;
  Bank.warm('trinkets');
  const spr=layer('taken',charm(key));game.appendChild(spr);
  const target=$('[data-do=items]')?.getBoundingClientRect(),box=game.getBoundingClientRect();
  const endX=target?target.x+target.width/2-box.x:box.width*.74,endY=target?target.y+target.height/2-box.y:box.height*.06;
  let x=box.width*r.x/100,y=box.height*r.y/100;
  const pos=(x,y,z)=>'translate('+x+'px,'+y+'px) translate(-50%,-50%) scale('+z+')';
  playFrames(spr,[{transform:pos(x,y,.28),opacity:0},{transform:pos(x,y-box.height*.05,1.03),opacity:1,offset:.24},{transform:pos((endX+x)*.5,(endY+y)*.43,.88),opacity:1,offset:.62},{transform:pos(endX,endY,.23),opacity:0}],780,'cubic-bezier(.35,0,.59,1)');
  setTimeout(()=>{spr.remove();playFrames($('[data-do=items] .ico'),[{scale:'1'},{scale:'1.27'},{scale:'1'}],320)},770)
 }
 function loupe(){
  const root=document.querySelector('.scan');if(!root)return;
  const glass=layer('loupe',imageTag('backs'));
  glass.setAttribute('aria-hidden','true');root.appendChild(glass);
  const photo=glass.firstChild;
  function look(el,clientX,clientY){
   const r=game.getBoundingClientRect(),pos=el.getBoundingClientRect();
   const x=((clientX??(pos.x+pos.width*.5))-r.left)/r.width;
   const y=((clientY??(pos.y+pos.height*.48))-r.top)/r.height;
   const cx=Math.max(.097,Math.min(.903,x)),cy=Math.max(.197,Math.min(.822,y));
   glass.style.left=(cx*100)+'%';glass.style.top=(cy*100)+'%';
   photo.style.left=(x*100)*(-1.93)+'cqw';photo.style.top=(y*56.25)*(-1.93)+'cqw';
   glass.classList.add('out')
  }
  for(const node of root.querySelectorAll('.spot')){
   node.onpointermove=e=>{if(e.pointerType!=='touch')look(node,e.clientX,e.clientY)};
   node.onpointerleave=()=>glass.classList.remove('out');
   node.onfocus=()=>{if(node.matches(':focus-visible'))look(node)};
   node.onblur=()=>glass.classList.remove('out')
  }
 }
 function scanExtra(n){
  if(n.id!=='bus'||!s.f.busTicket)return '';
  const idx=s.f.busA?0:s.f.busB?1:s.f.busC?2:s.f.busD?3:4;
  const stations=['校门','南油大道','眼镜店','画室','海上世界'];
  return '<div class="route chrome"><div class="routeList" aria-live="polite">'+stations.map((v,j)=>'<span class="'+(j===idx?'thisStop':'')+'">'+v+'</span>').join('')+'</div><div class="ride"><span>后视镜　−2</span><span>吊环　＋1</span><span>按铃　本站下车</span></div></div>'
 }
 function wrong(q){
  fx('keys',.61,.65);playFrames($(q),[{translate:'0'},{translate:'.4cqw'},{translate:'-.34cqw'},{translate:'.17cqw'},{translate:'0'}],260)
 }
 function keyTone(v){
  fx('keys',v==='退格'?.74:1+(+v-4)*.043);
  const k=$('[data-do="num:'+v+'"]');playFrames(k,[{background:'#faff9766'},{background:'transparent'}],260)
 }
 function phoneOK(cb){
  if(phoneTimer)return;
  const lcd=$('.lcd');if(!lcd)return;
  lcd.innerHTML='收件箱<div class="sent">1 / 3</div>未读短信';
  $('#code-msg').textContent='又进来一条。';
  fx('sms',1.05,.75);
  setTimeout(()=>{if(lcd.isConnected){lcd.querySelector('.sent').textContent='2 / 3';fx('sms',.96,.74)}},680);
  if(!still())later(()=>{if(lcd.isConnected)lcd.querySelector('.sent').textContent='3 / 3'},1260);
  phoneTimer=setTimeout(()=>{phoneTimer=0;cb()},still()?170:1870)
 }
 function disarmPhone(){clearTimeout(phoneTimer);phoneTimer=0}
 function clarity(){const hz=s.progress||915,dist=Math.abs(hz-stationAt(hz).hz);return dist<2?1:.045+.73*Math.pow(Math.max(0,1-dist/22),2)}
 function cleanRange(val){return Math.min(100,Math.max(0,val))}
 function changed(){clearTimeout(progressTimer);progressTimer=setTimeout(()=>{if(page==='play')save()},160)}
 // 轻点只增加目标，转轮沿惯性追上目标；松手不截断一次已经开始的转动。
 function stopHold(){
  holding=false;cancelAnimationFrame(hold);hold=0;windTime=0;windTo=0;hand++;seekingStation=0
 }
 function settleReel(){
  stopHold();lockAction=true;
  const tail=!!s.windRight;
  commitDevice(tail?'looseEnd':'oldSong',tail?'右边 · 带尾没听过的那一截':'左边 · 卷回第七题');
  s.f.tape=true;fx('tape',tail?.84:1.06);
  later(()=>{lockAction=false;go(tail?'looseTail':'wound')},still()?8:1140)
 }
 function turn(t){
  hold=0;
  if(!$('.spindle')||lockAction||modal||hidden||document.hidden)return stopHold();
  const elapsed=Math.max(0,Math.min(72,t-windTime));windTime=t;
  const current=s.progress||0;
  if(holding)windTo=Math.min(100,Math.max(windTo,current+elapsed*.027));
  const goal=Math.max(0,windTo-current);
  const speed=holding||goal>4?.027:Math.max(.0036,.027*goal/4);
  s.progress=cleanRange(current+Math.min(goal,elapsed*speed));
  updateReel();
  if(s.progress>=99.999){s.progress=100;updateReel();return settleReel()}
  if(holding||windTo>s.progress)hold=requestAnimationFrame(turn);
  else{windTime=0;save()}
 }
 function holdStart(keep=true,right=!!s.windRight){
  if(holding||lockAction||!$('.spindle')||modal||hidden)return;
  if(!!s.windRight!==right){stopHold();s.progress=0;s.windRight=right;updateReel()}
  enableSound();fx('tape',right?.8:.93,.7);holding=keep;
  windTo=Math.min(100,Math.max(windTo,s.progress||0)+25);
  if(still()){
   s.progress=windTo;updateReel();
   if(s.progress>=100)return settleReel();
   save()
  }
  if(!hold){windTime=performance.now();hold=requestAnimationFrame(turn)}
 }
 function release(){
  if(!holding)return;
  holding=false;
  if(s.id==='reel'&&!lockAction)save()
 }
 function updateReel(){
  const v=s.progress||0, panel=$('.reel');
  if(!panel)return;
  $('.aim')?.style.setProperty('--winding',v+'%');panel.style.setProperty('--spin',still()?'0deg':v*(s.windRight?-8.5:8.5)+'deg');
  panel.style.setProperty('--take',1-v*.00965);
  panel.classList.toggle('spoolRight',!!s.windRight);
  panel.querySelectorAll('.spindle').forEach((el,j)=>el.setAttribute('aria-label',(j?'往带尾卷':'卷回第七题')+(!!j===!!s.windRight&&v?'　'+Math.round(v)+'%':'')));
  if(v===100)panel.classList.add('rewound')
 }

 // 带圈、铅笔和带芯是同一张底片的一部分。按背景当前的播放位置接入，
 // 关闭菜单或恢复界面时，如果背景已经显完，就不再淡入一次。
 function followBackdrop(node){
  if(still()||!node?.animate)return;
  const frame=document.querySelector('#scene')?.lastElementChild;
  const fade=frame?.getAnimations?.().find(a=>a.animationName==='appear'&&a.playState==='running');
  if(!fade)return;
  const dissolve=node.animate(fade.effect.getKeyframes(),{...fade.effect.getTiming(),fill:'backwards'});
  if(fade.startTime!=null)dissolve.startTime=fade.startTime;
  else if(fade.currentTime)dissolve.currentTime=fade.currentTime;
  // 过场中改成静止模式时，背景会立即取消这次淡入。
  const remove=()=>dissolve.cancel();
  fade.addEventListener('cancel',remove,{once:true});
  dissolve.onfinish=dissolve.oncancel=()=>fade.removeEventListener('cancel',remove)
 }
 function reel(){
  return '<div class="reel">'+
   '<div class="reelCrop left">'+imageTag('fixed')+'</div><div class="reelCrop right">'+imageTag('fixed')+'</div>'+
   '<div class="pencilTop">'+imageTag('tape')+'</div>'+
   '<div class="loose">'+imageTag('tape')+'</div>'+
   btn('<i></i>','wind','spindle','aria-label="卷回第七题"')+btn('<i></i>','windRight','spindle tailHub','aria-label="往带尾卷"')+
   '</div>'
 }
 function wipe(a){
  const back=a.side==='before';
  return '<div class="cutting '+(back?'backward':'')+'">'+
   '<div class="across">'+imageTag(a.other)+'</div>'+(!back?'<div class="red appearing">'+imageTag('towers')+'</div>':'')+
   '<div class="registration"><i>‹　›</i></div>'+
   '<input type="range" class="inkbar" aria-label="'+a.prompt+'" min="0" max="100" step="1" value="'+(s.progress||0)+'">'+
   '<div class="lab chrome">'+
   btn(back?'显影':'铺满','wipeall','flat')+btn(back?'先不揭开':'交原图','wipealt','flat')+btn(a.button,'wipeend','flat primary')+'</div></div>'
 }
 function updateWipe(v){
  const el=$('.cutting');if(!el||lockAction)return;
  const back=el.classList.contains('backward');const val=cleanRange(v);
  s.progress=val;const x=back?val:100-val;
  el.style.setProperty('--head',x+'%');el.style.setProperty('--fill',val+'%');
  el.style.setProperty('--handle',Math.max(2.2,Math.min(97.8,x))+'%');
  el.querySelector('.inkbar').value=val;
  const done=val>=86;
  $('[data-do=wipealt]').textContent=val>=16&&!done?(back?'只开这一面':'留下半边'):(back?'先不揭开':'交原图');
  const end=$('[data-do=wipeend]');end.disabled=!done;
  $('[data-do=wipeall]').textContent=done?'对照':back?'显影':'铺满';
  el.classList.toggle('complete',done);
  el.classList.toggle('overWater',val>=50);
  changed()
 }
 function finishWipe(){
  const editing=$('.cutting');
  if(!editing||s.progress<86||lockAction)return;
  const a=now().action,base=s.progress;
  commitDevice(a.side==='before'?'restoreBlock':'printSea',a.side==='before'?'整张摊开，留下原稿':'让两边的海连起来');
  hand++;fx('paper',.95);clearTimeout(progressTimer);
  if(still())return go(a.to);
  lockAction=true;editing.classList.add('printing');
  const start=performance.now();
  const smooth=t=>{
   if(!editing.isConnected||!lockAction)return;
   const pos=Math.min(1,Math.max(0,(t-start)/620));
   const pct=base+(100-base)*(1-(1-pos)**3);
   editing.style.setProperty('--head',(a.side==='before'?pct:100-pct)+'%');
   if(pos<1)requestAnimationFrame(smooth)
  };
  requestAnimationFrame(smooth);
  later(()=>{
   if(!editing.isConnected)return;
   // 让合成后的底片跨过换景，直至下一幅画面已解码并淡入。
   const print=layer('wetPrint');print.dataset.art=artFor(story(s)[a.to],0);
   print.append(editing.querySelector('.across').firstElementChild);
   lens.appendChild(print);lockAction=false;go(a.to)
  },1020)
 }
 function alternatePrint(){
  if(lockAction||!$('.cutting'))return;
  const old=now().action.side==='before',v=s.progress||0,half=v>=16&&v<86;
  const dest=old?(half?'halfFold':'shutFold'):half?'splitImage':'streetImage';
  commitDevice(old?(half?'openHalf':'leaveFold'):half?'keepRim':'realPrint',$('[data-do=wipealt]').textContent);
  lockAction=true;hand++;clearTimeout(progressTimer);fx('paper',.87);
  const sheet=$('.cutting');sheet.classList.add('printing');
  if(!half){sheet.style.setProperty('--head',old?'0%':'100%');sheet.style.setProperty('--fill','0%')}
  later(()=>{if(!sheet.isConnected)return;lockAction=false;go(dest)},still()?6:1010)
 }
 function flipWipe(){
  const target=s.progress>=86?0:100,start=s.progress||0;
  fx('paper');const when=performance.now();let root=$('.cutting');let myHand=++hand;
  function frame(t){
   if(!root?.isConnected||modal||hand!==myHand)return;
   const x=still()?1:Math.min(1,Math.max(0,(t-when)/2060)),v=x*x*(3-2*x);
   updateWipe(Math.round(start+(target-start)*v));
   if(x<1)requestAnimationFrame(frame);
   else if(target===100&&document.activeElement===$('[data-do=wipeall]'))$('[data-do=wipeend]').focus({preventScroll:true})
  }
  requestAnimationFrame(frame)
 }
 function camera(){
  return '<div class="finder"><div class="finderTop"><span>●　自动对焦</span></div><div class="frame"></div><div class="autoFocus"></div><div class="finderFoot">'+btn('换位置','reframe','flat reframe')+btn('<i></i>','shoot','shutter','aria-label="按下快门"')+'<b>2006.08.17</b></div></div>'
 }
 function dial(a){
  const v=s.progress||915;
  const presets=frequencies.map(({hz,name,id,flag})=>btn('<i>'+(hz/10).toFixed(1)+'</i>'+name,'station:'+hz,flag&&s.f[flag]?'heard':'','aria-label="'+name+'，'+(hz/10).toFixed(1)+'" aria-pressed="false"')).join('');
  const ticks=Array.from({length:41},(_,i)=>'<i>'+(i%4===0?88+i/2:'')+'</i>').join('');
  return '<div class="onAir"><div class="radio chrome"><div class="radioHead">'+ic(7)+'<span>宿舍电台　·　立体声</span><span>FM</span></div>'+
   '<div class="radioScale"><div class="display"><b>FM</b><strong>'+(v/10).toFixed(1)+'</strong><span class="stationName" aria-live="polite"></span><span class="tuneLight"></span></div><div class="band">'+ticks+'<div class="needle"></div><input type="range" class="tuner" min="880" max="1080" step="1" value="'+v+'" aria-label="电台频率"></div></div>'+
   '<div class="presets" role="group" aria-label="电台存台键">'+presets+'</div><div class="radioKeys">'+btn('◀','tune:-1','flat','aria-label="降频"')+btn('▶','tune:1','flat','aria-label="升频"')+btn('搜台','seek','flat')+btn('收听','hear','flat primary')+'</div></div></div>'
 }
 function updateDial(v,init=false){
  const player=$('.radio');if(!player||lockAction)return;
  const val=Math.min(1080,Math.max(880,v));
  const station=stationAt(val),right=val===station.hz&&(!seekingStation||seekingStation===val);
  s.progress=val;tuning=clarity();$('.tuner').value=val;
  player.style.setProperty('--station',(val-880)/2+'%');
  player.style.setProperty('--tune',1-tuning);
  const was=player.classList.contains('tuned');
  player.classList.toggle('tuned',right);
  $('.display strong').textContent=(val/10).toFixed(1);
  const name=right?station.name:seekingStation?'搜台中':'未调准';
  const readout=$('.stationName');if(readout.textContent!==name)readout.textContent=name;
  $('.tuner').setAttribute('aria-valuetext',(val/10).toFixed(1)+' 兆赫，'+name);
  for(const el of player.querySelectorAll('.presets button'))el.setAttribute('aria-pressed',String(right&&el.dataset.do==='station:'+station.hz));
  const listen=$('[data-do=hear]'),caption=right?'收听':seekingStation?'收听 '+(seekingStation/10).toFixed(1):'调至 '+(station.hz/10).toFixed(1);
  if(listen.textContent!==caption)listen.textContent=caption;
  music('airplay',true);
  if(right&&!was&&!init){fx('keys',1.28,.58);window.Signal?.cue('tune')}
  if(!right&&!init&&performance.now()-lastTuned>350){fx('keys',.86,.28);lastTuned=performance.now()}
  changed()
 }
 function nextStation(direct=0){
  const v=s.progress||915;
  const target=direct||(frequencies.find(x=>x.hz>v)||frequencies[0]).hz;fx('click',1.11);
  const root=$('.radio'),when=performance.now();let myHand=++hand;seekingStation=target;
  function frame(t){
   if(!root?.isConnected||modal||hand!==myHand)return;
   const z=still()?1:Math.min(1,Math.max(0,(t-when)/(direct?920:2040)));
   updateDial(Math.round(v+(target-v)*(1-(1-z)**2)));
   if(z<1)requestAnimationFrame(frame);
   else{seekingStation=0;if(document.activeElement===$('[data-do=seek]'))$('[data-do=hear]').focus({preventScroll:true})}
  }
  requestAnimationFrame(frame)
 }
 function knock(){
  const v=s.progress||0;
  return '<div class="tapWorld">'+btn('等门外的人先开口','listenDoor','flat awaitTap','style="visibility:'+(v===2?'visible':'hidden')+'"')+btn('<i></i>','tap','knockHere','aria-label="轻叩绿门"')+'<div class="knockGuide"><div aria-label="敲了 '+v+' 下">'+[1,2,3].map(i=>'<span class="'+(v>=i?'full':'')+'"></span>').join('')+'</div></div></div>'
 }
 function hit(){
  if(lockAction||!$('.tapWorld'))return;
  const count=Math.min(3,(s.progress||0)+1);s.progress=count;
  fx('knock',.81+count*.095);const el=$('.knockHere');const dot=document.querySelectorAll('.knockGuide span')[count-1];dot.classList.add('full');dot.parentNode.setAttribute('aria-label','敲了 '+count+' 下');
  playFrames(el,[{filter:'brightness(1)'},{filter:'brightness(1.8)'},{filter:'brightness(1)'}],780);
  playFrames(lens,[{transform:'scale(1.003)'},{transform:'scale(1.014)'},{transform:'scale(1.0)'}],750);
  $('.awaitTap').style.visibility=count===2?'visible':'hidden';
  if(count<3)return save();
  commitDevice('answerThree','笃，笃，笃。');window.Signal?.cue('dawn');lockAction=true;
  later(()=>{lockAction=false;go(now().action.to)},still()?30:1330)
 }
 function waitAtDoor(){
  if(lockAction||s.progress!==2||!$('.tapWorld'))return;
  commitDevice('answerTwo','敲了两下，侧过耳朵去听。');lockAction=true;
  fx('knock',.73,.45);
  later(()=>{lockAction=false;go('doorReply')},still()?16:1570)
 }
 function messages(n){
  return n.lines.filter(t=>/^(暑假　许遥|开学那天　爸爸|送水)\|/.test(t))
 }
 function smsPreview(n){
  const at=s.i;
  const shown=messages(n).filter(t=>n.lines.indexOf(t)<=at);
  if(!shown.length)return '<div class="lcd oldText"><strong>收件箱</strong><span>已满</span><small>等待接收</small></div>';
  const contact=shown.length-1;
  return '<div class="lcd oldText'+(s.carry?' three':'')+'"><strong>收件箱</strong>'+['许遥','爸爸',...(s.carry?['送水']:[])].map((k,j)=>'<b class="'+(contact===j?'selected':'')+'">'+k+'</b>').join('')+'</div>'
 }
 function smsSelect(n){
  const a=n.action;
  const index={keptPhoto:0,keptDad:1,carbon:2},list=messages(n);
  const rows=a.rows.map(([title,flag],j)=>btn('<span>'+esc(title)+'</span><strong>'+esc(flag==='noErase'?'两条都留着，换个办法。':list[index[flag]]?.split('|')[1]||title)+'</strong>','pick:'+j,'option smsRow','style="--i:'+j+'"')).join('');
  stage.innerHTML=hud(n)+smsPreview(n)+'<div class="sendBox chrome"><div class="sendHead">'+ic(5)+a.prompt+'</div>'+rows+'</div>';
  const choose=j=>{
   document.querySelectorAll('.oldText b').forEach((b,i)=>b.classList.toggle('selected',i===index[a.rows[j][1]]));
   $('.oldText').classList.add('bright')
  };
  document.querySelectorAll('.smsRow').forEach((b,j)=>{b.onpointerenter=()=>choose(j);b.onfocus=()=>choose(j)})
 }
 function play(n,a){
  const screens={reel,camera,knock,wipe,dial};
  if(!screens[a.kind])throw Error('未识别的场景 '+a.kind);
  stage.innerHTML=hud(n)+hintBar(a)+screens[a.kind](a);
  if(a.kind==='reel'){
   updateReel();followBackdrop($('.reel'));
   if(s.progress>=100)settleReel()
  }
  if(a.kind==='wipe'){
   const canvas=window.Signal?.exposure(Bank.get(a.other));if(canvas)$('.across').replaceChildren(canvas);
   updateWipe(s.progress||0)
  }
  if(a.kind==='dial')updateDial(s.progress||915,true);
 }
 function shoot(){
  if(!$('.finder')||lockAction)return;
  lockAction=true;
  $('.finder').classList.add('taking');fx('shutter');window.Signal?.cue('shutter');
  later(()=>{s.f.date=true;log('相机','合照　·　08 / 17');lockAction=false;go('photo')},still()?5:1420)
 }
 function command(k,v,el){
  const wind=()=>{if(!el?._pointerWind)holdStart(false,k==='windRight');if(el)el._pointerWind=false};
  const keys={wind,windRight:wind,listenDoor:waitAtDoor,reframe:()=>{fx('click');go('placeAgain')},wipealt:alternatePrint,
   wipeall:flipWipe,wipeend:finishWipe,
   shoot,tune:()=>{seekingStation=0;hand++;fx('click',1.15,.76);updateDial((s.progress||915)+Number(v))},seek:nextStation,station:()=>nextStation(Number(v)),
   hear:()=>{const sta=stationAt(seekingStation||s.progress||915);if(!seekingStation&&sta.hz!==s.progress)return nextStation(sta.hz);commitDevice('',sta.name);hand++;fx('click',.88);go(sta.id)},tap:hit};
  if(!Object.hasOwn(keys,k))return false;
  if(!lockAction)keys[k]();return true
 }
 function key(e,k){
  if(popup||s.i<now().lines.length)return false;
  if(k==='enter'&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible'))return false;
  const a=now().action;
  if(['record','spool','album'].includes(a.kind))return WinterDesk.key(e,k,a);
  if(a.kind==='choice'&&/^[1-9]$/.test(k)){e.preventDefault();choosePath(Number(k)-1);return true}
  if(['choice','scan'].includes(a.kind)&&['arrowdown','arrowup','arrowleft','arrowright'].includes(k)){
   const nodes=[...document.querySelectorAll(a.kind==='choice'?'.option':'.spot')],delta=['arrowleft','arrowup'].includes(k)?-1:1;
   const i=nodes.indexOf(document.activeElement),step=s.id==='backs'&&['arrowup','arrowdown'].includes(k)?3:1;nodes[i<0?0:(i+delta*step+nodes.length)%nodes.length]?.focus();e.preventDefault();return true
  }
  const nav=['arrowleft','arrowright'].includes(k);
  if(nav&&(a.kind==='dial'||a.kind==='wipe')&&e.target.type!=='range'){
   e.preventDefault();const direction=k==='arrowleft'?-1:1;hand++;
   if(a.kind==='dial'){seekingStation=0;hand++;updateDial((s.progress||915)+(e.shiftKey?10:1)*direction)}
   else updateWipe((s.progress||0)+(a.side==='before'?1:-1)*direction*10);
   return true
  }
  if(!['enter',' '].includes(k))return false;
  if(e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible')&&a.kind!=='reel')return false;
  const pick={reel:()=>holdStart(true,!!e.shiftKey||document.activeElement?.classList.contains('tailHub')===true),knock:hit,camera:shoot,wipe:()=>command(s.progress>=86?'wipeend':'wipeall'),dial:()=>command('hear')};
  if(!pick[a.kind])return false;
  e.preventDefault();pick[a.kind]();return true
 }
 document.addEventListener('pointerdown',e=>{
  if(e.button!==0||modal||hidden)return;
  const pin=e.target.closest('.spindle');
  if(pin){
   pin._pointerWind=true;
   pin.setPointerCapture?.(e.pointerId);holdStart(true,pin.classList.contains('tailHub'))
  }
  if(e.target.matches('.tuner,.inkbar')){enableSound();seekingStation=0;hand++;fx('click',.94,.76)}
 });
 window.addEventListener('pointerup',release);
 window.addEventListener('pointercancel',release);
 window.addEventListener('keyup',e=>{if([' ','Enter'].includes(e.key))release()});
 window.addEventListener('blur',release);
 document.addEventListener('input',e=>{
  if(e.target.matches('.tuner')){seekingStation=0;hand++;updateDial(Number(e.target.value))}
  if(e.target.matches('.inkbar'))updateWipe(Number(e.target.value));
 });
 return {still,smsSelect,smsPreview,clear,setMode,reveal,pause,closeWindow,focusPanel,enter,line,play,scanExtra,loupe,effect,reply,take,wrong,command,key,stopHold,keyTone,phoneOK,disarmPhone,clarity,get locked(){return lockAction}}
})();

/* 十一秒。条形电平来自同一盘录音的分段振幅，读针和字幕都跟随媒体时间。 */
const EchoDeck=(()=>{
 const tracks=['count','stroke'];
 const cues=[
  [[0,'夜航　　宿舍 406'],[1.06,'一。'],[1.8,'一，二。'],[2.48,'一，二，三。'],[3.18,'一，二，三，四。'],[3.64,'二，二……先别笑！'],[6.85,'嘘。'],[7.5,'上铺敲了两下。'],[8.74,'我敲了三下。']],
  [[0,'九月　　美术室'],[.61,'谁把窗开大一点？'],[2.85,'凳子在水泥地上挪开。'],[5,'铅笔走到纸的边沿。'],[9.42,'罗老师，我想……']]
 ];
 const waves=[[47,57,63,57,57,67,57,52,91,78,76,80,72,83,70,69,78,81,86,78,77,80,84,93,77,76,94,79,90,95,93,85,83,85,88,89,85,85,94,89,85,83,81,87,94,82,83,83,81,72,49,33,33,37,85,75,86,76,51,37,41,49,41,88,75,89,68,88,83,44,42,39,41,46,40,42,40,49,74,47],[58,69,75,66,74,63,58,51,60,60,65,67,64,83,76,67,69,70,67,71,68,64,77,86,92,92,87,83,84,93,95,93,81,72,70,66,62,75,70,75,69,83,52,76,65,75,74,83,84,78,79,78,72,53,52,61,61,49,68,78,62,67,74,74,68,64,60,46,68,66,42,43,61,60,49,42,46,61,83,58]];
 let mode='',idx=-1,audio=null,raf=0,root=null;
 const clock=sec=>'00:'+Math.floor(sec).toString().padStart(2,'0');
 function player(n){
  const row=([title],j)=>{
   const bars=waves[j].map(h=>'<i style="height:'+h+'%"></i>').join('');
   const name=j?'美术室':'四〇六';
   const meter='<span class="pressPreview">▶</span><span class="tapeBody"><span class="playName"><strong>'+name+'</strong><span class="playTime">00:00</span></span><span class="tapeBars" aria-hidden="true">'+bars+'<span></span></span><span class="cueLine">'+title+'</span></span>';
   return '<div class="tapeRow">'+btn(meter,'audition:'+j,'audition','aria-label="试听'+name+'" aria-pressed="false"')+
    btn('录下','pick:'+j,'option recordKey','aria-label="录下'+name+'" aria-keyshortcuts="'+(j+1)+'"')+'</div>'
  };
  stage.innerHTML=hud(n)+'<div class="recorder chrome"><div class="deviceTitle">'+ic(0)+n.action.prompt+'</div>'+n.action.rows.map(row).join('')+'<div class="deviceHint">点播放键试听　　<span>11 秒　／　立体声</span></div></div>'
 }
 function idle(){
  cancelAnimationFrame(raf);raf=0;
  if(root?.isConnected){
   root.setAttribute('aria-pressed','false');
   root.querySelector('.pressPreview').textContent='▶';
   root.querySelector('.playTime').textContent='00:00';
   root.querySelector('.cueLine').textContent=root.dataset.label;
   root.style.setProperty('--pos','0%')
  }
  if(audio){audio.onended=null;audio.pause()}
  audio=root=null;idx=-1;mode=''
 }
 function stop(recover=true){
  if(idx<0)return;
  idle();if(recover)music(playing,true)
 }
 function volume(){
  if(audio){
   audio.muted=mute;
   audio.volume=Math.min(1,(mode==='listen'?.78:.47)*pref.fx/52)
  }
 }
 function tick(){
  if(!audio||mode!=='listen')return;
  if(!root?.isConnected||page!=='play'||modal||hidden)return stop();
  const t=audio.currentTime;
  root.style.setProperty('--pos',(Math.min(1,t/(audio.duration||11))*100).toFixed(3)+'%');
  const alt=s.f.studyShift?[[0,'九月　　教室'],[.61,'邱圆，把你那本翻过来。'],[2.85,'有人把椅子往后拖。'],[5,'一支铅笔在黑板上敲了敲。'],[9.42,'这一页我想自己讲。']]:s.f.quietShift?[[0,'九月　　校广播室'],[.61,'谁把窗开大一点？'],[2.85,'话筒拉近了一点。'],[5,'铅笔在值班卡上打了个勾。'],[9.42,'晚安。别忘了收衣服。']]:null;
  const label=root.querySelector('.cueLine'),line=(idx===1&&alt?alt:cues[idx]).filter(([when])=>t>=when).at(-1)[1];
  if(label.textContent!==line)label.textContent=line;
  root.querySelector('.playTime').textContent=clock(t);
  raf=requestAnimationFrame(tick)
 }
 function start(j,kind,el){
  if(idx===j)return stop();
  idle();idx=j;root=el;mode=kind;
  audio=aud(tracks[j]);audio.isClip=true;
  audio.onended=()=>stop();
  if(el){
   el.dataset.label=el.querySelector('.cueLine').textContent;
   el.setAttribute('aria-pressed','true');
   el.querySelector('.pressPreview').textContent='Ⅱ'
  }
  volume();audio.currentTime=0;music(playing,true);playAudio(audio);tick()
 }
 function match(n,ui){
  if(mode==='listen'||mode==='echo'&&!(n.id==='last'&&ui==='line'))stop(false)
 }
 function recall(n){
  if(n.id==='last'&&s.i===2&&!s.f.reply&&(s.f.laugh||s.f.graphite))start(s.f.laugh?0:1,'echo',null)
 }
 return {player,listen:(j,el)=>start(j,'listen',el),match,recall,volume,stop,get duck(){return mode==='listen'?.15:mode==='echo'?.49:1},get current(){return idx<0?'':tracks[idx]}}
})();

/* 冬天的三件事共用存档、回看与字幕。录音的游标直接从声轨读取。 */
const WinterDesk=(()=>{
 let clip=null,frame=0,partsOfTape=[],lastPart=-1;
 const subtitles=[
  [0,'车还没到。人群站得很近。'],[2,'空气从闸里放出来。'],[4.8,'到站的提示音。'],[6.4,'哗，哗。两把钥匙。'],
  [8,'沿街的铺子开了。'],[9.5,'一辆单车，响了两下。'],[11.8,'玻璃瓶挨着玻璃瓶。'],
  [16,'那面鼓在门里响。'],[19,'有人拨了一下弦。'],[22,'后门合上了。鼓声隔着墙。'],
  [24,'有人跑上楼。'],[27.25,'跟车站一样，哗，哗。'],[28.75,'有人敲了两下铁床。'],[30,'屋里很静。']
 ];
 function halt(recover=false){
  cancelAnimationFrame(frame);frame=0;
  if(!clip)return;
  const a=clip;clip=null;a.onended=null;a.pause();Bank.clearAudio('alley');
  const key=$('[data-do=roll]');if(key){key.textContent='播放';key.setAttribute('aria-pressed','false')}
  if(recover&&page==='play'){music(playing,true);save()}
 }
 function renderTape(t,choose=false){
  const ui=$('.fieldTape');if(!ui)return;
  t=Math.min(32,Math.max(0,t));s.progress=t;
  const j=Math.min(3,Math.floor(t/8)),range=$('.tapeNeedle');
  range.value=t;range.setAttribute('aria-valuetext',subtitles.filter(a=>t>=a[0]).at(-1)[1]);
  ui.style.setProperty('--played',t/32*100+'%');
  if(choose)s.take=j;
  const quote=$('.subtitles'),line=s.take===undefined?'带子停在准备录音的那一头。':subtitles.filter(a=>t>=a[0]).at(-1)[1];
  if(quote.textContent!==line)quote.textContent=line;
  if(s.take===lastPart)return;
  lastPart=s.take;
  for(const [i,item] of document.querySelectorAll('.tapeParts button').entries())item.setAttribute('aria-pressed',String(s.take===i));
  const keep=$('[data-do=keepSound]');keep.disabled=s.take===undefined;
  keep.textContent=keep.disabled?'留下这段':'留下「'+partsOfTape[s.take][0]+'」'
 }
 function tick(){
  if(!clip)return;
  if(modal||hidden||page!=='play'||!$('.fieldTape')||document.hidden)return halt(true);
  const at=clip.currentTime||0;
  if(!clip.seeking&&clip.readyState>=2)renderTape(at,true);
  frame=requestAnimationFrame(tick)
 }
 function play(){
  if(clip){halt(true);return}
  const at=s.progress>=31.96?0:s.progress||0;
  const a=clip=aud('alley',true);a.isClip=true;
  a.volume=Math.min(.95,.81*pref.fx/52);a.muted=mute;
  a.onended=()=>{if(a===clip){renderTape(32,true);halt(true)}};
  if(a.error)beginLoad(a);
  a.currentTime=at;
  $('[data-do=roll]').textContent='暂停';$('[data-do=roll]').setAttribute('aria-pressed','true');
  renderTape(at,true);music(playing,true);playAudio(a);tick()
 }
 function move(t,listen=false){
  if(!$('.fieldTape'))return;
  const running=!!clip;
  if(running)halt(false);
  renderTape(t,true);save();
  if(listen)play();else if(running)music(playing,true)
 }
 function spool(n,a){
  partsOfTape=a.rows;lastPart=-1;
  const parts=a.rows.map(([name,desc],i)=>btn(esc(name),'fragment:'+i,'flat','aria-label="试听'+esc(name)+'" title="'+esc(desc)+'"')).join('');
  stage.innerHTML=hud(n)+hintBar(a)+'<section class="winterDevice fieldTape chrome"><div class="deviceTitle">'+ic(0)+'星期天　·　邱圆的录音带</div>'+
   '<div class="tapeWindow"><p class="subtitles" role="status"></p><input type="range" class="tapeNeedle" min="0" max="32" step="0.05" value="0" aria-label="在录音上移动"></div>'+
   '<div class="tapeParts">'+parts+'</div><div class="deskActions">'+btn('播放','roll','flat','aria-pressed="false"')+flat('倒回开头','rewindStreet')+btn('留下这段','keepSound','flat primary')+'</div></section>';
  renderTape(s.progress||0)
 }
 function record(n,a){
  const canSign=a.list.some(r=>s.f[r.flag]);
  const rows=a.list.map((r,i)=>btn('<strong>'+esc(r.label)+'</strong><span>'+esc(s.f[r.flag]?r.amend:'')+'</span>','spot:'+i,'entryLine'+(s.f[r.flag]?' inked':''),'aria-label="'+esc(r.label+(s.f[r.flag]?'，已更正':''))+'"')).join('');
  stage.innerHTML=hud(n)+hintBar(a)+'<section class="winterDevice recordLeaf chrome"><div class="deviceTitle">'+ic(5)+'年级办公室</div><div class="recordPaper"><h2>学生谈话记录</h2>'+
   '<div class="whoRow"><span>高二（四）班</span><span>许遥</span><span>十二月</span></div>'+rows+
   '<div class="parentLine">家长签名　<span>　　　　　　　　　</span></div></div><div class="deskActions">'+(canSign?'':'<span class="sheetOrder">点要更正的那一行</span>')+btn('把记录递给妈妈','giveRecord','flat primary',canSign?'':'disabled')+'</div></section>'
 }
 function arrange(a){
  const picked=s.spread||[];
  const buttons=document.querySelectorAll('.folioPrint');
  for(const [i,b] of buttons.entries()){
   const ord=picked.indexOf(i);
   b.setAttribute('aria-pressed',String(ord!==-1));
   b.querySelector('i').textContent=ord===0?'左页':ord===1?'右页':''
  }
  const caption=$('.bookCaption');
  $('.sheetOrder').textContent=['先选左页','再选右页','左右页已排好'][picked.length]||'';
  caption.textContent=picked.length===0?'妈把台面腾出两页宽。':picked.length===1?a.sheets[picked[0]].quote:spreadNote(a.sheets[picked[0]],a.sheets[picked[1]]);
  $('[data-do=bind]').disabled=picked.length!==2
 }
 function album(n,a){
  const sheets=a.sheets.map(({art,label},i)=>btn('<img draggable="false" src="'+Bank.pic(art)+'" alt=""><span>'+esc(label)+'</span><i></i>','sheet:'+i,'folioPrint','aria-label="'+esc(label)+'"')).join('');
  stage.innerHTML=hud(n)+hintBar(a)+'<section class="winterDevice folio chrome"><div class="deviceTitle">'+ic(3)+'裁纸台　·　给妈妈看的一面</div><div class="folioRow">'+sheets+'</div>'+
   '<div class="bookCaption" role="status"></div><div class="deskActions"><span class="sheetOrder" aria-live="polite"></span>'+flat('重排','clearBook')+btn('照这样装订','bind','flat primary')+'</div></section>';
  arrange(a)
 }
 function command(k,v){
  if(!['roll','rewindStreet','fragment','keepSound','giveRecord','sheet','clearBook','bind'].includes(k))return false;
  if(modal||popup||s.i<now().lines.length)return true;
  const a=now().action;
  if(k==='giveRecord'&&a.kind==='record'&&a.list.some(r=>s.f[r.flag])){
   fx('paper');log('谈话记录',a.list.filter(r=>s.f[r.flag]).map(x=>x.amend).join(''));go(a.to)
  }else if(a.kind==='spool'){
   if(k==='keepSound'&&a.rows[s.take]){
    const [where,what,flag]=a.rows[s.take];halt(false);fx('tape',.88);
    branchMark();updateFlags([flag]);log('留下',where+'　'+what);go(a.to)
   }else if(k==='roll'){fx('click');play()}
   else if(k==='rewindStreet'){fx('rewind',1.14,.56);move(0)}
   else if(k==='fragment'&&a.rows[v]){fx('click',1.12);move(+v*8,true)}
  }else if(a.kind==='album'){
   const picked=s.spread||[];
   if(k==='bind'&&picked.length===2){
    const [left,right]=picked.map(i=>a.sheets[i]);
    branchMark();updateFlags([left.flag,right.flag,'left'+left.key]);
    log('留下',left.label+'　／　'+right.label);fx('paper');go(a.to)
   }else{
    if(k==='sheet'&&a.sheets[v]){
     if(picked.includes(+v))picked.splice(picked.indexOf(+v),1);
     else{if(picked.length===2)picked.pop();picked.push(+v)}
    }else if(k==='clearBook')picked.length=0;
    s.spread=picked;fx('paper',1.1,.6);arrange(a);save()
   }
  }
  return true
 }
 function key(e,k,a){
  const nodes=Array.from(document.querySelectorAll({album:'.folioPrint',spool:'.tapeParts button',record:'.entryLine'}[a.kind]));
  if(!nodes.length||e.target.type==='range'&&k!==' ')return false;
  if(/^\d$/.test(k)&&nodes[+k-1]){e.preventDefault();nodes[+k-1].click();return true}
  if(k.startsWith('arrow')){
   e.preventDefault();const i=nodes.indexOf(document.activeElement);
   nodes[i<0?0:(i+(['arrowleft','arrowup'].includes(k)?-1:1)+nodes.length)%nodes.length].focus();return true
  }
  if(k===' '&&a.kind==='spool'){e.preventDefault();return command('roll')}
  return false
 }
 document.addEventListener('input',e=>{if(e.target.matches('.tapeNeedle'))move(Number(e.target.value))});
 return {record,spool,album,key,command,halt,get current(){return clip},volume(){if(clip)clip.muted=mute}}
})();

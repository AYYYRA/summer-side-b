/* 镜头、装置和手势。所有场景都来自平面原画。 */
'use strict';
const Motion=(()=>{
 const lens=document.querySelector('#lens'),props=document.querySelector('#props'),game=document.querySelector('#game');
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const still=()=>!pref.motion||reduce.matches;
 let timers=[],progressTimer=0,phoneTimer=0,hold=0,holdAt=0,holding=false,clickGuard=false,letterbox=null,lastTuned=0,lockAction=false,hand=0;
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
  EchoDeck.stop(false);pause();stopHold();props.replaceChildren();lens.getAnimations().forEach(a=>a.cancel());lens.style.transform='';lastTuned=0
 }
 function pause(){
  timers.forEach(clearTimeout);timers=[];lockAction=false;
  clearTimeout(progressTimer);stopHold()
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
  return '<div class="route chrome"><div class="routeList" aria-live="polite">'+stations.map((v,j)=>'<span class="'+(j===idx?'thisStop':'')+'">'+v+'</span>').join('')+'</div><div class="ride"><span>后视镜　−2</span><span>吊环　＋1</span><span>按铃　下一站下车</span></div></div>'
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
  setTimeout(()=>{if(lcd.isConnected){lcd.querySelector('.sent').textContent='2 / 3';fx('sms',.96,.74)}},405);
  phoneTimer=setTimeout(()=>{phoneTimer=0;cb()},still()?170:1010)
 }
 function disarmPhone(){clearTimeout(phoneTimer);phoneTimer=0}
 function clarity(){const dist=Math.abs((s.progress||915)-963);return dist<2?1:.008+.68*Math.pow(Math.max(0,1-dist/22),2)}
 function cleanRange(val){return Math.min(100,Math.max(0,val))}
 function changed(){clearTimeout(progressTimer);progressTimer=setTimeout(()=>{if(page==='play')save()},160)}
 function stopHold(){holding=false;cancelAnimationFrame(hold);hold=0;hand=0}
 function winding(amount){
  if(!$('.spindle')||lockAction||modal||hidden)return;
  s.progress=cleanRange((s.progress||0)+amount);
  updateReel();if(s.progress<100)changed();else clearTimeout(progressTimer);
  if(s.progress>=100){
   stopHold();lockAction=true;
   s.f.tape=true;log('磁带 A 面','咔哒。');fx('tape',1.26);
   later(()=>{lockAction=false;go('wound')},still()?4:210)
  }
 }
 function updateReel(){
  const v=s.progress||0, panel=$('.reel');
  if(!panel)return;
  panel.style.setProperty('--winding',v+'%');panel.style.setProperty('--spin',v*9+'deg');
  panel.style.setProperty('--take',1-v*.00965);
  $('.spindle').setAttribute('aria-label','卷带　'+Math.round(v)+'%');
  if(v===100)panel.classList.add('rewound')
 }
 function holdStart(){
  if(holding||lockAction||!$('.spindle'))return;
  fx('tape');holding=true;holdAt=performance.now();winding(25);
  const tick=time=>{
   if(!holding||!$('.spindle'))return;
   const dt=time-holdAt;
   if(dt>118){winding(Math.min(8,(dt-118)*.055));holdAt=time-118}
   if(holding)hold=requestAnimationFrame(tick)
  };
  if(holding)hold=requestAnimationFrame(tick)
 }
 function reel(){
  return '<div class="reel">'+
   '<div class="reelCrop left">'+imageTag('fixed')+'</div><div class="reelCrop right">'+imageTag('fixed')+'</div>'+
   '<div class="pencilTop">'+imageTag('tape')+'</div>'+
   '<div class="loose">'+imageTag('tape')+'</div>'+
   btn('<i></i>','wind','spindle','aria-label="卷动铅笔"')+
   '<div class="windcopy"><span>按住铅笔，卷回磁带</span><div class="meter"><div></div></div><small>轻点四次　·　或按住空格</small></div></div>'
 }
 function wipe(a){
  const back=a.side==='before';
  return '<div class="cutting '+(back?'backward':'')+'">'+
   '<div class="across">'+imageTag(a.other)+'</div>'+(!back?'<div class="red appearing">'+imageTag('towers')+'</div>':'')+
   '<div class="registration"><i>‹　›</i></div>'+
   '<input type="range" class="inkbar" aria-label="'+a.prompt+'" min="0" max="100" step="1" value="'+(s.progress||0)+'">'+
   '<div class="lab chrome"><div class="scanCaption">'+ic(3)+'<span>'+a.prompt+'</span></div>'+
   btn(back?'显影':'铺满','wipeall','flat')+btn(a.button,'wipeend','flat primary')+'</div></div>'
 }
 function updateWipe(v){
  const el=$('.cutting');if(!el||lockAction)return;
  const back=el.classList.contains('backward');const val=cleanRange(v);
  s.progress=val;const x=back?val:100-val;
  el.style.setProperty('--head',x+'%');el.style.setProperty('--fill',val+'%');
  el.style.setProperty('--handle',Math.max(2.2,Math.min(97.8,x))+'%');
  el.querySelector('.inkbar').value=val;
  const done=val>=86;
  const end=$('[data-do=wipeend]');end.disabled=!done;
  $('[data-do=wipeall]').textContent=done?'对照':back?'显影':'铺满';
  el.classList.toggle('complete',done);
  el.querySelector('.scanCaption span').textContent=done?(back?'六栋 · 原稿':'海景 · 预览'):now().action.prompt;
  changed()
 }
 function flipWipe(){
  const target=s.progress>=86?0:100,start=s.progress||0;
  fx('paper');const when=performance.now();let root=$('.cutting');let myHand=++hand;
  function frame(t){
   if(!root?.isConnected||modal||hand!==myHand)return;
   const x=still()?1:Math.min(1,Math.max(0,(t-when)/710)),v=x*x*(3-2*x);
   updateWipe(Math.round(start+(target-start)*v));
   if(x<1)requestAnimationFrame(frame);
   else if(target===100&&document.activeElement===$('[data-do=wipeall]'))$('[data-do=wipeend]').focus({preventScroll:true})
  }
  requestAnimationFrame(frame)
 }
 function camera(){
  return '<div class="finder"><div class="finderTop"><span>●　自拍</span><span>自动对焦</span></div><div class="frame"></div><div class="autoFocus"></div><div class="finderFoot"><span>合照模式</span>'+btn('<i></i>','shoot','shutter','aria-label="按下快门"')+'<b>2006.08.17</b></div></div>'
 }
 function dial(a){
  const v=s.progress||915;
  const ticks=Array.from({length:41},(_,i)=>'<i>'+(i%4===0?88+i/2:'')+'</i>').join('');
  return '<div class="onAir"><div class="radio chrome"><div class="radioHead">'+ic(7)+'<span>'+(a.old?'九月十三日　·　录音':'宿舍电台　·　立体声')+'</span><span>目标　96.3 MHz</span></div>'+
   '<div class="radioScale"><div class="display"><b>FM</b><strong>'+(v/10).toFixed(1)+'</strong><span class="stationName" aria-live="polite"></span><span class="tuneLight"></span></div><div class="band">'+ticks+'<div class="needle"></div><input type="range" class="tuner" min="880" max="1080" step="1" value="'+v+'" aria-label="电台频率"></div></div>'+
   '<div class="radioKeys">'+btn('◀','tune:-1','flat','aria-label="降频"')+btn('▶','tune:1','flat','aria-label="升频"')+btn('搜台','seek','flat')+btn(a.old?'放给她听':'收听','hear','flat primary')+'</div></div></div>'
 }
 function updateDial(v,init=false){
  const player=$('.radio');if(!player||lockAction)return;
  const val=Math.min(1080,Math.max(880,v));
  const right=Math.abs(val-963)<2;
  s.progress=val;tuning=clarity();$('.tuner').value=val;
  player.style.setProperty('--station',(val-880)/2+'%');
  player.style.setProperty('--tune',1-tuning);
  const was=player.classList.contains('tuned');
  player.classList.toggle('tuned',right);
  $('.display strong').textContent=(val/10).toFixed(1);
  const text=right?'夜　航':val<924?'今日楼市':val<948?'打进来的电话':val<960?'远处的钢琴':val<971?'有一点杂音':val<1030?'粤语天气':'午夜场';
  $('.stationName').textContent=text;
  $('[data-do=hear]').disabled=!right;
  music('airplay',true);
  if(right&&!was&&!init){fx('keys',1.28,.58);window.Signal?.cue('tune')}
  if(!right&&!init&&performance.now()-lastTuned>350){fx('keys',.86,.28);lastTuned=performance.now()}
  changed()
 }
 function nextStation(){
  const v=s.progress||915;
  const target=v===963?915:963;
  const root=$('.radio'),when=performance.now();let myHand=++hand;
  function frame(t){
   if(!root?.isConnected||modal||hand!==myHand)return;
   const z=still()?1:Math.min(1,Math.max(0,(t-when)/1090));
   updateDial(Math.round(v+(target-v)*(1-(1-z)**2)));
   if(z<1)requestAnimationFrame(frame);
   else if(target===963&&document.activeElement===$('[data-do=seek]'))$('[data-do=hear]').focus({preventScroll:true})
  }
  requestAnimationFrame(frame)
 }
 function knock(){
  const v=s.progress||0;
  return '<div class="tapWorld">'+btn('<i></i>','tap','knockHere','aria-label="轻叩绿门"')+'<div class="knockGuide"><small>回敲</small><div aria-label="敲了 '+v+' 下">'+[1,2,3].map(i=>'<span class="'+(v>=i?'full':'')+'"></span>').join('')+'</div></div></div>'
 }
 function hit(){
  if(lockAction||!$('.tapWorld'))return;
  const count=Math.min(3,(s.progress||0)+1);s.progress=count;
  fx('knock',.81+count*.095);const el=$('.knockHere');const dot=document.querySelectorAll('.knockGuide span')[count-1];dot.classList.add('full');dot.parentNode.setAttribute('aria-label','敲了 '+count+' 下');
  playFrames(el,[{filter:'brightness(1)'},{filter:'brightness(1.8)'},{filter:'brightness(1)'}],320);
  playFrames(lens,[{transform:'scale(1.003)'},{transform:'scale(1.014)'},{transform:'scale(1.0)'}],300);
  if(count<3)return save();
  log('铁床','笃，笃，笃。');window.Signal?.cue('dawn');lockAction=true;
  later(()=>{lockAction=false;go(now().action.to)},still()?30:420)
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
  const rows=a.rows.map(([title],j)=>btn('<span>'+title+'</span><strong>'+esc(messages(n)[j].split('|')[1])+'</strong>','pick:'+j,'option smsRow','style="--i:'+j+'"')).join('');
  stage.innerHTML=hud(n)+smsPreview(n)+'<div class="sendBox chrome"><div class="sendHead">'+ic(5)+a.prompt+'</div>'+rows+'</div>';
  const choose=j=>{
   document.querySelectorAll('.oldText b').forEach((b,i)=>b.classList.toggle('selected',i===j));
   $('.oldText').classList.add('bright')
  };
  document.querySelectorAll('.smsRow').forEach((b,j)=>{b.onpointerenter=()=>choose(j);b.onfocus=()=>choose(j)})
 }
 function play(n,a){
  const screens={reel,camera,knock,wipe,dial};
  if(!screens[a.kind])throw Error('未识别的场景 '+a.kind);
  stage.innerHTML=hud(n)+screens[a.kind](a);
  if(a.kind==='reel')updateReel();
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
  later(()=>{s.f.date=true;log('相机','合照　·　08 / 17');lockAction=false;go('photo')},still()?5:465)
 }
 function command(k,v,el){
  const keys={wind:()=>{if(!clickGuard)winding(25);clickGuard=false},
   wipeall:flipWipe,wipeend:()=>{if(s.progress<86)return;fx('paper');window.Signal?.cue('dawn');go(now().action.to)},
   shoot,tune:()=>{hand++;updateDial((s.progress||915)+Number(v))},seek:nextStation,
   hear:()=>{if(clarity()<1)return;fx('click');go(now().action.to)},tap:hit};
  if(!Object.hasOwn(keys,k))return false;
  if(!lockAction)keys[k]();return true
 }
 function key(e,k){
  if(popup||s.i<now().lines.length)return false;
  if(k==='enter'&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible'))return false;
  const a=now().action;
  if(a.kind==='choice'&&/^[1-9]$/.test(k)){e.preventDefault();choosePath(Number(k)-1);return true}
  if(['choice','scan'].includes(a.kind)&&['arrowdown','arrowup','arrowleft','arrowright'].includes(k)){
   const nodes=[...document.querySelectorAll(a.kind==='choice'?'.option':'.spot')],delta=['arrowleft','arrowup'].includes(k)?-1:1;
   const i=nodes.indexOf(document.activeElement),step=s.id==='backs'&&['arrowup','arrowdown'].includes(k)?3:1;nodes[i<0?0:(i+delta*step+nodes.length)%nodes.length]?.focus();e.preventDefault();return true
  }
  const nav=['arrowleft','arrowright'].includes(k);
  if(nav&&(a.kind==='dial'||a.kind==='wipe')&&e.target.type!=='range'){
   e.preventDefault();const direction=k==='arrowleft'?-1:1;hand++;
   if(a.kind==='dial')updateDial((s.progress||915)+(e.shiftKey?10:1)*direction);
   else updateWipe((s.progress||0)+(a.side==='before'?1:-1)*direction*10);
   return true
  }
  if(!['enter',' '].includes(k))return false;
  if(e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible')&&a.kind!=='reel')return false;
  const pick={reel:holdStart,knock:hit,camera:shoot,wipe:()=>command(s.progress>=86?'wipeend':'wipeall'),dial:()=>command(clarity()<1?'seek':'hear')};
  if(!pick[a.kind])return false;
  e.preventDefault();pick[a.kind]();return true
 }
 document.addEventListener('pointerdown',e=>{
  if(e.button!==0||modal||hidden)return;
  if(e.target.closest('.spindle')){clickGuard=true;holdStart()}
  if(e.target.matches('.tuner,.inkbar'))hand++
 });
 for(const k of ['pointerup','pointercancel','keyup','blur'])window.addEventListener(k,()=>{if(holding)stopHold();setTimeout(()=>{clickGuard=false},80)});
 document.addEventListener('input',e=>{
  if(e.target.matches('.tuner'))updateDial(Number(e.target.value));
  if(e.target.matches('.inkbar'))updateWipe(Number(e.target.value));
 });
 return {still,smsSelect,smsPreview,clear,setMode,reveal,pause,focusPanel,enter,line,play,scanExtra,loupe,reply,take,wrong,command,key,stopHold,keyTone,phoneOK,disarmPhone,clarity,get locked(){return lockAction}}
})();

/* 十一秒。条形电平来自同一盘录音的分段振幅，读针和字幕都跟随媒体时间。 */
const EchoDeck=(()=>{
 const tracks=['count','stroke'];
 const cues=[
  [[0,'夜航　　宿舍 406'],[1.06,'一。'],[1.8,'一，二。'],[2.48,'一，二，三。'],[3.18,'一，二，三，四。'],[3.64,'二，二……先别笑！'],[6.85,'嘘。'],[7.5,'上铺敲了两下。'],[8.74,'我敲了三下。']],
  [[0,'九月　　旧琴房'],[.61,'谁把窗开大一点？'],[2.85,'凳子在水泥地上挪开。'],[5,'铅笔走到纸的边沿。'],[9.42,'罗老师，我想……']]
 ];
 const waves=[[47,57,63,57,57,67,57,52,91,78,76,80,72,83,70,69,78,81,86,78,77,80,84,93,77,76,94,79,90,95,93,85,83,85,88,89,85,85,94,89,85,83,81,87,94,82,83,83,81,72,49,33,33,37,85,75,86,76,51,37,41,49,41,88,75,89,68,88,83,44,42,39,41,46,40,42,40,49,74,47],[58,69,75,66,74,63,58,51,60,60,65,67,64,83,76,67,69,70,67,71,68,64,77,86,92,92,87,83,84,93,95,93,81,72,70,66,62,75,70,75,69,83,52,76,65,75,74,83,84,78,79,78,72,53,52,61,61,49,68,78,62,67,74,74,68,64,60,46,68,66,42,43,61,60,49,42,46,61,83,58]];
 let mode='',idx=-1,audio=null,raf=0,root=null;
 const clock=sec=>'00:'+Math.floor(sec).toString().padStart(2,'0');
 function player(n){
  const row=([title],j)=>{
   const bars=waves[j].map(h=>'<i style="height:'+h+'%"></i>').join('');
   const name=j?'旧琴房':'四〇六';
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
  const label=root.querySelector('.cueLine'),line=cues[idx].filter(([when])=>t>=when).at(-1)[1];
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

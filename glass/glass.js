/* 夏天的背面　·　窗玻璃
 * 镜头换过才缩印一张底片。每块玻璃取自己的那一小片，用窄条折回边上的光。
 * 底片只写。直接打开本地文件时，也不用从受限的图片读取像素。
 */
(() => {
 'use strict';
 const game=document.getElementById('game'),stage=document.getElementById('stage'),layer=document.getElementById('layer');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const opaque=matchMedia('(prefers-contrast: more), (forced-colors: active)');
 const fine=matchMedia('(hover: hover) and (pointer: fine)');
 const gentle=(navigator.deviceMemory||8)<=2||(navigator.hardwareConcurrency||8)<=2;
 const pools=new Map(),watch=new Set();
 const classes='.chrome,.deckmini,.baseTools';
 const clamp=(n,lo,hi)=>Math.min(Math.max(n,lo),hi);
 const canvas=(w,h)=>{const el=document.createElement('canvas');el.width=w;el.height=h;return el};
 const buffer=(w,h)=>canvas(w,h).getContext('2d',{alpha:false});
 const scene=document.getElementById('scene');
 const light={
  honey:'cover room portrait home grand photo glass tape fixed park poster shop freezer awning friends glass classroom desk artlesson backs proof',
  blue:'bay redsea dream ward corridor shoes stop bus window endArt endFriends endRest above',
  dusk:'dorm night booth bluehour studio winter office mother endExam awake'
 };
 let film=null,mist=null,small=null,plateTag='',generation=0;
 let art='',mode='',amount=0,preferred='tide',dream=false,motion=true,finish='',dead=false;
 let pending=0,framePending=0,hot=null,px=0,py=0;
 function colour(){
  const zone=dream?'dream':(Object.keys(light).find(k=>light[k].split(' ').includes(art))||'blue');
  if(game.dataset.light!==zone)game.dataset.light=zone;
 }
 function texture(){
  const d=canvas(80,80),p=d.getContext('2d');
  if(!p)return;
  const grain=p.createImageData(d.width,d.height);
  let state=108;
  for(let i=0;i<grain.data.length;i+=4){
   state^=state<<13;state^=state>>>17;state^=state<<5;
   const light=(state&1)===1?252:12;
   grain.data[i]=light;grain.data[i+1]=light+2;grain.data[i+2]=light+3;
   grain.data[i+3]=5+((state>>>18)&23);
  }
  p.putImageData(grain,0,0);
  // 这张小片只有程序生成的颗粒，未绘入场景图。
  game.style.setProperty('--snow','url("'+d.toDataURL()+'")')
 }
 function negative(img){
  const strength=mode==='clean'?0:Math.round(amount/5)/20;
  const grade=window.Signal?.gradedStill?.(img);
  const id=art+'|'+mode+':'+strength+'|'+!!grade+'|'+dream+'|'+finish;
  if(plateTag===id)return;
  film??=buffer(448,252);mist??=buffer(224,126);small??=buffer(80,45);
  const copy=(ctx,source)=>ctx.drawImage(source,0,0,ctx.canvas.width,ctx.canvas.height);
  copy(film,img);
  if(grade&&strength){film.globalAlpha=strength;copy(film,grade);film.globalAlpha=1}
  // 先缩小再线性放大。整个游戏仅此一张模糊底片，不在动态画面上反复运算。
  copy(mist,film.canvas);copy(small,mist.canvas);copy(mist,small.canvas);
  if('filter' in mist){
   mist.save();mist.filter='blur('+(finish==='tide'?1.38:2.48)+'px)';
   mist.drawImage(small.canvas,-2,-1,228,128);mist.restore()
  }else if(finish==='frost'||gentle){copy(small,mist.canvas);copy(mist,small.canvas)}
  generation++;plateTag=id
 }
 function print(pane,r){
  const scale=Math.min(gentle?.36:.64,(gentle?560:918)/r.g);
  const W=Math.max(2,Math.round(r.w*scale)),H=Math.max(2,Math.round(r.h*scale));
  const c=pane.image;
  if(c.width!==W)c.width=W;if(c.height!==H)c.height=H;
  const ctx=c.getContext('2d',{alpha:false});
  const stamp=(src,dx,dy,w,h,fx=0,fy=0,mag=1)=>{
   const res=src.width/r.g;
   const sx=(r.x+(dx+w*.5)*r.w/W+fx)*res,sy=(r.y+(dy+h*.5)*r.h/H+fy)*res;
   const sw=w*r.w/W*res/mag,sh=h*r.h/H*res/mag;
   ctx.drawImage(src,sx-sw/2,sy-sh/2,sw,sh,dx,dy,w,h)
  };
  ctx.fillStyle='#c2d5dc';ctx.fillRect(0,0,W,H);
  stamp(mist.canvas,0,0,W,H,0,0,1.018);
  if(finish!=='tide'||gentle)return;
  // 倒角中看见的是玻璃边缘以外的景物。靠边的光线偏折得最远。
  const lip=Math.min(Math.ceil(r.g*scale*.007),Math.floor(H*.22),9);
  ctx.globalAlpha=.5;
  for(let i=0;i<lip;i++){
   const t=(1-i/lip)**2,dist=r.g*.019*t;
   ctx.globalAlpha=.12+.67*t;
   stamp(film.canvas,0,i,W,1,0,-dist,1.018);
   stamp(film.canvas,0,H-1-i,W,1,0,dist,1.018);
   stamp(film.canvas,i,0,1,H,-dist,0,1.012);
   stamp(film.canvas,W-1-i,0,1,H,dist,0,1.012)
  }
  ctx.globalAlpha=1
 }
 function region(node,g){
  const w=node.offsetWidth,h=node.offsetHeight;
  let x=0,y=0;
  for(let at=node;at&&at!==game;at=at.offsetParent){x+=at.offsetLeft;y+=at.offsetTop}
  if(node.matches('.winterDevice,.lab'))x-=w/2;
  if(node.matches('.winterDevice,.recorder'))y-=h/2;
  return {x,y,w,h,g}
 }
 function paneFor(k){
  if(pools.has(k))return pools.get(k);
  const shell=document.createElement('div'),image=canvas(2,2),beam=document.createElement('div');
  shell.className='ice';shell.setAttribute('aria-hidden','true');
  beam.className='glint';shell.append(image,beam);
  const pane={shell,image,beam,stamp:''};pools.set(k,pane);return pane
 }
 function removeGlint(){
  if(hot)hot.beam.classList.remove('caught');
  hot=null;cancelAnimationFrame(framePending);framePending=0
 }
 function drop(){
  removeGlint();
  for(const {shell} of pools.values())shell.remove();
  pools.clear();film=mist=small=null;plateTag='';
  for(const n of watch)size?.unobserve(n);watch.clear()
 }
 function update(){
  pending=0;if(document.hidden||dead)return;
  if(finish==='solid'){if(pools.size||film)drop();return}
  const img=scene.lastElementChild;
  if(!img?.naturalWidth||!img?.complete)return;
  try{
   negative(img);
   const list=[...(layer.childElementCount?layer:stage).querySelectorAll(classes)];
   const g=game.offsetWidth;if(!g)return;
   const areas=list.map(el=>region(el,g)); // 先读完布局，随后统一写入。
   if(hot&&!list.includes(hot.host))removeGlint();
   for(const n of watch)if(!list.includes(n)){size?.unobserve(n);watch.delete(n)}
   for(const [j,n] of list.entries()){
    const r=areas[j];if(!r.w||!r.h)continue;
    const key=n.classList[0],pane=paneFor(key);
    if(!watch.has(n)&&n.matches('.aim,.sheet,.deckmini,.folio,.recorder,.radio,.winterDevice')){size?.observe(n);watch.add(n)}
    const tag=[generation,r.x,r.y,r.w,r.h,g].join('/');
    if(pane.stamp!==tag){print(pane,r);pane.stamp=tag}
    if(pane.shell.parentElement!==n)n.append(pane.shell)
   }
   for(const [k,p] of pools)if(!p.shell.isConnected&&pools.size>6)pools.delete(k)
  }catch(err){
   dead=true;game.dataset.finish='solid';drop();
   console.warn('当前设备已改用实色窗口。',err)
  }
 }
 function schedule(){if(!pending&&!dead&&!document.hidden)pending=requestAnimationFrame(update)}
 const size=window.ResizeObserver?new ResizeObserver(schedule):null;
 const swap=new MutationObserver(schedule);
 for(const el of [stage,layer,scene])swap.observe(el,{childList:true});
 size?.observe(game);
 scene.addEventListener('load',schedule,true);
 function attach(){
  const active=motion&&!gentle&&!reduced.matches&&finish==='tide'&&fine.matches&&!dead;
  if(active===!!game.classList.contains('refracting'))return;
  game.classList.toggle('refracting',active);
  if(active){
   game.addEventListener('pointermove',follow,{passive:true});game.addEventListener('pointerleave',removeGlint)
  }else{
   game.removeEventListener('pointermove',follow);game.removeEventListener('pointerleave',removeGlint);removeGlint()
  }
 }
 function follow(e){
  if(e.pointerType==='touch')return;
  const host=e.target.closest(classes);
  if(!host&&!hot)return;
  if(host!==hot?.host){
   removeGlint();
   if(!host)return;
   const beam=host.querySelector(':scope > .ice > .glint');if(!beam)return;
   hot={host,beam};beam.classList.add('caught')
  }
  if(!hot)return;
  px=e.clientX;py=e.clientY;
  if(!framePending)framePending=requestAnimationFrame(reflect)
 }
 function reflect(){
  framePending=0;if(!hot||!hot.host.isConnected)return;
  const {host,beam}=hot,r=host.getBoundingClientRect();
  const x=clamp(px-r.x,0,r.width),y=clamp((py-r.y)/r.height,0,1);
  beam.style.transform='translate3d('+Math.round(x)+'px,0,0) skewX('+Math.round(-12+y*14)+'deg)'
 }
 function resolve(){
  finish=dead||opaque.matches?'solid':preferred;
  if(game.dataset.finish!==finish)game.dataset.finish=finish;
  colour();attach();schedule()
 }
 for(const check of [opaque,fine,reduced])check.addEventListener?.('change',resolve);
 document.addEventListener('visibilitychange',()=>{removeGlint();if(!document.hidden)schedule()});
 window.addEventListener('resize',()=>{removeGlint();schedule()},{passive:true});
 try{texture()}catch{ /* 低配环境直接使用底色。 */ }
 window.FilmGlass={
  set(name,pref,inDream){
   if(art===name&&preferred===pref.glass&&mode===pref.mode&&amount===pref.amount&&motion===pref.motion&&inDream===dream)return;
   art=name;preferred=pref.glass;mode=pref.mode;amount=pref.amount;motion=pref.motion;dream=inDream;
   resolve()
  }
 }
})();

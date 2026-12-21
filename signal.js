/* 夏天的背面 · 拾像
 * Scene-only 2D compositing. The image pipeline is deliberately write-only:
 * a local PNG can taint a canvas on file:// and still composite safely.
 * Nothing from the scene is read back, serialized, or uploaded to a shader.
 */
(() => {
  'use strict';
  const W=1680, H=945, clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
  const opt={amount:78,mode:'tape',motion:true,dream:false};
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const styles=(node,rules)=>{Object.assign(node.style,rules);return node};
  const fill={position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none'};
  const sheet=(w=W,h=H,opaque=true)=>{
    const c=document.createElement('canvas');
    c.width=w;c.height=h;
    return c.getContext('2d',{alpha:!opaque});
  };
  const empty=(canvas)=>{if(canvas){canvas.remove();canvas.width=1;canvas.height=1}};
  const wash=(ctx,operation,colour,opacity)=>{
    ctx.globalAlpha=opacity;ctx.globalCompositeOperation=operation;
    ctx.fillStyle=colour;ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height);
    ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  };
  let host,scene,plate,dust,tracking,pattern,source,still,prior,observer;
  let frameId=0,timer=0,dead=false,stamp=0,firstRun=0,nextSkip=0,rewind=0;
  const active=()=>opt.mode!=='clean' && opt.amount>0 && !dead;
  const moving=()=>active()&&opt.motion&&!reduce.matches&&!document.hidden;
  const key=()=>opt.mode+(opt.dream?'-drift':'');
  const tape=()=>opt.mode==='tape';
  const clock=()=>performance.now();
  const random=(low,high)=>low+Math.random()*(high-low);
  // Generate the analog negative once per scene. drawImage, multiply, lighter,
  // screen and a quarter-size glow pass are Canvas2D compositor operations.
  // A compact high-pass highlight buffer drives the hot centre of the spill,
  // a softer, wide halation fan and the moving light on the tape head.
  function diffuse(source,w,h,radius,passes,tint) {
    const low=sheet(w,h),out=sheet(w,h);
    low.drawImage(source,0,0,w,h);
    low.globalCompositeOperation='multiply';
    for(let i=1;i<passes;i++)low.drawImage(source,0,0,w,h);
    low.globalCompositeOperation='source-over';
    if(tint)wash(low,'multiply',tint,1);
    out.drawImage(low.canvas,0,0);
    if('filter' in out)out.filter='blur('+radius+'px)';
    out.drawImage(low.canvas,0,0);
    empty(low.canvas);
    return out.canvas;
  }
  function composite(ctx,image,mode,amount) {
    ctx.globalCompositeOperation=mode;ctx.globalAlpha=amount;
    ctx.drawImage(image,0,0,W,H);
    ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  }
  function print(img) {
    const vhs=tape(),dream=opt.dream;
    const src=sheet(),frame=sheet(),mask=sheet();
    const iw=img.naturalWidth, ih=img.naturalHeight;
    const k=Math.max(W/iw,H/ih),sw=W/k,sh=H/k;
    src.drawImage(img,(iw-sw)*.5,(ih-sh)*.5,sw,sh,0,0,W,H);
    const scale=dream?1.26:1;
    function channel(color,dx,dy,spread) {
      const x=dx*scale-spread,y=dy*scale-spread*.5625;
      const w=W+2*spread,h=H+1.125*spread;
      mask.drawImage(src.canvas,0,0);
      if(dx||dy||spread)mask.drawImage(src.canvas,x,y,w,h);
      wash(mask,'multiply',color,1);
      frame.globalCompositeOperation='lighter';
      frame.drawImage(mask.canvas,0,0);
    }
    // The green channel, accounting for most of the luma, stays registered
    // to the original image. Red trails behind, blue leads the moving line.
    channel('#f00',vhs?3.64:.70,vhs?.26:-.61,vhs?1.72:2.25);
    channel('#0f0',0,0,0);
    channel('#00f',vhs?-2.45:-.63,vhs?-.31:.55,vhs?-1.29:-1.27);
    frame.globalCompositeOperation='source-over';
    if(vhs){
      // Local time-base errors are sampled once, avoiding camera shake.
      mask.drawImage(frame.canvas,0,0);
      frame.globalAlpha=.82;
      for(let y=0;y<H;){
        const h=Math.min(H-y,3+Math.floor(3+2*Math.sin(y*.24)));
        const slip=(.71*Math.sin(y*.028)+.27*Math.sin(y*.193)+.29*Math.sin(.99*y))*scale;
        frame.drawImage(mask.canvas,0,y,W,h,slip,y,W,h);
        y+=h;
      }
      frame.globalAlpha=.102;
      frame.drawImage(src.canvas,7.5*scale,.35);
      frame.globalAlpha=1;
    }
    // Gentle defocus mixed with registered, full-resolution detail.
    const smear=diffuse(src.canvas,vhs?700:840,vhs?394:472,dream?1.55:vhs?1.05:.68,1);
    composite(frame,smear,'source-over',dream?.362:vhs?.305:.217);
    empty(smear);
    wash(frame,'multiply',dream?'#f1eaff':vhs?'#fff5ed':'#ecffea',.74);
    wash(frame,'screen',dream?'#291c66':vhs?'#074355':'#084d3e',dream?.36:vhs?.31:.26);
    wash(frame,'soft-light',dream?'#a350a4':vhs?'#ab6c99':'#7b9b4a',vhs?.35:.33);
    // Core clipping and wide scatter are independent. Cubic and quadratic
    // thresholds keep dark interiors dark even on the highest setting.
    const core=diffuse(src.canvas,560,315,1.86,3,dream?'#ffccf2':vhs?'#ffe3d2':'#faffdf');
    const halo=diffuse(src.canvas,240,135,dream?6.84:vhs?4.63:3.71,2,dream?'#ffabd8':vhs?'#ffbba2':'#d5ffd7');
    composite(frame,core,'lighter',dream?.445:vhs?.368:.309);
    composite(frame,halo,'screen',dream?.79:vhs?.70:.49);
    composite(frame,src.canvas,'source-over',dream?.146:.136);
    empty(core);
    const edge=frame.createRadialGradient(.06*W,-.07*H,0,.06*W,-.07*H,.69*W);
    edge.addColorStop(0,dream?'#9b82ff':vhs?'#ffad86':'#eaffae');
    edge.addColorStop(.48,dream?'#a352f231':'#ff6d452d');
    edge.addColorStop(1,'#ff785600');
    wash(frame,'screen',edge,dream?.35:vhs?.24:.16);
    frame.save();frame.scale(1,H/W);
    const fall=frame.createRadialGradient(.50*W,.47*W,.114*W,.50*W,.49*W,.74*W);
    fall.addColorStop(0,'#0f112100');fall.addColorStop(.46,'#0d102628');
    fall.addColorStop(.79,'#10193093');fall.addColorStop(1,'#08101ce0');
    wash(frame,'multiply',fall,dream?.90:vhs?.79:.59);
    frame.restore();
    if(vhs){
      // Mild static pitch error and the bottom edge of a VHS head-switch.
      for(let y=0;y<H;y+=4){
        frame.fillStyle='rgba(8,12,33,.091)';frame.fillRect(0,y,W,1);
        frame.fillStyle='rgba(238,252,245,.032)';frame.fillRect(0,y+2,W,1);
      }
      for(let y=H-12;y<H;y++){
        frame.globalAlpha=.29+.12*Math.sin(y*3.7);
        frame.drawImage(mask.canvas,0,y,W,1,(y-H+12)*1.9+Math.sin(y)*13,y,W,1);
      }
      frame.globalAlpha=1;
    }
    empty(mask.canvas);empty(src.canvas);
    return {frame:styles(frame.canvas,fill),halo};
  }


  // Bake the noise sheet only when the camera changes. Advancing tape is
  // just an integer translation of a clipped layer, not a full-frame redraw.
  function grain() {
    const vhs=tape(),w=vhs?1464:1760,h=vhs?832:992;
    const ctx=sheet(w,h),bytes=ctx.createImageData(w,h),data=bytes.data;
    let seed=129184;
    const rand=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296};
    const chroma=vhs?47:99;
    for(let y=0,i=0;y<h;y++){
      const row=(rand()-.5)*(vhs?42:9);
      for(let x=0;x<w;x++){
        const g=128+(rand()+rand()+rand()-1.5)*(vhs?125:104)+row;
        const r=(rand()-.5)*chroma,b=(rand()-.5)*chroma;
        data[i++]=g+r;data[i++]=g-(r+b)*.27;data[i++]=g+b;data[i++]=255;
      }
    }
    ctx.putImageData(bytes,0,0);
    return styles(ctx.canvas,{...fill,width:'112%',height:'112%',inset:'-6% auto auto -6%',mixBlendMode:'overlay'});
  }
  function apply() {
    const strength=opt.amount/100;
    host.style.opacity=String(strength);
    host.style.display=active()?'block':'none';
    if(!active())return;
    if(!dust||pattern!==opt.mode){
      empty(dust);dust=grain();pattern=opt.mode;host.insertBefore(dust,tracking.canvas);
    }
    dust.style.opacity=String((opt.dream?.261:tape()?.272:.226)*(1-.158*strength**2));
  }
  // No animated CSS filter on a full-resolution image. A small, filtered
  // light buffer is already available from print() and needs only opacity.
  let bloom,scan,evt,tuneAt=-9999,tuneY=.57,cueTimer=0;
  const featureMotion=()=>moving()&&typeof Element.prototype.animate==='function';
  function kill(node){if(node)for(const a of node.getAnimations?.()||[])a.cancel()}
  function clearCue() {
    clearTimeout(cueTimer);cueTimer=0;tuneAt=-9999;
    if(!evt)return;
    kill(evt);
    for(const c of [...evt.children]){kill(c);if(c.tagName==='CANVAS')empty(c);else c.remove()}
  }
  function hush() {
    clearCue();kill(scan);kill(bloom);
    if(scan)scan.style.opacity='0';
    if(bloom)bloom.style.opacity='0';
  }
  // Sample at the same cadence as grain. Continuous animations on these
  // blended layers would otherwise composite the entire game on every refresh.
  function lights(ms){
    const beat=ms/(opt.dream?5280:6730);
    const max=opt.dream?.147:tape()?.088:.055;
    if(bloom)bloom.style.opacity=String(.011+max*(.5-.5*Math.cos(beat*Math.PI*2)));
    if(!scan)return;
    if(!tape()){scan.style.opacity='0';return}
    const phase=(ms/(opt.dream?7913:11247))%1;
    scan.style.transform='translate3d(0,'+(-121+phase*794)+'%,0)';
    scan.style.opacity=String(.128*Math.sin(Math.PI*phase)**1.4);
  }
  function light(layer,background,mix='normal') {
    const q=styles(document.createElement('div'),{...fill,background,mixBlendMode:mix});
    layer.appendChild(q);return q;
  }
  function pulseLayer(node,frames,duration,easing='ease-out'){
    node.animate(frames,{duration,easing,fill:'both'});
  }
  function copyFrame(s,W2=1008,H2=567){
    const c=sheet(W2,H2);c.drawImage(s,0,0,W2,H2);return styles(c.canvas,fill);
  }
  function cue(name){
    if(!host||!still||!featureMotion())return;
    const span={shutter:845,drift:1130,dawn:1720,tune:586,cut:654}[name];
    if(!Number.isFinite(span))return;
    clearCue();
    rewind=0;firstRun=0;wipe();
    if(name==='shutter'){
      // One bulb discharge, then a soft peach chemical after-image.
      const shadow=light(evt,'#241b28','multiply');
      pulseLayer(shadow,[{opacity:0},{opacity:.39,offset:.064},{opacity:0,offset:.155},{opacity:0}],span,'linear');
      const wash=light(evt,'radial-gradient(ellipse at 59% 36%, #fffdf8 4%, #ffeaca 48%, #fab883 80%, #d986ae)','screen');
      pulseLayer(wash,[{opacity:0},{opacity:0,offset:.075},{opacity:.81,offset:.19},{opacity:.44,offset:.39},{opacity:.12,offset:.74},{opacity:0}],span,'linear');
      const print=copyFrame(still,600,338);evt.appendChild(print);
      styles(print,{filter:'sepia(.66) saturate(.92) contrast(.83)',mixBlendMode:'screen'});
      pulseLayer(print,[{opacity:0},{opacity:.5,offset:.27},{opacity:0}],span,'ease-in-out');
    }else if(name==='drift'){
      const echo=copyFrame(still,504,284);evt.appendChild(echo);
      styles(echo,{mixBlendMode:'screen',filter:'blur(2px) saturate(1.34)'});
      pulseLayer(echo,[{opacity:0,transform:'scale(1)'},{opacity:.63,transform:'scale(1.014)',offset:.34},{opacity:0,transform:'scale(1.042)'}],span,'ease-in-out');
      const veil=light(evt,'radial-gradient(ellipse at 63% 38%, #debbff 6%, #797bea 45%, #a15691 62%, #412363 93%)','screen');
      pulseLayer(veil,[{opacity:0,transform:'translateY(4%) scale(1.19)'},{opacity:.54,offset:.38},{opacity:0,transform:'translateY(-5%) scale(1.19)'}],span,'ease-in-out');
    }else if(name==='dawn'){
      const sun=light(evt,'radial-gradient(ellipse at 62% 81%, #fff 15%, #fff7e6 40%, #ffd99d 63%, #f7a9af 80%, #a7738f 100%)','screen');
      pulseLayer(sun,[{opacity:0,transform:'scale(1.03)'},{opacity:.92,transform:'scale(1.37)',offset:.33},{opacity:.44,offset:.59},{opacity:0,transform:'scale(1.55)'}],span,'ease-in-out');
      const ray=light(evt,'linear-gradient(110deg, #fffdf000 16%, #fff9f0a8 45%, #ffede887 54%, #fff7ca00 82%)','screen');
      pulseLayer(ray,[{opacity:0,transform:'translateX(-48%)'},{opacity:.87,offset:.57},{opacity:0,transform:'translateX(44%)'}],span,'ease-in-out');
    }else if(name==='tune'){
      tuneAt=clock();tuneY=random(.28,.72);
      clearTimeout(timer);tick();
    }else if(name==='cut'){
      // Two halves of the previous exposure slip apart around the optical
      // centre. The incoming image remains at its actual hit coordinates.
      for(const sign of [-1,1]){
        const q=sheet(640,720);
        q.drawImage(still,sign>0?W/2:0,0,W/2,H,0,0,640,720);
        evt.appendChild(styles(q.canvas,{...fill,width:'50%',left:sign>0?'50%':'0'}));
        const clip=n=>sign<0?'inset(0 '+n+'% 0 0)':'inset(0 0 0 '+n+'%)';
        pulseLayer(q.canvas,[{clipPath:clip(0),transform:'translateX(0)',opacity:.97},
          {clipPath:clip(13),transform:'translateX('+sign*2+'%)',opacity:.92,offset:.31},
          {clipPath:clip(74),transform:'translateX('+sign*5.6+'%)',opacity:.52,offset:.73},
          {clipPath:clip(100),transform:'translateX('+sign*7+'%)',opacity:0}],span,'ease-in-out');
      }
      const seam=light(evt,'linear-gradient(90deg, #ffe9aa00 19%, #f69b87ac 45%, #fffbe4 50%, #a0d9f7bc 55%, #8ab8ff00 81%)','screen');
      pulseLayer(seam,[{opacity:0,transform:'scaleX(.01)'},{opacity:.67,transform:'scaleX(.17)',offset:.19},{opacity:0,transform:'scaleX(1.4)'}],span,'ease-in-out');
    }
    cueTimer=setTimeout(clearCue,span+36);
  }
  function tune(elapsed){
    const gain=Math.sin(Math.PI*elapsed/586),t=tracking;
    t.canvas.hidden=false;t.clearRect(0,0,W,H);
    for(let j=0;j<19;j++){
      const y=Math.floor((tuneY+.045*Math.sin(elapsed*.011)+random(-.051,.051))*H);
      const h=Math.round(random(2,15));
      const x=Math.round(random(-51,36)*gain);
      t.globalAlpha=gain*.85;t.drawImage(still,0,y,W,h,x,y,W,h);
      t.globalCompositeOperation='screen';t.globalAlpha=gain*.56;
      t.drawImage(still,0,y,W,h,-x,y,W,h);
      t.globalCompositeOperation='source-over';
      t.fillStyle=j%3?'#e1f7ff':'#ffb4c0';
      for(let i=0;i<27;i++)t.fillRect(random(-10,W),y+random(0,h),random(2,45),random(.4,2));
    }
    t.globalAlpha=1;
  }


  function wipe() {
    if(!tracking||tracking.canvas.hidden)return;
    tracking.canvas.hidden=true;
    tracking.clearRect(0,0,W,H);
  }
  function dropout(time,drive) {
    // A head-switch moves a narrow band only. The actual UI and hit map
    // are siblings of the surface and never receive a transform.
    const n=drive>0?Math.ceil(3+drive*6):1;
    const t=tracking;
    t.canvas.hidden=false;
    t.clearRect(0,0,W,H);
    for(let k=0;k<n;k++){
      const h=drive?Math.round(random(2,15+drive*41)):Math.floor(random(3,10));
      const y=drive?Math.floor((H*5-time*.94+k*H*.413+random(-26,27))%H)
                   :Math.floor((time-firstRun<65?random(.73,.98):.96)*H);
      const dy=clamp(y,0,H-h), dx=Math.round((drive?random(-68,78)*drive:random(-9,12))*(opt.dream?1.2:1));
      t.globalAlpha=drive?.93:.62;
      t.drawImage(still,0,dy,W,h,dx,dy,W,h);
      t.globalCompositeOperation='screen';t.globalAlpha=drive?.31:.12;
      t.drawImage(still,0,dy,W,h,dx*2.31,dy,W,h);
      t.globalCompositeOperation='source-over';
      t.fillStyle=drive?'#e0fdff':'#e4e7f5';
      for(let j=0;j<(drive?108:28);j++){
        t.globalAlpha=random(.045,drive?.51:.24);
        t.fillRect(random(0,W),dy+random(0,h*.62),random(1,drive?49:15),random(.4,1.61));
      }
    }
    t.globalAlpha=1;
  }
  function stop() {
    hush();
    clearTimeout(timer);timer=0;rewind=0;firstRun=0;wipe();
    if(dust)dust.style.transform='';
  }
  function tick() {
    timer=0;
    if(!moving()||!still){stop();return}
    const now=clock(),speed=clamp((rewind-now)/694,0,1),tuning=now-tuneAt>=0&&now-tuneAt<586;
    lights(now);
    const shiftX=Math.floor(random(-15,16)),shiftY=Math.floor(random(-9,10));
    dust.style.transform='translate3d('+shiftX+'px,'+shiftY+'px,0)';
    if(speed>0)dropout(now-(rewind-694),Math.sin(Math.PI*speed*.964)**.81);
    else if(tuning)tune(now-tuneAt);
    else if(tape()&&now>nextSkip){
      if(!firstRun)firstRun=now;
      if(now-firstRun<105)dropout(now,0);
      else{nextSkip=now+random(4450,9300)/(opt.dream?1.48:1);firstRun=0;wipe()}
    }else wipe();
    timer=setTimeout(tick,speed>0||tuning?43:firstRun?63:tape()?88:124);
  }
  function animate() {
    if(!moving()||!still){stop();return}
    if(!timer){nextSkip=clock()+random(3140,6720);tick()}
  }
  function reset() {
    stop();empty(prior);empty(still);empty(bloom);prior=still=source=bloom=null;stamp='';
  }
  function refresh() {
    frameId=0;
    if(!host)return;
    apply();
    if(!active()||document.hidden){stop();return}
    const frames=scene.querySelectorAll('img.bg');
    let img;
    for(let i=frames.length-1;i>=0;i--){
      const node=frames[i];
      if(node.complete&&node.naturalWidth&&node.style.visibility!=='hidden'){img=node;break}
    }
    if(!img){reset();return}
    // Wait for a pending incoming exposure before changing the old grade.
    if(img===source&&frames[frames.length-1]!==img&&!frames[frames.length-1].complete){animate();return}
    const tag=key()+img.currentSrc;
    if(img===source&&stamp===tag){animate();return}
    const change=img!==source;
    const {frame:photo,halo}=print(img);
    kill(bloom);empty(bloom);
    bloom=styles(halo,{...fill,mixBlendMode:'screen',opacity:'0'});
    host.insertBefore(bloom,scan);
    kill(scan);
    const fade=change&&img.getAnimations?.().find(a=>a.animationName==='appear'&&a.playState!=='finished');
    empty(prior);prior=still;
    stamp=tag;still=photo;source=img;
    plate.appendChild(photo);
    if(fade&&photo.animate){
      const length=fade.effect.getTiming().duration;
      const animation=photo.animate([{opacity:0},{opacity:1}],{duration:length,easing:'ease',fill:'both'});
      animation.currentTime=fade.currentTime||0;
      animation.onfinish=()=>{if(still===photo){empty(prior);prior=null;animation.cancel()}};
    }else{empty(prior);prior=null}
    animate();
  }
  function schedule() {
    if(!host||frameId)return;
    frameId=requestAnimationFrame(()=>{
      try{refresh()}catch(error){
        dead=true;host.style.display='none';stop();
        console.warn('画面滤镜暂不可用，保留原画。',error);
      }
    });
  }
  function unmount(){
    if(!host)return;
    observer?.disconnect();cancelAnimationFrame(frameId);frameId=0;
    scene.removeEventListener('load',schedule,true);
    document.removeEventListener('visibilitychange',visibility);
    reduce.removeEventListener?.('change',visibility);
    reset();empty(dust);empty(tracking?.canvas);
    plate.remove();scan?.remove();evt?.remove();host=plate=scene=dust=tracking=pattern=evt=scan=null;
  }
  function visibility(){
    if(!moving())stop();
    if(!document.hidden)schedule();
  }
  window.Signal={
    mount(node){
      if(!node||node===document.getElementById('scene'))return;
      unmount();
      scene=document.getElementById('scene');
      if(!scene)return;
      host=node;dead=false;
      styles(host,{...fill,isolation:'isolate',overflow:'hidden',contain:'paint',opacity:'0'});
      host.setAttribute('aria-hidden','true');
      plate=styles(document.createElement('div'),fill);
      tracking=sheet(W,H,false);
      if(!tracking){dead=true;host.style.display='none';return}
      styles(tracking.canvas,fill);tracking.canvas.hidden=true;
      scan=styles(document.createElement('div'),{...fill,height:'17%',opacity:'0',mixBlendMode:'screen',
        background:'linear-gradient(#d6ebff00 0%,#d9f2ff42 24%,#7aafff1a 78%,#ffdba37a 90%,#fbfbff00 92%)'});
      evt=styles(document.createElement('div'),{...fill,overflow:'hidden'});
      host.append(plate,scan,tracking.canvas,evt);
      observer=new MutationObserver(schedule);
      observer.observe(scene,{childList:true,subtree:true,attributes:true,attributeFilter:['src','class','style']});
      scene.addEventListener('load',schedule,true);
      document.addEventListener('visibilitychange',visibility);
      reduce.addEventListener?.('change',visibility);
      schedule();
    },
    set(next={}){
      if(Number.isFinite(next.amount)) opt.amount=clamp(next.amount,0,100);
      if(['tape','ccd','clean'].includes(next.mode))opt.mode=next.mode;
      for(const k of ['motion','dream'])if(typeof next[k]==='boolean')opt[k]=next[k];
      if(!host)return;
      if(!active()){stop();host.style.display='none';return}
      if(!moving())stop();
      schedule();
    },
    exposure(image){
      if(!active()||!image||!image.complete||!image.naturalWidth)return null;
      let copy;
      try{
        const result=print(image);
        empty(result.halo);copy=result.frame;
        const out=sheet();
        out.drawImage(image,0,0,W,H);
        composite(out,copy,'source-over',opt.amount/100);
        return out.canvas
      }catch{return null}finally{empty(copy)}
    },
    cue,
    pulse(){
      if(!host||!still||!moving())return;
      clearCue();
      if(featureMotion()){
        const q=copyFrame(still,672,378);evt.appendChild(q);
        q.style.mixBlendMode='screen';
        pulseLayer(q,[{opacity:0,transform:'translateX(0)'},{opacity:.33,transform:'translateX(-1.7%)',offset:.43},{opacity:0,transform:'translateX(-3.3%)'}],656,'ease-in-out');
        cueTimer=setTimeout(clearCue,718);
      }
      clearTimeout(timer);rewind=clock()+694;tick();
    },
    unmount
  };
})();


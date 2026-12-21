/* 仅在当前游戏页面内保存已解码画面。前后台兼容本地直开。 */
'use strict';
const img=name=>'imagegen/'+name+'.'+RELEASE.img;
const soundSrc=name=>'sound/'+name+'.'+RELEASE.audio;
const Bank=(()=>{
 const loaded=new Map(), pending=new Map(), misses=new Set(), urls=new Map();
 const wait=document.getElementById('waiting'),boot=document.getElementById('boot');
 const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 let lock=0,serial=0,timeout,cache={done:0,total:0,failed:0,state:'idle'},tried=false;
 const local=RELEASE.version==='local';
 const small=()=>navigator.connection?.saveData||/^([2-3]g|slow-2g)$/.test(navigator.connection?.effectiveType);
 const pic=id=>urls.get(id)||img(id);
 function remember(id,image){
  loaded.delete(id);loaded.set(id,image);
  if(loaded.size>9)loaded.delete(loaded.keys().next().value);
  misses.delete(id);return image;
 }
 function request(id,priority){
  if(loaded.has(id))return Promise.resolve(remember(id,loaded.get(id)));
  if(pending.has(id))return pending.get(id);
  const task=(async()=>{
   for(let attempt=0;attempt<3;attempt++){
    const image=new Image();image.decoding='async';image.fetchPriority=priority;
    image.draggable=false;image.alt='';
    let timer;
    try{
     const path=(attempt===0||local)?img(id):img(id)+'?retry='+attempt;
     image.src=path;
     const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(id)),attempt?18000:12500)});
     await Promise.race([image.decode(),timeout]);
     if(!image.naturalWidth)throw Error(id);
     urls.set(id,path);return remember(id,image)
    }catch{
     image.removeAttribute('src');
     if(attempt<2)await delay([320,1050][attempt])
    }finally{clearTimeout(timer)}
   }
   misses.add(id);throw Error(id)
  })();
  pending.set(id,task);task.then(()=>pending.delete(id),()=>pending.delete(id));
  return task
 }
 function warm(...keys){
  for(const k of keys.filter(Boolean))if(!misses.has(k)&&!pending.has(k)&&!loaded.has(k))request(k,'low').catch(()=>{});
 }
 function failure(ids,todo,back){
  wait.className='fail';wait.hidden=false;
  const bad=ids.find(id=>misses.has(id))||ids[0];
  const help=local?'检查解压目录内的 '+img(bad)+' 文件。':'请检查网络。进度已经保留。';
  wait.innerHTML='<div class="hold chrome" role="alertdialog"><b>画面未载入</b><p></p><button class="flat retry">重新载入</button> <button class="flat back">返回标题</button></div>';
  wait.querySelector('p').textContent=help;
  wait.querySelector('.retry').onclick=e=>{e.stopPropagation();if(cache.state==='error'&&(tried||!small()))cacheAgain();todo()};
  wait.querySelector('.back').onclick=e=>{e.stopPropagation();unlock();back()};
  wait.querySelector('.retry').focus()
 }
 function unlock(){
  clearTimeout(timeout);wait.hidden=true;lock=0;
  document.getElementById('game').removeAttribute('aria-busy');
  document.getElementById('stage').removeAttribute('aria-busy')
 }
 // 同步命中不会插入异步空帧。低速网络保持上一个画面，点击不会落到下一句。
 function gate(keys,next,back=()=>home()){
  const ids=[...new Set(keys.filter(Boolean))],token=++serial;
  if(lock)unlock();
  if(ids.every(k=>loaded.has(k)))return next(...ids.map(k=>remember(k,loaded.get(k))));
  lock=token;clearTimeout(timeout);
  document.getElementById('game').setAttribute('aria-busy','true');
  timeout=setTimeout(()=>{
   wait.className='loading';wait.hidden=false;
   wait.innerHTML='<div class="hold chrome" role="status"><progress></progress>读取画面中</div>'
  },280);
  Promise.all(ids.map(k=>request(k,'high'))).then(images=>{
   if(lock!==token)return;
   unlock();next(...images)
  },()=>{
   if(lock!==token)return;clearTimeout(timeout);
   failure(ids,()=>gate(keys,next,back),back)
  })
 }
 function protect(e){
  if(!lock||wait.contains(e.target))return;
  if(e.type==='keydown'&&e.key==='Tab'&&!wait.hidden){wait.querySelector('.retry')?.focus()}
  e.preventDefault();e.stopImmediatePropagation()
 }
 for(const ev of ['keydown','click','pointerdown','contextmenu','wheel'])document.addEventListener(ev,protect,{capture:true,passive:false});
 async function init(){
  let n=0;
  const ids=['cover','icons','title'];
  await Promise.all(ids.map(id=>request(id,'high').then(()=>{document.getElementById('progress').value=++n})));
  if(urls.get('icons')!==img('icons'))document.documentElement.style.setProperty('--icons','url("'+urls.get('icons')+'")');
  boot.style.opacity='0';boot.style.pointerEvents='none';setTimeout(()=>{boot.hidden=true},440);
  if(!small())setTimeout(()=>warm('room','tape','trinkets'),320)
 }
 function diskLabel(){
  const {done,total,failed,state}=cache;
  if(local)return '本地版';
  if(state==='update')return cache.reason==='switching'?'正在核对新版':cache.reason==='retry'?'联网后重试':'新版已就绪';
  if(state==='unsupported')return '在线游玩';
  if(state==='ready'||(done&&done===total&&!failed&&state!=='error'))return '可离线游玩';
  if(state==='manual')return '下载离线资源';
  if(failed||state==='error')return '补全资源';
  if(total)return '离线缓存　'+Math.min(99,Math.floor(done/total*100))+'%';
  return '准备缓存'
 }
 function showDisk(){
  for(const node of document.querySelectorAll('[data-cache]'))node.textContent=diskLabel();
  const el=document.querySelector('.cacheReport');
  if(el)el.textContent=cache.state==='update'?diskLabel():cache.total?cache.done+' / '+cache.total+(cache.failed?'　缺少 '+cache.failed+' 份':''):diskLabel()
 }
 function cacheAgain(){
  if(cache.state==='update')return document.dispatchEvent(new Event('cacheupdate'));
  if(cache.state==='unsupported')return;
  if(cache.state==='ready')return;
  tried=true;cache.state='working';showDisk();document.dispatchEvent(new Event('cacheagain'))
 }
 for(const name of ['cacheprogress','cachemode'])document.addEventListener(name,e=>{
  Object.assign(cache,e.detail);showDisk()
 });
 window.addEventListener('online',()=>{
  if(cache.state==='error'&&(tried||!small()))cacheAgain()
 });
 const missingAudio=new Map();
 function audioAlert(id,action){
  missingAudio.set(id,action);
  const box=document.getElementById('soundHint');box.hidden=false;
  box.innerHTML='<button class="flat">声音中断　重试</button> <button class="flat" aria-label="收起">×</button>';
  box.firstChild.onclick=e=>{e.stopPropagation();box.hidden=true;const fixes=[...missingAudio.values()];missingAudio.clear();for(const retry of fixes)retry()};
  box.lastChild.onclick=e=>{e.stopPropagation();box.hidden=true}
 }
 // 相册与存档的缩略图走独立重试，不影响主剧情
 document.addEventListener('error',e=>{
  const el=e.target;if(el?.tagName!=='IMG'||!el.isConnected||el.classList.contains('bg'))return;
  let name=el.getAttribute('src')?.match(/imagegen\/([a-zA-Z]+)\./)?.[1];
  if(!name||el.dataset.recovered)return;
  el.style.visibility='hidden';el.dataset.recovered=1;
  request(name,'low').then(()=>{if(el.isConnected){el.src=pic(name);el.style.visibility=''}},()=>{if(el.isConnected){el.alt='暂未载入';el.parentNode.classList.add('missingPicture')}})
 },true);
 return {init,get:id=>loaded.get(id),request,warm,gate,pic,diskLabel,cacheAgain,showDisk,small,local,cache,audioAlert,get busy(){return !!lock}};
})();

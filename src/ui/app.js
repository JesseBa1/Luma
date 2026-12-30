'use strict';
const $=id=>document.getElementById(id), one=q=>document.querySelector(q);
const wall=new URLSearchParams(location.search).has('wall'), host=s=>window.chrome.webview.postMessage(s);
const icons={
live:'M17.5 12a5.5 5.5 0 1 1-11 0 5.5 5.5 0 1 1 11 0M12 10.7a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 1 0 0-2.6M12 2.5a9.5 9.5 0 1 0 .001 0',
laptop:'M5 16V6q0-1 1-1h12q1 0 1 1v10M2 17h20l-1 2H3z',
selectAll:'M6 7V5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-2M5 7h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2ZM6.7 14l2.3 2.4 4.5-4.9',
plus:'M12 4v16M4 12h16',
more:'M4 12h.1M12 12h.1M20 12h.1',
mountain:'M2 19l7-12 5 8 3-5 5 9zM6.5 11.5l2.4 1.1 2.2-1.6M18 5.2a1.7 1.7 0 1 1-3.4 0 1.7 1.7 0 1 1 3.4 0Z',
city:'M2 20h20M4 20V9h5m0 11V4h7v16m0-9h4v9M12.5 8v1m0 3v1',
paw:'M5.2 17.4c0-1.9 1.4-2.7 2.7-4.2C9.4 11 10 10 12 10s2.8 1.3 4.3 3.2c1.2 1.5 2.5 2.3 2.5 4.2 0 2.6-2 3.7-4 3l-2.8-.8-2.8.8c-2 .6-4-.4-4-3ZM4 7c3-1 4 5 1.5 5.4C3 13 1 8 4 7Zm5-4c2.4-.3 3 5 .5 5.3C7 8.6 6.5 3.3 9 3Zm6 0c2.5.3 2 5.6-.5 5.3C12 8 12.6 2.7 15 3Zm5 4c3 1 1 6-1.5 5.4C16 12 17 6 20 7Z',
brush:'M9.5 14.5c-1.6-1.7-4.6-1-5.2 1.8C4 18 3.6 19.3 2 20c3 1.4 6.6.5 8-1.6.8-1.2.6-2.7-.5-3.9ZM8.8 13.6C11 9.7 17 4 20 2.8c1.3-.5 1.8.3 1.2 1.5-1.6 3-6.6 8.5-10.8 11.1',
set:'M5 4h14q2 0 2 2v10q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM8 21h8M8.5 11l2.5 2.5 4.7-5',
dual:'M7 15H4q-2 0-2-2V5q0-2 2-2h11q2 0 2 2v1M10 9h10q2 0 2 2v7q0 2-2 2H10q-2 0-2-2v-7q0-2 2-2Z',
check:'M5 12l4.4 4.5L19 7',

info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6M12 7v.4',
home:'M3 11l9-8 9 8v10h-7v-7h-4v7H3z',
moon:'M20.5 14A9.3 9.3 0 0 1 10 3.5 9.2 9.2 0 1 0 20.5 14Z',
sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0',
min:'M4 12h16',max:'M5 5h14v14H5z',x:'M5 5l14 14M19 5L5 19',
monitor:'M3 4h18v13H3zM12 17v4m-5 0h10',upload:'M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6',
expand:'M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6',
compare:'M12 2v20M8 5H3v14h5m8 0h5V5h-5',play:'M6 3v18l14-9z',pause:'M8 5v14M16 5v14',
stop:'M5 5h14v14H5z',grid:'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z',
image:'M3 4h18v16H3zM3 17l6-6 4 4 3-3 5 5M15 8h1',left:'M15 6l-6 6 6 6',right:'M9 6l6 6-6 6'
};
const icon=n=>'<svg viewBox="0 0 24 24"><path d="'+icons[n]+'" '+(n==='pause'?'style="stroke-width:3"':'')+'/></svg>';
document.querySelectorAll('i[data-icon]').forEach(i=>i.outerHTML=icon(i.dataset.icon));
const effects='夏夜流萤 细雨落窗 漫天轻雪 极光漫舞 湖心涟漪 暖光散景 胶片漏光 玫瑰轻落 午后窗影 星光微闪 樱吹雪 流星长夜 霓光丝带 绯色余烬 星屑幻想 蒲公英 林间日光 彩虹泡泡 秋风落叶 初雪 柔光掠影 逆光浮尘 水光折射 百叶光影 棱镜光晕 草浪 晚雪 湖光 江面碎金 树影拂过 街角飘雪 雨落浅水 航灯 桥上车流 午后斜阳 暖光起伏 窗边微蓝 浮尘入光 薄帘投影'.split(' ');
const categories=['风景','人像','动漫角色','宠物','静物'];
const view=$('view');
function loopSeconds(scene){return scene?.seconds||(scene?.idyll?36:scene?.pet?24:12)}
let renderer,item,latest,library=petScenes[0],tab=2,time=0,prev=0,dirty=true,paused=false,hidden=false,compare=false,working=false,version=0,toastTimer;
let stillMode=!wall&&localStorage.wallpaperMode==='still';
const previewMode=()=>stillMode||compare?-1:item.mode;
const modeName=still=>still?'静态':'动态';
function syncMotion(){
  const b=$('motion');
  b.innerHTML=icon(stillMode?'image':'live')+modeName(stillMode);
  b.title='切换到'+modeName(!stillMode)+'壁纸';
  b.setAttribute('aria-label','动态壁纸');
  b.setAttribute('aria-pressed',String(!stillMode));
  $('motionOff').setAttribute('aria-pressed',String(stillMode));
  $('motionOn').setAttribute('aria-pressed',String(!stillMode));
  $('play').hidden=$('compare').hidden=stillMode;
}
function toggleMotion(){
  if(!item||working)return;
  stillMode=!stillMode;paused=compare=false;
  localStorage.wallpaperMode=stillMode?'still':'live';
  syncMotion();syncPlay();syncStatus();paint();
  if(same(item,active)&&!isApplied(active)&&displays.length===1)toast('点击下方应用按钮，切换桌面壁纸模式');
}
function toast(s,delay=3200){clearTimeout(toastTimer);$('toast').textContent=s;$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,delay)}
function fail(err){
  console.error(err);host('error:'+String(err));
  if(!wall)toast(String(err.message||err),8000);
}
window.onerror=(m,u,l)=>fail(m+' '+l);
window.onunhandledrejection=e=>fail(e.reason||'加载失败');
function record(key,value){
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open('Luma',1);
    open.onupgradeneeded=()=>open.result.createObjectStore('state');
    open.onerror=()=>reject(open.error);
    open.onsuccess=()=>{
      const db=open.result, tx=db.transaction('state',value===undefined?'readonly':'readwrite'),store=tx.objectStore('state');
      const op=value===undefined?store.get(key):value===null?store.delete(key):store.put(value,key);
      tx.oncomplete=()=>{db.close(); resolve(op.result)};
      tx.onabort=()=>{db.close(); reject(tx.error)};
    };
  })
}
async function decode(blob){
  const decoded=await createImageBitmap(blob);
  const k=Math.min(1,4096/Math.max(decoded.width,decoded.height));
  const c=new OffscreenCanvas(Math.max(1,Math.round(decoded.width*k)),Math.max(1,Math.round(decoded.height*k)));
  const ctx=c.getContext('2d',{alpha:false});
  ctx.fillStyle='#20242e';ctx.fillRect(0,0,c.width,c.height);
  ctx.imageSmoothingQuality='high';ctx.drawImage(decoded,0,0,c.width,c.height);
  decoded.close();
  return c;
}
async function analyze(image){
  const copy=await createImageBitmap(image);
  return new Promise(resolve=>{
    const w=new Worker('analyze.js');
    const finish=r=>{clearTimeout(timer);w.terminate();resolve(r)};
    const fallback=()=>finish({category:0,mood:-1,issue:'识别暂不可用，可手动更换题材'});
    const timer=setTimeout(fallback,30000);
    w.onmessage=e=>finish(e.data);w.onerror=fallback;
    w.postMessage(copy,[copy]);
  });
}
function petOptions(inside,mood){
  if(inside!==false)return [34,35,36,37,38];
  return [16,35,21,34,({0:1,1:19,3:22,4:20,5:15,6:18})[mood]??37];
}
function recommend(category,mood,inside=true){
  if(category===3)return inside?34:16;
  
  const prefs=[[1,2,3,4,0,0,0,1],[6,9,9,8,5,7,5,6],[12,14,11,14,13,10,13,12],[17,19,17,17,16,15,18,17],[23,20,24,22,21,21,23,24]];
  return prefs[category][mood]??category*5;
}
function settings(mode=item.mode,ratio=targetRatio()){
  return {mode,coast:item.src==='coast.png',fjord:item.src==='gallery/3.png',strength:mode===4?39:mode===2?50:mode===1?56:mode===5?49:mode===17?52:60,brightness:100,fit:0,center:cropOrigin(item,ratio)};
}
function paint(){
  if(!item)return;
  if(!wall&&$('screens').open){paintTargets();dirty=false;return}
  const rect=$('stage').getBoundingClientRect(),ratio=targetRatio();
  let w=Math.round(Math.min(rect.width,rect.height*ratio)*devicePixelRatio);
  if(w<1)return;
  renderer.draw(w,Math.round(w/ratio),settings(previewMode()),time);

  dirty=false;
}
// A still desktop has no animation loop. It only repaints when its bounds or visibility change.
function invalidate(){
  dirty=true;
  if(wall&&stillMode&&item&&!hidden)paint();
}
function animate(now){
  requestAnimationFrame(animate);
  if(hidden||expanded||!wall&&document.querySelector('dialog[open]:not(#screens)'))return;
  const moving=!stillMode&&!paused&&!compare;
  if(dirty||(moving&&now-prev>=32)){
    if(moving&&item)time=(time+Math.min(100,now-prev)/(1000*loopSeconds(item)))%1;
    prev=now;paint();
  }
}
let expanded=false,tabView=2,active=null,pending=null,cardList=[];
const same=(a,b)=>!!a&&!!b&&(a.src?b.src===a.src:!!b.blob&&a.uid===b.uid&&a.mode===b.mode&&a.anime===b.anime&&JSON.stringify(a.anchor)===JSON.stringify(b.anchor));

function isApplied(scene){
  if(!scene||!item||!!scene.stillWallpaper!==stillMode)return false;
  return same(item,stillMode&&item.blob?{...scene,mode:item.mode}:scene);
}
function syncStatus(){
  const multi=displays.length>1;
  $('stop').hidden=!active||multi;
  $('stop').disabled=!!pending||stopping.has(selectedId);
  $('stop').title=active?'停止「'+active.name+'」并恢复桌面':'停止壁纸';
  $('stop').setAttribute('aria-label',$('stop').title);
  const on=isApplied(active);
  $('apply').innerHTML=icon(multi?'dual':on?'check':'set');
  label($('apply'),multi?'选择屏幕，可多选':on?'桌面使用中':'设为'+modeName(stillMode)+'壁纸');
  $('apply').classList.toggle('used',on&&!multi);
  $('apply').disabled=!!(working||!item||(!multi&&(on||pending||stopping.has(selectedId))));
  if($('screens').open)syncTargets();
  for(const b of document.querySelectorAll('.card')){
    const current=same(item,b.scene),used=same(active,b.scene);
    b.classList.toggle('current',current);b.classList.toggle('playing',used);
    b.title=b.caption+(used?' · 桌面使用中':'');
    b.setAttribute('aria-pressed',String(current));
    b.setAttribute('aria-label',b.title);
  }
}
function makeCard(scene,own=false){
  const b=document.createElement('button');
  b.className='card';b.scene=scene;b.caption=scene.name;
  if(own){
    renderer.draw(320,180,settings(scene.mode,16/9),.19);
    const canvas=document.createElement('canvas');canvas.width=320;canvas.height=180;
    canvas.getContext('2d').drawImage(view,0,0);b.append(canvas);
    b.onclick=()=>{
      if(working)return;
      item.mode=scene.mode;time=0;syncPlay();
      syncStatus();arrange();persist();
    };
  }else{
    const img=new Image();img.src=scene.thumb||scene.src;img.draggable=false;img.alt='';
    const pos=cropOrigin(scene,9/16),vertical=cropOrigin(scene,3);
    img.style.objectPosition=100*pos[0]+'% '+100*vertical[1]+'%';b.append(img);
    b.onclick=()=>{
      if(working)return;
      if(expanded)catalog(false);
      if(same(item,scene))return;
      if(b.parentNode===$('choices'))slideTo(scene);else load(scene);
    };
  }
  if(own&&scene.rec)b.caption+=' · 推荐';
  const mark=document.createElement('b');mark.innerHTML=icon('monitor');mark.title='桌面使用中';b.append(mark);
  return b;
}
function browse(index){
  tabView=index;
  [...$('atlasTabs').children].forEach((n,i)=>{n.classList.toggle('active',i===index);n.setAttribute('aria-pressed',String(i===index))});
  $('atlasCards').replaceChildren(...shelves[index].map(c=>makeCard(c)));syncStatus();
  $('atlasCards').scrollTop=0;
}
function catalog(show){
  expanded=!!(show&&!item?.blob);
  $('library').setAttribute('aria-expanded',String(expanded));
  if(expanded){
    if(!$('atlasTabs').children.length){
      [...$('tabs').children].forEach((btn,i)=>{const b=btn.cloneNode(true);b.append(btn.title);b.onclick=()=>browse(i);$('atlasTabs').append(b)});
    }
    browse(tab);$('atlas').showModal();$('fold').focus({preventScroll:true});
  }else if($('atlas').open)$('atlas').close();
}
function update(){
  const own=!!item.blob;
  if(!own)tab=shelves.findIndex(group=>group.some(s=>s.src===item.src));
  if(tab<0)tab=2;
  $('anime').hidden=!own||(!item.anime&&item.category!==1&&!item.face?.points);
  one('#anime span').textContent=item.anime?'切回原图':'动漫化';$('anime').classList.toggle('on',!!item.anime);
  $('stage').classList.toggle('draggable',own);
  $('back').hidden=own||!latest;
  $('tabs').hidden=own;document.body.classList.toggle('custom',own);$('category').hidden=!own;
  label($('library'),own?'返回壁纸库':'壁纸图册');
  [...$('tabs').children].forEach((b,i)=>{b.classList.toggle('active',i===tab);b.setAttribute('aria-pressed',String(i===tab))});
  if(own){
    $('category').selectedIndex=item.category;
    const rec=recommend(item.category,item.mood,item.indoor);
    const ids=item.category===3?petOptions(item.indoor,item.mood):Array.from({length:5},(_,i)=>item.category*5+i);
    cardList=ids.sort((a,b)=>(b===rec)-(a===rec)).map(mode=>({...item,mode,rec:mode===rec,name:displayMode(item,mode)}));
  }else cardList=shelves[tab];
  if(own||$('choices').firstChild?.scene!==cardList[0])
    $('choices').replaceChildren(...cardList.map(c=>makeCard(c,own)));
  syncStatus();arrange();paint();
}
async function load(data,recognize=false){
  const id=++version;
  working=true;lockEditor(true);$('busy').hidden=!recognize;
  try{
    const next={...data};if(data.blob&&!next.uid)next.uid=crypto.randomUUID();
    let canvas=await decode(data.blob?currentImage(data):await (await fetch(data.src)).blob());
    if(id!==version)return;
    if(!wall&&data.blob&&(recognize||data.version!==3)){
      canvas=await prepareImport(next,canvas);recognize=true;
      if(id!==version)return;
    }
    next.w=canvas.width;next.h=canvas.height;
    const clean=next.clean?await decode(await (await fetch(next.clean)).blob()):null;
    if(id!==version)return;
    renderer.load(canvas,clean);renderer.setMask(next.mask);

    item=next;time=0;
    if(wall){stillMode=!!item.stillWallpaper;paint();host('ready');return}
    syncPlay();
    if(next.blob){
      if(recognize&&next.category===3)next.mode=recommend(3,next.mood,next.indoor);
      latest=next;
      if(recognize)record('last',next).catch(()=>toast('无法缓存图片，本次仍可使用'));
    }else library=next;
    const aura=$('aura').getContext('2d',{alpha:false});
    aura.imageSmoothingQuality='high';
    aura.drawImage(canvas,0,0,80,45);
    tintApply(aura);
    update();
  }catch(err){
    if(wall)fail(err);else {toast('图片读取失败，请换一张 JPG、PNG、WebP 或 BMP');host('log:'+err)}
  }finally{
    if(id===version){working=false;lockEditor(false);$('busy').hidden=true;syncStatus()}
  }
}
function syncPlay(){
  document.body.classList.toggle('comparing',compare);document.body.classList.toggle('paused',paused);$('play').innerHTML=icon(paused?'play':'pause');
  label($('play'),(paused?'播放':'暂停')+'预览（空格）');dirty=true;
}
function ingest(file){
  if(!file||$('screens').open||$('updates').open||expanded||working)return;
  if(!/\.(png|jpe?g|webp|bmp)$/i.test(file.name))return toast('支持 JPG、PNG、WebP 和 BMP 图片');
  load({name:file.name.replace(/\.[^.]+$/,''),blob:file},true);
}
function toggleFull(){
  const full=document.body.classList.toggle('immersive');
  host(full?'full':'restore');label($('full'),full?'退出全屏（Esc）':'全屏预览（F）');dirty=true;
}
function stepChoice(dir){
  if(working)return;
  const bs=[...(expanded?$('atlasCards'):$('choices')).children],index=bs.findIndex(b=>b.classList.contains('current'));
  if(!bs.length)return;
  if(expanded){
    const focus=bs.indexOf(document.activeElement),start=focus>=0?focus:index;
    bs[start<0?0:(start+dir+bs.length)%bs.length].focus();return;
  }
  bs[(index+dir+bs.length)%bs.length].click();
}
function wire(){
  wireCarousel();
  $('fold').onclick=()=>catalog(false);
  $('atlas').oncancel=e=>{e.preventDefault();catalog(false)};
  $('atlas').onpointerdown=e=>{
    const r=$('atlas').getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)catalog(false);
  };
  document.addEventListener('pointermove',e=>{
    const b=e.target.closest('.glass');if(!b)return;
    const r=b.getBoundingClientRect();b.style.setProperty('--mx',e.clientX-r.left+'px');
    b.style.setProperty('--my',e.clientY-r.top+'px');
  });
  attachPan();$('anime').onclick=switchAnime;
  ['min','max','close'].forEach(k=>$(k).onclick=()=>host(k));
  $('pick').onclick=()=>$('file').click();
  $('file').onchange=e=>{ingest(e.target.files[0]);e.target.value=''};
  window.ondragover=e=>{e.preventDefault();if(!document.querySelector('dialog[open]'))$('drop').hidden=false};
  window.ondragleave=e=>{if(!e.relatedTarget)$('drop').hidden=true};
  window.ondrop=e=>{e.preventDefault();$('drop').hidden=true;ingest(e.dataTransfer.files[0])};
  $('category').onchange=e=>{
    if(working)return;
    item.category=e.target.selectedIndex;item.corrected=true;
    item.mode=recommend(item.category,item.mood,item.indoor);syncPlay();update();record('last',item);
  };
  [...$('tabs').children].forEach((b,i)=>b.onclick=()=>{if(item&&i!==tab&&!working){load(shelves[i][0])}});
  function theme(dark){
    document.body.classList.toggle('dark',dark);host(dark?'dark':'light');
    $('theme').innerHTML=icon(dark?'sun':'moon')+(dark?'浅色外观':'深色外观');
  }
  theme(localStorage.theme==='dark');
  $('theme').onclick=()=>{const dark=!document.body.classList.contains('dark');theme(dark);localStorage.theme=dark?'dark':'light'};
  window.addEventListener('wheel',e=>{
    if(!e.ctrlKey)return;
    e.preventDefault();host(e.deltaY<0?'zoom+':'zoom-');
  },{passive:false});
  $('library').onclick=()=>item?.blob?load(library):catalog(!expanded);
  $('back').onclick=()=>{catalog(false);load(latest)};
  syncMotion();$('motion').onclick=toggleMotion;
  $('play').onclick=()=>{if(!stillMode){paused=!paused;syncPlay()}};
  $('compare').onpointerdown=e=>{e.target.setPointerCapture(e.pointerId);compare=true;syncPlay()};
  window.onpointerup=window.onpointercancel=window.onblur=()=>{if(compare){compare=false;syncPlay()}};
  $('full').onclick=toggleFull;
  let mouseTimer;
  window.onmousemove=()=>{document.body.classList.add('moving');clearTimeout(mouseTimer);mouseTimer=setTimeout(()=>document.body.classList.remove('moving'),1800)};
  window.onkeydown=e=>{
    if(e.ctrlKey&&['+','=','-','0'].includes(e.key)){
      e.preventDefault();host(e.key==='0'?'zoom0':e.key==='-'?'zoom-':'zoom+');return;
    }
    if($('screens').open){
      if(e.key==='Escape'){e.preventDefault();closeTargets()}
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
        e.preventDefault();
        const cards=Array.from(document.querySelectorAll('#targets button')),at=cards.indexOf(document.activeElement);
        cards[(at+(e.key==='ArrowRight'?1:cards.length-1))%cards.length]?.focus();
      }
      return;
    }
    if($('extras').matches(':popover-open')||$('updates').open||e.target.tagName==='SELECT')return;
    if(e.key==='Escape'&&expanded){catalog(false);return}
    if(expanded){
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();stepChoice(e.key==='ArrowRight'?1:-1)}
      return;
    }
    if(e.key==='Escape'&&document.body.classList.contains('immersive'))toggleFull();
    if(e.key.toLowerCase()==='f')toggleFull();
    if(e.code==='Space'&&!e.target.matches?.('button:focus-visible')){e.preventDefault();$('play').click()}
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      stepChoice(e.key==='ArrowRight'?1:-1);
    }
  };
  wireControls();
}
function layout(){
  document.documentElement.style.setProperty('--ratio',targetRatio());
  if(!wall&&item)arrange();
  invalidate();
}
async function start(){
  document.body.classList.toggle('wall',wall);
  renderer=new Renderer(view);
  await hotSwap.start();
  layout();
  window.addEventListener('resize',layout);
  new ResizeObserver(invalidate).observe($('stage'));
  chrome.webview.addEventListener('message',async({data})=>{
    if(data.startsWith('displays:')||data==='screensError'){receiveDisplays(data);return;}
    if(data.startsWith('updater:')){updateEvent(data.slice(8));return;}
    if(data==='maximized'||data==='windowed')document.body.classList.toggle('maximized',data==='maximized');
    if(playerEvent(data))return;
    if(data==='hide'||data==='show'){hidden=data==='hide';invalidate()}
  });
  if(wall){
    const scene=await record('paper:'+new URLSearchParams(location.search).get('wall'));
    if(!scene)throw Error('壁纸数据不存在');
    await load(scene);
    if(!stillMode)requestAnimationFrame(animate);
  }
  else{
    requestAnimationFrame(animate);
    wire();host('displays');
    latest=await record('last').catch(()=>null);
    await load(latest||library);
    if(!item&&latest){latest=null;await load(sample)}
    if(!chosen()&&!screenError)host('displays');
    host('loaded');
  }
}
start().catch(fail);

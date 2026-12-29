async function processImage(file,surface,extra={},limit=95000){
  const img=await createImageBitmap(surface);
  return new Promise((ok,bad)=>{
    const w=new Worker(file+'.js');
    const done=(d,err)=>{clearTimeout(timer);w.terminate();err?bad(Error(err)):ok(d)};
    const timer=setTimeout(()=>done(null,'处理超时'),limit);
    w.onerror=e=>done(null,e.message||file);
    w.onmessage=e=>done(e.data,e.data.error&&!e.data.points?e.data.error:null);
    w.postMessage(file==='portrait'?{image:img,...extra}:file==='analyze'?{chip:img}:{img,...extra},[img]);
  });
}
function workingText(message){
  $('busy').hidden=false;$('busy').lastChild.textContent=message;
}
async function identifyFace(canvas,hint=null){
  return processImage('portrait',canvas,{hint},22000).catch(()=>({}));
}
function currentPortrait(s){return s.anime?s.drawing?.face:s.face}
function currentImage(s){return s.anime?s.drawing.blob:s.enhanced||s.blob}
function displayMode(s,mode){return s.action||effects[mode]}
// Each focus is in artwork coordinates. Clamp the view to the edges,
// including the full rotating sweep of both windmills at ultrawide aspect ratios.
const scenicFocus=[
 [.727,.495],[.303,.435],[.33,.442],[.715,.458],[.74,.49],[.68,.49],[.568,.445],[.368,.43],[.566,.52],[.282,.331],
 [.515,.481],[.65,.52],[.371,.549],[.708,.459],[.803,.323],[.457,.598],[.855,.52],[.672,.498],[.762,.535],[.686,.395],[.779,.537]];
const gardenFocus=[[.186,.53],[.186,.51],[.84,.54],[.228,.503],[.218,.52],[.26,.44],[.808,.49],[.71,.37],[.625,.57],[.19,.449]];
const petAnchor=[[.75,.56],[.732,.581],[.695,.553],[.621,.517],[.756,.584],[.769,.577],[.249,.554],[.696,.515],[.704,.55],[.793,.531],[.741,.463],[.581,.539],[.6,.44],[.77,.573],[.222,.59]];
function cropOrigin(s,ratio){
  if(!s.blob){
    const f=s.pet?petAnchor[s.pet<=10?s.pet+4:s.pet-11]:s.garden?gardenFocus[s.garden-1]:scenicFocus[s.mode-60];
    if(!f)return [.5,.5];
    const k=ratio/(s.w&&s.h?s.w/s.h:1672/941);
    return [Math.min(1,k),Math.min(1,1/k)].map((span,i)=>Math.max(span*.5,Math.min(1.-span*.5,f[i])));
  }
  const r=s.w/s.h/ratio;
  const span=[Math.min(1,1/r),Math.min(1,r)];
  const f=currentPortrait(s)?.points;
  let focus=[.5,.5],relative=[.5,.5];
  if(f){
    focus=[(f[33][0]+f[263][0])*.5,(f[33][1]+f[263][1])*.5];
    relative=[.5,.36];
  }else if(s.focal)focus=s.focal;
  const center=span.map((width,i)=>Math.max(width*.5,Math.min(1-width*.5,focus[i]+(.5-relative[i])*width)));
  if(s.anchor)return span.map((width,i)=>Math.max(width*.5,Math.min(1-width*.5,s.anchor[i])));
  return center;
}
function maskFocus(m){
  if(!m)return;
  let x=0,y=0,mass=0;
  for(let i=0;i<m.length;i++){
    const v=m[i]/255;
    x+=(i%320)*v;y+=Math.floor(i/320)*v;mass+=v;
  }
  if(mass>800)return [x/(320*mass),y/(320*mass)];
}
async function prepareImport(next,canvas){
  next.version=3;
  next.originalSize=[canvas.width,canvas.height];
  const w=canvas.width,h=canvas.height;
  const k=Math.min(3,4096/Math.max(w,h),Math.max(1920/w,1080/h));
  if(k>=1.12&&w*h<=1500000){
    workingText('正在增强低分辨率图片…');
    try{
      const {blob}=await processImage('prepare',canvas,{zoom:k});
      next.enhanced=blob;canvas=await decode(blob);
    }catch(e){toast('增强未完成，继续使用原图');host('log:upscale '+e)}
  }
  workingText('正在识别画面和人物…');
  const [result,face]=await Promise.all([analyze(canvas),identifyFace(canvas)]);
  if(face.points&&result.category!==2)result.category=1;
  const focal=[2,3,4].includes(result.category)?maskFocus(result.mask):null;
  Object.assign(next,result,{focal,face,mode:recommend(result.category,result.mood)});
  if(result.issue)toast(result.issue,5000);
  return canvas;
}
async function switchAnime(){
  if(!item?.blob||working||exporting)return;
  const change={...item,anime:!item.anime};
  if(change.anime&&!change.drawing){
    working=true;lockEditor(true);workingText('正在本地绘制动漫人像…');
    try{
      const input=await decode(change.enhanced||change.blob);
      const {blob}=await processImage('prepare',input,{points:change.face?.points});
      workingText('正在调整动漫构图…');
      const face=await identifyFace(await decode(blob),change.face?.points);
      if(!face.points&&change.face?.points){
        face.points=change.face.points;face.approx=true;
      }
      
      change.drawing={blob,face};
    }catch(e){
      host('log:anime '+e);toast('动漫化未完成，已保留原图');return;
    }finally{working=false;lockEditor(false);$('busy').hidden=true}
  }
  if(change.anime){
    change.beforeAnime=[item.category,item.mode];
    change.category=1;change.mode=5;
  }else [change.category,change.mode]=change.beforeAnime||[1,5];
  await load(change);
  persist();
}
function persist(){
  if(item?.blob)record('last',item).catch(()=>toast('本次可使用，但本机缓存空间不足'));
}
function lockEditor(locked){
  for(const id of ['pick','apply','export','category','back','library','anime'])$(id).disabled=locked;
  for(const b of document.querySelectorAll('#tabs button,#choices button'))b.disabled=locked;
}
function attachPan(){
  let pan=null;
  const area=one('.overlay');
  area.onpointerdown=e=>{
    if(!item?.blob||working||e.target.closest('button')||e.button!==0)return;
    const rect=area.getBoundingClientRect(),ratio=screen.width/screen.height;
    pan={x:e.clientX,y:e.clientY,pos:cropOrigin(item,ratio),width:rect.width/Math.min(1,ratio*item.h/item.w),height:rect.height/Math.min(1,item.w/(ratio*item.h))};
    area.setPointerCapture(e.pointerId);
  };
  area.onpointermove=e=>{
    if(!pan)return;
    item.anchor=[pan.pos[0]+(pan.x-e.clientX)/pan.width,pan.pos[1]+(pan.y-e.clientY)/pan.height];
    item.anchor=cropOrigin(item,screen.width/screen.height);dirty=true;
  };
  area.onlostpointercapture=()=>{if(pan){pan=null;if(item?.anchor){persist();update()}}};
  area.ondblclick=e=>{if(item?.blob&&!e.target.closest('button')){delete item.anchor;dirty=true;persist();update()}};
}


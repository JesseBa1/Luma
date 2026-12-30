'use strict';
function label(b,name){
  b.title=name;b.setAttribute('aria-label',name);
}
// Only the two adjacent scenes need full-resolution stills. The main canvas remains the only live renderer.
function arrange(){
  if(wall||!item||!cardList.length)return;
  const at=cardList.findIndex(s=>same(s,item)),n=cardList.length;
  if(at<0)return;
  $('stage').setAttribute('aria-label',item.name+' · '+displayMode(item,item.mode));
  $('choices').setAttribute('aria-label',item.blob?'选择动效':'选择壁纸');
  for(const [id,dir] of [['prev',-1],['next',1]]){
    const i=(at+dir+n)%n,s=cardList[i],b=$(id);
    label(b,(dir<0?'上一个':'下一个')+' · '+s.name);
    const thumb=$('choices').children[i].firstChild;
    if(s.blob){
      const c=document.createElement('canvas');c.width=thumb.width;c.height=thumb.height;
      c.getContext('2d').drawImage(thumb,0,0);b.firstChild.replaceWith(c);
    }else if(b.firstChild.getAttribute('src')!==s.src){
      const img=thumb.cloneNode();img.src=s.src;img.decoding='async';
      b.firstChild.replaceWith(img);
    }
  }
}
let slideBusy=false;
async function slideTo(scene){
  if(working||slideBusy||!item||!scene||same(item,scene))return;
  const from=cardList.findIndex(s=>same(s,item)),to=cardList.indexOf(scene),n=cardList.length;
  const dir=(to-from+n)%n>n/2?-1:1;
  const stage=$('stage');
  if(document.body.classList.contains('immersive')||matchMedia('(prefers-reduced-motion: reduce)').matches)return load(scene);
  slideBusy=true;
  const still=document.createElement('canvas');
  try{
    paint();
    still.width=view.width;still.height=view.height;still.className='outgoing';
    still.getContext('2d').drawImage(view,0,0);$('frame').append(still);
    await load(scene);
    if(!same(item,scene))return;
    const distance=stage.offsetWidth+parseFloat(getComputedStyle($('frame')).columnGap);
    const opts={duration:390,easing:'cubic-bezier(.2,.72,.21,1)'};
    const move=(el,a,b)=>el.animate([a,b],opts).finished;
    await Promise.allSettled([
      move(still,{transform:'none'},{transform:'translateX('+(-dir*distance)+'px) scale(.94)',opacity:.35}),
      move(stage,{transform:'translateX('+(dir*distance)+'px) scale(.94)',opacity:.72},{transform:'none',opacity:1}),
      move($(dir===1?'prev':'next'),{opacity:0},{opacity:1}),
      move($(dir===1?'next':'prev'),{transform:'translateX('+(dir*distance)+'px)'},{transform:'none'})
    ]);
  }finally{still.remove();slideBusy=false}
}
function wireCarousel(){
  document.querySelectorAll('button[title]').forEach(b=>label(b,b.title));
  const extras=$('extras'),frame=$('frame');
  const close=()=>{if(extras.matches(':popover-open'))extras.hidePopover()};
  extras.addEventListener('beforetoggle',e=>{
    if(e.newState==='open'){
      const r=$('more').getBoundingClientRect();
      extras.style.left=Math.max(10,r.left+r.width/2-94)+'px';
      extras.style.bottom=(innerHeight-r.top+10)+'px';
    }
  });
  extras.addEventListener('click',e=>{if(e.target.closest('button'))close()},true);
  window.addEventListener('resize',close);
  $('prev').onclick=()=>stepChoice(-1);$('next').onclick=()=>stepChoice(1);
  let amount=0,last=0,lock=0;
  frame.addEventListener('wheel',e=>{
    if(e.ctrlKey||expanded||working||$('screens').open||document.body.classList.contains('immersive'))return;
    if(e.timeStamp-last>160)amount=0;
    last=e.timeStamp;
    if(last<lock||slideBusy)return;
    amount+=(Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY)*(e.deltaMode?20:1);
    if(Math.abs(amount)<48)return;
    stepChoice(Math.sign(amount));amount=0;lock=last+440;
  },{passive:true});
  let drag;
  const stage=$('stage');
  stage.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||item?.blob||working||slideBusy||e.target.closest('button')||document.body.classList.contains('immersive'))return;
    drag={x:e.clientX,y:e.clientY,id:e.pointerId};
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove',e=>{
    if(drag?.id===e.pointerId)stage.style.translate=Math.max(-30,Math.min(30,(e.clientX-drag.x)*.2))+'px';
  });
  stage.addEventListener('pointerup',e=>{
    if(drag?.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    stage.style.translate='';drag=null;
    if(Math.abs(dx)>Math.max(38,Math.abs(dy)*1.25))stepChoice(dx<0?1:-1);
  });
  stage.addEventListener('lostpointercapture',e=>{if(drag?.id===e.pointerId){drag=null;stage.style.translate=''}});
}

// Weight the predominant hue by chroma and midtones. Avoid picking a tiny
// saturated highlight or averaging complementary hues into an unrelated color.
function tintApply(ctx){
  const pixels=ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height).data;
  const bins=Array.from({length:24},()=>({mass:0,chroma:0,x:0,y:0}));
  let weight=0;
  for(let i=0;i<pixels.length;i+=4){
    const r=pixels[i]/255,g=pixels[i+1]/255,b=pixels[i+2]/255;
    const high=Math.max(r,g,b),low=Math.min(r,g,b),c=high-low;
    if(c<.035)continue;
    const h=((r===high?(g-b)/c:g===high?(b-r)/c+2:(r-g)/c+4)+6)%6;
    const w=Math.sqrt(c)*(1-Math.abs(1-high-low)*.76);
    weight+=w;
    const theta=h*Math.PI/3;
    for(let j=-1;j<=1;j++){
      const bin=bins[(Math.round(h*4)+j+24)%24],f=j?w*.58:w;
      bin.mass+=f;bin.chroma+=f*c;
      bin.x+=Math.cos(theta)*f;bin.y+=Math.sin(theta)*f;
    }
  }
  const bin=bins.reduce((best,b)=>b.mass>best.mass?b:best);
  const hue=Math.round(Math.atan2(bin.y,bin.x)*180/Math.PI+360)%360;
  const saturation=Math.min(82,Math.round(26+132*bin.chroma/Math.max(1,bin.mass)));
  const strength=Math.min(1,weight/(pixels.length/4*.11));
  const b=$('apply');
  b.style.setProperty('--hue',hue);
  b.style.setProperty('--sat',Math.round(saturation*strength)+'%');
}

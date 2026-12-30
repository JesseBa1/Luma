(async()=>{
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const result=()=>new Promise((resolve,reject)=>{
   const handler=e=>{
    if(e.data==='saved'||e.data==='saveError'){
      chrome.webview.removeEventListener('message',handler);
      clearTimeout(timer);e.data==='saved'?resolve():reject(new Error('download'));
    }
   };
   chrome.webview.addEventListener('message',handler);
   const timer=setTimeout(()=>reject(new Error("download timeout")),90000);
 });
 try{
   const list=[...collection,sample];
   for(let k=7;k===7;k++){

     const data=list[k];
     await load(data);
     if(item.name!==data.name)throw Error('load');
     paused=true;
     if(!same(item,data)||!one('#choices .current')||one('#choices .current').hidden)throw Error('selection '+k);
     if(tab!==(k===45?1:k<10?0:k<20?1:k<35?2:3))throw Error('category '+k);

     const w=1672,h=941;
     const noWater=new Renderer(new OffscreenCanvas(w,h));
     noWater.load(await decode(await (await fetch(data.src)).blob()));
     const bind=noWater.bind.bind(noWater);
     noWater.bind=src=>bind(src.replace('float water=marshWater(v);','float water=0.;'));
     const actual=new Uint8Array(w*h*4),still=new Uint8Array(w*h*4);
     const read=(r,to,t)=>{
       r.draw(w,h,settings(67,w/h),t);
       r.gl.readPixels(0,0,w,h,r.gl.RGBA,r.gl.UNSIGNED_BYTE,to);
     };
     let leaks=0,changed=0;
     for(let step=0;step<15;step++){
       read(renderer,actual,step/15);read(noWater,still,step/15);
       for(let y=300;y<h;y++){
         const line=y<446?w:y<492?251:y<609?419:y<690?649:y<766?712:y<852?858:y<899?955:1070;
         for(let x=0;x<w;x++){
           let j=((h-y-1)*w+x)*4;
           const delta=Math.abs(actual[j]-still[j])+Math.abs(actual[j+1]-still[j+1])+Math.abs(actual[j+2]-still[j+2]);
           if(delta>0&&x<line)leaks++;
           if(delta>1&&x>1150&&y>600)changed++;
         }
       }
       await wait(20);
     }
     host('water check '+JSON.stringify({leaks,changed}));
     if(leaks||changed<50000)throw Error('water bounds');
     const c=document.createElement('canvas'),ctx=c.getContext('2d');
     for(const [i,[w,h,t]] of [[640,360,0],[640,360,1],[960,540,.215],[270,480,.215],[840,360,.215],[960,600,.215],[960,540,.64],[640,360,1-1/(loopSeconds(item)*30)],[640,360,1/(loopSeconds(item)*30)],[512,288,k===15?.408:k===14?.315:k===9?.46:k===7?.473:k===6?.378:.193]].entries()){
      c.width=w;c.height=h;
      renderer.draw(w,h,settings(item.mode,w/h),t);
      ctx.drawImage(view,0,0);
      if(renderer.gl.getError())throw Error('gl');
      host('frame:'+((k+1)*10+i)+':'+c.toDataURL("image/jpeg",.968).split(',')[1]);
     }
     host('info '+JSON.stringify([k+1,item.name,item.src,displayMode(item,item.mode),loopSeconds(item),item.w,item.h]));
     $('export').click();if(!$('info').textContent.includes(loopSeconds(item)+' 秒'))throw Error('duration');
     $('quality').value='1080';
     const done=result();
     host("start export "+item.name);await exportLoop();await done;
     await wait(55);
   }
   host('all verified');
 }catch(e){host("issue "+e.stack)}
 host('finish')
})();

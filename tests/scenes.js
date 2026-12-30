(async()=>{
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 try{
   const list=[...collection,sample,...editions];
   if(list.length!==116||new Set(list.map(d=>d.src)).size!==116||new Set(shelves.flat()).size!==116)throw Error('gallery counts');
   for(let k=0;k<list.length;k++){
     
     const data=list[k];
     await load(data);
     if(item.name!==data.name)throw Error('load');
     paused=true;
     if(!same(item,data)||!one('#choices .current')||one('#choices .current').hidden)throw Error('selection '+k);
     if(tab!==(k<10?0:k<20?1:k<35?2:k<45?3:k===45?1:k<61?0:k<76?1:k<86?2:k<96?3:4))throw Error('category '+k);

     const c=document.createElement('canvas'),ctx=c.getContext('2d');
     for(const [i,[w,h,t]] of [[640,360,0],[640,360,1],[960,540,.215],[270,480,.215],[840,360,.215],[960,600,.215],[960,540,.64],[640,360,1-1/(loopSeconds(item)*30)],[640,360,1/(loopSeconds(item)*30)],[512,288,k===15?.408:k===14?.315:k===9?.46:k===7?.473:k===6?.378:.193]].entries()){
      c.width=w;c.height=h;
      renderer.draw(w,h,settings(item.mode,w/h),t);
      ctx.drawImage(view,0,0);
      if(renderer.gl.getError())throw Error('gl');
      host('frame:'+((k+1)*10+i)+':'+c.toDataURL("image/jpeg",.968).split(',')[1]);
     }
     host('info '+JSON.stringify([k+1,item.name,item.src,displayMode(item,item.mode),loopSeconds(item),item.w,item.h]));
     // Verify raw scene playback before any encoding or compression.
     const read=(mode,t)=>{
       renderer.draw(480,270,settings(mode,16/9),t);
       const gl=renderer.gl,p=new Uint8Array(480*270*4);
       gl.readPixels(0,0,480,270,gl.RGBA,gl.UNSIGNED_BYTE,p);
       if(gl.getError())throw Error('sample '+data.name);
       return p;
     };
     const original=read(-1,0),end=read(-1,.61);
     if(original.some((x,i)=>x!==end[i]))throw Error('static changed '+data.name);
     const start=read(item.mode,0);
     let delta=0;
     for(const phase of [.23,.51,.82]){
       const frame=read(item.mode,phase);
       for(let i=0;i<frame.length;i++)delta=Math.max(delta,Math.abs(frame[i]-start[i]));
     }
     if(delta<2)throw Error('no movement '+item.name);
     await wait(55);
   }
   host("review all complete");
 }catch(e){host("issue "+e.stack)}
 host('finish')
})();

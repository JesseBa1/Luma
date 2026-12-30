// Inspect the actual shader after crop, independent of color motion. No
// coordinate changes anywhere in 夜绪, even in the water or sky.
(async()=>{
 const gl=renderer.gl,bind=renderer.bind.bind(renderer);
 const moving=new Set([49,51,57,59,61,62,68,69,71,74,76,77,78,79,80,81,82,83,84,85,86,87,89,92,93,94,96]);
 const marker='if(id<97&&dot(d,d)>0.)';
 const probe='color=vec4(step(.00000001,length(d)),step(.00000001,surface),1.,1.);return;';
 const dims=[[384,216],[400,175],[152,270],[384,240]];
 let audit=false;
 renderer.bind=src=>bind(audit?src.replace(marker,probe+marker):src);
 function pixels(w,h,t){
   renderer.draw(w,h,settings(item.mode,w/h),t);
   const p=new Uint8Array(w*h*4);
   gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,p);
   if(gl.getError())throw Error('GL read');
   return p;
 }
 try{
   const seen=new Set();
   if(editions.length!==70||shelves.map(g=>g.length).join()!=='25,26,25,20,20')throw Error('library');
   for(const s of editions){
     const id=s.mode-100;await load(s);paused=true;
     if(!same(item,s)||seen.has(s.src)||!one('#choices .current'))throw Error('item '+id);
     seen.add(s.src);
     let changed=0,maxDelta=0,shifted=0,tested=0;
     for(const [w,h] of dims){
       audit=true;
       const offset=pixels(w,h,.179),cfg=settings(item.mode,w/h);
       if(offset[2]!==255)throw Error('probe '+id);
       for(let j=0;j<w*h;j++){
         if(!offset[j*4])continue;
         shifted++;
         if(!moving.has(id)||offset[j*4+1]!==0)throw Error('unexpected displacement '+id);
         const uv=(Math.floor(j/w)+.5)/h;
         const y=cfg.center[1]+(.5-uv)*Math.min(1,renderer.aspect*h/w);
         if(id===93&&cfg.center[0]+((j%w+.5)/w-.5)*Math.min(1,w/h/renderer.aspect)<.38)throw Error("window frame");
         if(y>.9||id<77&&id!==57&&y>.51)throw Error('lower scenery '+id+' '+y);
       }
       tested+=w*h;
       if(w!==384||h!==216)continue;
       audit=false;
       const first=pixels(w,h,0);
       for(let k=1;k<12;k++){
         const next=pixels(w,h,k/12);
         for(let j=0;j<first.length;j+=4){
           const d=Math.abs(first[j]-next[j]);
           if(d>1)changed++;
           maxDelta=Math.max(d,maxDelta);
         }
       }
     }
     audit=false;
     if(!changed||maxDelta<3||id>=97&&maxDelta>82||moving.has(id)&&!shifted)
       throw Error('motion check '+JSON.stringify({id,changed,maxDelta,shifted}));
     host('verified '+JSON.stringify({id,changed,maxDelta,shifted,tested}));
     await new Promise(r=>setTimeout(r,15));
   }
   host('all verified');
 }catch(e){host('issue '+e.message+' '+e.stack)}
 host('finish');
})();

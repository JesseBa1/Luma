// Read the real WebGL frames, with the same centre and time as each display.
// Do not accept a single changed pixel, or a change that happens only at the
// end of a long cycle. Check every crop against the active mask, not their union.
(async()=>{
 const gl=renderer.gl;
 const list=[...collection,sample,...editions];
 const sizes=[[384,216],[384,240],[320,240],[320,320],[216,384],[189,441],[448,192],[512,144],[240,320]];
 function read(w,h,cfg,t){
   renderer.draw(w,h,cfg,t);
   const pixels=new Uint8Array(w*h*4);
   gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   if(gl.getError())throw Error('GL read');
   return pixels;
 }
 // A full-loop range alone can pass even if most one-second intervals
 // look still. Sample different phases and allow occasional quiet moments.
 function checkPace(s){
   const w=512,h=288,cfg=settings(s.mode,w/h),step=1/loopSeconds(s);
   const counts=[];
   for(let k=0;k<12;k++){
     const a=read(w,h,cfg,k/12),b=read(w,h,cfg,(k/12+step)%1);
     let n=0;
     for(let i=0;i<a.length;i+=4){
       const change=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
       if(change>=6)n++;
     }
     counts.push(n);
   }
   counts.sort((a,b)=>a-b);
   if((counts[5]+counts[6])/2<20)throw Error('slow motion '+s.name+' '+counts);
 }
 function permitted(shape){
   const canvas=regionMap(shape),w=canvas.width,h=canvas.height;
   const mask=canvas.getContext('2d').getImageData(0,0,w,h).data;
   function on(x,y,alt){
     const i=4*(x+w*y);
     return alt?mask[i]:mask[i+1]||mask[i+2];
   }
   return (u,v,alt)=>{
     const a=Math.max(0,u*w-.5),b=Math.max(0,v*h-.5);
     const x=Math.floor(a),y=Math.floor(b),x1=Math.min(x+1,w-1),y1=Math.min(y+1,h-1);
     return on(x,y,alt)||on(x1,y,alt)||on(x,y1,alt)||on(x1,y1,alt);
   };
 }
 function alternate(cue,center,span){
   const box=cueBox(cue.shapes[0]);
   return cue.alternates?.find(a=>[...a.axis].some(axis=>{
     const i=axis==='x'?0:1;
     const unit=i?203:360;
     const margin=span[i]*unit/2-Math.abs(center[i]*unit-box[i]);
     return margin<Math.min(20,Math.max(6,box[i+2]*.42));
   }));
 }
 try{
   if(list.length!==116||shelves.map(g=>g.length).join()!=='25,26,25,20,20')throw Error('library');
   if(sceneCues.size!==list.length||new Set(list.map(s=>s.mode)).size!==list.length)throw Error('mode coverage');
   const seen=new Set();
   let protectedPixels=0,frames=0,peak=0;
   for(const [k,s] of list.entries()){
     await load(s);paused=true;
     if(!same(item,s)||seen.has(s.src)||!one('#choices .current'))throw Error('item '+s.name);
     seen.add(s.src);
     checkPace(s);
     const inside=permitted(hotSwap.regions()[item.mode]),cue=sceneCues.get(item.mode);
     for(const [w,h] of sizes){
       const cfg=settings(item.mode,w/h),r=w/h/renderer.aspect;
       const span=[Math.min(r,1),Math.min(1/r,1)];
       const alt=alternate(cue,cfg.center,span),level=(alt||cue).level;
       const still=read(w,h,{...cfg,mode:-1},0);
       const allowed=new Uint8Array(w*h);
       const which=s.name+' '+w+'x'+h;
       for(let j=0;j<allowed.length;j++){
         const u=cfg.center[0]+((j%w+.5)/w-.5)*span[0];
         const v=cfg.center[1]+(.5-(Math.floor(j/w)+.5)/h)*span[1];
         if(alt){
           const [cx,cy,dx,dy]=alt.shape;
           if(((u*360-cx)/dx)**2+((v*203-cy)/dy)**2>1)continue;
         }
         if(inside(u,v,alt))allowed[j]=1;
       }
       const lo=new Uint8Array(still.length).fill(255),hi=new Uint8Array(still.length);
       const times=[0,.61,1.28,1.95,2.43,3].map(t=>t/loopSeconds(item));
       for(let k=1;k<15;k++)times.push(k/15);
       for(const [step,t] of times.entries()){
         const frame=read(w,h,cfg,t);
         frames++;
         let visible=0;
         for(let j=0;j<allowed.length;j++){
           const i=j*4;
           const diff=Math.max(Math.abs(still[i]-frame[i]),Math.abs(still[i+1]-frame[i+1]),Math.abs(still[i+2]-frame[i+2]));
           if(!allowed[j]){
             if(diff)throw Error('leak '+which+' '+j+' '+diff);
             protectedPixels++;
             continue;
           }
           if(diff>level)throw Error('excess light '+which+' '+diff);
           peak=Math.max(peak,diff);
           let range=0;
           for(let p=i;p<i+3;p++){
             lo[p]=Math.min(lo[p],frame[p]);hi[p]=Math.max(hi[p],frame[p]);
             range=Math.max(range,hi[p]-lo[p]);
           }
           if(range>=(step===5?4:6))visible++;
         }
         // Triage thresholds for the test sizes, not perceptual guarantees.
         if(step===5&&visible<25)throw Error('slow start '+which+' '+visible);
         if(step===times.length-1&&visible<50)throw Error('vanishing motion '+which+' '+visible);
       }
     }
     host('verified '+(k+1)+' '+s.name);
   }
   host('coverage '+JSON.stringify({frames,pacePairs:list.length*12,protectedPixels,peak}));
   host('all verified');
 }catch(e){host('issue '+e.message+' '+e.stack)}
 host('finish');
})();

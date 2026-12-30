// Read back actual display pixels. Check the whole library against an
// independent CPU mapping of the traced masks, including non-centred crops.
(async()=>{
 const gl=renderer.gl;
 const list=[...collection,sample,...editions];
 function read(w,h,cfg,t){
   renderer.draw(w,h,cfg,t);
   const pixels=new Uint8Array(w*h*4);
   gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   if(gl.getError())throw Error('GL read');
   return pixels;
 }
 function permitted(shape){
   const canvas=regionMap(shape),w=canvas.width,h=canvas.height;
   const mask=canvas.getContext('2d').getImageData(0,0,w,h).data;
   const on=(x,y)=>mask[4*(x+w*y)+1]||mask[4*(x+w*y)+2];
   return (u,v)=>{
     // A bilinear mask sample can only come from these four texels.
     const a=Math.max(0,u*w-.5),b=Math.max(0,v*h-.5);
     const x=Math.floor(a),y=Math.floor(b),x1=Math.min(x+1,w-1),y1=Math.min(y+1,h-1);
     return on(x,y)||on(x1,y)||on(x,y1)||on(x1,y1);
   };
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
     const inside=permitted(hotSwap.regions()[item.mode]);
     const {level}=sceneCues.get(item.mode);
     let active=0,outside=0;
     for(const [w,h] of [[384,216],[168,298],[448,192],[336,210]]){
       const cfg=settings(item.mode,w/h);
       const [cx,cy]=cfg.center,r=w/h/renderer.aspect;
       const still=read(w,h,{...cfg,mode:-1},0);
       const allowed=new Uint8Array(w*h);
       for(let j=0;j<allowed.length;j++){
         const u=cx+((j%w+.5)/w-.5)*Math.min(r,1);
         const v=cy+(.5-(Math.floor(j/w)+.5)/h)*Math.min(1/r,1);
         if(inside(u,v))allowed[j]=1;
         else outside++;
       }
       for(const turn of [0,.086,.219,.347,.53,.677,.794,.931]){
         const frame=read(w,h,cfg,turn);
         frames++;
         for(let j=0;j<allowed.length;j++){
           const i=j*4;
           const diff=Math.max(Math.abs(still[i]-frame[i]),Math.abs(still[i+1]-frame[i+1]),Math.abs(still[i+2]-frame[i+2]));
           if(!allowed[j]){
             if(diff)throw Error('leak '+s.name+' '+w+' '+j+' '+diff);
             protectedPixels++;
           }else{
             if(diff>level)throw Error('excess light '+s.name+' '+diff);
             if(w===384)active=Math.max(active,diff);
             peak=Math.max(peak,diff);
           }
         }
       }
     }
     if(!outside||active<1)throw Error('inactive '+s.name);
     host('verified '+JSON.stringify({id:k+1,active,outside}));
   }
   host('coverage '+JSON.stringify({frames,protectedPixels,peak}));
   host('all verified');
 }catch(e){host('issue '+e.message+' '+e.stack)}
 host('finish');
})();

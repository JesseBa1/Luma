// Runs only on import. Model files and WASM are served from the app folder.
self.exports={};
importScripts('vision/tasks.js');
const {FilesetResolver,FaceLandmarker}=self.exports;
delete self.exports;
const base=new URL('vision/',location.href).href;
async function model(name){
  const resp=await fetch(base+name);
  if(!resp.ok)throw Error(name);
  return {modelAssetBuffer:new Uint8Array(await resp.arrayBuffer()),delegate:'CPU'};
}
function canvas(image,max){
  const scale=Math.min(1,max/Math.max(image.width,image.height));
  const c=new OffscreenCanvas(Math.round(image.width*scale),Math.round(image.height*scale));
  const ctx=c.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(image,0,0,c.width,c.height);
  return c;
}
self.onmessage=async({data:{image,hint}})=>{
 const out={};
 try{
   const files=await FilesetResolver.forVisionTasks(base.slice(0,-1));
   const face=await FaceLandmarker.createFromOptions(files,{baseOptions:await model('face_landmarker.task'),runningMode:'IMAGE',numFaces:3,minFaceDetectionConfidence:.43,minFacePresenceConfidence:.55});
   const source=canvas(image,1200);
   const {width:W,height:H}=image;
   const scale=p=>Math.hypot((p[152][0]-p[10][0])*W,(p[152][1]-p[10][1])*H);
   const found=face.detect(source).faceLandmarks.map(a=>a.map(v=>[v.x,v.y,v.z])).sort((a,b)=>scale(b)-scale(a));
   out.count=found.length;
   out.points=found[0];
   const prior=out.points||hint;
   if(prior&&(hint||scale(prior)<.28*Math.max(W,H))){
     const len=2.2*scale(prior),left=prior[1][0]*W-.5*len,top=prior[1][1]*H-.53*len;
     const roi=new OffscreenCanvas(512,512);
     roi.getContext('2d').drawImage(image,left,top,len,len,0,0,512,512);
     const fits=face.detect(roi).faceLandmarks.map(a=>a.map(v=>[(left+v.x*len)/W,(top+v.y*len)/H,v.z*len/W]));
     const match=fits.find(p=>Math.hypot((p[1][0]-prior[1][0])*W,(p[1][1]-prior[1][1])*H)<len*.13);
     if(match){out.points=match;out.detail=true}
   }
   if(out.points&&scale(out.points)<38)delete out.points;
   face.close();

 }catch(e){out.error=String(e)+' '+e.stack}
 image.close();
 postMessage(out);
};

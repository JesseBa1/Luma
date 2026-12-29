// Runs once per import, off the UI thread. The caller terminates the worker to release model memory.
importScripts('ort.wasm.min.js');
ort.env.wasm.numThreads=1;
ort.env.wasm.proxy=false;
const bytes=async file=>{const r=await fetch(file);if(!r.ok)throw Error(file);return r.arrayBuffer()};
function input(image,clip){
  const w=clip?224:320, n=w*w;
  const ctx=new OffscreenCanvas(w,w).getContext('2d');
  ctx.imageSmoothingQuality='high';
  ctx.fillStyle='#242932';ctx.fillRect(0,0,w,w);
  const {width,height}=image;
  const k=clip?Math.min(1.22,Math.max(width,height)/Math.min(width,height)):1;
  const sw=width>height?width/k:width, sh=height>width?height/k:height;
  ctx.drawImage(image,(width-sw)/2,(height-sh)/2,sw,sh,0,0,w,w);
  const rgb=ctx.getImageData(0,0,w,w).data;
  const arr=new Float32Array(n*3);
  const mean=clip?[.48145466,.4578275,.40821073]:[.485,.456,.406];
  const std=clip?[.26862954,.26130258,.27577711]:[.229,.224,.225];
  for(let c=0;c<3;c++)for(let i=0;i<n;i++)arr[i+c*n]=(rgb[i*4+c]/255-mean[c])/std[c];
  return new ort.Tensor('float32',arr,[1,3,w,w]);
}
async function infer(image,file,clip){
  const session=await ort.InferenceSession.create(await bytes(file),{executionProviders:['wasm']});
  try{
    const result=await session.run({[session.inputNames[0]]:input(image,clip)});
    return result[session.outputNames[0]].data.slice();
  }finally{await session.release()}
}
self.onmessage=async({data:image})=>{
  let category=0, mood=-1, mask=null, issue='',indoor=true;
  try{
    const topics=new Float32Array(await bytes('topics.bin'));
    const features=await infer(image,'clip.onnx',true);
    let scores=[];
    for(let i=0;i<topics.length/512;i++){
      let value=0;
      for(let j=0;j<512;j++)value+=topics[i*512+j]*features[j];
      scores.push(value);
    }
    category=scores.indexOf(Math.max(...scores.slice(0,5)));
    const light=scores.slice(5,13);
    mood=light.indexOf(Math.max(...light));
    indoor=!(scores[14]>scores[13]);
  }catch(err){issue='识别失败，请手动选择题材';console.warn(err)}
  try{
    const raw=await infer(image,'u2netp.onnx',false);
    const m=new Uint8Array(raw.length);
    let lo=1,hi=0;
    for(const v of raw){lo=Math.min(lo,v);hi=Math.max(hi,v)}
    if(hi-lo>.12){
      for(let i=0;i<m.length;i++)m[i]=Math.round(255*(raw[i]-lo)/(hi-lo));
      mask=m;
    }
  }catch(err){issue=issue||'主体识别不可用，已启用柔和效果';console.warn(err)}
  image.close();
  postMessage({category,mood,mask,issue,indoor});
}


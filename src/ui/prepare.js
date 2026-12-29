importScripts('ort.wasm.min.js');
ort.env.wasm.numThreads=1;
ort.env.logLevel='error';
async function network(file){
  const r=await fetch('vision/'+file+'.onnx');
  if(!r.ok)throw Error('无法读取本地模型');
  return ort.InferenceSession.create(await r.arrayBuffer(),{executionProviders:['wasm']});
}
function surface(w,h){
  const ctx=new OffscreenCanvas(Math.max(1,Math.round(w)),Math.max(1,Math.round(h))).getContext('2d',{willReadFrequently:true});
  ctx.imageSmoothingQuality='high';return ctx;
}
function scale(src,w,h){
  const dst=surface(w,h);dst.drawImage(src,0,0,dst.canvas.width,dst.canvas.height);return dst.canvas;
}
async function upscale(source,zoom){
  // Predict luminance with the 3x sub-pixel network. Use a halo around each tile
  // so convolution padding never touches a visible seam. Preserve source chroma.
  const net=await network('up');
  const {width:w,height:h}=source;
  const dst=surface(w*zoom,h*zoom);
  const rgb=surface(w,h);
  rgb.drawImage(source,0,0);
  const bytes=rgb.getImageData(0,0,w,h).data;
  const tile=surface(672,672), feed=new Float32Array(224*224);
  try{
    for(let y=0;y<h;y+=208)for(let x=0;x<w;x+=208){
      const spanX=Math.min(208,w-x),spanY=Math.min(208,h-y);
      for(let b=0;b<224;b++){
        const row=w*Math.min(h-1,Math.max(0,y+b-8));
        for(let a=0;a<224;a++){
          const k=(row+Math.min(w-1,Math.max(0,x+a-8)))*4;
          feed[b*224+a]=(.299*bytes[k]+.587*bytes[k+1]+.114*bytes[k+2])/255;
        }
      }
      const out=(await net.run({input:new ort.Tensor('float32',feed,[1,1,224,224])})).output.data;
      tile.drawImage(source,24-3*x,24-3*y,3*w,3*h);
      const im=tile.getImageData(24,24,spanX*3,spanY*3),data=im.data;
      for(let j=0,k=0;j<im.height;j++)for(let i=0;i<im.width;i++,k+=4){
        const old=.299*data[k]+.587*data[k+1]+.114*data[k+2];
        const delta=.87*Math.max(-52,Math.min(52,255*out[(24+j)*672+24+i]-old));
        data[k]+=delta;data[k+1]+=delta;data[k+2]+=delta;
      }
      tile.putImageData(im,24,24);
      const X=u=>Math.round(u*dst.canvas.width/w),Y=v=>Math.round(v*dst.canvas.height/h);
      dst.drawImage(tile.canvas,24,24,im.width,im.height,X(x),Y(y),X(x+spanX)-X(x),Y(y+spanY)-Y(y));
    }
    return dst.canvas;
  }finally{await net.release()}
}
async function comic(img,pts){
  const net=await network('portrait');
  const w=img.width,h=img.height;
  // Reflect the edges outside each crop, so the network never sees black bars.
  async function paint(cx,cy,len){
    const src=surface(512,512),n=512*512;
    src.translate(256,256);src.scale(512/len,512/len);src.translate(-cx,-cy);
    const nx=Math.ceil(len/w),ny=Math.ceil(len/h);
    for(let u=-Math.min(6,nx);u<=Math.min(6,nx);u++)
      for(let v=-Math.min(6,ny);v<=Math.min(6,ny);v++){
        const a=Math.abs(u)%2,b=Math.abs(v)%2;
        src.save();src.translate((u+a)*w,(v+b)*h);src.scale(1-2*a,1-2*b);src.drawImage(img,0,0);src.restore();
      }
    const im=src.getImageData(0,0,512,512),buf=new Float32Array(n*3);
    for(let i=0;i<n;i++)for(let c=0;c<3;c++)buf[i+n*c]=im.data[i*4+c]/127.5-1;
    const y=(await net.run({input_image:new ort.Tensor('float32',buf,[1,3,512,512])})).output_image.data;
    for(let i=0;i<n;i++)for(let c=0;c<3;c++)im.data[i*4+c]=(y[i+n*c]+1)*127.5;
    src.putImageData(im,0,0);return src.canvas;
  }
  try{
    const side=Math.max(w,h),k=512/side;
    const main=await paint(w/2,h/2,side);
    const crop=surface(w*k,h*k);
    crop.drawImage(main,(crop.canvas.width-512)/2,(crop.canvas.height-512)/2);
    const zoom=Math.min(3,Math.max(w,h)/512);
    const dst=surface(w*k*zoom,h*k*zoom);
    dst.drawImage(crop.canvas,0,0,dst.canvas.width,dst.canvas.height);
    if(pts){
      const x=pts[1][0]*w,y=pts[1][1]*h;
      const size=Math.hypot((pts[10][0]-pts[152][0])*w,(pts[10][1]-pts[152][1])*h);
      const len=2.28*size;
      if(len<side*.85&&len>36){
        const detail=await paint(x,y,len);
        const cut=detail.getContext('2d');cut.resetTransform();
        const fade=cut.createRadialGradient(256,256,119,256,256,245);
        fade.addColorStop(0,'#fff');fade.addColorStop(1,'#fff0');
        cut.globalCompositeOperation='destination-in';cut.fillStyle=fade;cut.fillRect(0,0,512,512);
        dst.drawImage(detail,(x-len/2)*k*zoom,(y-len/2)*k*zoom,len*k*zoom,len*k*zoom);
      }
    }
    return dst.canvas;
  }finally{await net.release()}
}
self.onmessage=async({data:{img,zoom,points}})=>{
  try{
    const out=zoom?await upscale(img,zoom):await comic(img,points);
    postMessage({blob:await out.convertToBlob({type:'image/png'})});
  }catch(e){postMessage({error:String(e)})}
  finally{img.close()}
};

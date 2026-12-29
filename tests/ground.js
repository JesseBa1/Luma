// Probe the *actual* source-coordinate offset in the GL programs. This
// distinguishes legitimate changes in light from texture swimming. Rectangle
// coordinates are marks on the original 836 x 470 reference composition.
(async()=>{
  const cases=[
    // gallery number, protected rectangles, a region that MUST still move
    [1, [[0,309,532,470],[532,324,836,470]], [573,236,714,306]],
    [3, [[0,134,586,192],[140,195,370,240],[364,239,511,470]], [162,273,252,353]],
    [5, [[0,176,420,230],[90,231,409,268],[285,278,620,470],[630,148,767,198]], [37,291,168,381]],
    [6, [[202,394,272,418],[306,417,377,437],[763,448,822,470],[522,237,663,299]], [425,325,553,419]],
    [7, [[3,357,114,442],[275,106,676,237],[245,276,451,438]], [163,20,360,57]],
    [10,[[128,126,263,210],[71,206,397,225],[392,226,513,367]], [61,304,159,389]],
    [27,[[468,288,836,470]], [102,318,198,375]],
    [28,[[0,157,836,201],[327,220,741,227],[369,233,572,268]], [7,278,158,376]],
    [35,[[365,251,836,470]], [99,312,324,404]],
    [36,[[68,184,252,267],[0,346,836,470]], [460,265,787,324]],
    [37,[[0,207,836,470]], [126,51,218,116]],
    [38,[[0,270,696,322],[82,114,693,234],[104,322,714,470]], [728,148,811,241]],
    [39,[[0,302,836,470],[739,0,836,470]], [57,15,199,119]],
    [44,[[0,182,836,470]], [454,5,800,98]],
    [45,[[0,167,836,470]], [644,6,835,94]],
    [46,[[335,374,523,397],[412,303,482,317],[332,347,366,351],[487,321,622,394],[554,165,661,288]], [89,274,278,345]]
  ];
  const marker='return vec3(step(0.0000001,length(d)),min(length(d)*180.,1.),1.);';
  const bind=renderer.bind.bind(renderer);
  renderer.bind=src=>bind(src.replace('vec3 c=id==7?marsh',marker+'vec3 c=id==7?marsh')
    .replaceAll('vec3 c=plate(p-d);',marker+'vec3 c=plate(p-d);'));
  const gl=renderer.gl;
  try{
    for(const [n,fixed,moving] of cases){
      await load([...collection,sample][n-1]);
      paused=true;
      if(item.mode<40)throw Error('wrong item '+n);
      let total=0,hits=0,live=0;
      for(const [w,h] of [[836,470],[840,360],[270,480],[960,600]]){
        const params=settings(item.mode,w/h),ratio=w/h/renderer.aspect;
        const [cx,cy]=params.center;
        const pix=new Uint8Array(w*h*4);
        const markers=new Uint8Array(w*h);
        const boxes=w===836?[...fixed,moving]:fixed;
        // Map painted coordinates through the very same centre and crop.
        const px=x=>Math.round(((x/836-cx)/Math.min(1,ratio)+.5)*w);
        const py=y=>Math.round(((y/470-cy)/Math.min(1,1/ratio)+.5)*h);
        for(const [j,[x0,y0,x1,y1]] of boxes.entries()){
          const lo=Math.max(0,px(x0)),hi=Math.min(w,px(x1));
          if(hi<=lo)continue;
          for(let y=Math.max(0,py(y0));y<Math.min(h,py(y1));y++){
            const base=(h-1-y)*w;
            markers.fill(j<fixed.length?1:2,base+lo,base+hi);
          }
        }
        for(let k=0;k<16;k++){
          renderer.draw(w,h,params,k/16);
          gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pix);
          if(gl.getError())throw Error('WebGL '+n);
          if(pix[2]!==255)throw Error('probe missing '+n);
          for(let j=0;j<markers.length;j++){
            if(markers[j]===1){
              total++;
              if(pix[j*4]>0){
                if(!hits)host('offset '+n+' '+w+' '+(j%w)+','+(h-1-Math.floor(j/w)));
                hits++;
              }
            }else if(markers[j]===2&&pix[j*4+1]>3)live++;
          }
        }
        await new Promise(r=>setTimeout(r,15));
      }
      host('ground '+JSON.stringify({n,total,hits,live}));
      if(hits!==0||live<100||!total)throw Error('unstable ground or inactive effect '+n);
    }
    host('all verified');
  }catch(e){host('issue '+e.message+' '+e.stack)}
  host('finish');
})();
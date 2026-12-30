// These exclusion rectangles are independent of the live masks. Test important
// hard edges against the still frame even if an artist later widens a mask.
// Coordinates are x0,y0,x1,y1 in the 360 by 203 uncropped composition.
(async()=>{
 const exclusions={
    1:[[0,138,360,203]], 2:[[0,143,360,203]], 3:[[0,87,360,203],[258,5,360,98]],
    4:[[0,142,360,203]], 5:[[120,118,360,203]], 6:[[215,55,360,203],[0,168,217,203]],
    7:[[0,90,360,203]], 8:[[0,0,160,203],[0,0,360,104]],
    10:[[0,0,231,203],[0,146,360,203]],11:[[0,81,360,203]],12:[[0,103,90,203]],
    14:[[0,157,360,203]],15:[[212,0,360,203]],16:[[0,122,360,203]],
    17:[[220,0,360,203],[0,122,360,203]],19:[[0,135,360,203]],20:[[0,0,360,168]],
    21:[[193,112,360,203]],22:[[215,126,360,203],[0,0,108,203]],
    23:[[228,0,360,203]],24:[[117,0,360,203]],25:[[205,0,360,203]],
    26:[[218,0,360,203]],27:[[0,82,360,203]],28:[[0,90,360,203]],
    29:[[212,0,360,203]],30:[[151,82,360,203]],31:[[191,79,360,203]],
    32:[[146,98,360,203],[0,124,360,203]],33:[[0,87,360,203]],34:[[232,0,360,203]],
    35:[[0,95,360,203]],36:[[0,149,360,203]],37:[[0,85,360,203]],
    38:[[0,111,360,203]],39:[[0,107,360,203]],44:[[0,0,360,172]],
    45:[[0,126,360,203]],46:[[164,0,360,203],[0,169,360,203]],
    49:[[0,99,360,203]],51:[[0,0,154,203],[227,0,360,203]],
    56:[[203,0,360,203]],60:[[0,149,360,203]],61:[[0,0,136,203]],
    62:[[157,61,360,203]],65:[[224,0,360,203]],70:[[125,0,360,203]],
    72:[[0,106,360,203]],75:[[0,0,360,114]],77:[[143,96,360,203]],
    78:[[195,95,360,203]],79:[[0,85,360,203]],80:[[125,86,360,203]],
    81:[[0,102,360,203]],82:[[0,0,226,203]],83:[[125,0,360,203]],
    84:[[0,29,202,203]],85:[[0,55,360,203]],86:[[0,65,213,203]],
    88:[[0,145,360,203]],95:[[0,48,360,203]],97:[[0,157,360,203]],
    99:[[0,0,146,203],[0,119,360,203]],106:[[89,0,360,203]],
    107:[[255,0,360,203]],108:[[0,79,360,203]],109:[[0,0,360,105]],
    113:[[206,0,360,203]],114:[[0,115,360,203]],116:[[0,109,360,203]]
 };
 const w=1080,h=609,gl=renderer.gl;
 function frame(mode,phase){
   renderer.draw(w,h,settings(mode,w/h),phase);
   const f=new Uint32Array(w*h);
   gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(f.buffer));
   if(gl.getError())throw Error('GL read');
   return f;
 }
 try{
   // Exactly one fixed image fetch, and no other lookup of the photo.
   for(const source of [fragment,animalFragment,gardenFragment,hoursFragment,landscapeFragment,editionFragment]){
     if(!source.startsWith(fixedSource)||source.slice(fixedSource.length).match(/\bphoto\b|backdrop/)||
        (source.match(/sampleImage\(/g)||[]).length!==(source.match(/sampleImage\(vec2 uv\)|sampleImage\(uv\)/g)||[]).length)
       throw Error('alternate source lookup');
     if(source!==fragment&&!source.includes('vec3 base=sampleImage(uv);'))throw Error('missing fixed base');
   }
   const list=[...collection,sample,...editions];
   let tested=0;
   for(const [id,areas] of Object.entries(exclusions)){
     await load(list[id-1]);paused=true;
     if(!same(item,list[id-1]))throw Error('load '+id);
     const still=frame(-1,0);
     for(const t of [.06,.29,.46,.59,.76,.87]){
       const f=frame(item.mode,t);
       for(const [left,top,right,bottom] of areas){
         for(let y=3*top;y<3*bottom;y++){
           for(let x=3*left;x<3*right;x++){
             const i=(h-1-y)*w+x;
             if(f[i]!==still[i])throw Error('protected '+id+' at '+x+','+y);
             tested++;
           }
         }
       }
     }
   }
   host('ground '+JSON.stringify({scenes:Object.keys(exclusions).length,tested}));
   host('all verified');
 }catch(e){host('issue '+e.message+' '+e.stack)}
 host('finish');
})();

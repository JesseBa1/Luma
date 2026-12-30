'use strict';
// Packages contain CSS, source-space regions and five GLSL fragment programs.
// They never provide executable JavaScript, HTML or application file paths.
const hotSwap=(()=>{
  const builtin={version:'7.4.0',regions:motionRegions,
    shaders:[fragment,gardenFragment,animalFragment,landscapeFragment,hoursFragment,editionFragment]};
  let current=builtin,pending=null,previous=null;
  const original=document.querySelector('link[rel=stylesheet]');
  const style=document.createElement('style');
  document.head.append(style);
  function source(mode){
    return current.shaders[mode>=100?5:mode>=90?4:mode>=60?3:mode>=50?2:mode>=40?1:0];
  }
  function decodePack(text){
    if(!text)return builtin;
    const bytes=Uint8Array.from(atob(text),c=>c.charCodeAt(0));
    const pack=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
    if(pack.format!==1||pack.base!==builtin.version||!/^\d+\.\d+\.\d+$/.test(pack.version)||
      typeof pack.css!=='string'||!pack.css.trim()||!Array.isArray(pack.shaders)||
      pack.shaders.length!==builtin.shaders.length||pack.shaders.some(s=>typeof s!=='string'||!s.startsWith('#version 300 es'))||
      !pack.regions||Array.isArray(pack.regions))throw Error('Invalid hot pack');
    const sheet=new CSSStyleSheet();sheet.replaceSync(pack.css);
    if(!sheet.cssRules.length)throw Error('Missing CSS');
    for(const mode of Object.keys(builtin.regions)){
      if(!pack.regions[mode])throw Error('Missing region map');
    }
    for(const [mode,shape] of Object.entries(pack.regions)){
      if(!/^\d+$/.test(mode)||!shape||typeof shape!=='object'||Array.isArray(shape))throw Error('Invalid regions');
      for(const [k,p] of Object.entries(shape)){
        if(!['leaves','water','light'].includes(k)||typeof p!=='string'||!/^M[0-9MQLZHV .,\-]+$/.test(p))throw Error('Invalid boundary');
        new Path2D(p);
      }
    }
    return pack;
  }
  function prune(){
    for(const [s,p] of renderer.programs){
      if(!current.shaders.includes(s)&&s!==renderer.activeSource){
        renderer.gl.deleteProgram(p.program);renderer.programs.delete(s);
      }
    }
  }
  function prepare(encoded){
    if(previous||exporting||working||requests.size)return false;
    const last=renderer.activeSource;
    try{
      pending=decodePack(encoded);
      // Prelink *all* effects on this device before changing a single frame.
      for(const program of pending.shaders)renderer.bind(program);
      if(renderer.gl.isContextLost()||renderer.gl.getError())throw Error('Unavailable renderer');
      previous=current;
      return true;
    }catch(e){
      host('log:hot prepare '+e.message.slice(0,120));pending=null;return false;
    }finally{
      if(last)renderer.bind(last);
      if(!pending)prune();
    }
  }
  function activate(pack){
    current=pack;
    renderer.regionMode=null;
    style.textContent=pack.css||'';
    original.disabled=pack!==builtin;
    if(!wall){
      $('aboutTitle').querySelector('small').textContent='v'+pack.version;
      $('resetHot').hidden=pack===builtin;
    }
    if(item){
      renderer.bind(source(item.mode));
      paint();dirty=true;
      if(renderer.gl.isContextLost()||renderer.gl.getError())throw Error('Failed paint');
    }
  }
  function finish(){
    pending=previous=null;
    prune();
    return true;
  }
  function abort(){
    if(previous&&current!==previous)activate(previous);
    return finish();
  }
  function commit(){
    try{
      if(!pending||working||exporting||requests.size)return false;
      activate(pending);
      return true;
    }catch(e){host('log:hot commit '+e.message.slice(0,120));return false}
  }
  function start(){
    return new Promise(resolve=>{
      const web=chrome.webview;
      function receive({data}){
        if(!data.startsWith('hot:start:'))return;
        clearTimeout(timeout);web.removeEventListener('message',receive);
        const text=data.slice('hot:start:'.length);
        try{
          if(text){
            if(!prepare(text)||!commit())throw Error('Rejected saved update');
            finish();
            if(!wall)$('updateStatus').textContent='已加载热更新 · v'+current.version;
          }
        }catch(e){abort();host('hot:failed')}
        resolve();
      }
      const timeout=setTimeout(()=>{web.removeEventListener('message',receive);resolve()},10000);
      web.addEventListener('message',receive);host('hot:request');
    });
  }
  return {source,regions:()=>current.regions,version:()=>current.version,start,prepare,commit,finish,abort};
})();

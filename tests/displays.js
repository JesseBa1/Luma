(async()=>{
 const wait=ms=>new Promise(r=>setTimeout(r,ms)),click=id=>$(id).click(),pause=async(fn,why,limit=7000)=>{
   const start=performance.now();while(!fn()){if(performance.now()-start>limit)throw Error(why);await wait(45)}
 };
 const test=(x,name)=>{if(!x)throw Error(name);host('pass '+name)};
 const shot=async name=>{await wait(300);host('shot-'+name);await wait(290)};
 const twin='desk,1,0,0,1440,900,1,0;panel,2,-1280,80,1280,720,0,1';
 let probe,bounds,icons;
 const assertIcons=async (toggle,visible,label)=>{
   icons=null;await wait(165);host('qa:icons');await pause(()=>icons,'icon state');
   test(icons===('icons:'+toggle+':'+visible).toLowerCase(),label+' '+icons);
 };
 chrome.webview.addEventListener('message',e=>{
   if(e.data.startsWith('icons:'))icons=e.data.toLowerCase();
   if(e.data.startsWith('probe:'))probe=e.data.slice(6);
   if(e.data.startsWith('bounds:'))bounds=e.data.slice(7);
 });
 const inspect=async()=>{probe=null;await wait(510);host('qa:probe');await pause(()=>probe!=null,'missing probe');host('windows '+probe);return probe};
 const setup=async(text,fn)=>{host('qa:screens:'+text);await pause(fn,'layout change');await wait(130)};
 const target=async id=>{click('apply');await wait(250);one('[data-id="'+id+'"]').click();await wait(70)};
 const apply=async id=>{click('applyHere');await pause(()=>!requests.has(id),'timeout applying '+id,24000);test(playing.has(id),'applied '+id)};
 try{
  await pause(()=>displays.length,'real display');
  host('native '+displays.map(x=>[x.number,x.w,x.h,x.primary,x.internal]));
  host('qa:bounds');await pause(()=>bounds,'bounds');test(bounds==='True','full bleed');
  await load(collection[15]);click('theme');await shot('lightEdge');
  await setup(twin,()=>displays.length===2);
  await target('panel');await shot('chooseLight');
  test(targetRatio()===1280/720&&!$('applyHere').disabled,'target aspect');
  await apply('panel');let p=await inspect();
  test(p.startsWith('panel,-1280,80,1280,720,')&&p.includes('gallery/15.png')&&!p.includes('desk,'),'left negative coordinate, laptop only');
  await assertIcons(true,false,'tray defaults to hidden on first player');
  host('qa:toggleIcons');await assertIcons(false,true,'tray shows immediately');
  host('qa:toggleIcons');await assertIcons(true,false,'tray hides immediately');
  click('theme');await load(companions[6]);await target('desk');await shot('chooseDark');
  await apply('desk');p=await inspect();
  test(p.includes('desk,0,0,1440,900,')&&p.includes('still/7.png')&&p.includes('gallery/15.png'),'two separate scenes');
  await target('panel');await shot('both');
  click('stopHere');await pause(()=>!playing.has('panel'),'stop laptop');p=await inspect();
  test(!p.includes('panel,')&&p.includes('desk,0,0,1440,900,')&&p.includes('still/7.png'),'other player survives independent stop');
  await assertIcons(true,false,'second display still playing');
  await load(gardens[6]);await target('panel');await apply('panel');
  await setup('panel,2,0,0,720,1280,1,1;desk,1,720,-120,1440,900,0,0',()=>displays[0].id==='panel');
  p=await inspect();test(p.includes('panel,0,0,720,1280,')&&p.includes('desk,720,-120,1440,900,')&&p.includes('plates/loft.png'),'rotation and primary swap');
  await setup('panel,2,0,0,720,1280,1,1',()=>displays.length===1);p=await inspect();
  test(!p.includes('desk,')&&p.includes('panel,0,0,720,1280,')&&active?.garden===7,'unplug');
  await setup(twin,()=>displays.length===2);await target('desk');
  test(!active&&$('stopHere').hidden,'unplugged screen stays off');
  await shot('replug');click('screenClose');
  // A pending apply for a disconnected id must never fall back to primary.
  host('apply:gone:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa');
  p=await inspect();test(!p.includes('desk,')&&p.includes('panel,'),'missing id not redirected');
  await load(collection[2]);await target('panel');await apply('panel');p=await inspect();
  test(p.includes('lavender.png')&&!p.includes('loft.png'),'replace selected player');
  host('viewport:620:490');await wait(230);for(let i=0;i<4;i++)host('zoom+');await wait(240);
  await target('desk');await shot('tinyTargets');
  test($('screens').scrollWidth<=$('screens').clientWidth+1&&$('applyHere').getBoundingClientRect().bottom<innerHeight,'small target picker');
  click('screenClose');host('zoom0');host('viewport:988:818');await wait(330);
  host('qa:stopAll');await pause(()=>playing.size===0,'stop all');
  await assertIcons(true,true,'restored on last stop');
  host('qa:initiallyHidden');await target('desk');await apply('desk');
  host('qa:stopAll');await pause(()=>playing.size===0,'stop all again');
  await assertIcons(true,false,'preserved initially hidden icons');
  click('about');await shot('settings');click('check');
  await pause(()=>$('check').dataset.action==='check','check release',30000);
  host("check result "+$('updateStatus').textContent);await shot('updated');
  click('aboutClose');host("all verified");
 }catch(e){host("issue "+e.stack)}
 host('finish');
})();
